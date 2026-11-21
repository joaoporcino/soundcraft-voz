import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { openRegistry } from '../src/registry.js';
import { dispatchSoundcheckRelation, parseSoundcheckRelationIntent, reviewSoundcheckRelation,
  SOUNDCHECK_RELATION_CONTEXT, soundcheckRelationPrompt, validateSoundcheckRelationDecision } from '../src/soundcheck-relation.js';

async function fixture(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcheck-relation-'));
  const database = path.join(directory, 'registry.sqlite');
  const r = openRegistry(database);
  try { await run(r, database); } finally { r.close(); await rm(directory, { recursive: true, force: true }); }
}

function inspect(database, input) {
  const reader = openRegistry(database, { readOnly: true, requireExisting: true });
  try { return reviewSoundcheckRelation(reader, input); } finally { reader.close(); }
}

test('intenção canônica restringe o alvo e decisão interpretada', () => {
  const intent = 'confirmar_vinculo';
  assert.equal(parseSoundcheckRelationIntent(intent), intent);
  assert.equal(parseSoundcheckRelationIntent('confirmar_vinculo id 2'), null);
  assert.equal(soundcheckRelationPrompt(intent), 'revisar passagem confirmar_vinculo');
  assert.equal(validateSoundcheckRelationDecision(intent, { intent: 'command', action: 'review_soundcheck', target: intent,
    value: null, relative: false, clarification: null }), true);
  assert.equal(validateSoundcheckRelationDecision(intent, { intent: 'command', action: 'review_soundcheck', target: 'confirmar_voz',
    value: null, relative: false, clarification: null }), false);
  assert.match(SOUNDCHECK_RELATION_CONTEXT, /Não conceda autorização/);
});

test('revisa e confirma vínculo por ID explícito; autorização e revisão são obrigatórias', async () => fixture((r, database) => {
  const person = r.addPerson('Ana'), equipment = r.addEquipment({ name: 'Mic', kind: 'microfone' });
  const session = r.createSession('Ensaio');
  const item = r.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 3 });
  const review = inspect(database, { intent: 'confirmar_vinculo', session: 'Ensaio', id: item.id });
  assert.equal(review.context.person.name, 'Ana');
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'confirmado');
  assert.throws(() => dispatchSoundcheckRelation(r, review, { authorized: false }), /não autorizada/);
  assert.throws(() => inspect(database, { intent: 'confirmar_vinculo', session: 'Ensaio' }), /ID/);
  assert.throws(() => inspect(database, { intent: 'confirmar_vinculo', session: 'Inexistente', id: item.id }), /Sessão não encontrada/);
  assert.throws(() => inspect(database, { intent: 'confirmar_vinculo', session: session.id, id: 999 }), /estado esperado/);
}));

test('nome de sessão ambíguo exige ID explícito', async () => fixture((r, database) => {
  const person = r.addPerson('Ana'), equipment = r.addEquipment({ name: 'Mic', kind: 'microfone' });
  const one = r.createSession('Culto'), two = r.createSession('culto');
  const item = r.proposeAssignment({ sessionId: one.id, personId: person.id, equipmentId: equipment.id, channel: 3 });
  assert.throws(() => inspect(database, { intent: 'confirmar_vinculo', session: 'CULTO', id: item.id }), error => error.code === 'session_ambiguous');
  assert.equal(inspect(database, { intent: 'confirmar_vinculo', session: one.id, id: item.id }).session.id, one.id);
  assert.throws(() => inspect(database, { intent: 'confirmar_vinculo', session: two.id, id: item.id }), /estado esperado/);
}));

test('revisão antiga é recusada depois de correção concorrente em outra conexão SQLite', async () => fixture((r, database) => {
  const person = r.addPerson('Ana'), equipment = r.addEquipment({ name: 'Mic', kind: 'microfone' });
  const session = r.createSession('Ensaio');
  const item = r.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 3 });
  const review = inspect(database, { intent: 'confirmar_vinculo', session: session.id, id: item.id });
  const other = openRegistry(database);
  try { other.editAssignment(item.id, { personId: person.id, equipmentId: equipment.id, channel: 4, expectedRevision: review.expectedRevision }); }
  finally { other.close(); }
  assert.throws(() => dispatchSoundcheckRelation(r, review, { authorized: true }), /alterada desde a revisão/);
  assert.equal(r.listAssignments(session.id)[0].status, 'proposto');
}));

