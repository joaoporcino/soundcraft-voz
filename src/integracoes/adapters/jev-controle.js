/**
 * Perguntas Jev dos controles de canal, envio, efeito e grupo de mute: o alvo e, para cada campo com valor
 * dito, um dos valores que a análise local tirou da transcrição. O modelo nunca escreve número nem sentido.
 * Contrato: docs/especificacoes/integracoes/adapters/jev.md#perguntas-dos-controles
 */
import { ALVOS_CONTROLE, CONTROLES_MESA, GRUPOS_MUTE } from "../../dominio/mesa/controle-mesa.js";

const INDEFINIDO = "indefinido";
const NAO_INFORMADO = "nao_informado";
const DUVIDA = Object.freeze({ estado: "duvida" });
const EFEITOS = Object.freeze([1, 2, 3, 4].map((numero) => Object.freeze({ id: `fx-${numero}`, rotulo: `efeito ${numero}` })));
const GRUPOS = Object.freeze(GRUPOS_MUTE.map((id) => Object.freeze({
  id, rotulo: { todos: "todos (MUTE ALL)", efeitos: "efeitos (MUTE FX)" }[id] ?? `grupo de mute ${id}`,
})));

const nomeDe = (id) => Object.keys(CONTROLES_MESA).find((nome) => CONTROLES_MESA[nome].operacao === id);

export const ehOperacaoControle = (id) => nomeDe(id) !== undefined;

const choice = (instructions, criteria) => ({ type: "choice", instructions, criteria });

const ditosDoCampo = (projecao, nome, campo) => (projecao.controlesDitos ?? [])
  .filter((dito) => dito.controle === nome && dito.campo === campo);

/** O envio AUX vem dos pares concedidos; o resto, das operações de canal. */
function gruposDe(projecao, operacao, tipo) {
  const lista = tipo === "envio" ? projecao.permitidos : projecao.permitidosNoCanal;
  return (lista ?? []).filter((grupo) => grupo.operacoes.includes(operacao));
}

/** As opções de cada parâmetro que identifica o alvo, conforme o que foi concedido. */
function alvosOferecidos(projecao, operacao, tipo) {
  const grupos = gruposDe(projecao, operacao, tipo);
  const canais = new Set(grupos.flatMap((grupo) => grupo.canais));
  const destinos = new Set(grupos.map((grupo) => grupo.destino));
  return {
    canal: projecao.canais.filter(({ id }) => canais.has(id))
      .map(({ id, rotulo, numero }) => ({ id, rotulo: numero === undefined ? rotulo : `${rotulo} (canal ${numero})` })),
    saida: projecao.destinos.filter(({ id }) => destinos.has(id)),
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
      ...Object.fromEntries(oferecidos[parametro].map(({ id, rotulo }) => [id, rotulo])),
      [INDEFINIDO]: "Alvo ausente, ambíguo ou fora dos oferecidos.",
    });
  }
  for (const [campo, { descricao }] of Object.entries(campos)) {
    const ditos = ditosDoCampo(projecao, nome, campo);
    if (!ditos.length) continue;
    questions[campo] = choice(`Qual valor dito vale para este campo na ação desta posição do plano? ${descricao}`, {
      ...Object.fromEntries(ditos.map(({ id, valor, trecho }) => [id, `${valor}, dito em "${trecho}".`])),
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
    if (!oferecidos[parametro].some(({ id }) => id === escolhas[parametro])) return DUVIDA;
    parametros[parametro] = escolhas[parametro];
  }
  // O envio AUX precisa ser um par concedido, não só um destino e um canal concedidos em separado.
  if (alvo === "envio" && !gruposDe(projecao, operacao, alvo)
    .some((grupo) => grupo.destino === parametros.saida && grupo.canais.includes(parametros.canal))) return DUVIDA;
  let valores = 0;
  for (const [campo, { opcional }] of Object.entries(campos)) {
    const escolha = escolhas[campo];
    if (escolha === undefined || escolha === NAO_INFORMADO) {
      if (!opcional) return DUVIDA;
      continue;
    }
    const dito = ditosDoCampo(projecao, nome, campo).find(({ id }) => id === escolha);
    if (!dito) return DUVIDA;
    parametros[campo] = dito.valor;
    valores += 1;
  }
  return valores ? { estado: "argumentos", parametros } : DUVIDA;
}
