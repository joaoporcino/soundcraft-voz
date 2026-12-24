/**
 * Pedido de voz pelo laço do harness, em duas portas do teste de voz: interpretar a transcrição e executar
 * o plano. Contrato: docs/especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md.
 */
import { montarLoteDoLaco } from "./apoio/lote-do-laco.js";

const APLICADO = "aplicado_simulado";

/** `projetar` devolve o contexto pela ACL e `planejar` devolve o desfecho do laço. */
export async function interpretarPedidoNoLaco({ texto, sinal }, { projetar, planejar }) {
  if (typeof texto !== "string" || !texto.trim()) return { estado: "frase_vazia" };
  if (sinal?.aborted) return { estado: "cancelado" };
  const contexto = await projetar(texto);
  if (!contexto.valido) {
    return contexto.erro === "rotulo_ambiguo"
      ? { estado: "duvida", motivo: contexto.erro } : { estado: "recusado", motivo: contexto.erro };
  }
  if (sinal?.aborted) return { estado: "cancelado" };
  const plano = await planejar(contexto);
  if (sinal?.aborted) return { estado: "cancelado" };
  return plano.estado === "proposta"
    ? { estado: "comando", comando: { texto, contexto, acoes: plano.acoes } } : { estado: plano.estado };
}

/** O estado do pedido é o da primeira ação que não concluiu; nenhuma ação é repetida. */
function desfecho(fila, acoes) {
  if (fila.estado === "concluido") {
    return { estado: acoes.every(({ estado }) => estado === "sem_alteracao") ? "sem_alteracao" : APLICADO };
  }
  const parada = fila.parou_em;
  const falha = acoes.find((acao) => acao.posicao === parada?.posicao && acao.estado !== APLICADO);
  if (falha) return { estado: falha.estado, ...(falha.motivo && { motivo: falha.motivo }) };
  if (fila.estado === "cancelado") return { estado: "cancelado" };
  if (fila.estado === "invalido") return { estado: "invalido", motivo: fila.erro };
  if (parada?.etapa === "autorizacao") return { estado: "contexto_obsoleto" };
  return { estado: parada?.erro ?? "falha" };
}

/** `validar` é o preflight do lote e `despachar` é a fila com o executor autorizado. */
export async function executarPlanoDoLaco({ sinal, ...pedido }, { validar, despachar }) {
  if (sinal?.aborted) return { estado: "cancelado" };
  const lote = montarLoteDoLaco(pedido);
  const preflight = lote && validar(lote);
  if (preflight?.valido !== true) return { estado: "invalido", motivo: "lote_nao_validado" };
  const fila = await despachar(preflight, sinal);
  const acoes = fila.execucoes.map(({ posicao, operacao_id, resultado }) => ({
    posicao, operacao_id, estado: resultado.estado, ...(resultado.motivo && { motivo: resultado.motivo }),
  }));
  return { ...desfecho(fila, acoes), acoes };
}
