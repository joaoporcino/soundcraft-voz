import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';

const equipmentText = 'cadastrar equipamento "Microfone Privado 731" tipo "condensador privado" cor "violeta privado" sem-fio sim cápsula "condensador privado" modelo "Modelo Privado 419"';
const unknownText = 'cadastrar equipamento "DI Privada 682" tipo "direct box" cor desconhecida sem-fio desconhecido cápsula desconhecida modelo desconhecido';
const allow = () => true;

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'equipment-options-flow-'));
  const filename = path.join(directory, 'registry.sqlite');
  openRegistry(filename).close();
  const requests = [];
  let malformed = false, disagreement = false;
  const service = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-key' }, fetchImpl: async (_url, init) => {
    const payload = JSON.parse(init.body); requests.push(payload);
    const target = payload.state.pedido === 'criar cadastro equipamento' ? 'equipamento' : 'pessoa';
    return malformed ? { ok: true, json: async () => ({}) }
      : { ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice: disagreement ? 'pessoa' : target, confidence: 0.99 } } }) };
  } });
  service.configure({ provider: 'jev', model: 'fake-equipment-model', dailyLimit: 30 });
  const flow = createRegistryCreationFlow({ provider: service, registryPath: filename });
  return { directory, filename, requests, service, flow,
    malformed: value => { malformed = value; }, disagreement: value => { disagreement = value; },
    close: async () => { service.close(); await rm(directory, { recursive: true, force: true }); } };
}

function listEquipment(filename) {
  const registry = openRegistry(filename, { readOnly: true, requireExisting: true });
  try { return registry.listEquipment().map(item => ({ ...item })); } finally { registry.close(); }
}

test('Jev recebe apenas a intenção; confirmação persiste os opcionais explícitos e valores desconhecidos', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: equipmentText, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
    assert.equal(proposal.requiresConfirmation, true);
    assert.deepEqual(proposal.creation, { category: 'equipamento', name: 'Microfone Privado 731', kind: 'condensador privado',
      color: 'violeta privado', wireless: true, capsule: 'condensador privado', model: 'Modelo Privado 419' });
    assert.equal(ctx.requests.length, 1);
    assert.equal(ctx.requests[0].state.pedido, 'criar cadastro equipamento');
    assert.doesNotMatch(JSON.stringify(ctx.requests[0]), /Privado|violeta|condensador|Modelo|731|419/u);
    assert.deepEqual(listEquipment(ctx.filename), []);
    const created = ctx.flow.confirm({ id: proposal.id, authorize: allow });
    assert.equal(created.status, 'created');
    assert.deepEqual(created.item, { id: 1, name: 'Microfone Privado 731', kind: 'condensador privado', color: 'violeta privado',
      wireless: true, capsule: 'condensador privado', model: 'Modelo Privado 419' });

    const unknown = await ctx.flow.propose({ text: unknownText, consent: true, authorize: allow });
    assert.equal(unknown.status, 'proposal');
    assert.deepEqual(unknown.creation, { category: 'equipamento', name: 'DI Privada 682', kind: 'direct box',
      color: null, wireless: null, capsule: null, model: null });
    const unknownCreated = ctx.flow.confirm({ id: unknown.id, authorize: allow });
    assert.equal(unknownCreated.status, 'created');
    assert.equal(unknownCreated.item.color, null);
    assert.equal(unknownCreated.item.wireless, null);
    assert.equal(unknownCreated.item.capsule, null);
    assert.equal(unknownCreated.item.model, null);
    assert.deepEqual(listEquipment(ctx.filename), [created.item, unknownCreated.item]);
  } finally { await ctx.close(); }
});

test('consentimento, autorização e cancelamento impedem gravação', async () => {
  const ctx = await setup();
  try {
    assert.equal((await ctx.flow.propose({ text: equipmentText, consent: false, authorize: allow })).status, 'consent-required');
    assert.equal((await ctx.flow.propose({ text: equipmentText, consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.requests.length, 0);
    const pending = await ctx.flow.propose({ text: equipmentText, consent: true, authorize: allow });
    assert.equal(pending.status, 'proposal');
    assert.equal(ctx.flow.cancel(pending.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: pending.id, authorize: allow }).status, 'not-found');
    assert.deepEqual(listEquipment(ctx.filename), []);
  } finally { await ctx.close(); }
});

test('confirmação revalida autorização e não grava se for negada', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: equipmentText, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    assert.deepEqual(listEquipment(ctx.filename), []);
  } finally { await ctx.close(); }
});

test('gramática incompleta, discordância e resposta inválida não criam equipamento', async () => {
  const ctx = await setup();
  try {
    const invalid = await ctx.flow.propose({ text: 'cadastrar equipamento "X" tipo "microfone" cor "preto" sem-fio sim cápsula "dinâmica"', consent: true, authorize: allow });
    assert.equal(invalid.status, 'clarification');
    assert.equal(invalid.reason, 'invalid_parameters');
    assert.equal(ctx.requests.length, 0);
    ctx.disagreement(true);
    const mismatch = await ctx.flow.propose({ text: equipmentText, consent: true, authorize: allow });
    assert.equal(mismatch.status, 'clarification');
    assert.equal(mismatch.reason, 'provider_disagreement');
    ctx.disagreement(false); ctx.malformed(true);
    assert.equal((await ctx.flow.propose({ text: equipmentText, consent: true, authorize: allow })).status, 'failed');
    assert.deepEqual(listEquipment(ctx.filename), []);
  } finally { await ctx.close(); }
});

test('revisão concorrente do inventário invalida a confirmação sem inserir a proposta', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: equipmentText, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    const registry = openRegistry(ctx.filename);
    registry.addEquipment({ name: 'Equipamento concorrente', kind: 'referência', color: 'branco', wireless: null, capsule: null, model: null });
    registry.close();
    const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
    assert.equal(result.status, 'stale', JSON.stringify(result));
    assert.deepEqual(listEquipment(ctx.filename).map(item => item.name), ['Equipamento concorrente']);
  } finally { await ctx.close(); }
});
