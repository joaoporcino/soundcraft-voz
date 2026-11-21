import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';

const allow = () => true;
const types = [
  ['port', 'criar ponto port "Entrada 4" direção input dispositivo "Mesa"'],
  ['snake_way', 'criar ponto snake_way "Via 2" direção bidirectional dispositivo "Medusa palco"'],
  ['equipment', 'criar ponto equipment "Microfone de mão" direção input equipamento "Microfone"'],
  ['person', 'criar ponto person "Voz da Ana" direção output pessoa "Ana"'],
  ['monitor_return', 'criar ponto monitor_return "Fone Ana" direção output retorno aux 2 na sessão "Ensaio"'],
  ['channel', 'criar ponto channel "Canal vocal" direção input canal 7'],
  ['mix', 'criar ponto mix "Mix principal" direção output'],
  ['other', 'criar ponto other "Ponto sem referência" direção unknown'],
];

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'physical-point-flow-'));
  const registryPath = path.join(directory, 'cadastros.sqlite');
  const registry = openRegistry(registryPath);
  registry.createSession('Ensaio');
  registry.addPhysicalDevice({ name: 'Mesa', type: 'mesa' });
  registry.addPhysicalDevice({ name: 'Medusa palco', type: 'medusa' });
  registry.addEquipment({ name: 'Microfone', kind: 'microfone' });
  registry.addPerson('Ana');
  registry.setAuxConfig(8);
  registry.addMonitorReturn({ sessionId: 1, aux: 2 });
  registry.close();
  let choice = 'port', malformed = false;
  const calls = [];
  const provider = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-key' },
    fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body); calls.push(body);
      return { ok: true, json: async () => malformed ? {} : ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) };
    } });
  provider.configure({ provider: 'jev', model: 'assist-test', dailyLimit: 100 });
  const flow = createRegistryCreationFlow({ provider, registryPath });
  return { directory, registryPath, provider, flow, calls, choose: value => { choice = value; }, malformed: value => { malformed = value; },
    close: async () => { provider.close(); await rm(directory, { recursive: true, force: true }); } };
}

function listPoints(file) {
  const registry = openRegistry(file);
  try { return registry.listSignalPoints(); } finally { registry.close(); }
}

test('Jev classifica os oito tipos, revisa dados locais e só cria após confirmação explícita', async () => {
  const ctx = await setup();
  try {
    for (const [type, text] of types) {
      ctx.choose(type);
      const before = listPoints(ctx.registryPath).length;
      const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal', `${type}: ${JSON.stringify(proposal)}`);
      assert.equal(proposal.requiresConfirmation, true);
      assert.equal(proposal.operation.target, type);
      assert.equal(proposal.operation.point.type, type);
      assert.deepEqual(listPoints(ctx.registryPath).map(point => point.id), Array.from({ length: before }, (_, i) => i + 1));
      assert.equal(ctx.calls.at(-1).state.pedido, `criar ponto físico ${type}`);
      assert.doesNotMatch(JSON.stringify(ctx.calls.at(-1)), /Entrada 4|Microfone|Ana|Ensaio|Medusa palco/);
      const created = ctx.flow.confirm({ id: proposal.id, authorize: allow });
      assert.equal(created.status, 'created', type);
      assert.equal(created.item.type, type);
      assert.equal(listPoints(ctx.registryPath).length, before + 1);
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    }
    const points = listPoints(ctx.registryPath);
    assert.equal(points.length, types.length);
    assert.equal(points.find(item => item.type === 'snake_way').deviceId, 2);
    assert.equal(points.find(item => item.type === 'monitor_return').monitorReturnId, 1);
    assert.equal(points.find(item => item.type === 'channel').channel, 7);
  } finally { await ctx.close(); }
});

test('consentimento, autorização da proposta e confirmação sem autorização bloqueiam gravação', async () => {
  const ctx = await setup();
  try {
    const text = types[0][1];
    assert.equal((await ctx.flow.propose({ text, consent: false, authorize: allow })).status, 'consent-required');
    assert.equal(ctx.calls.length, 0);
    assert.equal((await ctx.flow.propose({ text, consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.calls.length, 0);
    ctx.choose('port');
    const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    assert.deepEqual(listPoints(ctx.registryPath), []);
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
  } finally { await ctx.close(); }
});

test('cancelamento, parâmetros incompletos, discordância e resposta inválida não criam ponto', async () => {
  const ctx = await setup();
  try {
    ctx.choose('port');
    const proposal = await ctx.flow.propose({ text: types[0][1], consent: true, authorize: allow });
    assert.equal(ctx.flow.cancel(proposal.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    assert.equal((await ctx.flow.propose({ text: 'criar ponto port "Sem dispositivo" direção input', consent: true, authorize: allow })).reason, 'invalid_parameters');
    assert.equal(ctx.calls.length, 1);
    ctx.choose('other');
    const disagreement = await ctx.flow.propose({ text: types[0][1], consent: true, authorize: allow });
    assert.equal(disagreement.status, 'clarification');
    assert.equal(disagreement.reason, 'provider_disagreement');
    ctx.choose('port'); ctx.malformed(true);
    assert.equal((await ctx.flow.propose({ text: types[0][1], consent: true, authorize: allow })).status, 'failed');
    assert.deepEqual(listPoints(ctx.registryPath), []);
  } finally { await ctx.close(); }
});

test('ambiguidade local pede esclarecimento e não envia referências ao Jev', async () => {
  const ctx = await setup();
  try {
    const registry = openRegistry(ctx.registryPath); registry.addPhysicalDevice({ name: 'mesa', type: 'outro' }); registry.close();
    ctx.choose('port');
    const result = await ctx.flow.propose({ text: types[0][1], consent: true, authorize: allow });
    assert.equal(result.status, 'clarification');
    assert.equal(result.reason, 'reference_ambiguous');
    assert.equal(result.reference, 'device');
    assert.doesNotMatch(JSON.stringify(ctx.calls.at(-1)), /Mesa|Entrada 4/);
    assert.deepEqual(listPoints(ctx.registryPath), []);
  } finally { await ctx.close(); }
});

test('referência renomeada por outra conexão invalida a revisão sem inserção', async () => {
  const ctx = await setup();
  try {
    ctx.choose('port');
    const proposal = await ctx.flow.propose({ text: types[0][1], consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    const database = new DatabaseSync(ctx.registryPath);
    database.prepare('UPDATE physical_devices SET name=? WHERE id=1').run('Mesa renomeada');
    database.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
    assert.deepEqual(listPoints(ctx.registryPath), []);
  } finally { await ctx.close(); }
});
