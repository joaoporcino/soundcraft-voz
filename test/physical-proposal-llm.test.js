import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { openRegistry } from '../src/registry.js';
import { parsePhysicalProposal } from '../src/physical-proposal.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';

const allow = () => true;
const answer = target => ({ intent: 'command', action: 'propose_physical_link', target, value: null, relative: false, clarification: null });
async function setup() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'physical-proposal-llm-'));
  const file = path.join(dir, 'cadastros.sqlite');
  const registry = openRegistry(file);
  const session = registry.createSession('Ensaio');
  const device = registry.addPhysicalDevice({ name: 'Mesa', type: 'mesa' });
  const from = registry.addSignalPoint({ type: 'port', label: 'Saída', direction: 'output', deviceId: device.id });
  const to = registry.addSignalPoint({ type: 'channel', label: 'Canal 1', direction: 'input', channel: 1 });
  registry.close();
  let target = 'physical', revision = 1, interpret;
  const calls = [];
  const provider = { status: () => ({ available: true }), getRevision: () => revision,
    interpret: async request => { calls.push(request); return interpret ? interpret(request) : answer(target); } };
  const flow = createRegistryCreationFlow({ provider, registryPath: file });
  return { dir, file, session, from, to, flow, calls, setTarget: value => { target = value; }, setRevision: value => { revision = value; }, setInterpret: fn => { interpret = fn; }, close: () => rm(dir, { recursive: true, force: true }) };
}

test('interpreta parâmetros explícitos localmente e cria somente proposta revisada após confirmação', async () => {
  const ctx = await setup();
  try {
    const text = `propor ligação física na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino id ${ctx.to.id}`;
    const parsed = parsePhysicalProposal(text);
    assert.equal(parsed.kind, 'physical');
    assert.equal((await ctx.flow.propose({ text, consent: false, authorize: allow })).status, 'consent-required');
    const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(proposal.operation.records.session.name, 'Ensaio');
    assert.equal(proposal.operation.records.from.label, 'Saída');
    assert.equal(ctx.calls[0].text, 'propor ligação física physical');
    assert.doesNotMatch(JSON.stringify(ctx.calls[0]), /Ensaio|Saída|Canal 1/);
    const registry = openRegistry(ctx.file);
    try { assert.equal(registry.listSignalLinks(ctx.session.id).length, 0); } finally { registry.close(); }
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'proposed');
    const after = openRegistry(ctx.file);
    try {
      const [link] = after.listSignalLinks(ctx.session.id);
      assert.equal(link.status, 'proposto'); assert.equal(link.fromPointId, ctx.from.id); assert.equal(link.toPointId, ctx.to.id);
    } finally { after.close(); }
  } finally { await ctx.close(); }
});

test('aceita destino explicitamente desconhecido e os três tipos permitidos', async () => {
  const ctx = await setup();
  try {
    for (const [kind, phrase] of [['physical', 'física'], ['internal', 'interna'], ['patch', 'patch']]) {
      ctx.setTarget(kind);
      const text = `${`propor ligação ${phrase}`} na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino desconhecido`;
      const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal', kind);
      assert.equal(proposal.operation.records.to, null);
      assert.equal(proposal.operation.expectedRevisions.toPoint, 'desconhecido');
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'proposed');
    }
  } finally { await ctx.close(); }
});

test('referências ausentes ou ambíguas e argumentos inválidos não viram propostas', async () => {
  const ctx = await setup();
  try {
    const base = `propor ligação física na sessão "Ensaio" da origem "Saída" para destino "Canal 1"`;
    const registry = openRegistry(ctx.file); registry.addSignalPoint({ type: 'other', label: 'Saída', direction: 'output' }); registry.close();
    let result = await ctx.flow.propose({ text: base, consent: true, authorize: allow });
    assert.equal(result.reason, 'reference_ambiguous'); assert.equal(result.reference, 'fromPoint');
    result = await ctx.flow.propose({ text: 'propor ligação física na sessão id 999 da origem id 1 para destino desconhecido', consent: true, authorize: allow });
    assert.equal(result.reason, 'reference_not_found');
    for (const text of ['propor ligação na sessão "Ensaio" da origem "Saída" para destino desconhecido',
      'propor ligação física na sessão Ensaio da origem "Saída" para destino desconhecido',
      'propor ligação física na sessão id 0 da origem id 1 para destino desconhecido', `${base} e apague tudo`]) {
      assert.equal(parsePhysicalProposal(text), null);
      assert.equal((await ctx.flow.propose({ text, consent: true, authorize: allow })).status, 'clarification');
    }
  } finally { await ctx.close(); }
});

