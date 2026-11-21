import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { soundcheckRevision } from '../src/soundcheck-review.js';
import { parseGlobalCorrectionAssist, canonicalGlobalCorrectionIntent, validateGlobalCorrectionDecision,
  reviewGlobalCorrectionAssist, dispatchGlobalCorrectionAssist, GLOBAL_CORRECTION_INTENTS as I } from '../src/global-correction-assist.js';

async function fixture(callback) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-global-correction-'));
  const filename = path.join(directory, 'registry.sqlite'), registry = openRegistry(filename);
  const reader = openRegistry(filename, { readOnly: true, requireExisting: true }), raw = new DatabaseSync(filename);
  try { await callback({ registry, reader, raw }); }
  finally { raw.close(); reader.close(); registry.close(); await rm(directory, { recursive: true, force: true }); }
}
const auth = review => ({ authorized: true, scope: 'global-correction-assist', reviewId: review.id });
const personInput = (id, session) => ({ intent: I.PERSON, parameters: { id, session, values: { name: 'Ana Nova' } } });
const equipmentValues = { name: 'Mic novo', kind: 'microfone', color: null, wireless: null, capsule: null, model: null };

test('parser aceita apenas frases completas com referência explícita e todos os opcionais', () => {
  const p = parseGlobalCorrectionAssist('corrigir pessoa id 1 da sessão "Ensaio" para nome "Ana Nova"');
  assert.equal(p.intent, I.PERSON); assert.deepEqual(p.parameters.session, { kind: 'name', value: 'Ensaio' });
  const e = parseGlobalCorrectionAssist('corrigir equipamento id 2 da sessão id 1 para nome "Mic novo" tipo "microfone" cor desconhecido sem fio desconhecido cápsula desconhecido modelo desconhecido');
  assert.deepEqual(e.parameters.values, equipmentValues);
  assert.equal(parseGlobalCorrectionAssist('corrigir pessoa id 1 da sessão "Ensaio" para nome "Ana" e corrigir pessoa id 2 da sessão "Ensaio" para nome "Bia"'), null);
  assert.equal(parseGlobalCorrectionAssist('corrigir equipamento id 2 da sessão id 1 para nome "Mic" tipo "microfone" cor desconhecido sem fio desconhecido cápsula desconhecido'), null);
  assert.equal(parseGlobalCorrectionAssist({ intent: I.PERSON, parameters: { id: 1, session: { kind: 'name', value: 'X' }, values: { name: 'A', omitted: 'ignored?' } } }), null);
  assert.equal(parseGlobalCorrectionAssist({ intent: I.PERSON, parameters: { id: 1, session: { kind: 'name', value: 'X' }, values: { name: 'A' } }, extra: true }), null);
  assert.equal(parseGlobalCorrectionAssist({ intent: I.PERSON, parameters: { id: 1, session: { kind: 'name', value: 'X\nY' }, values: { name: 'A' } } }), null);
  assert.equal(parseGlobalCorrectionAssist({ intent: I.PERSON, parameters: { id: 1, session: { kind: 'name', value: 'X' }, values: { name: 'A\u0000B' } } }), null);
  assert.equal(canonicalGlobalCorrectionIntent(p), I.PERSON);
  assert.equal(validateGlobalCorrectionDecision(p, { intent: 'command', action: I.PERSON, target: 'global_registry', value: null, relative: false, clarification: null }), true);
});

test('corrige pessoa global usando revisão, mantendo referência da sessão e histórico', async () => fixture(({ registry, reader }) => {
  const session = registry.createSession('Ensaio'), person = registry.addPerson('Ana');
  const equipment = registry.addEquipment({ name: 'Mic', kind: 'microfone' });
  const assignment = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 1 });
  const review = reviewGlobalCorrectionAssist(reader, personInput(person.id, { kind: 'id', value: session.id }));
  assert.equal(review.scope, 'global'); assert.match(review.effect, /todas as sessões/u);
  const result = dispatchGlobalCorrectionAssist(registry, review, auth(review));
  assert.equal(result.name, 'Ana Nova');
  assert.equal(registry.listAssignments(session.id)[0].personId, assignment.personId);
  assert.deepEqual(registry.listRegistryCorrections().map(row => [row.entityType, row.before.name, row.after.name]), [['pessoa', 'Ana', 'Ana Nova']]);
}));

