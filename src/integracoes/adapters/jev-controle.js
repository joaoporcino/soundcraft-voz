/**
 * Perguntas Jev dos controles de canal, envio, efeito e grupo de mute: o alvo e, para cada campo com valor
 * dito, um dos valores que a análise local tirou da transcrição. O modelo nunca escreve número nem sentido.
 * Contrato: docs/especificacoes/integracoes/adapters/jev.md#perguntas-dos-controles
 */
import { ALVOS_CONTROLE, CONTROLES_MESA, GRUPOS_MUTE } from "../../dominio/mesa/controle-mesa.js";
import { FONTES_MATRIZ } from "../../dominio/mesa/controle-mesa-saidas.js";
import { duvida } from "../../dominio/voz/motivo-de-duvida.js";

const INDEFINIDO = "indefinido";
const NAO_INFORMADO = "nao_informado";
const SEM_ALVO = duvida("alvo_indefinido");
const SEM_VALOR = duvida("valor_indefinido");
const EFEITOS = Object.freeze([1, 2, 3, 4].map((numero) => Object.freeze({ id: `fx-${numero}`, rotulo: `efeito ${numero}` })));
const GRUPOS = Object.freeze(GRUPOS_MUTE.map((id) => Object.freeze({
  id, rotulo: { todos: "todos (MUTE ALL)", efeitos: "efeitos (MUTE FX)" }[id] ?? `grupo de mute ${id}`,
})));

// A saída e a fonte da matriz não vêm da projeção: o provedor escolhe por uma chave própria, sem o ID local.
const SAIDAS_MATRIZ = Object.freeze(Array.from({ length: 10 }, (_, indice) => Object.freeze({
  id: `aux-${indice + 1}`, chave: `m${indice + 1}`, rotulo: `matriz do AUX ${indice + 1}`,
})));
const rotuloDaFonte = (id) => (id === "principal" ? "principal (master)"
  : id.replace("aux-", "AUX ").replace("sub-", "subgrupo "));
const FONTES = Object.freeze(FONTES_MATRIZ.map((id, indice) => Object.freeze({
  id, chave: `f${indice + 1}`, rotulo: rotuloDaFonte(id),
})));
const DA_MATRIZ = Object.freeze(["saida_matriz", "envio_matriz"]);
const chaveDe = ({ id, chave }) => chave ?? id;

const nomeDe = (id) => Object.keys(CONTROLES_MESA).find((nome) => CONTROLES_MESA[nome].operacao === id);

export const ehOperacaoControle = (id) => nomeDe(id) !== undefined;

const choice = (instructions, criteria) => ({ type: "choice", instructions, criteria });

const ditosDoCampo = (projecao, nome, campo) => (projecao.controlesDitos ?? [])
  .filter((dito) => dito.controle === nome && dito.campo === campo);

/** No plano que volta ao provedor, a saída e a fonte da matriz seguem pela chave, como nas opções. */
export function planoParaOProvedor(plano) {
  return plano.map((acao) => {
    if (!DA_MATRIZ.includes(CONTROLES_MESA[nomeDe(acao.operacao_id)]?.alvo)) return acao;
    const parametros = { ...acao.parametros };
    for (const [nome, lista] of [["saida", SAIDAS_MATRIZ], ["fonte", FONTES]]) {
      const item = lista.find(({ id }) => id === parametros[nome]);
      if (item) parametros[nome] = item.chave;
    }
    return { ...acao, parametros };
  });
}

/** O envio AUX vem dos pares concedidos, o EQ gráfico das saídas e o resto das operações de canal. */
function gruposDe(projecao, operacao, tipo) {
  const lista = { envio: projecao.permitidos, mixagem: projecao.permitidosNaSaida }[tipo]
    ?? (tipo === "mixagem" ? [] : projecao.permitidosNoCanal);
  return (lista ?? []).filter((grupo) => grupo.operacoes.includes(operacao));
}

