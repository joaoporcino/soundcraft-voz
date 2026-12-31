/** Textos da gravação de voz, sem componentes, para o terminal e para a escuta da CLI. */
const MODOS = Object.freeze({ pedidos: "só os pedidos", sessao: "sessão inteira, inclusive quem estiver perto do microfone" });
const FIM_DA_GRAVACAO = Object.freeze({
  tempo: "o tempo acabou", parada_pedida: "parada pedida", escuta_encerrada: "a escuta encerrou", limite_gravacoes: "o limite de espaço foi atingido",
  sem_espaco: "falta espaço no disco", disco_lento: "o disco não acompanhou", falha_gravacao: "falha ao gravar",
  pasta_gravacao_nao_local: "a pasta de gravações não é local",
});

/** `GRAVANDO` e o fim dela, iguais na CLI e no painel. */
export function linhaDaGravacao({ tipo, modo, vias, termina_em, motivo }, agora = Date.now()) {
  if (tipo === "gravacao_encerrada") {
    return `Gravação encerrada: ${FIM_DA_GRAVACAO[motivo] ?? String(motivo).replaceAll("_", " ")}.${motivo === "escuta_encerrada" ? "" : " A escuta segue."}`;
  }
  const resta = termina_em && Math.max(0, Math.ceil((Date.parse(termina_em) - agora) / 60_000));
  return [`GRAVANDO ${MODOS[modo]}`, vias.length ? `via ${vias.join(", ")}` : "aguardando som",
    resta !== undefined && `${resta} min restantes`].filter(Boolean).join(" · ");
}

const ETAPAS = Object.freeze({
  escuta: "Escuta", transcricao: "Transcrição", analise_local: "Análise local", contexto: "Enviado ao Jev", interprete: "Jev",
  conferencia: "Conferência", execucao: "Execução",
});
const numero = (valor) => String(Math.round(valor));

/** Uma etapa do pedido, só com medidas e códigos: nem frase nem nome de cadastro. */
export function linhaDaEtapa({ etapa, duracao_ms, nivel_dbfs, tipo_pedido, canais, destinos, operacoes, bytes_enviados,
  tokens_entrada, tokens_saida, respostas = [], resultado, regra, saturado }) {
  const partes = [
    duracao_ms !== undefined && `${(duracao_ms / 1000).toFixed(1).replace(".", ",")} s`,
    nivel_dbfs !== undefined && `${numero(nivel_dbfs)} dBFS`, saturado && "sinal saturado", tipo_pedido,
    canais !== undefined && `${canais} canais`, destinos !== undefined && `${destinos} destinos`,
    operacoes !== undefined && `${operacoes} operações`,
    etapa === "contexto" && bytes_enviados !== undefined && `${bytes_enviados} bytes`,
    tokens_entrada !== undefined && `${tokens_entrada} + ${tokens_saida ?? 0} tokens`,
    ...respostas.filter(({ escolha }) => escolha).map(({ pergunta, escolha, confianca }) =>
      `${pergunta}: ${escolha}${confianca === undefined ? "" : ` (${numero(confianca * 100)}%)`}`),
    resultado, regra && `regra: ${regra}`,
  ].filter(Boolean);
  return `  ${ETAPAS[etapa] ?? etapa}: ${partes.join(" · ").replaceAll("_", " ") || "feita"}`;
}
