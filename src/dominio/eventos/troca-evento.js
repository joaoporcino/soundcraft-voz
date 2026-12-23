/**
 * Trocas do evento atual (registro-operacional.md#troca-do-evento-atual). Funções puras: comparam o último
 * estado observado com a resolução única, inclusive nas transições por horário ocorridas entre dois pedidos.
 * `observado` é `{ origem, evento?, em }` ou ausente, que equivale ao evento padrão.
 */
import { instanteLocal } from "./ocorrencia.js";
import { expiracaoSelecao, resolverEventoAtual } from "./resolver-evento-atual.js";

const utc = (instante) => new Date(instante).toISOString();
const PADRAO = Object.freeze({ origem: "padrao" });

export const estadoDaTroca = ({ origem, evento }) => (evento === undefined ? { origem } : { origem, evento });

const mudou = (anterior, novo) => anterior.origem !== novo.origem || anterior.evento !== novo.evento;

const troca = (anterior, novo, causa, efetivo, agora) => ({
  anterior: estadoDaTroca(anterior), novo: estadoDaTroca(novo), causa, efetivo_em: utc(efetivo), percebido_em: utc(agora),
});

/** Causa de uma transição que aconteceu sem pedido. */
function causaAutomatica(resolucao) {
  if (resolucao.origem === "manual") return "selecao";
  if (resolucao.descarte === "vencida") return "inatividade";
  if (resolucao.descarte === "fim_da_ocorrencia") return "fim_ocorrencia";
  return resolucao.origem === "ocorrencia" ? "inicio_ocorrencia" : "fim_ocorrencia";
}

/** Instantes, depois do último observado, em que a resolução pode ter mudado sem escrita no calendário. */
function marcos({ ocorrencias, selecaoEvento, limiteHoras }, agora, fuso, desde) {
  const instantes = [agora];
  for (const item of ocorrencias) {
    instantes.push(instanteLocal(item.inicio, fuso), instanteLocal(item.fim, fuso), Date.parse(item.vigenteDesde));
  }
  if (selecaoEvento) instantes.push(Date.parse(expiracaoSelecao({ ocorrencias, selecaoEvento, limiteHoras }, fuso)));
  return [...new Set(instantes)].filter((instante) => instante > desde && instante <= agora).sort((a, b) => a - b);
}

export function trocasAutomaticas(observado, dados, agora, fuso) {
  let anterior = observado ?? PADRAO;
  const trocas = [];
  // Sem observação anterior não há histórico a refazer: vale só o estado vigente.
  const instantes = observado ? marcos(dados, agora, fuso, Date.parse(observado.em)) : [agora];
  for (const instante of instantes) {
    const resolucao = resolverEventoAtual(dados, instante, fuso);
    if (!mudou(anterior, resolucao)) continue;
    let efetivo = instante;
    if (!observado && resolucao.origem === "manual") efetivo = Date.parse(resolucao.selecao.selecionadoEm);
    if (!observado && resolucao.origem === "ocorrencia") efetivo = Date.parse(resolucao.ocorrencia.vigenteDesde);
    trocas.push(troca(anterior, resolucao, causaAutomatica(resolucao), Math.min(efetivo, agora), agora));
    anterior = resolucao;
  }
  return trocas;
}

/** Transição produzida por um pedido, já aplicado aos dados; `null` quando o estado não mudou. */
export function trocaPorPedido(observado, dados, causa, agora, fuso) {
  const anterior = observado ?? PADRAO;
  const resolucao = resolverEventoAtual(dados, agora, fuso);
  return mudou(anterior, resolucao) ? troca(anterior, resolucao, causa, agora, agora) : null;
}
