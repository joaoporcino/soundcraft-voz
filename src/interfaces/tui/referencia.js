import { createElement as h, useState } from "react";
import { Text, useInput } from "ink";
import {
  comparavel, Menu, Mensagem, mover, passoDeFoco, Quadro, Tela, useLayout,
} from "./componentes.js";
import { useConsulta } from "./contexto.js";
import { classificar, limpar } from "./desfechos.js";

const ehMesa = ({ tipo }) => tipo === "mesa" || tipo === "mesa_digital";

/** De onde vem a lista de cada cadastro que um campo ou seletor oferece pelo nome. */
export const FONTES = Object.freeze({
  pessoa: { consulta: "pessoa_listar", colecao: "pessoas", todos: { inativas: true }, ativo: "ativa", feminino: true,
    plural: "PESSOAS", criar: { operacao: "pessoa_cadastrar", tela: "pessoa-cadastro", rotulo: "+ Cadastrar nova pessoa" } },
  equipamento: { consulta: "equipamento_listar", colecao: "equipamentos", todos: { inativos: true }, ativo: "ativo",
    identidade: ["cor", "modelo"],
    plural: "EQUIPAMENTOS", criar: { operacao: "equipamento_cadastrar", tela: "equipamento-cadastro",
      rotulo: "+ Cadastrar novo equipamento" } },
  papel: { consulta: "papel_listar", colecao: "papeis", plural: "PAPÉIS",
    criar: { operacao: "papel_cadastrar", tela: "papel-cadastro", rotulo: "+ Cadastrar novo papel" } },
  evento: { consulta: "evento_listar", colecao: "eventos", plural: "EVENTOS",
    criar: { operacao: "evento_criar", tela: "evento-cadastro", rotulo: "+ Cadastrar novo evento" } },
  equipe: { consulta: "equipe_listar", colecao: "equipes", feminino: true, plural: "EQUIPES",
    criar: { operacao: "equipe_criar", tela: "equipe-cadastro", rotulo: "+ Cadastrar nova equipe" } },
  mesa: { consulta: "equipamento_listar", colecao: "equipamentos", feminino: true, plural: "MESAS", filtrar: ehMesa },
});

/** Parâmetros que guardam o ID de outro cadastro: o formulário os oferece em lista, pelo nome. */
export const fonteDoCampo = (nome) => (nome === "perfil" ? FONTES.papel
  : ["pessoa", "equipamento", "papel", "evento", "mesa"].includes(nome)
  ? FONTES[nome] : undefined);

/** Rótulo de cada registro: o nome, com o ID só quando há homônimos ou não há nome. */
export function rotularRegistros(registros, identidade = []) {
  const vezes = new Map();
  const chave = (registro) => comparavel(limpar(registro.nome ?? registro.id));
  for (const registro of registros) vezes.set(chave(registro), (vezes.get(chave(registro)) ?? 0) + 1);
  // Mesma regra do link das fichas: os campos de desempate e, se ainda não distinguirem, o ID.
  const detalhado = (registro) => {
    const detalhes = identidade.map((campo) => registro[campo]).filter(Boolean);
    return detalhes.length ? `${registro.nome} (${detalhes.join(", ")})` : registro.nome;
  };
  const rotulo = (registro) => {
    if (registro.nome === undefined) return registro.id;
    if (vezes.get(chave(registro)) === 1) return registro.nome;
    const meu = detalhado(registro);
    const iguais = registros.filter((outro) => chave(outro) === chave(registro) && chave({ nome: detalhado(outro) })
      === chave({ nome: meu }));
    return iguais.length > 1 ? `${meu} · ${registro.id}` : meu;
  };
  return registros.map((registro) => ({ ...registro, rotulo: limpar(rotulo(registro)) }));
}

export const registrosDaFonte = (fonte, resposta) => resposta[fonte.colecao]
  .filter((registro) => !fonte.filtrar || fonte.filtrar(registro))
  .map((registro) => (fonte.mapear ? fonte.mapear(registro) : registro));

export const semAcento = comparavel;

/** Digitação durante uma busca: devolve o novo texto, ou `undefined` quando a tecla não é de texto. */
export function textoDaBusca(busca, entrada, tecla) {
  if (tecla.backspace || tecla.delete) return [...busca].slice(0, -1).join("");
  const texto = tecla.ctrl || tecla.meta ? "" : limpar(entrada);
  return texto ? busca + texto : undefined;
}

/** Escolha de um item, com busca, dentro do formulário: o que já foi digitado nele é preservado. */
export function SeletorUm({ ativo, titulo, fonte, opcional, atual, escolher, cancelar }) {
  const { resposta, recarregar } = useConsulta(fonte.consulta, fonte.parametros ?? {});
  const { linhas, moldura } = useLayout();
  const [busca, setBusca] = useState();
  const [selecionado, setSelecionado] = useState(atual);
  const desfecho = resposta && classificar(resposta);
  const lida = desfecho?.tipo === "dados" || desfecho?.tipo === "vazio";

  const registros = lida ? rotularRegistros(registrosDaFonte(fonte, resposta), fonte.identidade) : [];
  const procurado = comparavel(busca ?? "");
  const achados = registros.filter(({ rotulo }) => comparavel(rotulo).includes(procurado));
  const nenhum = lida && opcional && !procurado ? [{ chave: "", rotulo: "(nenhum)", nome: "" }] : [];
  const itens = [...nenhum, ...achados.map(({ id, rotulo }) => ({ chave: id, rotulo, nome: rotulo }))];
  const cursor = Math.max(0, itens.findIndex(({ chave }) => chave === selecionado));

  useInput((entrada, tecla) => {
    if (tecla.escape) return busca === undefined ? cancelar() : setBusca(undefined);
    const passo = passoDeFoco(tecla);
    if (passo) return itens.length ? setSelecionado(itens[mover(cursor, passo, itens.length)].chave) : undefined;
    if (tecla.return) return itens.length ? escolher(itens[cursor].chave, itens[cursor].nome || undefined) : undefined;
    if (busca !== undefined) {
      const texto = textoDaBusca(busca, entrada, tecla);
      if (texto === undefined) return undefined;
      setSelecionado(undefined);
      return setBusca(texto);
    }
    if (entrada === "r") return recarregar();
    if (entrada === "/" && lida) return setBusca("");
    return undefined;
  }, { isActive: ativo });

  const teclas = busca !== undefined ? "Digite para buscar · Setas/Tab: mover · Enter: escolher · Esc: limpar a busca"
    : desfecho && !lida ? "r: tentar de novo · Esc: voltar ao formulário"
      : "Setas/Tab: mover · Enter: escolher · /: buscar · Esc: voltar ao formulário";
  return h(Tela, { teclas },
    busca === undefined ? null : h(Text, { bold: true }, `Buscar: ${busca}_`),
    h(Quadro, { titulo: `ESCOLHER: ${titulo.toUpperCase()}` },
      !desfecho ? h(Text, null, "Carregando…") : null,
      desfecho && !lida ? h(Mensagem, { tipo: "erro", texto: `Não foi possível listar. ${desfecho.mensagem}` }) : null,
      lida && !registros.length ? h(Text, null, "Nenhum registro cadastrado.") : null,
      procurado && registros.length && !achados.length
        ? h(Text, null, `Nada encontrado para "${busca}". Esc limpa a busca.`) : null,
      itens.length ? h(Menu, { itens, cursor, linhas: Math.max(3, linhas - (moldura ? 9 : 6)) }) : null));
}
