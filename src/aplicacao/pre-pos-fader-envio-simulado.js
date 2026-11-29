import { criarIntencaoPrePosFader } from '../dominio/mesa/envio.js';

const texto = valor => typeof valor === 'string' && valor.trim() !== '';

/** Coordena somente fixtures; não autentica e não executa operações na mesa física. */
export async function executarPrePosFaderEnvioSimulado({ ator, alvo, modo, sinal, acesso, mesa } = {}) {
  let destino;
  try {
    if (!texto(ator) || !alvo || typeof alvo !== 'object' || Array.isArray(alvo)
        || !['PRE', 'POST'].includes(modo)) return { estado: 'invalido' };
    destino = {};
    for (const campo of ['mesa', 'canal', 'saida']) {
      const descriptor = Object.getOwnPropertyDescriptor(alvo, campo);
      if (!descriptor || !Object.hasOwn(descriptor, 'value') || !texto(descriptor.value)) return { estado: 'invalido' };
      destino[campo] = descriptor.value;
    }
  } catch { return { estado: 'invalido' }; }
  const cancelado = () => { try { return sinal?.aborted === true; } catch { return true; } };
  const concedido = async () => {
    try { return await acesso.permite({ ator, operacao: 'pre_pos_fader_envio', alvo: { ...destino } }) === true; }
    catch { return false; }
  };
  if (cancelado()) return { estado: 'cancelado' };
  if (!await concedido()) return { estado: 'negado' };
  if (cancelado()) return { estado: 'cancelado' };
  let observacao;
  try {
    const resultado = await mesa.observar({ ...destino });
    if (!resultado || typeof resultado !== 'object' || resultado.suportado !== true
        || !texto(resultado.revisao) || !Array.isArray(resultado.modosPermitidos)) return { estado: 'indisponivel' };
    observacao = { suportado: true, revisao: resultado.revisao, modosPermitidos: [...resultado.modosPermitidos] };
  } catch { return { estado: 'indisponivel' }; }
  let intencao;
  try { intencao = criarIntencaoPrePosFader(destino, modo, observacao); }
  catch { return { estado: 'invalido' }; }
  if (cancelado()) return { estado: 'cancelado' };
  if (!await concedido()) return { estado: 'negado' };
  if (cancelado()) return { estado: 'cancelado' };
  try {
    const resultado = await mesa.aplicarModo({ alvo: { ...intencao.alvo }, modo: intencao.modo, revisao: observacao.revisao });
    if (resultado === 'aplicado_simulado') return { estado: 'aplicado_simulado' };
    if (resultado === 'conflito') return { estado: 'conflito' };
    return { estado: 'resultado_desconhecido' };
  } catch { return { estado: 'resultado_desconhecido' }; }
}
