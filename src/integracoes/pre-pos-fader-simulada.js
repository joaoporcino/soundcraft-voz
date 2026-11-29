function texto(v) { return typeof v === 'string' && v.trim() !== ''; }
function alvoValido(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !texto(a.mesa) || !texto(a.canal) || !texto(a.saida)) throw new TypeError('alvo inválido');
  return { mesa: a.mesa, canal: a.canal, saida: a.saida };
}
function chave(a) { return JSON.stringify([a.mesa, a.canal, a.saida]); }
function validarCapacidade(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.suportado !== 'boolean' || !Array.isArray(c.modosPermitidos)
    || c.modosPermitidos.some((m) => !['PRE', 'POST'].includes(m)) || new Set(c.modosPermitidos).size !== c.modosPermitidos.length) throw new TypeError('capacidade de fixture inválida');
  return { suportado: c.suportado, modosPermitidos: [...c.modosPermitidos] };
}

/** Fixture isolada em memória; não representa controle de uma mesa real. */
export function criarPrePosFaderSimulado(envios) {
  if (!Array.isArray(envios)) throw new TypeError('envios inválidos');
  const estados = new Map();
  for (const envio of envios) {
    if (!envio || typeof envio !== 'object' || Array.isArray(envio)) throw new TypeError('envio inválido');
    const alvo = alvoValido(envio.alvo);
    const capacidade = validarCapacidade(envio.capacidade);
    if (!['PRE', 'POST'].includes(envio.modo) || !capacidade.modosPermitidos.includes(envio.modo)) throw new RangeError('modo inicial incompatível com a capacidade');
    const id = chave(alvo);
    if (estados.has(id)) throw new TypeError('envio duplicado');
    estados.set(id, { alvo, capacidade, modo: envio.modo, revisao: 1 });
  }
  const localizar = (a) => { const s = estados.get(chave(alvoValido(a))); if (!s) throw new RangeError('envio não encontrado'); return s; };
  return {
    async observar(a) { const s = localizar(a); return { ...s.capacidade, modosPermitidos: [...s.capacidade.modosPermitidos], revisao: String(s.revisao) }; },
    async aplicarModo({ alvo, modo, revisao }) {
      const s = localizar(alvo);
      if (typeof revisao !== 'string' || !texto(revisao)) throw new TypeError('revisão inválida');
      if (!['PRE', 'POST'].includes(modo)) throw new TypeError('modo inválido');
      if (!s.capacidade.suportado || !s.capacidade.modosPermitidos.includes(modo)) throw new RangeError('modo não suportado na fixture');
      if (revisao !== String(s.revisao)) return 'conflito';
      s.modo = modo; s.revisao += 1;
      return 'aplicado_simulado';
    },
    consultarParaTeste(a) { const s = localizar(a); return { alvo: { ...s.alvo }, modo: s.modo, capacidade: { ...s.capacidade, modosPermitidos: [...s.capacidade.modosPermitidos] }, revisao: String(s.revisao) }; },
  };
}
