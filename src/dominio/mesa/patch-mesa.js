export const LIMITES_PATCH = Object.freeze({
  entrada: Object.freeze({ destino: 24, origem: 20 }),
  aux: Object.freeze({ destino: 10, origem: 10 }),
});

export function indicePatch(valor, maximo) {
  return Number.isSafeInteger(valor) && valor >= 1 && valor <= maximo;
}

export function destinoPatchValido(tipo, destino) {
  return typeof tipo === "string" && Object.hasOwn(LIMITES_PATCH, tipo)
    && indicePatch(destino, LIMITES_PATCH[tipo].destino);
}

export function rotaPatchValida(rota) {
  return rota && typeof rota === "object" && Object.keys(rota).length === 3
    && ["tipo", "destino", "origem"].every((campo) => Object.hasOwn(rota, campo))
    && destinoPatchValido(rota.tipo, rota.destino)
    && (rota.origem === null || indicePatch(rota.origem, LIMITES_PATCH[rota.tipo].origem));
}

export function chaveRotaPatch({ tipo, destino }) { return tipo + ":" + destino; }

/**
 * Compara rotas cadastradas com observações. Origem recebida e não reconhecida é separada da não recebida:
 * a primeira pode ser uma mudança real que este cadastro não representa.
 */
export function compararPatch(rotas, observacoes) {
  const salvas = new Map(rotas.map((rota) => [chaveRotaPatch(rota), rota]));
  const mudancas = [];
  const naoReconhecidas = [];
  const naoRecebidas = [];
  for (const { tipo, destino, origem, situacao, geracao } of observacoes) {
    const anterior = salvas.get(chaveRotaPatch({ tipo, destino }));
    if (situacao === "observado") {
      if (anterior?.origem !== origem) mudancas.push({ anterior: anterior ?? null, nova: { tipo, destino, origem } });
    } else if (anterior) {
      (situacao === "desconhecido" && geracao ? naoReconhecidas : naoRecebidas).push({ tipo, destino });
    }
  }
  return { mudancas, naoReconhecidas, naoRecebidas };
}

export function normalizarRotasPatch(rotas) {
  if (!Array.isArray(rotas) || ![...rotas].every(rotaPatchValida)
    || new Set(rotas.map(chaveRotaPatch)).size !== rotas.length) throw new TypeError("patch_invalido");
  return rotas.map(({ tipo, destino, origem }) => ({ tipo, destino, origem }))
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.destino - b.destino);
}
