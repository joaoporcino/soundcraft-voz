import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { dispatchInputSourceAssist, INPUT_SOURCE_INTENTS, inputSourceAssistPrompt,
  parseInputSourceAssist, reviewInputSourceAssist, validateInputSourceDecision } from '../src/input-source-assist.js';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'input-source-assist-'));
  const file = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(file);
  const person = registry.addPerson('Ana');
  const equipment = registry.addEquipment({ name: 'Microfone', kind: 'voz' });
  const session = registry.createSession('Culto');
  const assignment = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 1 });
  registry.confirmAssignment(assignment.id);
  return { directory, file, registry, session, assignment,
    review(input) {
      const reader = openRegistry(file, { readOnly: true, requireExisting: true });
      try { return reviewInputSourceAssist(reader, input); } finally { reader.close(); }
    },
    close: async () => { registry.close(); await rm(directory, { recursive: true, force: true }); } };
}

const bindText = (session, assignment) => `associar entrada "principal" na sessão id ${session} ao vínculo confirmado id ${assignment}`;
const unbindText = (session, assignment) => `remover entrada "principal" da sessão id ${session} do vínculo confirmado id ${assignment}`;
const allow = review => ({ allowed: true, scope: 'input-source-assist', review });

test('parser fechado exige inputId textual, sessão e ID explícitos do vínculo confirmado', () => {
  const parsed = parseInputSourceAssist('associar entrada "principal" na sessão "Culto" ao vínculo confirmado id 3');
  assert.deepEqual(parsed, { intent: INPUT_SOURCE_INTENTS.BIND,
    parameters: { inputId: 'principal', session: { kind: 'name', value: 'Culto' }, assignmentId: 3 } });
  assert.equal(parseInputSourceAssist('associar entrada principal na sessão "Culto" ao vínculo confirmado id 3'), null);
  assert.equal(parseInputSourceAssist('associar entrada "principal" na sessão "Culto" ao vínculo confirmado'), null);
  assert.equal(parseInputSourceAssist({ intent: INPUT_SOURCE_INTENTS.BIND, parameters: { inputId: 'principal', session: { kind: 'name', value: 'Culto' }, assignmentId: 3, bindingId: 'fabricado' } }), null);
  assert.equal(validateInputSourceDecision(parsed, { intent: 'command', action: INPUT_SOURCE_INTENTS.BIND, target: 'input_source', value: null, relative: false, clarification: null }), true);
  assert.equal(validateInputSourceDecision(parsed, { intent: 'command', action: INPUT_SOURCE_INTENTS.UNBIND, target: 'input_source', value: null, relative: false, clarification: null }), false);
  assert.match(inputSourceAssistPrompt(INPUT_SOURCE_INTENTS.BIND), /Não crie nem altere/u);
});

test('associação revisa o contexto local e despacha somente operação autorizada revisada', async () => {
  const ctx = await setup();
  try {
    const request = parseInputSourceAssist(bindText(ctx.session.id, ctx.assignment.id));
    const review = ctx.review(request);
    assert.deepEqual(review.session, { id: ctx.session.id, name: 'Culto' });
    assert.deepEqual(review.assignment, { id: ctx.assignment.id, sessionId: ctx.session.id, personId: 1,
      equipmentId: 1, channel: 1, status: 'confirmado' });
    assert.equal(review.inputId, 'principal');
    assert.equal(review.association, null);
    assert.equal(Object.isFrozen(review.assignment), true);
    assert.throws(() => dispatchInputSourceAssist(ctx.registry, review, { allowed: true, scope: 'input-source-assist', review: {} }), /Autorização explícita/u);
    assert.throws(() => dispatchInputSourceAssist(ctx.registry, review, { allowed: false, scope: 'input-source-assist', review }), /Autorização explícita/u);
    const result = dispatchInputSourceAssist(ctx.registry, review, allow(review));
    assert.equal(result.assignmentId, ctx.assignment.id);
    assert.deepEqual({ ...ctx.registry.listInputSources(ctx.session.id)[0] }, result);
    assert.throws(() => ctx.review(request), { code: 'input_already_bound' });
  } finally { await ctx.close(); }
});

