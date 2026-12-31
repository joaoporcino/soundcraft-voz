/**
 * Por que o pedido de voz terminou em dúvida: códigos fechados, sem nada do que foi dito.
 * Contrato: docs/especificacoes/harness-interpretacao.md#motivo-da-dúvida
 */
export const MOTIVOS_DE_DUVIDA = Object.freeze([
  "acao_indefinida", "alvo_indefinido", "valor_indefinido", "confianca_baixa", "pedido_ambiguo",
  "rotulo_ambiguo", "tipo_do_pedido_indefinido", "pergunta_nao_reconhecida",
]);

export const duvida = (motivo) => Object.freeze({ estado: "duvida", motivo });

/** O desfecho de dúvida sai sempre com um motivo do conjunto; sem um, vale `pedido_ambiguo`. */
export const comMotivoDeDuvida = (resultado) => duvida(
  MOTIVOS_DE_DUVIDA.includes(resultado.motivo) ? resultado.motivo : "pedido_ambiguo",
);
