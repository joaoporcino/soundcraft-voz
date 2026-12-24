import { limpar } from "./desfechos.js";
import { rotularRegistros } from "./referencia.js";

/**
 * Vínculos das fichas. A consulta de ficha traz em `secoes` um bloco por lado de relação: rótulo, tipo do outro
 * cadastro, modo de edição, operação e itens. A tela os desenha sem conhecer a relação, de modo que uma relação
 * nova aparece sozinha. Aqui fica só o que é da interface: que tela edita cada modo.
 */

/** Ficha que abre cada tipo de registro; o que não está aqui não tem ficha. */
const FICHAS = new Set(["pessoa", "equipamento", "evento", "papel", "equipe"]);
/** Operações em lote que aceitam a opção de entrar com o papel habitual. */
const COM_PAPEL_HABITUAL = new Set(["pessoa_vincular_eventos", "evento_vincular_pessoas"]);
const VAZIOS = { pessoa: "Nenhuma pessoa.", equipamento: "Nenhum equipamento.", evento: "Nenhum evento.",
  papel: "Nenhum papel.", equipe: "Nenhuma equipe." };
/** Como um atributo do vínculo é escrito na coluna; os demais saem só com o valor. */
const ATRIBUTOS = { Canal: "canal", "Retorno digital": "retorno", Porta: "porta", "Porta de destino": "destino",
  "Entrada física": "entrada", Via: "via" };

export const idDoItem = (item) => item.id ?? item.pessoa ?? item.equipamento;
export const nomeDe = (item) => limpar(item.rotulo ?? item.nome ?? idDoItem(item));
export const nomesDe = (lista) => [].concat(lista ?? [])
  .map((valor) => (typeof valor === "string" ? valor : nomeDe(valor))).join(", ");
export const comCanal = (texto, canal) => (canal === undefined || canal === null ? texto : `${texto}, canal ${canal}`);

export function marcaDeInativo(item, tipo) {
  if ((item.ativo ?? item.ativa) !== false) return undefined;
  return tipo === "pessoa" ? "[inativa]" : "[inativo]";
}

/** A ficha que abre o registro, com o que já se sabe dele. */
export function abrirFicha(tipo, item) {
  const id = idDoItem(item);
  const nome = item.rotulo ?? item.nome;
  const ativo = item.ativo ?? item.ativa;
  if (tipo === "pessoa") return { tela: "pessoa", params: { pessoa: { id, nome: nome ?? id, ativa: ativo } } };
  if (tipo === "equipamento") {
    return { tela: "equipamento", params: { equipamento: { id, nome: nome ?? id, tipo: item.tipo, ativo } } };
  }
  return { tela: tipo, params: { id, nome } };
}

/** Seletor dos papéis de uma pessoa num evento. */
export const papeisDoParticipante = (evento, pessoa, nome, papeis) => ({
  tela: "seletor", requer: "evento_definir_papeis", legenda: "papéis", verbo: "escolher os papéis",
  params: { titulo: `PAPÉIS DE ${limpar(nome).toUpperCase()} NO EVENTO`, operacao: "evento_definir_papeis",
    fonte: "papel", fixos: { evento, pessoa }, conjunto: "papeis",
    vinculados: (papeis ?? []).map((papel) => ({ id: papel.id ?? papel, nome: papel.nome })) },
});

/** Seletor múltiplo de uma relação editável em lote; `lado` diz o que escolher. */
export function seletorDoLote({ operacao, fonte, titulo, id, itens }) {
  return {
    tela: "seletor", requer: operacao, verbo: "alterar a lista",
    params: { titulo, operacao, fonte, fixos: { id }, habitual: COM_PAPEL_HABITUAL.has(operacao),
      vinculados: itens.map((item) => ({ id: idDoItem(item), nome: item.nome, ativo: item.ativo ?? item.ativa })) },
  };
}

/** Telas que já editam, por formulário, cada relação que não é uma lista de marcar. */
const FORMULARIOS = {
  "equipamento-equipamento": ({ equipamento }) => ({ tela: "equipamento-portas", requer: "conexao_portas_consultar",
    params: { equipamento } }),
  "equipamento-entrada-mesa": ({ equipamento }) => ({ tela: "equipamento-vinculos",
    requer: "vinculo_entrada_consultar", params: { equipamento } }),
  "pessoa-entrada-computador": ({ pessoa }) => ({ tela: "voz-pessoa", requer: "entrada_computador_consultar",
    params: { pessoa } }),
};