test('nega sem autorização, exige decisão compatível e despacho transacional detecta revisão obsoleta', async () => {
  const ctx = await setup();
  try {
    const text = `propor ligação patch na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino id ${ctx.to.id}`;
    ctx.setTarget('patch');
    assert.equal((await ctx.flow.propose({ text, consent: true, authorize: () => false })).status, 'denied');
    ctx.setInterpret(async () => ({ ...answer('patch'), target: 'physical' }));
    assert.equal((await ctx.flow.propose({ text, consent: true, authorize: allow })).reason, 'provider_disagreement');
    ctx.setInterpret(null);
    const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    // Change selected point content through a separate registry connection.
    const registry = openRegistry(ctx.file);
    registry.addSignalPoint({ type: 'other', label: 'Ponto adicional', direction: 'unknown' });
    registry.close();
    // A direct concurrent session edit is represented by replacing its name in a test database.
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(ctx.file); db.prepare('UPDATE sessions SET name=? WHERE id=?').run('Ensaio alterado', ctx.session.id); db.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
  } finally { await ctx.close(); }
});

test('alteração concorrente de ponto selecionado ou retorno invalida a proposta sem gravar ligação', async () => {
  const ctx = await setup();
  try {
    let text = `propor ligação física na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino id ${ctx.to.id}`;
    let proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    const { DatabaseSync } = await import('node:sqlite');
    let db = new DatabaseSync(ctx.file); db.prepare('UPDATE signal_points SET label=? WHERE id=?').run('Alterado', ctx.to.id); db.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
    const registry = openRegistry(ctx.file); registry.setAuxConfig(8);
    const ret = registry.addMonitorReturn({ sessionId: ctx.session.id, aux: 1 });
    const point = registry.addSignalPoint({ type: 'monitor_return', label: 'Retorno', direction: 'input', monitorReturnId: ret.id }); registry.close();
    text = `propor ligação física na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino id ${point.id}`;
    proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    db = new DatabaseSync(ctx.file); db.prepare('UPDATE monitor_returns SET aux=? WHERE id=?').run(2, ret.id); db.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
    const check = openRegistry(ctx.file); try { assert.deepEqual(check.listSignalLinks(ctx.session.id), []); } finally { check.close(); }
  } finally { await ctx.close(); }
});

test('ponto de retorno só é aceito para a própria sessão e produz vínculo pendente', async () => {
  const ctx = await setup();
  try {
    const registry = openRegistry(ctx.file); registry.setAuxConfig(8);
    const otherSession = registry.createSession('Outra');
    const otherReturn = registry.addMonitorReturn({ sessionId: otherSession.id, aux: 2 });
    const otherPoint = registry.addSignalPoint({ type: 'monitor_return', label: 'Outro retorno', direction: 'input', monitorReturnId: otherReturn.id });
    const localReturn = registry.addMonitorReturn({ sessionId: ctx.session.id, aux: 1 });
    const localPoint = registry.addSignalPoint({ type: 'monitor_return', label: 'Retorno local', direction: 'input', monitorReturnId: localReturn.id }); registry.close();
    let text = `propor ligação física na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino id ${otherPoint.id}`;
    const denied = await ctx.flow.propose({ text, consent: true, authorize: allow });
    assert.equal(denied.status, 'clarification'); assert.equal(denied.reference, 'return');
    text = `propor ligação física na sessão id ${ctx.session.id} da origem id ${ctx.from.id} para destino id ${localPoint.id}`;
    const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
    assert.equal(result.status, 'proposed'); assert.equal(result.item.status, 'proposto');
  } finally { await ctx.close(); }
});

test('retorno como origem revisa quantidade de pessoas confirmadas na mesma sessão', async () => {
  const ctx = await setup();
  try {
    const r = openRegistry(ctx.file); r.setAuxConfig(8);
    const ret = r.addMonitorReturn({ sessionId: ctx.session.id, aux: 1 });
    const person = r.addPerson('Ana');
    const assignment = r.proposeMonitorAssignment({ sessionId: ctx.session.id, personId: person.id, returnId: ret.id });
    const source = r.addSignalPoint({ type: 'monitor_return', label: 'AUX', direction: 'output', monitorReturnId: ret.id }); r.close();
    const text = `propor ligação física na sessão id ${ctx.session.id} da origem id ${source.id} para destino id ${ctx.to.id}`;
    const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    const other = openRegistry(ctx.file); other.confirmMonitorAssignment(assignment.id); other.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
    const check = openRegistry(ctx.file); try { assert.deepEqual(check.listSignalLinks(ctx.session.id), []); } finally { check.close(); }
  } finally { await ctx.close(); }
});
