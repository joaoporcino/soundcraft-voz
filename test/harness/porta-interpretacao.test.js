import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPortaInterpretacao } from '../../src/harness/porta-interpretacao.js';

function cenario({ provedor, vigencia, validar, prazoMs = 1000, limiteBytes = 10000 } = {}) {
  let chamadas = 0, verificacoes = 0;
  const porta = criarPortaInterpretacao({
    provedores: { primeiro: async (...args) => { chamadas++; return provedor ? provedor(...args) : { tipo: 'proposta' }; } },
    verificarVigencia: async contexto => { verificacoes++; return vigencia ? vigencia(contexto, verificacoes) : true; },
    validarResultado: validar ?? (() => true), limiteBytes, prazoMs,
  });
  return { porta, chamadas: () => chamadas, verificacoes: () => verificacoes,
    pedido: { selecao: { id: 'primeiro', revisao: 'r1' }, consentimentoId: 'consentimento', projecao: { texto: 'pedido', catalogo: ['op'] } } };
}

test('seleção explícita, cópias isoladas, verificações de vigência e validação do resultado', async () => {
  const c = cenario({ provedor: p => { p.catalogo.push('alterado'); return { tipo: 'proposta', acoes: ['x'] }; },
    validar: (p, r) => p.catalogo.length === 1 && r.acoes[0] === 'x' });
  const resultado = await c.porta.interpretar(c.pedido);
  assert.equal(resultado.estado, 'interpretado');
  assert.deepEqual(c.pedido.projecao.catalogo, ['op']);
  assert.equal(c.chamadas(), 1);
  assert.equal(c.verificacoes(), 3);
});

test('negação, seleção desconhecida e limite não chamam provider nem fallback', async () => {
  const c = cenario({ vigencia: () => false });
  assert.equal((await c.porta.interpretar(c.pedido)).estado, 'recusado');
  assert.equal((await c.porta.interpretar({ ...c.pedido, selecao: { id: 'outro', revisao: 'r' } })).estado, 'provedor_indisponivel');
  const limitado = cenario({ limiteBytes: 2 });
  assert.equal((await limitado.porta.interpretar(limitado.pedido)).estado, 'limite');
  assert.equal(c.chamadas(), 0);
  assert.equal(limitado.chamadas(), 0);
});

test('revogação ou mudança de seleção durante espera descarta resposta', async () => {
  const c = cenario({ vigencia: (_, vez) => vez === 1 });
  assert.deepEqual(await c.porta.interpretar(c.pedido), { estado: 'contexto_obsoleto' });
  assert.equal(c.chamadas(), 1);
});

test('revogação durante validação assíncrona descarta resultado', async () => {
  let finalizarValidacao, iniciouValidacao;
  const iniciada = new Promise(resolve => { iniciouValidacao = resolve; });
  let vigente = true;
  const c = cenario({ vigencia: () => vigente, validar: () => {
    iniciouValidacao();
    return new Promise(resolve => { finalizarValidacao = resolve; });
  } });
  const pendente = c.porta.interpretar(c.pedido);
  await iniciada;
  vigente = false;
  finalizarValidacao(true);
  assert.deepEqual(await pendente, { estado: 'contexto_obsoleto' });
});

test('timeout e cancelamento encerram espera mesmo com provider que não coopera', async () => {
  let signalProvider;
  const c = cenario({ prazoMs: 10, provedor: (_, opcoes) => { signalProvider = opcoes.signal; return new Promise(() => {}); } });
  assert.equal((await c.porta.interpretar(c.pedido)).estado, 'timeout');
  assert.equal(signalProvider.aborted, true);
  const controller = new AbortController();
  const outro = cenario({ provedor: () => new Promise(() => {}) });
  const pendente = outro.porta.interpretar({ ...outro.pedido, signal: controller.signal });
  controller.abort();
  assert.equal((await pendente).estado, 'cancelado');
});

test('descarta resposta tardia após cancelamento e rejeita erro ou resposta inválida', async () => {
  let resolver;
  const controller = new AbortController();
  const c = cenario({ provedor: () => new Promise(r => { resolver = r; }) });
  const pendente = c.porta.interpretar({ ...c.pedido, signal: controller.signal });
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  assert.equal((await pendente).estado, 'cancelado');
  resolver({ tipo: 'proposta' });
  const invalido = cenario({ validar: () => false });
  assert.equal((await invalido.porta.interpretar(invalido.pedido)).estado, 'resposta_invalida');
  const falha = cenario({ provedor: () => { throw new Error('segredo'); } });
  assert.deepEqual(await falha.porta.interpretar(falha.pedido), { estado: 'falha' });
});

test('recusa getters, ciclos e seleção malformada antes de chamar dependências', async () => {
  const c = cenario();
  let leituras = 0;
  const projecao = { get segredo() { leituras++; return 'x'; } };
  assert.equal((await c.porta.interpretar({ ...c.pedido, projecao })).estado, 'entrada_invalida');
  const ciclo = {}; ciclo.eu = ciclo;
  assert.equal((await c.porta.interpretar({ ...c.pedido, projecao: ciclo })).estado, 'entrada_invalida');
  assert.equal((await c.porta.interpretar({ ...c.pedido, selecao: { id: 'primeiro' } })).estado, 'entrada_invalida');
  assert.equal(leituras, 0);
  assert.equal(c.chamadas(), 0);
  assert.equal(c.verificacoes(), 0);
});

test('sinal que falha ao registrar cancelamento não permite chamada ao provider', async () => {
  const c = cenario();
  const signal = { aborted: false, addEventListener() { throw new Error('falha'); }, removeEventListener() {} };
  assert.equal((await c.porta.interpretar({ ...c.pedido, signal })).estado, 'entrada_invalida');
  assert.equal(c.chamadas(), 0);
  assert.equal(c.verificacoes(), 0);
});
