function texto(valor) {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function chave(alvo) {
  if (!alvo || typeof alvo !== 'object' || Array.isArray(alvo)
      || !texto(alvo.mesa) || !texto(alvo.canal) || !texto(alvo.saida)) {
    throw new TypeError('alvo inválido');
  }
  return JSON.stringify([alvo.mesa, alvo.canal, alvo.saida]);
}

// Simulador local para o contrato restrito de mute; não é adapter físico.
export function criarMesaSimulada(envios) {
  if (!Array.isArray(envios)) throw new TypeError('envios inválidos');
  const estados = new Map();
  for (const envio of envios) {
    if (!envio || typeof envio !== 'object' || typeof envio.mute !== 'boolean'
        || typeof envio.suportado !== 'boolean') throw new TypeError('envio inválido');
    const id = chave(envio.alvo);
    if (estados.has(id)) throw new TypeError('envio duplicado');
    estados.set(id, { mute: envio.mute, suportado: envio.suportado, revisao: 1 });
  }
  const localizar = (alvo) => {
    const estado = estados.get(chave(alvo));
    if (!estado) throw new RangeError('envio não encontrado');
    return estado;
  };
  return {
    async observar(alvo) {
      const estado = localizar(alvo);
      return { suportado: estado.suportado, revisao: String(estado.revisao) };
    },
    async aplicarMute({ alvo, mute, revisao }) {
      const estado = localizar(alvo);
      if (typeof mute !== 'boolean' || typeof revisao !== 'string' || !revisao.trim()) throw new TypeError('pedido inválido');
      if (!estado.suportado) throw new RangeError('mute não suportado');
      if (revisao !== String(estado.revisao)) return 'conflito';
      estado.mute = mute;
      estado.revisao += 1;
      return 'aplicado_simulado';
    },
    consultarParaTeste(alvo) {
      const estado = localizar(alvo);
      return { mute: estado.mute, suportado: estado.suportado, revisao: String(estado.revisao) };
    },
  };
}
