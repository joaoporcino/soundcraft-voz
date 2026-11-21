import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';

const envelope = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });
const bind = (ctx, session = ctx.session.id, assignment = ctx.assignment.id) => `associar entrada "principal" na sessão id ${session} ao vínculo confirmado id ${assignment}`;
const unbind = (ctx, session = ctx.session.id, assignment = ctx.assignment.id) => `remover entrada "principal" da sessão id ${session} do vínculo confirmado id ${assignment}`;
const allow = () => true;

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-input-source-flow-'));
  const filename = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(filename);
  const session = registry.createSession('Ensaio local');
  const person = registry.addPerson('Integrante local');
  const equipment = registry.addEquipment({ name: 'Microfone local', kind: 'voz' });
  const assignment = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 1 });
  registry.confirmAssignment(assignment.id);
  registry.close();
  let malformed = false, disagree = false;
  const requests = [];
  const service = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-key' }, fetchImpl: async (_url, init) => {
    const payload = JSON.parse(init.body); requests.push(payload);
    const desired = payload.state.pedido.match(/^gerenciar entrada (.+)$/u)?.[1] ?? 'other';
    return malformed ? { ok: true, json: async () => ({}) } : envelope(disagree ? 'other' : desired);
  } });
  service.configure({ provider: 'jev', model: 'fake-model', dailyLimit: 50 });
  const flow = createRegistryCreationFlow({ provider: service, registryPath: filename });
  return { directory, filename, session, person, equipment, assignment, requests, service, flow,
    malformed: value => { malformed = value; }, disagree: value => { disagree = value; },
    close: async () => { service.close(); await rm(directory, { recursive: true, force: true }); } };
}

function readInputs(filename, sessionId) {
  const registry = openRegistry(filename);
  try { return registry.listInputSources(sessionId).map(item => ({ ...item })); } finally { registry.close(); }
}

function raw(filename, sql, ...params) {
  const db = new DatabaseSync(filename);
  try { return db.prepare(sql).run(...params); } finally { db.close(); }
}