test('remoção apresenta associação identificada e usa a revisão transacional', async () => {
  const ctx = await setup();
  try {
    const binding = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
    const review = ctx.review(parseInputSourceAssist(unbindText(ctx.session.id, ctx.assignment.id)));
    assert.deepEqual(review.association, { inputId: 'principal', assignmentId: ctx.assignment.id, bindingId: binding.bindingId });
    assert.equal(dispatchInputSourceAssist(ctx.registry, review, allow(review)), true);
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);
  } finally { await ctx.close(); }
});

test('sessão ambígua, sessão ausente e vínculo fora da sessão são recusados', async () => {
  const ctx = await setup();
  try {
    const another = ctx.registry.createSession('Culto');
    assert.throws(() => ctx.review(
      parseInputSourceAssist('associar entrada "principal" na sessão "Culto" ao vínculo confirmado id 1')),
    error => error.code === 'reference_ambiguous' && error.reference === 'session');
    assert.throws(() => ctx.review(
      parseInputSourceAssist(bindText(999, ctx.assignment.id))), error => error.code === 'reference_not_found');
    const otherPerson = ctx.registry.addPerson('Bia');
    const otherEquipment = ctx.registry.addEquipment({ name: 'DI', kind: 'instrumento' });
    const foreign = ctx.registry.proposeAssignment({ sessionId: another.id, personId: otherPerson.id, equipmentId: otherEquipment.id, channel: 2 });
    ctx.registry.confirmAssignment(foreign.id);
    assert.throws(() => ctx.review(
      parseInputSourceAssist(bindText(ctx.session.id, foreign.id))), error => error.code === 'reference_not_found' && error.reference === 'assignment');
    assert.throws(() => ctx.review(
      parseInputSourceAssist(unbindText(ctx.session.id, ctx.assignment.id))), error => error.code === 'reference_not_found' && error.reference === 'association');
  } finally { await ctx.close(); }
});

test('alteração concorrente de sessão ou vínculo confirmado invalida despacho sem efeito', async () => {
  const ctx = await setup();
  try {
    const review = ctx.review(parseInputSourceAssist(bindText(ctx.session.id, ctx.assignment.id)));
    let db = new DatabaseSync(ctx.file);
    db.prepare('UPDATE sessions SET name=? WHERE id=?').run('Culto atualizado', ctx.session.id);
    db.close();
    assert.throws(() => dispatchInputSourceAssist(ctx.registry, review, allow(review)), error => error.code === 'stale_registry_revision');
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);

    const freshRequest = parseInputSourceAssist(bindText(ctx.session.id, ctx.assignment.id));
    const freshReview = ctx.review(freshRequest);
    db = new DatabaseSync(ctx.file);
    db.prepare('UPDATE assignments SET channel=? WHERE id=?').run(3, ctx.assignment.id);
    db.close();
    assert.throws(() => dispatchInputSourceAssist(ctx.registry, freshReview, allow(freshReview)), error => error.code === 'stale_soundcheck_revision');
    assert.deepEqual(ctx.registry.listInputSources(ctx.session.id), []);
  } finally { await ctx.close(); }
});

test('remoção detecta substituição concorrente da associação', async () => {
  const ctx = await setup();
  try {
    const previous = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
    const review = ctx.review(parseInputSourceAssist(unbindText(ctx.session.id, ctx.assignment.id)));
    ctx.registry.unbindInputSource({ sessionId: ctx.session.id, inputId: 'principal' });
    const current = ctx.registry.bindInputSource({ sessionId: ctx.session.id, inputId: 'principal', assignmentId: ctx.assignment.id });
    assert.notEqual(previous.bindingId, current.bindingId);
    assert.throws(() => dispatchInputSourceAssist(ctx.registry, review, allow(review)), /Associação alterada/u);
    assert.equal(ctx.registry.listInputSources(ctx.session.id)[0].bindingId, current.bindingId);
  } finally { await ctx.close(); }
});
