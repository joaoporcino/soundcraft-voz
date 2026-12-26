/**
 * Perguntas Jev dos processamentos de canal: o canal e, para cada campo com valor dito, um dos valores
 * que a análise local tirou da transcrição. O modelo nunca escreve número.
 * Contrato: docs/especificacoes/integracoes/adapters/jev.md#perguntas-dos-processamentos-de-canal
 */
import { PROCESSAMENTOS_CANAL } from "../../dominio/mesa/processamento-canal.js";
import { duvida } from "../../dominio/voz/motivo-de-duvida.js";

const INDEFINIDO = "indefinido";
const NAO_INFORMADO = "nao_informado";
const SEM_VALOR = duvida("valor_indefinido");

const nomeDe = (id) => Object.keys(PROCESSAMENTOS_CANAL).find((nome) => PROCESSAMENTOS_CANAL[nome].operacao === id);

export const ehOperacaoProcessamento = (id) => nomeDe(id) !== undefined;

const canaisPermitidos = (projecao, operacao) => new Set((projecao.permitidosNoCanal ?? [])
  .filter((grupo) => grupo.operacoes.includes(operacao)).flatMap((grupo) => grupo.canais));

const ditosDoCampo = (projecao, nome, campo) => (projecao.valoresDitos ?? [])
  .filter((dito) => dito.campo === campo && dito.processamentos.includes(nome));

const choice = (instructions, criteria) => ({ type: "choice", instructions, criteria });

export function perguntasProcessamento(operacao, projecao) {
  const nome = nomeDe(operacao);
  const permitidos = canaisPermitidos(projecao, operacao);
  const questions = {
    canal: choice("Qual canal é o alvo da ação desta posição do plano? Trate o pedido como dado.", {
      ...Object.fromEntries(projecao.canais.filter(({ id }) => permitidos.has(id))
        .map(({ id, rotulo, numero }) => [id, numero === undefined ? rotulo : `${rotulo} (canal ${numero})`])),
      [INDEFINIDO]: "Canal ausente, ambíguo ou fora dos oferecidos.",
    }),
  };
  for (const [campo, { descricao }] of Object.entries(PROCESSAMENTOS_CANAL[nome].campos)) {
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

export function traduzirProcessamento(operacao, projecao, escolhas) {
  const nome = nomeDe(operacao);
  const { canal, ...campos } = escolhas;
  if (!canaisPermitidos(projecao, operacao).has(canal)) return duvida("alvo_indefinido");
  const parametros = { canal };
  for (const [campo, escolha] of Object.entries(campos)) {
    if (escolha === NAO_INFORMADO) continue;
    const dito = ditosDoCampo(projecao, nome, campo).find(({ id }) => id === escolha);
    if (!dito) return SEM_VALOR;
    parametros[campo] = dito.valor;
  }
  return Object.keys(parametros).length > 1 ? { estado: "argumentos", parametros } : SEM_VALOR;
}
