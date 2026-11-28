import assert from 'node:assert/strict';
import test from 'node:test';
import { createJevMixedBatchClient } from '../src/jev-mixed-batch.js';
import { parseMixedBatch, projectMixedBatchForProvider } from '../src/mixed-batch-contract.js';
import { JEV_ENDPOINT } from '../src/jev-contract.js';

function safeProjection() {
  const parsed = parseMixedBatch('muta canal 3 e cadastrar pessoa "Segredo Ana" e criar equipamento "Mic Confidencial" tipo "condensador"');
  return projectMixedBatchForProvider(parsed);
}

function client(fetchImpl, overrides = {}) {
  return createJevMixedBatchClient({ enabled: true, model: 'model-1', fetchImpl,
    env: { TYPESAFE_API_KEY: 'test-key' }, timeoutMs: 1000, ...overrides });
}

function answer(choice, confidence = 0.97) { return { type: 'choice', choice, confidence }; }

test('envia uma única requisição mista e devolve decisões tipadas em ordem', async () => {
  const calls = [];
  const jev = client(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ answers: { acao1: answer('mute'), acao2: answer('pessoa'), acao3: answer('equipamento') } }) };
  });
  const result = await jev.interpretBatch({ projection: safeProjection(), consent: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, JEV_ENDPOINT);
  assert.deepEqual(result.map(item => [item.id, item.order, item.family, item.intent.action, item.confidence]), [
    ['acao1', 0, 'mixer', 'mute', 0.97], ['acao2', 1, 'registry_creation', 'create_registry', 0.97],
    ['acao3', 2, 'registry_creation', 'create_registry', 0.97],
  ]);
  const payload = JSON.parse(calls[0].options.body);
  assert.equal(payload.model, 'model-1');
  assert.deepEqual(Object.keys(payload.questions), ['acao1', 'acao2', 'acao3']);
  assert.match(payload.questions.acao2.instructions, /categoria pessoa/u);
  assert.match(payload.questions.acao3.instructions, /categoria equipamento/u);
  assert.doesNotMatch(calls[0].options.body, /Segredo Ana|Mic Confidencial|condensador|"name"|"value":"/u);
  assert.match(calls[0].options.headers.authorization, /^Bearer /u);
});

test('recusa sem consentimento, cliente desabilitado ou projeção forjada sem chamar transporte', async () => {
  let calls = 0;
  const jev = client(async () => { calls += 1; return { ok: true, json: async () => ({}) }; });
  await assert.rejects(jev.interpretBatch({ projection: safeProjection(), consent: false }));
  await assert.rejects(jev.interpretBatch({ projection: [{ id: 'acao1' }], consent: true }));
  const disabled = client(async () => { calls += 1; return {}; }, { enabled: false });
  await assert.rejects(disabled.interpretBatch({ projection: safeProjection(), consent: true }));
  assert.equal(calls, 0);
});

test('rejeita negação, divergência e confiança abaixo do limite', async () => {
  for (const answers of [
    { acao1: answer('other'), acao2: answer('pessoa'), acao3: answer('equipamento') },
    { acao1: answer('unmute'), acao2: answer('pessoa'), acao3: answer('equipamento') },
    { acao1: answer('mute', 0.79), acao2: answer('pessoa'), acao3: answer('equipamento') },
  ]) {
    const jev = client(async () => ({ ok: true, json: async () => ({ answers }) }));
    await assert.rejects(jev.interpretBatch({ projection: safeProjection(), consent: true }), /jev_unavailable/u);
  }
});

test('recusa respostas com itens faltantes, extras ou formato inválido', async () => {
  for (const answers of [
    { acao1: answer('mute') },
    { acao1: answer('mute'), acao2: answer('pessoa'), acao3: answer('equipamento'), extra: answer('grupo') },
    { acao1: { type: 'text', choice: 'mute', confidence: 1 }, acao2: answer('pessoa'), acao3: answer('equipamento') },
    [], null,
  ]) {
    const jev = client(async () => ({ ok: true, json: async () => ({ answers }) }));
    await assert.rejects(jev.interpretBatch({ projection: safeProjection(), consent: true }), /jev_unavailable/u);
  }
});

test('converte erro HTTP e erro de transporte em falha fechada sem retry', async () => {
  let calls = 0;
  const httpError = client(async () => { calls += 1; return { ok: false }; });
  await assert.rejects(httpError.interpretBatch({ projection: safeProjection(), consent: true }), /jev_unavailable/u);
  const networkError = client(async () => { calls += 1; throw new Error('network'); });
  await assert.rejects(networkError.interpretBatch({ projection: safeProjection(), consent: true }), /jev_unavailable/u);
  assert.equal(calls, 2);
});

test('aborta no timeout e não tenta novamente', async () => {
  let calls = 0, aborted = false;
  const jev = client(async (_url, options) => {
    calls += 1;
    options.signal.addEventListener('abort', () => { aborted = true; }, { once: true });
    return new Promise(() => {});
  }, { timeoutMs: 10 });
  await assert.rejects(jev.interpretBatch({ projection: safeProjection(), consent: true }), /jev_unavailable/u);
  assert.equal(aborted, true);
  assert.equal(calls, 1);
});

test('valida modelo, timeout e credencial', async () => {
  assert.throws(() => client(async () => ({}), { model: '../bad' }), /Configuração Jev inválida/u);
  assert.throws(() => client(async () => ({}), { timeoutMs: 0 }), /Configuração Jev inválida/u);
  const noKey = client(async () => { throw new Error('must not call'); }, { env: {} });
  await assert.rejects(noKey.interpretBatch({ projection: safeProjection(), consent: true }), /missing_api_key/u);
});
