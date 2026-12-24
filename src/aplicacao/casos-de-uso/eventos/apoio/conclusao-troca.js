/**
 * Regra da PU-08, igual na simulação e na troca real: tentar na ordem das posições, preservar o que entrou e só
 * confirmar a etapa de destino quando todas as configurações forem observadas.
 */
export const emOrdem = (configuracoes) => configuracoes.toSorted((a, b) => a.posicao - b.posicao);

/** `resultados` são `{ alvo, estado }`, na ordem das tentativas, com `observado`, `falhou` ou `indeterminado`. */
export function concluirTroca(resultados) {
  const tentativas = resultados.map(({ alvo, estado, motivo }) => ({ ...alvo, estado, ...(motivo ? { motivo } : {}) }));
  const efeitosObservados = resultados.filter(({ estado }) => estado === "observado").map(({ alvo }) => alvo);
  return { confirmada: efeitosObservados.length === tentativas.length, tentativas, efeitosObservados };
}
