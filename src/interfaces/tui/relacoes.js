import { limpar } from "./desfechos.js";

/**
 * Vínculos das fichas. A consulta de ficha traz em `secoes` um bloco por lado de relação e por coleção embutida:
 * rótulo, tipo do outro cadastro, referência ou embutida, modo de edição, colunas e itens já com o rótulo de
 * identidade. A tela os desenha sem conhecer a relação, de modo que uma relação nova aparece sozinha. Aqui fica
 * só o que é da interface: que tela edita cada modo.
 */

/** Ficha que abre cada tipo de registro; o que não está aqui não tem ficha. */
const FICHAS = new Set(["pessoa", "equipamento", "evento", "papel", "equipe"]);
/** Operações em lote que aceitam a opção de entrar com o papel habitual. */
const COM_PAPEL_HABITUAL = new Set(["pessoa_vincular_eventos", "evento_vincular_pessoas"]);
const VAZIOS = { pessoa: "Nenhuma pessoa.", equipamento: "Nenhum equipamento.", evento: "Nenhum evento.",
  papel: "Nenhum papel.", equipe: "Nenhuma equipe." };
/** Como uma célula do vínculo é escrita na lista; as demais saem só com o valor. */
const ATRIBUTOS = { canal: "canal", canais: "canais", retornoDigital: "retorno", porta: "porta",
  portaDestino: "destino", entrada: "entrada", auxiliares: "AUX", via: "via" };

export const nomeDe = (item) => limpar(item.rotulo ?? item.nome ?? item.id);
/** Lista de links ou de textos. */
export const nomesDe = (lista) => [].concat(lista ?? [])
  .map((valor) => (typeof valor === "string" ? limpar(valor) : nomeDe(valor))).join(", ");
export const comCanal = (texto, canal) => (canal === undefined || canal === null ? texto : `${texto}, canal ${canal}`);
export const celula = (item, chave) => item.atributos.find((atributo) => atributo.chave === chave)?.valor ?? "";

export function marcaDeInativo(item, tipo) {
  if (item.ativo !== false) return undefined;
  return tipo === "pessoa" ? "[inativa]" : "[inativo]";
}

/** A ficha que abre o registro de um link `{id, rotulo, ativo}`. */
export function abrirFicha(tipo, { id, rotulo, ativo, tipo: especie }) {
  const nome = rotulo ?? id;
  if (tipo === "pessoa") return { tela: "pessoa", params: { pessoa: { id, nome, ativa: ativo } } };
  if (tipo === "equipamento") return { tela: "equipamento", params: { equipamento: { id, nome, tipo: especie, ativo } } };
  return { tela: tipo, params: { id, nome: rotulo } };
}

/** Seletor dos papéis de uma pessoa num evento. */
export const papeisDoParticipante = (evento, pessoa, nome, papeis) => ({
  tela: "seletor", requer: "evento_definir_papeis", legenda: "papéis", verbo: "escolher os papéis",
  params: { titulo: `PAPÉIS DE ${limpar(nome).toUpperCase()} NO EVENTO`, operacao: "evento_definir_papeis",
    fonte: "papel", fixos: { evento, pessoa }, conjunto: "papeis",
    vinculados: (papeis ?? []).map(({ id, rotulo, ativo, protegido }) => ({ id, nome: rotulo, ativo, protegido })) },
});

/** Seletor múltiplo de uma relação editável em lote; `lado` diz o que escolher. */
export function seletorDoLote({ operacao, fonte, titulo, id, itens }) {
  return {
    tela: "seletor", requer: operacao, verbo: "alterar a lista",
    params: { titulo, operacao, fonte, fixos: { id }, habitual: COM_PAPEL_HABITUAL.has(operacao),
      vinculados: itens.map(({ id, rotulo, ativo }) => ({ id, nome: rotulo, ativo })) },
  };
}

