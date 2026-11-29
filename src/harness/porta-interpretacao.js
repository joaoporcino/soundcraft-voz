function jsonSeguro(valor, vistos = new Set()) {
  if (valor === null || typeof valor === 'string' || typeof valor === 'boolean') return true;
  if (typeof valor === 'number') return Number.isFinite(valor);
  if (typeof valor !== 'object' || vistos.has(valor)) return false;
  const proto = Object.getPrototypeOf(valor);
  if (!Array.isArray(valor) && proto !== Object.prototype && proto !== null) return false;
  vistos.add(valor);
  try {
    const chaves = Reflect.ownKeys(valor);
    if (Array.isArray(valor)) {
      if (chaves.length !== valor.length + 1) return false;
      for (let i = 0; i < valor.length; i++) {
        const d = Object.getOwnPropertyDescriptor(valor, String(i));
        if (!d || !Object.hasOwn(d, 'value') || !jsonSeguro(d.value, vistos)) return false;
      }
      return true;
    }
    return chaves.every(chave => {
      if (typeof chave !== 'string') return false;
      const d = Object.getOwnPropertyDescriptor(valor, chave);
      return d && d.enumerable && Object.hasOwn(d, 'value') && jsonSeguro(d.value, vistos);
    });
  } finally { vistos.delete(valor); }
}

function texto(v) { return typeof v === 'string' && v.trim().length > 0; }
function copiarJson(v) { if (!jsonSeguro(v)) throw new TypeError('valor não é JSON seguro'); return JSON.parse(JSON.stringify(v)); }
function dadosProprios(obj, chave) {
  const d = Object.getOwnPropertyDescriptor(obj, chave);
  if (!d || !Object.hasOwn(d, 'value')) throw new TypeError('campo inválido');
  return d.value;
}

/** Coordenação local de adapters injetados; não constrói projeção nem autoriza efeitos. */
export function criarPortaInterpretacao({ provedores, verificarVigencia, validarResultado, limiteBytes, prazoMs } = {}) {
  if (!provedores || typeof provedores !== 'object' || Array.isArray(provedores)
      || typeof verificarVigencia !== 'function' || typeof validarResultado !== 'function'
      || !Number.isSafeInteger(limiteBytes) || limiteBytes < 1 || !Number.isSafeInteger(prazoMs) || prazoMs < 1 || prazoMs > 2147483647) {
    throw new TypeError('configuração da porta inválida');
  }
  const registro = new Map();
  for (const nome of Reflect.ownKeys(provedores)) {
    if (!texto(nome) || typeof dadosProprios(provedores, nome) !== 'function') throw new TypeError('provedor inválido');
    registro.set(nome, dadosProprios(provedores, nome));
  }

  return Object.freeze({
    async interpretar(entrada) {
      let selecao, consentimentoId, projecao, signal;
      try {
        if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)
            || Reflect.ownKeys(entrada).some(k => !['selecao', 'consentimentoId', 'projecao', 'signal'].includes(k))) return { estado: 'entrada_invalida' };
        selecao = copiarJson(dadosProprios(entrada, 'selecao'));
        consentimentoId = dadosProprios(entrada, 'consentimentoId');
        projecao = copiarJson(dadosProprios(entrada, 'projecao'));
        signal = Object.hasOwn(entrada, 'signal') ? dadosProprios(entrada, 'signal') : undefined;
        if (!selecao || Array.isArray(selecao) || Object.keys(selecao).sort().join(',') !== 'id,revisao'
            || !texto(selecao.id) || !texto(selecao.revisao) || !texto(consentimentoId)
            || !projecao || typeof projecao !== 'object' || Array.isArray(projecao)
            || (signal !== undefined && (!signal || typeof signal.aborted !== 'boolean'
              || typeof signal.addEventListener !== 'function' || typeof signal.removeEventListener !== 'function'))) return { estado: 'entrada_invalida' };
      } catch { return { estado: 'entrada_invalida' }; }
      if (Buffer.byteLength(JSON.stringify(projecao), 'utf8') > limiteBytes) return { estado: 'limite' };
      const provedor = registro.get(selecao.id);
      if (!provedor) return { estado: 'provedor_indisponivel' };
      try { if (signal?.aborted) return { estado: 'cancelado' }; }
      catch { return { estado: 'entrada_invalida' }; }

      const controller = new AbortController();
      let timer, abortar, resolverControle;
      const controle = new Promise(resolve => { resolverControle = resolve; });
      try {
        abortar = () => { controller.abort(); resolverControle({ estado: 'cancelado' }); };
        signal?.addEventListener('abort', abortar, { once: true });
        if (signal?.aborted) abortar();
        timer = setTimeout(() => { controller.abort(); resolverControle({ estado: 'timeout' }); }, prazoMs);
      } catch {
        controller.abort();
        try { signal?.removeEventListener('abort', abortar); } catch { /* melhor esforço */ }
        return { estado: 'entrada_invalida' };
      }
      const vigente = async () => await verificarVigencia({ selecao: { ...selecao }, consentimentoId }) === true;
      const trabalho = (async () => {
        try {
          if (signal?.aborted || controller.signal.aborted) return { estado: 'cancelado' };
          if (!await vigente()) return { estado: 'recusado' };
          if (controller.signal.aborted) return { estado: 'cancelado' };
          const resposta = copiarJson(await provedor(copiarJson(projecao), { signal: controller.signal }));
          if (controller.signal.aborted) return { estado: 'cancelado' };
          if (!await vigente()) return { estado: 'contexto_obsoleto' };
          if (controller.signal.aborted) return { estado: 'cancelado' };
          if (await validarResultado(copiarJson(projecao), copiarJson(resposta)) !== true) return { estado: 'resposta_invalida' };
          if (controller.signal.aborted) return { estado: 'cancelado' };
          if (!await vigente()) return { estado: 'contexto_obsoleto' };
          if (controller.signal.aborted) return { estado: 'cancelado' };
          return { estado: 'interpretado', resposta };
        } catch { return { estado: 'falha' }; }
      })();
      try { return await Promise.race([trabalho, controle]); }
      catch { controller.abort(); return { estado: 'falha' }; }
      finally { clearTimeout(timer); try { signal?.removeEventListener('abort', abortar); } catch { /* melhor esforço */ } }
    },
  });
}
