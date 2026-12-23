import { projetarContextoParaEnvio } from './retrato-evento.js';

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

export function texto(v) { return typeof v === 'string' && v.trim().length > 0; }
export function copiarJson(v) { if (!jsonSeguro(v)) throw new TypeError('valor não é JSON seguro'); return JSON.parse(JSON.stringify(v)); }
export function dadosProprios(obj, chave) {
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

const CAMPOS_PEDIDO = ['selecao', 'consentimentoId', 'pedidoId', 'texto', 'retrato', 'signal'];
const RECUSA_REVALIDACAO = { conflito: 'contexto_obsoleto', negado: 'negado', entrada_invalida: 'entrada_invalida' };

async function ateOSinal(trabalho, signal) {
  let abortar;
  const interrompido = new Promise((_, rejeitar) => {
    abortar = () => rejeitar(new Error('interrompido'));
    if (signal.aborted) abortar();
    else signal.addEventListener('abort', abortar, { once: true });
  });
  try { return await Promise.race([interrompido, trabalho()]); }
  finally { signal.removeEventListener('abort', abortar); }
}

export function lerMedicao(saida) {
  const proprio = (objeto, chave) => objeto && typeof objeto === 'object'
    ? Object.getOwnPropertyDescriptor(objeto, chave)?.value : undefined;
  const medicao = proprio(saida, 'medicao');
  const modelo = proprio(medicao, 'modelo');
  const tokens = chave => {
    const quantidade = proprio(medicao, chave);
    return Number.isSafeInteger(quantidade) && quantidade >= 0 ? quantidade : null;
  };
  const valor = proprio(proprio(medicao, 'custo'), 'valor');
  const moeda = proprio(proprio(medicao, 'custo'), 'moeda');
  return {
    modelo: texto(modelo) ? modelo : null,
    tokens_entrada: tokens('tokens_entrada'),
    tokens_saida: tokens('tokens_saida'),
    custo: Number.isFinite(valor) && valor >= 0 && texto(moeda) ? { valor, moeda } : null,
  };
}

export function registroDeUso({ pedidoId, retratoId, selecao, chamada, final, agora }) {
  return {
    versao: 'harness.v1', pedido_id: pedidoId, retrato_id: retratoId,
    provedor: selecao.id, revisao_selecao: selecao.revisao,
    iniciado_em: new Date(chamada.inicio).toISOString(), duracao_ms: agora() - chamada.inicio,
    bytes_enviados: chamada.bytes, desfecho: final.estado, ...chamada.medicao,
  };
}

/** Prazo próprio: o da interpretação pode já ter vencido e o registro continua devido. */
export async function gravarUso(registrarUso, uso, prazoMs) {
  const prazo = new AbortController();
  const timer = setTimeout(() => prazo.abort(), prazoMs);
  try { await ateOSinal(async () => registrarUso(copiarJson(uso)), prazo.signal); return true; }
  catch { return false; }
  finally { clearTimeout(timer); }
}

/**
 * Porta sobre o retrato do harness: só o texto do pedido e a projeção autorizada chegam ao provedor,
 * e cada chamada iniciada produz um registro de uso. Não fixa preço nem teto de gasto.
 */
export function criarPortaInterpretacaoContexto({
  provedores, autorizarEnvio, revalidarRetrato, validarResultado, registrarUso, limiteBytes, prazoMs, agora = Date.now,
} = {}) {
  // Reaproveita a conferência de configuração da fronteira comum.
  criarPortaInterpretacao({ provedores, verificarVigencia: () => false, validarResultado, limiteBytes, prazoMs });
  if ([autorizarEnvio, revalidarRetrato, registrarUso, agora].some(f => typeof f !== 'function')) {
    throw new TypeError('configuração da porta inválida');
  }
  const registro = new Map(Reflect.ownKeys(provedores).map(nome => [nome, dadosProprios(provedores, nome)]));

  return Object.freeze({
    async interpretar(entrada) {
      let selecao, consentimentoId, pedidoId, mensagem, retrato, signal;
      try {
        if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)
            || Reflect.ownKeys(entrada).some(k => !CAMPOS_PEDIDO.includes(k))) return { estado: 'entrada_invalida' };
        selecao = copiarJson(dadosProprios(entrada, 'selecao'));
        consentimentoId = dadosProprios(entrada, 'consentimentoId');
        pedidoId = dadosProprios(entrada, 'pedidoId');
        mensagem = dadosProprios(entrada, 'texto');
        const origem = dadosProprios(entrada, 'retrato');
        retrato = copiarJson({ contexto: dadosProprios(origem, 'contexto'), revisoes: dadosProprios(origem, 'revisoes') });
        signal = Object.hasOwn(entrada, 'signal') ? dadosProprios(entrada, 'signal') : undefined;
        if (!selecao || Array.isArray(selecao) || Object.keys(selecao).sort().join(',') !== 'id,revisao'
            || !texto(selecao.id) || !texto(selecao.revisao) || !texto(consentimentoId) || !texto(pedidoId)
            || !texto(mensagem) || (signal !== undefined && !(signal instanceof AbortSignal))) {
          return { estado: 'entrada_invalida' };
        }
      } catch { return { estado: 'entrada_invalida' }; }
      const provedor = registro.get(selecao.id);
      if (!provedor) return { estado: 'provedor_indisponivel' };
      if (signal?.aborted) return { estado: 'cancelado' };

      const prazo = new AbortController();
      const timer = setTimeout(() => prazo.abort(), prazoMs);
      const interrupcao = signal ? AbortSignal.any([signal, prazo.signal]) : prazo.signal;
      const interrompido = () => ({ estado: signal?.aborted ? 'cancelado' : 'timeout' });
      let recusa, chamada, final;
      try {
        const revalidar = async () => {
          try {
            const conferencia = await revalidarRetrato(copiarJson(retrato));
            recusa = conferencia?.valido === true ? undefined : RECUSA_REVALIDACAO[conferencia?.erro] ?? 'indisponivel';
          } catch { recusa = 'indisponivel'; }
          return recusa === undefined;
        };
        let projetado;
        try {
          projetado = await ateOSinal(async () => {
            if (!await revalidar()) return { valido: false, erro: recusa };
            if (interrupcao.aborted) return { valido: false };
            return projetarContextoParaEnvio({ contexto: retrato.contexto, pedidoId, autorizarEnvio });
          }, interrupcao);
        } catch { return interrupcao.aborted ? interrompido() : { estado: 'indisponivel' }; }
        if (interrupcao.aborted) return interrompido();
        if (!projetado.valido) return { estado: projetado.erro };

        const envio = { texto: mensagem, contexto: projetado.contexto };
        const { retrato_id: retratoId, escopo } = projetado.contexto;
        const porta = criarPortaInterpretacao({
          provedores: {
            async [selecao.id](projecao, opcoes) {
              chamada = { inicio: agora(), bytes: Buffer.byteLength(JSON.stringify(projecao), 'utf8'), medicao: lerMedicao() };
              const saida = await provedor(projecao, opcoes);
              chamada.medicao = lerMedicao(saida);
              return dadosProprios(saida, 'resposta');
            },
          },
          async verificarVigencia() {
            if (!await revalidar()) return false;
            let autorizado;
            try { autorizado = await autorizarEnvio({ pedidoId, retratoId, escopo }); }
            catch { recusa = 'indisponivel'; return false; }
            if (autorizado !== true) recusa = 'negado';
            return autorizado === true;
          },
          validarResultado, limiteBytes, prazoMs,
        });
        const resultado = await porta.interpretar({ selecao, consentimentoId, projecao: envio, signal: interrupcao });
        final = resultado.estado === 'cancelado' ? interrompido()
          : resultado.estado === 'recusado' ? { estado: recusa ?? 'indisponivel' } : resultado;
      } finally { clearTimeout(timer); }
      if (!chamada) return final;

      const uso = registroDeUso({ pedidoId, retratoId: retrato.contexto.retrato_id, selecao, chamada, final, agora });
      if (!await gravarUso(registrarUso, uso, prazoMs)) return { estado: 'falha_registro', uso };
      return { ...final, uso };
    },
  });
}
