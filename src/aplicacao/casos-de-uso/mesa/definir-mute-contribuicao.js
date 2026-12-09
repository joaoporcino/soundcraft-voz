import { criarIntencaoMute } from '../../../dominio/mesa/envio.js';

function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

export async function definirMuteContribuicao({ alvo, mute, mesa }) {
  let destino;
  try {
    if (!alvo || typeof alvo !== 'object' || Array.isArray(alvo) || typeof mute !== 'boolean') {
      return { estado: 'invalido' };
    }
    destino = { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida };
    if (!Object.values(destino).every(texto)) return { estado: 'invalido' };
  } catch {
    return { estado: 'invalido' };
  }

  let retrato;
  try {
    const observacao = await mesa.observar({ ...destino });
    if (['negado', 'cancelado'].includes(observacao?.estado)) return { estado: observacao.estado };
    if (observacao?.suportado !== true || !texto(observacao.revisao)) return { estado: 'indisponivel' };
    retrato = { suportado: true, revisao: observacao.revisao };
  } catch {
    return { estado: 'indisponivel' };
  }

  const intencao = criarIntencaoMute(destino, mute, retrato);
  try {
    const estado = await mesa.aplicarMute({ alvo: intencao.alvo, mute: intencao.mute, revisao: retrato.revisao });
    if (['aplicado_simulado', 'conflito', 'negado', 'cancelado'].includes(estado)) return { estado };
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
