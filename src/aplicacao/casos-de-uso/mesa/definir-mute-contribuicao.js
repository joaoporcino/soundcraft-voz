import { criarIntencaoMute } from '../../../dominio/mesa/envio.js';

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

export function normalizarMuteContribuicao(alvo, mute) {
  try {
    if (!alvo || typeof alvo !== 'object' || Array.isArray(alvo) || typeof mute !== 'boolean') return null;
    const destino = { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida };
    return Object.values(destino).every(texto) ? { alvo: destino, mute } : null;
  } catch {
    return null;
  }
}

export async function prepararMuteContribuicao({ alvo, mute }, observar) {
  try {
    const { estado, suportado, revisao } = await observar({ ...alvo }) ?? {};
    if (estado !== undefined || suportado !== true || !texto(revisao)) {
      return { estado: 'indisponivel' };
    }
    const intencao = criarIntencaoMute(alvo, mute, { suportado });
    return {
      estado: 'preparado',
      pedido: { alvo: intencao.alvo, mute: intencao.mute, revisao },
    };
  } catch {
    return { estado: 'indisponivel' };
  }
}

export async function aplicarMuteContribuicao(pedido, aplicarMute) {
  try {
    const estado = await aplicarMute(pedido);
    if (estado === 'aplicado_simulado' || estado === 'conflito') return { estado };
    return { estado: 'resultado_desconhecido' };
  } catch {
    return { estado: 'resultado_desconhecido' };
  }
}

export async function definirMuteContribuicoes({ mesa, canal, saidas, mute }, executarDestino) {
  const destinos = Array.isArray(saidas) ? [...saidas] : [];
  if (!texto(mesa) || !texto(canal) || typeof mute !== 'boolean' || !destinos.length
    || !destinos.every(texto) || new Set(destinos).size !== destinos.length) {
    return { estado: 'invalido', resultados: [] };
  }

  const resultados = [];
  for (const saida of destinos) {
    const resultado = await executarDestino({ mesa, canal, saida }, mute);
    resultados.push({ saida, ...resultado });
    if (resultado.estado !== 'aplicado_simulado') return { estado: resultado.estado, resultados };
  }
  return { estado: 'aplicado_simulado', resultados };
}