test('retorno pode ser confirmado, rejeitado e revogado somente no estado revisado', async () => fixture((r, database) => {
  const person = r.addPerson('Ana'), session = r.createSession('Ensaio');
  r.setAuxConfig(4);
  const aux = r.addMonitorReturn({ sessionId: session.id, aux: 1 });
  const first = r.proposeMonitorAssignment({ sessionId: session.id, personId: person.id, returnId: aux.id });
  let review = inspect(database, { intent: 'confirmar_retorno', session: session.id, id: first.id });
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'confirmado');
  review = inspect(database, { intent: 'revogar_retorno', session: session.id, id: first.id });
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'revogado');
  const second = r.proposeMonitorAssignment({ sessionId: session.id, personId: person.id, returnId: aux.id });
  review = inspect(database, { intent: 'rejeitar_retorno', session: session.id, id: second.id });
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'rejeitado');
  assert.throws(() => inspect(database, { intent: 'confirmar_retorno', session: session.id, id: second.id }), /estado esperado/);
}));

test('ligação requer origem explícita e suporta rejeição, confirmação e revogação revisadas', async () => fixture((r, database) => {
  const session = r.createSession('Ensaio');
  const from = r.addSignalPoint({ type: 'equipment', label: 'Saída', direction: 'output', equipmentId: r.addEquipment({ name: 'Mic', kind: 'microfone' }).id });
  const to = r.addSignalPoint({ type: 'other', label: 'Entrada', direction: 'input' });
  const rejected = r.proposeSignalLink({ sessionId: session.id, fromPointId: from.id, toPointId: to.id, kind: 'physical' });
  let review = inspect(database, { intent: 'rejeitar_ligacao', session: session.id, id: rejected.id });
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'rejeitado');
  const accepted = r.proposeSignalLink({ sessionId: session.id, fromPointId: from.id, toPointId: to.id, kind: 'physical' });
  review = inspect(database, { intent: 'confirmar_ligacao', session: session.id, id: accepted.id });
  assert.throws(() => dispatchSoundcheckRelation(r, review, { authorized: true }), /Origem explícita/);
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true, origin: 'técnico' }).status, 'confirmado');
  review = inspect(database, { intent: 'revogar_ligacao', session: session.id, id: accepted.id });
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'revogado');
}));

test('voz exige autorização e usa a operação de domínio revisada', async () => fixture((r, database) => {
  const session = r.createSession('Ensaio');
  const proposal = r.createVoiceProposal({ sessionId: session.id, phrase: 'Ana canta no microfone', origin: 'entrada 1', authorized: true });
  const review = inspect(database, { intent: 'rejeitar_voz', session: session.id, id: proposal.id });
  assert.throws(() => dispatchSoundcheckRelation(r, review), /não autorizada/);
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'rejeitado');
}));

test('voz pode ser confirmada somente com caminho de patch confirmado', async () => fixture((r, database) => {
  const session = r.createSession('Ensaio');
  const person = r.addPerson('Ana'), equipment = r.addEquipment({ name: 'Mic', kind: 'microfone' });
  const board = r.addPhysicalDevice({ name: 'Ui24R', type: 'mesa' });
  const source = r.addSignalPoint({ type: 'equipment', label: 'Mic', direction: 'output', equipmentId: equipment.id });
  const port = r.addSignalPoint({ type: 'port', label: 'Entrada 1', direction: 'input', deviceId: board.id });
  const channel = r.addSignalPoint({ type: 'channel', label: 'Canal 1', direction: 'input', channel: 1 });
  const first = r.proposeSignalLink({ sessionId: session.id, fromPointId: source.id, toPointId: port.id, kind: 'physical' });
  r.confirmSignalLink(first.id, { origin: 'técnico' });
  const patch = r.proposeSignalLink({ sessionId: session.id, fromPointId: port.id, toPointId: channel.id, kind: 'patch' });
  r.confirmSignalLink(patch.id, { origin: 'técnico' });
  const proposal = r.createVoiceProposal({ sessionId: session.id, phrase: 'Ana usa o Mic no canal 1', origin: 'entrada 1',
    personId: person.id, equipmentId: equipment.id, channel: 1, authorized: true });
  const review = inspect(database, { intent: 'confirmar_voz', session: session.id, id: proposal.id });
  assert.equal(dispatchSoundcheckRelation(r, review, { authorized: true }).status, 'confirmado');
}));