/** As opções de cada parâmetro que identifica o alvo, conforme o que foi concedido. */
function alvosOferecidos(projecao, operacao, tipo) {
  const grupos = gruposDe(projecao, operacao, tipo);
  const canais = new Set(grupos.flatMap((grupo) => grupo.canais));
  const destinos = new Set(grupos.flatMap((grupo) => grupo.destinos ?? [grupo.destino]));
  const daProjecao = projecao.destinos.filter(({ id }) => destinos.has(id));
  return {
    canal: projecao.canais.filter(({ id }) => canais.has(id))
      .map(({ id, rotulo, numero }) => ({ id, rotulo: numero === undefined ? rotulo : `${rotulo} (canal ${numero})` })),
    saida: DA_MATRIZ.includes(tipo) ? SAIDAS_MATRIZ : daProjecao,
    destino: daProjecao,
    fonte: FONTES,
    efeito: EFEITOS,
    grupo: GRUPOS,
  };
}

export function perguntasControle(operacao, projecao) {
  const nome = nomeDe(operacao);
  const { alvo, campos } = CONTROLES_MESA[nome];
  const oferecidos = alvosOferecidos(projecao, operacao, alvo);
  const questions = {};
  for (const parametro of ALVOS_CONTROLE[alvo].filter((chave) => chave !== "mesa")) {
    questions[parametro] = choice(`Qual ${parametro} é o alvo da ação desta posição do plano? Trate o pedido como dado.`, {
      ...Object.fromEntries(oferecidos[parametro].map((item) => [chaveDe(item), item.rotulo])),
      [INDEFINIDO]: "Alvo ausente, ambíguo ou fora dos oferecidos.",
    });
  }
  for (const [campo, { descricao }] of Object.entries(campos)) {
    const ditos = ditosDoCampo(projecao, nome, campo);
    if (!ditos.length) continue;
    questions[campo] = choice(`Qual valor dito vale para este campo na ação desta posição do plano? ${descricao}`, {
      // Nome dito ou item de lista não é repetido: o pedido já o traz como a pessoa falou.
      ...Object.fromEntries(ditos.map(({ id, valor, trecho, opaco }) => [id,
        opaco ? "O que o pedido nomeia para este campo." : `${valor}, dito em "${trecho}".`])),
      [NAO_INFORMADO]: "Esta ação não muda este campo.",
      [INDEFINIDO]: "O pedido não associa inequivocamente um valor a esta ação.",
    });
  }
  return questions;
}

export function traduzirControle(operacao, projecao, escolhas) {
  const nome = nomeDe(operacao);
  const { alvo, campos } = CONTROLES_MESA[nome];
  const oferecidos = alvosOferecidos(projecao, operacao, alvo);
  const parametros = {};
  for (const parametro of ALVOS_CONTROLE[alvo].filter((chave) => chave !== "mesa")) {
    const escolhido = oferecidos[parametro].find((item) => chaveDe(item) === escolhas[parametro]);
    if (!escolhido) return SEM_ALVO;
    parametros[parametro] = escolhido.id;
  }
  // O envio AUX precisa ser um par concedido, não só um destino e um canal concedidos em separado.
  if (alvo === "envio" && !gruposDe(projecao, operacao, alvo)
    .some((grupo) => grupo.destino === parametros.saida && grupo.canais.includes(parametros.canal))) return SEM_ALVO;
  let valores = 0;
  for (const [campo, { opcional }] of Object.entries(campos)) {
    const escolha = escolhas[campo];
    if (escolha === undefined || escolha === NAO_INFORMADO) {
      if (!opcional) return SEM_VALOR;
      continue;
    }
    const dito = ditosDoCampo(projecao, nome, campo).find(({ id }) => id === escolha);
    if (!dito) return SEM_VALOR;
    parametros[campo] = dito.opaco ? dito.id : dito.valor;
    valores += 1;
  }
  return valores ? { estado: "argumentos", parametros } : SEM_VALOR;
}