test('Jev propõe associação e remoção separadamente e grava somente após cada confirmação', async () => {
  const ctx = await setup();
  try {
    const beforeCalls = ctx.requests.length;
    const proposal = await ctx.flow.propose({ text: bind(ctx), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
    assert.equal(proposal.requiresConfirmation, true);
    assert.equal(proposal.operation.intent, 'bind_input_source');
    assert.equal(ctx.requests.length, beforeCalls + 1);
    assert.doesNotMatch(JSON.stringify(ctx.requests.at(-1)), /Ensaio local|Integrante local|Microfone local|principal|\b1\b/u);
    assert.deepEqual(readInputs(ctx.filename, ctx.session.id), []);
    const added = ctx.flow.confirm({ id: proposal.id, authorize: allow });
    assert.equal(added.status, 'updated');
    assert.equal(added.target, 'bind_input_source');
    assert.deepEqual(readInputs(ctx.filename, ctx.session.id).map(item => item.inputId), ['principal']);

    const removal = await ctx.flow.propose({ text: unbind(ctx), consent: true, authorize: allow });
    assert.equal(removal.status, 'proposal');
    assert.equal(removal.operation.intent, 'unbind_input_source');
    assert.equal(removal.operation.association.bindingId, readInputs(ctx.filename, ctx.session.id)[0].bindingId);
    assert.equal(ctx.flow.confirm({ id: removal.id, authorize: allow }).status, 'updated');
    assert.deepEqual(readInputs(ctx.filename, ctx.session.id), []);
  } finally { await ctx.close(); }
});

test('consentimento, autorização e cancelamento bloqueiam qualquer gravação', async () => {
  const ctx = await setup();
  try {
    assert.equal((await ctx.flow.propose({ text: bind(ctx), consent: false, authorize: allow })).status, 'consent-required');
    assert.equal((await ctx.flow.propose({ text: bind(ctx), consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.requests.length, 0);
    const proposal = await ctx.flow.propose({ text: bind(ctx), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    assert.deepEqual(readInputs(ctx.filename, ctx.session.id), []);
    const pending = await ctx.flow.propose({ text: bind(ctx), consent: true, authorize: allow });
    assert.equal(ctx.flow.cancel(pending.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: pending.id, authorize: allow }).status, 'not-found');
    assert.deepEqual(readInputs(ctx.filename, ctx.session.id), []);
  } finally { await ctx.close(); }
});

test('parâmetros inválidos, referência ambígua, discordância e resposta inválida não gravam', async () => {
  const ctx = await setup();
  try {
    assert.equal((await ctx.flow.propose({ text: 'associar entrada principal na sessão id 1 ao vínculo confirmado id 1', consent: true, authorize: allow })).reason, 'invalid_parameters');
    assert.equal(ctx.requests.length, 0);
    let registry = openRegistry(ctx.filename); registry.createSession('Ensaio local'); registry.close();
    const ambiguous = await ctx.flow.propose({ text: 'associar entrada "principal" na sessão "Ensaio local" ao vínculo confirmado id 1', consent: true, authorize: allow });
    assert.equal(ambiguous.status, 'clarification');
    assert.equal(ambiguous.reason, 'reference_ambiguous');
    assert.equal(ctx.requests.length, 1);

    registry = openRegistry(ctx.filename); registry.close();
    ctx.disagree(true);
    const disagreement = await ctx.flow.propose({ text: bind(ctx, ctx.session.id), consent: true, authorize: allow });
    assert.equal(disagreement.status, 'clarification');
    assert.equal(disagreement.reason, 'provider_disagreement');
    ctx.disagree(false); ctx.malformed(true);
    assert.equal((await ctx.flow.propose({ text: bind(ctx, ctx.session.id), consent: true, authorize: allow })).status, 'failed');
    assert.deepEqual(readInputs(ctx.filename, ctx.session.id), []);
  } finally { await ctx.close(); }
});

test('revisões concorrentes de sessão e vínculo impedem associação', async t => {
  for (const [caseName, sql, values] of [
    ['session', 'UPDATE sessions SET name=? WHERE id=?', ['Sessão alterada', ctx => ctx.session.id]],
    ['assignment', 'UPDATE assignments SET channel=? WHERE id=?', [4, ctx => ctx.assignment.id]],
  ]) {
    await t.test(caseName, async () => {
      const ctx = await setup();
      try {
        const proposal = await ctx.flow.propose({ text: bind(ctx), consent: true, authorize: allow });
        assert.equal(proposal.status, 'proposal');
        raw(ctx.filename, sql, values[0], values[1](ctx));
        const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
        assert.equal(result.status, 'stale', JSON.stringify(result));
        assert.deepEqual(readInputs(ctx.filename, ctx.session.id), []);
      } finally { await ctx.close(); }
    });
  }
});

test('revisões concorrentes de sessão e vínculo impedem remoção', async t => {
  for (const [caseName, sql, values] of [
    ['session', 'UPDATE sessions SET name=? WHERE id=?', ['Sessão alterada', ctx => ctx.session.id]],
    ['assignment', 'UPDATE assignments SET channel=? WHERE id=?', [4, ctx => ctx.assignment.id]],
  ]) {
    await t.test(caseName, async () => {
      const ctx = await setup();
      try {
        const registry = openRegistry(ctx.filename);
        registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
        registry.close();
        const proposal = await ctx.flow.propose({ text: unbind(ctx), consent: true, authorize: allow });
        assert.equal(proposal.status, 'proposal');
        raw(ctx.filename, sql, values[0], values[1](ctx));
        const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
        assert.equal(result.status, 'stale', JSON.stringify(result));
        assert.equal(readInputs(ctx.filename, ctx.session.id).length, 1);
      } finally { await ctx.close(); }
    });
  }
});

test('troca concorrente da identidade da associação não remove a nova', async () => {
  const ctx = await setup();
  try {
    const registry = openRegistry(ctx.filename);
    const original = registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
    registry.close();
    const proposal = await ctx.flow.propose({ text: unbind(ctx), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    raw(ctx.filename, 'UPDATE input_sources SET binding_id=? WHERE session_id=? AND input_id=?',
      '00000000-0000-4000-8000-000000000000', ctx.session.id, 'principal');
    const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
    assert.equal(result.status, 'failed', JSON.stringify(result));
    assert.equal(readInputs(ctx.filename, ctx.session.id).length, 1);
    assert.notEqual(readInputs(ctx.filename, ctx.session.id)[0].bindingId, original.bindingId);
  } finally { await ctx.close(); }
});
