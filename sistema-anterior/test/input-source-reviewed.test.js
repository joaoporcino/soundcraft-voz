import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import os from 'node:os';
import path from 'node:path';
import { openRegistry, registryContentRevision } from '../src/registry.js';
import { soundcheckRevision } from '../src/soundcheck-review.js';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'input-source-reviewed-'));
  const file = path.join(directory, 'cadastros.sqlite');
  const registry = openRegistry(file);
  const person = registry.addPerson('Ana');
  const equipment = registry.addEquipment({ name: 'Microfone', kind: 'voz' });
  const session = registry.createSession('Ensaio');
  const assignment = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 4 });
  registry.confirmAssignment(assignment.id);
  const revisions = () => ({
    session: registryContentRevision('sessao', registry.listSessions().find(item => item.id === session.id)),
    assignment: soundcheckRevision('vinculo', registry.listAssignments(session.id).find(item => item.id === assignment.id)),
  });
  return { directory, file, registry, session, assignment, revisions, close: async () => { registry.close(); await rm(directory, { recursive: true, force: true }); } };
}

function binding(registry, sessionId, inputId) {
  return registry.listInputSources(sessionId).find(item => item.inputId === inputId);
}

test('vinculação revisada compara sessão e vínculo confirmado e preserva o comando legado', async () => {
  const ctx = await setup();
  try {
    const expected = ctx.revisions();
    const created = ctx.registry.bindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id,
      expectedSessionRevision: expected.session, expectedAssignmentRevision: expected.assignment });
    assert.equal(created.sessionId, ctx.session.id);
    assert.equal(created.assignmentId, ctx.assignment.id);
    assert.match(created.bindingId, /^[a-f0-9-]{36}$/);
    assert.deepEqual({ ...binding(ctx.registry, ctx.session.id, 'principal') }, created);
    assert.throws(() => ctx.registry.bindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id,
      expectedSessionRevision: expected.session, expectedAssignmentRevision: expected.assignment }), /já vinculada/);

    const secondSession = ctx.registry.createSession('Outra');
    const secondAssignment = ctx.registry.proposeAssignment({ sessionId: secondSession.id, personId: 1, equipmentId: 1, channel: 5 });
    ctx.registry.confirmAssignment(secondAssignment.id);
    const legacy = ctx.registry.bindInputSource({ sessionId: secondSession.id, inputId: 'secundaria', assignmentId: secondAssignment.id });
    assert.deepEqual({ ...binding(ctx.registry, secondSession.id, 'secundaria') }, legacy);
  } finally { await ctx.close(); }
});

test('vinculação revisada recusa tokens ausentes, sessão errada e revisão antiga sem escrita', async () => {
  const ctx = await setup();
  try {
    const revisions = ctx.revisions();
    for (const args of [
      { sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id },
      { sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id, expectedSessionRevision: 'x', expectedAssignmentRevision: revisions.assignment },
      { sessionId: ctx.session.id, inputId: ' mic', assignmentId: ctx.assignment.id, expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment },
    ]) assert.throws(() => ctx.registry.bindInputSourceReviewed(args));
    const otherSession = ctx.registry.createSession('Outra');
    const otherRevision = registryContentRevision('sessao', otherSession);
    assert.throws(() => ctx.registry.bindInputSourceReviewed({ sessionId: otherSession.id, inputId: 'mic', assignmentId: ctx.assignment.id,
      expectedSessionRevision: otherRevision, expectedAssignmentRevision: revisions.assignment }), /Fonte confirmada/);
    const db = new DatabaseSync(ctx.file);
    db.prepare('UPDATE sessions SET name=? WHERE id=?').run('Atualizada', ctx.session.id);
    db.close();
    assert.throws(() => ctx.registry.bindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), error => error.code === 'stale_registry_revision');
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);
  } finally { await ctx.close(); }
});

test('vinculação revisada detecta alteração concorrente do vínculo sem criar associação', async () => {
  const ctx = await setup();
  const other = openRegistry(ctx.file);
  try {
    const revisions = ctx.revisions();
    const db = new DatabaseSync(ctx.file);
    db.prepare('UPDATE assignments SET channel=? WHERE id=?').run(5, ctx.assignment.id);
    db.close();
    assert.throws(() => ctx.registry.bindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), error => error.code === 'stale_soundcheck_revision');
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);
    assert.deepEqual(other.listInputSources(ctx.session.id), []);
  } finally { other.close(); await ctx.close(); }
});