/** Um registro aparece uma vez, com os dados de todos os vínculos com ele. */
function agrupar(itens) {
  const grupos = new Map();
  for (const item of itens) grupos.set(item.id, [...(grupos.get(item.id) ?? []), item]);
  return [...grupos.values()];
}

function textoDosAtributos(vinculos) {
  return vinculos.map(({ atributos = [] }) => atributos
    .map(({ rotulo, valor }) => (ATRIBUTOS[rotulo] ? `${ATRIBUTOS[rotulo]} ${valor}` : valor)).join(", "))
    .filter(Boolean).join("; ");
}

/** Itens de uma seção genérica: identidade, tipo, dados do vínculo e situação. */
function itensDaSecao(secao, resposta, registro) {
  const grupos = agrupar(secao.itens);
  const rotulados = rotularRegistros(grupos.map(([item]) => ({ id: item.id, nome: item.rotulo ?? item.nome })));
  return grupos.map((vinculos, i) => {
    const [item] = vinculos;
    const { rotulo } = rotulados[i];
    const atributos = textoDosAtributos(vinculos);
    const participacao = secao.relacao === "pessoa-evento";
    const proprios = participacao ? resposta[secao.chave]?.find(({ id }) => id === item.id) : undefined;
    return {
      chave: item.id,
      colunas: [rotulo, ...(item.tipo === undefined ? [] : [item.tipo]),
        ...(participacao ? [atributos || "sem papel"] : atributos ? [atributos] : []),
        ...(item.atual ? ["atual"] : [])],
      marca: marcaDeInativo(item, secao.registro),
      acao: FICHAS.has(secao.registro) ? abrirFicha(secao.registro, { ...item, nome: rotulo, rotulo: undefined }) : undefined,
      teclas: participacao && proprios
        ? { p: papeisDoParticipante(item.id, registro.id, registro.nome, proprios.papeis) } : undefined,
    };
  });
}

function secaoGenerica(secao, resposta, registro, contexto) {
  const editavel = secao.edicao === "seletor" && secao.operacao;
  const formulario = FORMULARIOS[secao.relacao]?.(contexto);
  const acao = editavel ? seletorDoLote({ operacao: secao.operacao, fonte: secao.registro, id: registro.id,
    titulo: `${secao.rotulo.toUpperCase()}: ${limpar(registro.nome)}`, itens: secao.itens })
    : formulario && { ...formulario, verbo: "abrir" };
  const itens = itensDaSecao(secao, resposta, registro);
  return {
    chave: secao.chave, rotulo: secao.rotulo.toUpperCase(), total: itens.length, acao,
    nota: editavel ? "Enter: alterar lista" : "Enter: abrir",
    vazio: editavel ? VAZIOS[secao.registro] ?? "Nenhum registro." : "Nenhum vínculo.", convite: editavel ? "Enter para escolher." : undefined, itens,
  };
}

/**
 * Seções da ficha a partir de `secoes`, na ordem das listas da resposta. `proprias` troca a apresentação de uma
 * chave (as instâncias embutidas viram tabela) ou, com `null`, a omite.
 */
export function secoesDaFicha(resposta, registro, { proprias = {}, contexto = {} } = {}) {
  const chaves = Object.keys(resposta);
  const ordem = ({ chave }) => (chaves.includes(chave) ? chaves.indexOf(chave) : chaves.length);
  const vistas = new Set();
  return [...(resposta.secoes ?? [])].sort((a, b) => ordem(a) - ordem(b)).flatMap((secao) => {
    // Os dois lados de uma relação do mesmo tipo chegam com a mesma chave.
    if (vistas.has(secao.chave)) return [];
    vistas.add(secao.chave);
    if (Object.hasOwn(proprias, secao.chave)) return proprias[secao.chave] ? [proprias[secao.chave]] : [];
    return [secaoGenerica(secao, resposta, registro, contexto)];
  });
}

export const secaoDeFalha = (erro) => ({ chave: "vinculos", rotulo: "VÍNCULOS", erro, itens: [] });