/** Telas que já editam, por formulário, cada relação que não é uma lista de marcar. */
const FORMULARIOS = {
  "equipamento-equipamento": ({ equipamento }) => ({ tela: "equipamento-portas", requer: "conexao_portas_consultar",
    params: { equipamento } }),
  "equipamento-entrada-mesa": ({ equipamento }) => ({ tela: "equipamento-vinculos",
    requer: "vinculo_entrada_consultar", params: { equipamento } }),
  "equipamento-retorno-mesa": ({ equipamento }) => ({ tela: "equipamento-retornos",
    requer: "vinculo_retorno_consultar", params: { equipamento } }),
  "pessoa-entrada-computador": ({ pessoa }) => ({ tela: "voz-pessoa", requer: "entrada_computador_consultar",
    params: { pessoa } }),
};

/** Um registro aparece uma vez, com os dados de todos os vínculos com ele. */
function agrupar(itens) {
  const grupos = new Map();
  for (const item of itens) grupos.set(item.id, [...(grupos.get(item.id) ?? []), item]);
  return [...grupos.values()];
}

const textoDosAtributos = (vinculos) => vinculos.map(({ atributos }) => atributos
  .map(({ chave, valor }) => (ATRIBUTOS[chave] ? `${ATRIBUTOS[chave]} ${valor}` : valor)).join(", "))
  .filter(Boolean).join("; ");

/** Itens de uma referência: o link, o tipo, os dados do vínculo e a situação. */
function itensDaLista(secao, resposta, registro) {
  const grupos = secao.edicao === "leitura" ? secao.itens.map((item) => [item]) : agrupar(secao.itens);
  return grupos.map((vinculos, i) => {
    const [item] = vinculos;
    const atributos = textoDosAtributos(vinculos);
    const participacao = secao.relacao === "pessoa-evento";
    const proprios = participacao ? resposta[secao.chave]?.find(({ id }) => id === item.id) : undefined;
    return {
      chave: secao.edicao === "leitura" ? `${item.id}:${i}` : item.id,
      colunas: [nomeDe(item), ...(item.tipo === undefined ? [] : [item.tipo]),
        ...(participacao ? [atributos || "sem papel"] : atributos ? [atributos] : []),
        ...(item.atual ? ["atual"] : [])],
      marca: marcaDeInativo(item, secao.registro),
      acao: FICHAS.has(secao.registro) ? abrirFicha(secao.registro, item) : undefined,
      teclas: proprios ? { p: papeisDoParticipante(item.id, registro.id, registro.nome, proprios.papeis) } : undefined,
    };
  });
}

/** Coleção embutida sem tela própria: tabela com a identidade e as colunas declaradas. */
const itensDaTabela = (secao) => secao.itens.map((item) => ({
  chave: item.linha ?? item.id,
  colunas: [nomeDe(item), ...secao.colunas.map(({ chave }) => limpar(celula(item, chave)))],
  marca: marcaDeInativo(item, secao.registro),
  acao: FICHAS.has(secao.registro) ? abrirFicha(secao.registro, item) : undefined,
}));

function secaoGenerica(secao, resposta, registro, contexto) {
  const editavel = secao.edicao === "seletor" && secao.operacao;
  const formulario = FORMULARIOS[secao.relacao]?.(contexto);
  const acao = editavel ? seletorDoLote({ operacao: secao.operacao, fonte: secao.registro, id: registro.id,
    titulo: `${secao.rotulo.toUpperCase()}: ${limpar(registro.nome)}`, itens: secao.itens })
    : formulario && { ...formulario, verbo: "abrir" };
  const tabela = secao.tipo === "embutida" && secao.dono && secao.multipla;
  const itens = tabela ? itensDaTabela(secao) : itensDaLista(secao, resposta, registro);
  return {
    chave: secao.chave, rotulo: secao.rotulo.toUpperCase(), total: itens.length, acao,
    nota: editavel ? "Enter: alterar lista" : "Enter: abrir",
    cabecalho: tabela ? ["Nome", ...secao.colunas.map(({ rotulo }) => rotulo)] : undefined,
    vazio: editavel ? VAZIOS[secao.registro] ?? "Nenhum registro." : "Nenhum vínculo.",
    convite: editavel ? "Enter para escolher." : undefined, itens,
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
