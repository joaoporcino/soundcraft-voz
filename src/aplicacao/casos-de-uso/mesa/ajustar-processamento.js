import {
  motivoForaDoLimite, motivoPedidoInvalido, valorRestauravel,
} from '../../../dominio/mesa/processamento-canal.js';

/**
 * Valores que desfazem o ajuste. Só existem quando todo campo pedido tinha o mesmo valor nos lados
 * afetados e esse valor pode ser pedido de volta.
 */
function valoresAnteriores(retrato, processamento, campos) {
  const anteriores = {};
  for (const campo of campos) {
    const lidos = retrato.canais.map((canal) => retrato.processamentos[canal][processamento][campo]);
    const valor = valorRestauravel(lidos[0], retrato.limites[processamento][campo]);
    if (valor === undefined || lidos.some((lido) => lido !== lidos[0])) return undefined;
    anteriores[campo] = valor;
  }
  return anteriores;
}

/**
 * Ajusta campos de um processamento de um canal de entrada: lê, confere o limite do adapter, autoriza
 * todos os canais que a escrita alcança e só então aplica pela porta, que confirma pela leitura.
 */
export async function ajustarProcessamento(
  { alvo, processamento, valores, revisaoEsperada, sinal } = {},
  { permite, mesa },
) {
  if (![alvo?.mesa, alvo?.canal].every((valor) => typeof valor === 'string' && valor.trim() !== '')) {
    return { estado: 'invalido' };
  }
  const malformado = motivoPedidoInvalido(processamento, valores);
  if (malformado) return { estado: 'invalido', motivo: malformado };
  const destino = { mesa: alvo.mesa, canal: alvo.canal };
  const pedido = { ...valores };
  const campos = Object.keys(pedido);
  async function recusa(canais) {
    for (const canal of canais) {
      if (sinal?.aborted) return 'cancelado';
      try {
        if (await permite({ mesa: destino.mesa, canal }) !== true) return 'negado';
      } catch {
        return 'negado';
      }
    }
    return sinal?.aborted ? 'cancelado' : null;
  }

  const antesDaLeitura = await recusa([destino.canal]);
  if (antesDaLeitura) return { estado: antesDaLeitura };
  let retrato;
  try {
    retrato = await mesa.observar({ ...destino });
  } catch {
    return { estado: 'indisponivel', motivo: 'leitura_falhou' };
  }
  if (retrato?.estado !== 'observado') return { estado: 'indisponivel', motivo: retrato?.motivo ?? 'leitura_falhou' };
  if (!['sem_vinculo', 'vinculado'].includes(retrato.vinculo) || !retrato.canais?.includes(destino.canal)) {
    return { estado: 'escopo_negado', motivo: 'vinculo_desconhecido' };
  }

  for (const campo of campos) {
    const limite = retrato.limites?.[processamento]?.[campo];
    if (!limite) return { estado: 'invalido', motivo: 'campo_sem_mapeamento', campo };
    const motivo = motivoForaDoLimite(pedido[campo], limite);
    if (motivo) return { estado: 'invalido', motivo, campo };
  }
  for (const canal of retrato.canais) {
    for (const campo of campos) {
      if (retrato.processamentos?.[canal]?.[processamento]?.[campo] === undefined) {
        return { estado: 'indisponivel', motivo: 'valor_atual_desconhecido' };
      }
    }
  }
  const revisao = retrato.revisoes?.[processamento];
  if (typeof revisao !== 'string' || !revisao) return { estado: 'indisponivel', motivo: 'revisao_desconhecida' };
  if (revisaoEsperada !== undefined && revisao !== revisaoEsperada) return { estado: 'conflito' };

  // Revalidação imediatamente antes do efeito, em todos os lados que a escrita alcança.
  const antesDoEfeito = await recusa(retrato.canais);
  if (antesDoEfeito) return { estado: antesDoEfeito };
  const anteriores = valoresAnteriores(retrato, processamento, campos);
  let efeito;
  try {
    efeito = await mesa.aplicar({
      alvo: { ...destino }, canais: [...retrato.canais], processamento, valores: { ...pedido }, revisao,
    });
  } catch {
    return { estado: 'resultado_desconhecido' };
  }
  const par = retrato.canais.length > 1 ? { canais: [...retrato.canais] } : {};
  if (efeito?.estado === 'aplicado_simulado') {
    return {
      estado: efeito.estado, ...par,
      ...(anteriores && efeito.revisao ? { desfazer: { valores: anteriores, revisao: efeito.revisao } } : {}),
    };
  }
  if (efeito?.estado === 'recusado') return { estado: 'indisponivel', motivo: efeito.motivo };
  if (['sem_alteracao', 'conflito'].includes(efeito?.estado)) return { estado: efeito.estado, ...par };
  return { estado: 'resultado_desconhecido', ...par };
}