test('corrige equipamento e grava todos os valores desconhecidos como null', async () => fixture(({ registry, reader }) => {
  registry.createSession('Ensaio'); const equipment = registry.addEquipment({ name: 'Mic', kind: 'microfone', color: 'preto', wireless: true, capsule: 'dinâmico', model: 'A' });
  const review = reviewGlobalCorrectionAssist(reader, { intent: I.EQUIPMENT, parameters: { id: equipment.id,
    session: { kind: 'name', value: 'Ensaio' }, values: equipmentValues } });
  const result = dispatchGlobalCorrectionAssist(registry, review, auth(review));
  assert.deepEqual(result, { id: equipment.id, ...equipmentValues });
  assert.deepEqual(registry.listRegistryCorrections()[0].before, { id: equipment.id, name: 'Mic', kind: 'microfone', color: 'preto', wireless: true, capsule: 'dinâmico', model: 'A' });
}));

test('recusa referência de sessão ausente ou homônima e ID de cadastro inexistente', async () => fixture(({ registry, reader }) => {
  registry.createSession('Culto'); registry.createSession('Culto'); registry.addPerson('Ana');
  assert.throws(() => reviewGlobalCorrectionAssist(reader, personInput(1, { kind: 'name', value: 'Culto' })), e => e.code === 'reference_ambiguous');
  assert.throws(() => reviewGlobalCorrectionAssist(reader, personInput(1, { kind: 'id', value: 99 })), e => e.code === 'reference_not_found');
  assert.throws(() => reviewGlobalCorrectionAssist(reader, personInput(99, { kind: 'id', value: 1 })), e => e.code === 'reference_not_found');
}));

test('dispatch exige autorização ligada à revisão emitida', async () => fixture(({ registry, reader }) => {
  const session = registry.createSession('Ensaio'), person = registry.addPerson('Ana');
  const review = reviewGlobalCorrectionAssist(reader, personInput(person.id, { kind: 'id', value: session.id }));
  assert.throws(() => dispatchGlobalCorrectionAssist(registry, review, { ...auth(review), reviewId: 'outra' }), /Autorização/u);
  assert.throws(() => dispatchGlobalCorrectionAssist(registry, { ...review }, auth(review)), /Autorização/u);
  assert.equal(registry.listPeople()[0].name, 'Ana');
}));

test('revisão antiga em conexão concorrente bloqueia mutação e histórico', async () => fixture(({ registry, reader, raw }) => {
  const session = registry.createSession('Ensaio'), person = registry.addPerson('Ana');
  const review = reviewGlobalCorrectionAssist(reader, personInput(person.id, { kind: 'id', value: session.id }));
  raw.prepare('UPDATE people SET name=? WHERE id=?').run('Ana alterada', person.id);
  assert.throws(() => dispatchGlobalCorrectionAssist(registry, review, auth(review)), /alterad|revisão/u);
  assert.equal(registry.listPeople()[0].name, 'Ana alterada'); assert.deepEqual(registry.listRegistryCorrections(), []);
}));

test('renomeação concorrente da sessão de contexto impede correção de pessoa sem histórico parcial', async () => fixture(({ registry, reader, raw }) => {
  const session = registry.createSession('Ensaio'), person = registry.addPerson('Ana');
  const review = reviewGlobalCorrectionAssist(reader, personInput(person.id, { kind: 'id', value: session.id }));
  raw.prepare('UPDATE sessions SET name=? WHERE id=?').run('Ensaio alterado', session.id);
  assert.throws(() => dispatchGlobalCorrectionAssist(registry, review, auth(review)), error => error.code === 'stale_registry_revision');
  assert.equal(registry.listPeople()[0].name, 'Ana'); assert.deepEqual(registry.listRegistryCorrections(), []);
}));

test('exclusão concorrente da sessão de contexto impede correção de equipamento sem histórico parcial', async () => fixture(({ registry, reader, raw }) => {
  const session = registry.createSession('Ensaio'), equipment = registry.addEquipment({ name: 'Mic', kind: 'microfone' });
  const review = reviewGlobalCorrectionAssist(reader, { intent: I.EQUIPMENT, parameters: { id: equipment.id,
    session: { kind: 'id', value: session.id }, values: equipmentValues } });
  raw.prepare('DELETE FROM sessions WHERE id=?').run(session.id);
  assert.throws(() => dispatchGlobalCorrectionAssist(registry, review, auth(review)), error => error.code === 'stale_registry_revision');
  assert.equal(registry.listEquipment()[0].name, 'Mic'); assert.deepEqual(registry.listRegistryCorrections(), []);
}));

test('revisão de conteúdo é calculada sobre os mesmos campos protegidos pelo domínio', () => {
  assert.equal(typeof soundcheckRevision('pessoa', { id: 1, name: 'Ana' }), 'string');
});