test('remoção revisada compara sessão, fonte confirmada e identidade da associação', async () => {
  const ctx = await setup();
  try {
    const created = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
    const revisions = ctx.revisions();
    assert.equal(ctx.registry.unbindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'principal', expectedBindingId: created.bindingId,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), true);
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);
    assert.throws(() => ctx.registry.unbindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'principal', expectedBindingId: created.bindingId,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), /Associação alterada ou removida/);

    const legacy = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'legada', assignmentId: ctx.assignment.id });
    assert.equal(ctx.registry.unbindInputSource(legacy), true);
    assert.equal(ctx.registry.unbindInputSource(legacy), false);
  } finally { await ctx.close(); }
});

test('remoção revisada não remove quando a associação é substituída ou a fonte muda', async () => {
  const ctx = await setup();
  try {
    const old = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id });
    const revisions = ctx.revisions();
    ctx.registry.unbindInputSource({ sessionId: ctx.session.id, inputId: 'mic' });
    const current = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id });
    assert.notEqual(current.bindingId, old.bindingId);
    assert.throws(() => ctx.registry.unbindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'mic', expectedBindingId: old.bindingId,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), /Associação alterada ou removida/);
    assert.deepEqual({ ...binding(ctx.registry, ctx.session.id, 'mic') }, { ...current });

    const freshRevisions = ctx.revisions();
    const db = new DatabaseSync(ctx.file);
    db.prepare('UPDATE assignments SET channel=? WHERE id=?').run(6, ctx.assignment.id);
    db.close();
    assert.throws(() => ctx.registry.unbindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'mic', expectedBindingId: current.bindingId,
      expectedSessionRevision: freshRevisions.session, expectedAssignmentRevision: freshRevisions.assignment }), error => error.code === 'stale_soundcheck_revision');
    assert.deepEqual({ ...binding(ctx.registry, ctx.session.id, 'mic') }, { ...current });
  } finally { await ctx.close(); }
});

test('remoção revisada recusa revisão de sessão obsoleta e mantém a associação', async () => {
  const ctx = await setup();
  try {
    const created = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
    const revisions = ctx.revisions();
    const db = new DatabaseSync(ctx.file);
    db.prepare('UPDATE sessions SET name=? WHERE id=?').run('Ensaio renomeado', ctx.session.id);
    db.close();
    assert.throws(() => ctx.registry.unbindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'principal', expectedBindingId: created.bindingId,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), error => error.code === 'stale_registry_revision');
    assert.deepEqual({ ...binding(ctx.registry, ctx.session.id, 'principal') }, created);
  } finally { await ctx.close(); }
});

test('vinculação e remoção revisadas revertem quando o banco rejeita a escrita', async () => {
  const ctx = await setup();
  try {
    const revisions = ctx.revisions();
    let db = new DatabaseSync(ctx.file);
    db.exec(`CREATE TRIGGER reject_input_source_insert BEFORE INSERT ON input_sources
      BEGIN SELECT RAISE(ABORT, 'insert blocked'); END`);
    db.close();
    assert.throws(() => ctx.registry.bindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), /insert blocked/);
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);

    db = new DatabaseSync(ctx.file);
    db.exec('DROP TRIGGER reject_input_source_insert');
    db.close();
    const created = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'mic', assignmentId: ctx.assignment.id });
    db = new DatabaseSync(ctx.file);
    db.exec(`CREATE TRIGGER reject_input_source_delete BEFORE DELETE ON input_sources
      BEGIN SELECT RAISE(ABORT, 'delete blocked'); END`);
    db.close();
    assert.throws(() => ctx.registry.unbindInputSourceReviewed({ sessionId: ctx.session.id, inputId: 'mic', expectedBindingId: created.bindingId,
      expectedSessionRevision: revisions.session, expectedAssignmentRevision: revisions.assignment }), /delete blocked/);
    assert.deepEqual({ ...binding(ctx.registry, ctx.session.id, 'mic') }, created);
  } finally { await ctx.close(); }
});
