// Passos comuns a todo ajuste confirmado na mesa: autoriza, lê, planeja, confere a revisão, autoriza de novo
// os alvos que a escrita alcança e aplica uma única vez.

export const textoNaoVazio = (valor) => typeof valor === 'string' && valor.trim() !== '';

/** `null` quando todos os alvos estão liberados; senão `cancelado` ou `negado`. Falha na ACL nega. */
export async function recusaDeAcesso(alvos, { permite, sinal }) {
  for (const alvo of alvos) {
    if (sinal?.aborted) return 'cancelado';
    try {
      if (await permite({ ...alvo }) !== true) return 'negado';
    } catch {
      return 'negado';
    }
  }
  return sinal?.aborted ? 'cancelado' : null;
}

/** Leitura pela porta: devolve `{ retrato }` ou o resultado `indisponivel`. */
export async function observarRetrato(observar) {
  let retrato;
  try {
    retrato = await observar();
  } catch {
    return { resultado: { estado: 'indisponivel', motivo: 'leitura_falhou' } };
  }
  if (retrato?.estado !== 'observado') {
    return { resultado: { estado: 'indisponivel', motivo: retrato?.motivo ?? 'leitura_falhou' } };
  }
  return { retrato };
}

/**
 * `planejar(retrato)` devolve `{ resultado }` para recusar, ou `{ alvos, revisao, pedido, anteriores, extras }`.
 * `aplicar(pedido)` confirma pela porta; sem confirmação o resultado é desconhecido e nada é reenviado.
 */
export async function executarAjusteConfirmado({
  alvoInicial, observar, planejar, aplicar, permite, sinal, revisaoEsperada,
}) {
  const antesDaLeitura = await recusaDeAcesso([alvoInicial], { permite, sinal });
  if (antesDaLeitura) return { estado: antesDaLeitura };
  const leitura = await observarRetrato(observar);
  if (leitura.resultado) return leitura.resultado;
  const plano = planejar(leitura.retrato);
  if (plano.resultado) return plano.resultado;
  const { alvos, revisao, pedido, anteriores, extras = {} } = plano;
  if (!textoNaoVazio(revisao)) return { estado: 'indisponivel', motivo: 'revisao_desconhecida' };
  if (revisaoEsperada !== undefined && revisao !== revisaoEsperada) return { estado: 'conflito' };

  // Revalidação imediatamente antes do efeito, em todos os alvos que a escrita alcança.
  const antesDoEfeito = await recusaDeAcesso(alvos, { permite, sinal });
  if (antesDoEfeito) return { estado: antesDoEfeito };
  let efeito;
  try {
    efeito = await aplicar(pedido);
  } catch {
    return { estado: 'resultado_desconhecido' };
  }
  if (efeito?.estado === 'aplicado_simulado') {
    return {
      estado: efeito.estado, ...extras,
      ...(anteriores && efeito.revisao ? { desfazer: { valores: anteriores, revisao: efeito.revisao } } : {}),
    };
  }
  if (efeito?.estado === 'recusado') return { estado: 'indisponivel', motivo: efeito.motivo };
  if (['sem_alteracao', 'conflito'].includes(efeito?.estado)) return { estado: efeito.estado, ...extras };
  return { estado: 'resultado_desconhecido', ...extras };
}
