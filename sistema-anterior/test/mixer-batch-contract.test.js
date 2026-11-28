import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMixerBatch } from '../src/mixer-batch-contract.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createJevProvider } from '../src/jev-provider.js';

const phrase = 'aumenta canal 3 em 5 pontos e diminui canal 5 em 3 pontos';
const answer = choice => ({ type: 'choice', choice, confidence: 0.99 });
const envelope = answers => ({ ok: true, json: async () => ({ answers }) });

test('uma transcrição é segmentada integralmente com ordem e parâmetros locais', () => {
  const batch = parseMixerBatch(phrase);
  assert.equal(batch.length, 2);
  assert.deepEqual(batch.map(x => [x.id, x.candidate.target, x.candidate.action, x.candidate.value]), [
    ['acao0', 'canal 3', 'adjust_points', 5], ['acao1', 'canal 5', 'adjust_points', -3],
  ]);
  assert.ok(Object.isFrozen(batch)); assert.ok(Object.isFrozen(batch[0].candidate));
  assert.equal(parseMixerBatch('mutar canal 1 e desmutar canal 2 e depois ajustar canal 3 para -10 dB e aumentar canal 4 em 5 pontos').length, 4);
  for (const text of ['mutar canal 1', 'mutar canal 1 e não mutar canal 2', 'mutar canal 1 e',
    'mutar canal 1 e tocar música', 'mutar canal 1 e desmutar canal 1', 'aumentar canal 1 em 5 pontos e definir canal 1 para 20 pontos',
    'mutar canal 1 e mutar canal 2 e mutar canal 3 e mutar canal 4 e mutar canal 5',
    'mutar canal 1 e mutar canal vinte e tres', 'aumenta canal 3 em 5 pontos e diminui canal 5 em 3',
    'mutar canal 1 e canal 2 em -5', 'definir canal 3 para 0 e mutar canal 4',
    'ajustar canal 3 para 0 e mutar canal 4']) assert.equal(parseMixerBatch(text), null, text);
});

test('Jev classifica todos os itens em uma chamada e consome uma tentativa', async () => {
  const calls = [];
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) }); return envelope({ acao0: answer('adjust_points'), acao1: answer('adjust_points') });
  } });
  try {
    llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 2 });
    await assert.rejects(llm.interpretBatch({ text: phrase, consent: false }));
    assert.equal(calls.length, 0); assert.equal(llm.status().used, 0);
    const result = await llm.interpretBatch({ text: phrase, consent: true });
    assert.deepEqual(result.map(x => [x.target, x.value]), [['canal 3', 5], ['canal 5', -3]]);
    assert.equal(calls.length, 1); assert.deepEqual(Object.keys(calls[0].body.questions), ['acao0', 'acao1']);
    assert.equal(calls[0].body.state.pedido, phrase); assert.equal(llm.status().used, 1);
  } finally { llm.close(); }
});

test('omissões, alternativas, baixa confiança e respostas extras recusam o lote inteiro', async () => {
  let response;
  const jev = createJevProvider({ enabled: true, model: 'teste', env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope(response) });
  for (const value of [
    { acao0: answer('adjust_points') },
    { acao0: answer('adjust_points'), acao1: answer('adjust_points'), extra: answer('mute') },
    { acao0: answer('other'), acao1: answer('adjust_points') },
    { acao0: answer('adjust_points'), acao1: { ...answer('adjust_points'), confidence: 0.79 } },
    { acao0: answer('adjust_points'), acao1: answer('set_level') },
    { acao0: answer('adjust_points'), acao1: { ...answer('adjust_points'), confidence: NaN } },
  ]) {
    response = value;
    await assert.rejects(jev.interpretBatch({ text: phrase, consent: true }), /jev_unavailable/);
  }
  await assert.rejects(jev.interpretBatch({ text: phrase, consent: false }));
});

test('provedor sem suporte, falha e mudança concorrente não reenviam nem retornam lote', async () => {
  let release, calls = 0;
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake', OPENAI_API_KEY: 'fake' }, fetchImpl: () => { calls++; return new Promise(resolve => { release = resolve; }); } });
  try {
    llm.configure({ provider: 'openai', model: 'teste', dailyLimit: 10 });
    await assert.rejects(llm.interpretBatch({ text: phrase, consent: true }), /provider_unavailable/);
    assert.equal(llm.status().used, 0); assert.equal(calls, 0);
    llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 10 });
    await assert.rejects(llm.interpretBatch({ text: 'mutar canal 1 e algo indevido', consent: true }), /invalid_batch/);
    assert.equal(calls, 0);
    const pending = llm.interpretBatch({ text: phrase, consent: true });
    llm.configure({ provider: 'none' });
    release(envelope({ acao0: answer('adjust_points'), acao1: answer('adjust_points') }));
    await assert.rejects(pending, /selection_changed/);
    assert.equal(calls, 1); assert.equal(llm.status().used, 1);
  } finally { llm.close(); }
});

test('contrato de lote é independente do provedor e rejeita parâmetros alterados', async () => {
  const expected = parseMixerBatch(phrase).map(item => ({ ...item.candidate }));
  let change = false, calls = 0;
  const llm = createServiceLlm({ env: { OPENAI_API_KEY: 'fake' }, factories: { openai: () => ({
    interpret: async () => { throw Error('não usar interpretação singular'); },
    interpretBatch: async () => { calls++; return expected.map((item, index) => ({ ...item, value: change && index === 0 ? 99 : item.value })); },
  }) } });
  try {
    llm.configure({ provider: 'openai', model: 'teste', dailyLimit: 3 });
    assert.deepEqual(await llm.interpretBatch({ text: phrase, consent: true }), expected);
    change = true;
    await assert.rejects(llm.interpretBatch({ text: phrase, consent: true }), /interpretation_unavailable/);
    assert.equal(calls, 2); assert.equal(llm.status().used, 2);
  } finally { llm.close(); }
});

test('falha ou timeout em lote consome uma tentativa e nunca repete transporte', async () => {
  let calls = 0;
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => { calls++; return envelope({ acao0: answer('adjust_points') }); } });
  try {
    llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 1 });
    await assert.rejects(llm.interpretBatch({ text: phrase, consent: true }));
    assert.equal(calls, 1); assert.equal(llm.status().used, 1);
    await assert.rejects(llm.interpretBatch({ text: phrase, consent: true }));
    assert.equal(calls, 1);
  } finally { llm.close(); }
  const provider = createJevProvider({ enabled: true, model: 'teste', env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: () => new Promise(() => {}), timeoutMs: 5 });
  await assert.rejects(provider.interpretBatch({ text: phrase, consent: true }), /jev_unavailable/);
});
