function texto(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

function chave(alvo) {
  if (alvo === null || typeof alvo !== 'object' || Array.isArray(alvo)
    || !texto(alvo.mesa) || !texto(alvo.canal) || !texto(alvo.saida)) throw new TypeError('alvo inválido');
  return JSON.stringify([alvo.mesa, alvo.canal, alvo.saida]);
}

/** Mesa em memória com mute e nível absoluto por alvo (envio ou canal principal); só para testes e simulação. */
export function criarMesaOperacoesSimulada(itens) {
  if (!Array.isArray(itens)) throw new TypeError('itens inválidos');
  const estados = new Map();
  for (const item of itens) {
    const { alvo, mute, nivel, capacidade, topologia } = item ?? {};
    if (typeof mute !== 'boolean' || !Number.isFinite(nivel?.valor) || !texto(nivel?.unidade)
      || !texto(capacidade?.unidade) || !Number.isFinite(capacidade?.minimo) || !Number.isFinite(capacidade?.maximo)
      || capacidade.minimo > capacidade.maximo || nivel.unidade !== capacidade.unidade
      || nivel.valor < capacidade.minimo || nivel.valor > capacidade.maximo) throw new TypeError('item inválido');
    const id = chave(alvo);
    if (estados.has(id)) throw new TypeError('item duplicado');
    estados.set(id, {
      mute, nivel: { ...nivel }, capacidade: { ...capacidade }, suportado: capacidade.suportado !== false, revisao: 1,
      topologia: { estado: 'resolvida', vinculo_estereo: false, modo_matriz: false, ...topologia },
    });
  }
  const localizar = (alvo) => {
    const estado = estados.get(chave(alvo));
    if (!estado) throw new RangeError('alvo não encontrado');
    return estado;
  };
  return {
    async observar(alvo) {
      const e = localizar(alvo);
      return {
        suportado: e.suportado, revisao: String(e.revisao),
        unidade: e.capacidade.unidade, minimo: e.capacidade.minimo, maximo: e.capacidade.maximo,
        topologia: { ...e.topologia }, nivel: e.nivel.valor, mute: e.mute,
      };
    },
    async aplicarMute({ alvo, mute, revisao }) {
      const e = localizar(alvo);
      if (typeof mute !== 'boolean' || !texto(revisao)) throw new TypeError('pedido inválido');
      if (revisao !== String(e.revisao)) return 'conflito';
      e.mute = mute;
      e.revisao += 1;
      return 'aplicado_simulado';
    },
    async aplicarNivel({ alvo, nivel, revisao }) {
      const e = localizar(alvo);
      if (!Number.isFinite(nivel?.valor) || nivel.unidade !== e.capacidade.unidade
        || nivel.valor < e.capacidade.minimo || nivel.valor > e.capacidade.maximo || !texto(revisao)) {
        throw new RangeError('nível inválido');
      }
      if (revisao !== String(e.revisao)) return 'conflito';
      e.nivel = { valor: nivel.valor, unidade: nivel.unidade };
      e.revisao += 1;
      return 'aplicado_simulado';
    },
    alterarTopologiaParaTeste(alvo, parcial) {
      Object.assign(localizar(alvo).topologia, parcial);
    },
    consultarParaTeste(alvo) {
      const e = localizar(alvo);
      return { mute: e.mute, nivel: { ...e.nivel }, revisao: String(e.revisao) };
    },
  };
}
