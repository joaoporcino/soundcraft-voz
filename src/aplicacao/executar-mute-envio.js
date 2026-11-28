import { criarIntencaoMute } from '../dominio/mesa/envio.js';

// Experimento isolado: dependências fornecidas por testes, não uma API pública.
export async function executarMuteEnvio({ ator, alvo, mute, sinal, acesso, mesa }) {
  let destino;
  try {
    if (typeof ator !== 'string' || !ator.trim()) return { estado: 'invalido' };
    if (!alvo || typeof alvo !== 'object' || Array.isArray(alvo)
      || !['mesa', 'canal', 'saida'].every((campo) => typeof alvo[campo] === 'string' && alvo[campo].trim())
      || typeof mute !== 'boolean') return { estado: 'invalido' };
    destino = { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida };
  } catch {
    return { estado: 'invalido' };
  }

  const cancelado = () => {
    try { return sinal?.aborted === true; } catch { return true; }
  };
  const concedido = async () => {
    try {
      return await acesso.permite({ ator, operacao: 'mute_envio', alvo: { ...destino } }) === true;
    } catch {
      return false;
    }
  };
  if (cancelado()) return { estado: 'cancelado' };
  if (!await concedido()) return { estado: 'negado' };
  if (cancelado()) return { estado: 'cancelado' };

  let retrato;
  try {
    retrato = await mesa.observar({ ...destino });
    if (!retrato || retrato.suportado !== true || typeof retrato.revisao !== 'string' || !retrato.revisao.trim()) {
      return { estado: 'indisponivel' };
    }
    retrato = { suportado: true, revisao: retrato.revisao };
  } catch {
    return { estado: 'indisponivel' };
  }
  const intencao = criarIntencaoMute(destino, mute, retrato);
  if (cancelado()) return { estado: 'cancelado' };
  if (!await concedido()) return { estado: 'negado' };
  if (cancelado()) return { estado: 'cancelado' };
  try {
    const resultado = await mesa.aplicarMute({ alvo: { ...intencao.alvo }, mute: intencao.mute, revisao: retrato.revisao });
    if (resultado === 'aplicado_simulado') return { estado: 'aplicado_simulado' };
    if (resultado === 'conflito') return { estado: 'conflito' };
    return { estado: 'resultado_desconhecido' };
  } catch {
    return { estado: 'resultado_desconhecido' };
  }
}
