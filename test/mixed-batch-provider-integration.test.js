import assert from 'node:assert/strict';
import test from 'node:test';
import { createServiceLlm } from '../src/service-llm.js';
import { JEV_ENDPOINT } from '../src/jev-contract.js';

const phrase = 'muta canal 3 e cadastrar pessoa "Nome Privado" e criar equipamento "Mic Privado" tipo "condensador"';
const choice = (choice, confidence = 0.99) => ({ type: 'choice', choice, confidence });
const envelope = answers => ({ ok: true, json: async () => ({ answers }) });

function createJev(fetchImpl, dailyLimit = 5) {
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake-key' }, fetchImpl });
  llm.configure({ provider: 'jev', model: 'test-model', dailyLimit });
  return llm;
}

const validAnswers = { acao1: choice('mute'), acao2: choice('pessoa'), acao3: choice('equipamento') };

test('Jev recebe somente projeção sanitizada e devolve itens tipados na ordem', async () => {
  const calls = [];
  const llm = createJev(async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return envelope(validAnswers); });
  try {
    const result = await llm.interpretMixedBatch({ text: phrase, consent: true });
    assert.deepEqual(result.map(item => [item.id, item.order, item.family, item.intent.target]), [
      ['acao1', 0, 'mixer', 'canal 3'], ['acao2', 1, 'registry_creation', 'pessoa'], ['acao3', 2, 'registry_creation', 'equipamento'],
    ]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, JEV_ENDPOINT);
    assert.deepEqual(Object.keys(calls[0].body.questions), ['acao1', 'acao2', 'acao3']);
    assert.match(calls[0].body.questions.acao2.instructions, /categoria pessoa/u);
    assert.match(calls[0].body.questions.acao3.instructions, /categoria equipamento/u);
    assert.doesNotMatch(JSON.stringify(calls[0].body), /Nome Privado|Mic Privado|condensador|muta canal|"text"/u);
    assert.equal(llm.status().used, 1);
  } finally { llm.close(); }
});

test('lote de consulta não envia nome de sessão nem filtro ao provedor', async () => {
  let body;
  const llm = createJev(async (_url, options) => {
    body = JSON.parse(options.body);
    return envelope({ acao1: choice('mute'), acao2: choice('formacao'), acao3: choice('equipamentos') });
  });
  try {
    const text = 'muta canal 3 e mostrar formação da sessão "Ensaio Privado" e listar equipamentos de cor "Cor Privada"';
    const result = await llm.interpretMixedBatch({ text, consent: true });
    assert.deepEqual(result.map(item => item.family), ['mixer', 'registry_query', 'registry_query']);
    assert.doesNotMatch(JSON.stringify(body), /Ensaio Privado|Cor Privada/u);
    assert.equal(llm.status().used, 1);
  } finally { llm.close(); }
});

test('consentimento e cota são exigidos; uma transcrição reserva uma tentativa', async () => {
  let calls = 0;
  const llm = createJev(async () => { calls += 1; return envelope(validAnswers); }, 1);
  try {
    await assert.rejects(llm.interpretMixedBatch({ text: phrase, consent: false }));
    assert.equal(llm.status().used, 0);
    await llm.interpretMixedBatch({ text: phrase, consent: true });
    await assert.rejects(llm.interpretMixedBatch({ text: phrase, consent: true }));
    assert.equal(calls, 1);
    assert.equal(llm.status().used, 1);
  } finally { llm.close(); }
});

test('negação e cláusula inválida são recusadas antes da cota ou transporte', async () => {
  let calls = 0;
  const llm = createJev(async () => { calls += 1; return envelope(validAnswers); });
  try {
    await assert.rejects(llm.interpretMixedBatch({ text: 'não muta canal 3 e criar pessoa "Nome"', consent: true }));
    await assert.rejects(llm.interpretMixedBatch({ text: 'muta canal 3 e algo desconhecido', consent: true }));
    assert.equal(calls, 0);
    assert.equal(llm.status().used, 0);
  } finally { llm.close(); }
});

test('negação do Jev, divergência, cardinalidade e campos malformados falham fechados', async () => {
  for (const answers of [
    { ...validAnswers, acao2: choice('other') },
    { acao1: choice('mute'), acao2: choice('pessoa') },
    { ...validAnswers, extra: choice('grupo') },
    { ...validAnswers, acao3: { type: 'choice', choice: 'equipamento', confidence: 0.2 } },
  ]) {
    const llm = createJev(async () => envelope(answers));
    try {
      await assert.rejects(llm.interpretMixedBatch({ text: phrase, consent: true }));
      assert.equal(llm.status().used, 1);
    } finally { llm.close(); }
  }
});

test('provedor alternativo recebe só projeção e precisa retornar IDs, ordem e intenções exatos', async () => {
  const seen = [];
  const factory = () => ({ interpret: async () => { throw new Error('singular não permitido'); },
    interpretMixedBatch: async input => {
      seen.push(input);
      return input.projection.map(item => ({ id: item.id, order: item.order, family: item.family,
        intent: item.intent, confidence: 0.95 }));
    } });
  const llm = createServiceLlm({ env: { OPENAI_API_KEY: 'fake-key' }, factories: { openai: factory } });
  try {
    llm.configure({ provider: 'openai', model: 'sim', dailyLimit: 2 });
    const result = await llm.interpretMixedBatch({ text: phrase, consent: true });
    assert.equal(result.length, 3);
    assert.equal(seen.length, 1);
    assert.deepEqual(Object.keys(seen[0]).sort(), ['consent', 'projection']);
    assert.equal(llm.status().used, 1);
  } finally { llm.close(); }

  const bad = createServiceLlm({ env: { OPENAI_API_KEY: 'fake-key' }, factories: { openai: () => ({
    interpret: async () => ({}), interpretMixedBatch: async ({ projection }) => projection.map((item, index) => ({
      id: item.id, order: index === 0 ? 1 : item.order, family: item.family, intent: item.intent, confidence: 0.99,
    })),
  }) } });
  try {
    bad.configure({ provider: 'openai', model: 'sim', dailyLimit: 2 });
    await assert.rejects(bad.interpretMixedBatch({ text: phrase, consent: true }));
    assert.equal(bad.status().used, 1);
  } finally { bad.close(); }
});

test('provedor sem capacidade mista não usa fallback singular', async () => {
  let singularCalls = 0;
  const llm = createServiceLlm({ env: { OPENAI_API_KEY: 'fake-key' }, factories: { openai: () => ({
    interpret: async () => { singularCalls += 1; return {}; },
  }) } });
  try {
    llm.configure({ provider: 'openai', model: 'sim', dailyLimit: 2 });
    await assert.rejects(llm.interpretMixedBatch({ text: phrase, consent: true }));
    assert.equal(singularCalls, 0);
    assert.equal(llm.status().used, 0);
  } finally { llm.close(); }
});

test('falha de transporte e troca concorrente não repetem nem retornam resultado antigo', async () => {
  let calls = 0;
  const failed = createJev(async () => { calls += 1; throw new Error('offline'); });
  try {
    await assert.rejects(failed.interpretMixedBatch({ text: phrase, consent: true }));
    assert.equal(calls, 1);
    assert.equal(failed.status().used, 1);
  } finally { failed.close(); }

  let release;
  const switching = createJev(() => new Promise(resolve => { release = resolve; }));
  try {
    const pending = switching.interpretMixedBatch({ text: phrase, consent: true });
    switching.configure({ provider: 'none' });
    release(envelope(validAnswers));
    await assert.rejects(pending, /selection_changed/u);
    assert.equal(switching.status().used, 1);
  } finally { switching.close(); }
});
