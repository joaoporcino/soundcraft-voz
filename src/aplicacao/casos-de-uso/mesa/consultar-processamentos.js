/** Lê os processamentos de um canal de entrada pela porta, revalidando o acesso antes de devolver. */
export async function consultarProcessamentos({ alvo, sinal } = {}, { permite, mesa }) {
  if (![alvo?.mesa, alvo?.canal].every((valor) => typeof valor === 'string' && valor.trim() !== '')) {
    return { estado: 'invalido' };
  }
  const destino = { mesa: alvo.mesa, canal: alvo.canal };
  async function recusa() {
    if (sinal?.aborted) return 'cancelado';
    try {
      return await permite({ ...destino }) === true ? null : 'negado';
    } catch {
      return 'negado';
    }
  }

  const antes = await recusa();
  if (antes) return { estado: antes };
  let retrato;
  try {
    retrato = await mesa.observar({ ...destino });
  } catch {
    return { estado: 'indisponivel', motivo: 'leitura_falhou' };
  }
  if (retrato?.estado !== 'observado') return { estado: 'indisponivel', motivo: retrato?.motivo ?? 'leitura_falhou' };
  const depois = await recusa();
  if (depois) return { estado: depois };
  return {
    estado: 'consultado',
    canal: destino.canal,
    vinculo: retrato.vinculo,
    canais: retrato.canais,
    processamentos: retrato.processamentos[destino.canal] ?? {},
    limites: retrato.limites,
  };
}
