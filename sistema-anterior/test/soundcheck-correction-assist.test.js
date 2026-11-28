import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { soundcheckRevision } from '../src/soundcheck-review.js';
import { parseSoundcheckCorrectionAssist, reviewSoundcheckCorrectionAssist, dispatchSoundcheckCorrectionAssist,
  validateSoundcheckCorrectionAssist, SOUNDCHECK_CORRECTION_INTENTS as I } from '../src/soundcheck-correction-assist.js';

async function fixture(callback) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-correction-assist-'));
  const filename = path.join(directory, 'registry.sqlite'); const registry = openRegistry(filename);
  const reader = openRegistry(filename, { readOnly: true, requireExisting: true }); const raw = new DatabaseSync(filename);
  try { await callback({ directory, filename, registry, reader, raw }); }
  finally { raw.close(); reader.close(); registry.close(); await rm(directory, { recursive: true, force: true }); }
}
const auth = review => ({ authorized: true, scope: 'soundcheck-correction-assist', reviewId: review.id });
function setupRefs(registry) {
  const session = registry.createSession('Ensaio'), person = registry.addPerson('Ana'), otherPerson = registry.addPerson('Bia');
  const equipment = registry.addEquipment({ name: 'Mic A', kind: 'microfone' }), otherEquipment = registry.addEquipment({ name: 'Mic B', kind: 'microfone' });
  return { session, person, otherPerson, equipment, otherEquipment };
}
function sourceProposal(registry, r) { return registry.proposeAssignment({ sessionId: r.session.id, personId: r.person.id, equipmentId: r.equipment.id, channel: 1 }); }
function voiceProposal(registry, r) { return registry.createVoiceProposal({ sessionId: r.session.id, phrase: 'voz original', origin: 'entrada local', personId: r.person.id, equipmentId: r.equipment.id, channel: 1, authorized: true }); }
function baseProposal(intent, id, session, person, equipment, channel) { return { intent, parameters: { id, session, person, equipment, channel } }; }

test('parser fechado suporta correção de fonte/voz e substituição; rejeita omissão e segunda ação', () => {
  assert.equal(parseSoundcheckCorrectionAssist('corrigir vínculo id 7 da sessão "Ensaio" para pessoa id 2 equipamento "Mic B" canal desconhecido').parameters.channel, null);
  assert.equal(parseSoundcheckCorrectionAssist('corrigir voz id 8 da sessão id 3 para pessoa desconhecido equipamento desconhecido canal 4').parameters.person, null);
  assert.equal(parseSoundcheckCorrectionAssist('substituir vínculo id 7 da sessão id 3 para pessoa id 2 equipamento id 4 canal 1').intent, I.REPLACE_SOURCE);
  assert.equal(parseSoundcheckCorrectionAssist('corrigir voz id 8 da sessão id 3 para pessoa id 2 equipamento id 4 canal 2 e corrigir vínculo id 7 da sessão id 3 para pessoa id 2 equipamento id 4 canal 2'), null);
  assert.equal(validateSoundcheckCorrectionAssist(baseProposal(I.SOURCE, 7, 3, 2, 4, 25)).valid, false);
  assert.equal(parseSoundcheckCorrectionAssist(baseProposal(I.SOURCE, 7, 3, 2, null, 1)), null);
});

test('corrige vínculo fonte com referências locais e revisão transacional; mantém status proposto', async () => fixture(({ registry, reader }) => {
  const r = setupRefs(registry), item = sourceProposal(registry, r);
  const review = reviewSoundcheckCorrectionAssist(reader, baseProposal(I.SOURCE, item.id, r.session.id, r.otherPerson.id, r.otherEquipment.id, null));
  const changed = dispatchSoundcheckCorrectionAssist(registry, review, auth(review));
  assert.equal(changed.status, 'proposto'); assert.equal(changed.personId, r.otherPerson.id); assert.equal(changed.channel, null);
}));

test('corrige voz com referências conhecidas ou explicitamente desconhecidas', async () => fixture(({ registry, reader }) => {
  const r = setupRefs(registry), item = voiceProposal(registry, r);
  const review = reviewSoundcheckCorrectionAssist(reader, baseProposal(I.VOICE, item.id, r.session.id, null, r.otherEquipment.id, 5));
  const changed = dispatchSoundcheckCorrectionAssist(registry, review, auth(review));
  assert.equal(changed.status, 'proposto'); assert.equal(changed.personId, null); assert.equal(changed.equipmentId, r.otherEquipment.id); assert.equal(changed.channel, 5);
}));

test('substituição revisada arquiva fonte, preserva entradas no histórico e cria nova proposta', async () => fixture(({ registry, reader }) => {
  const r = setupRefs(registry), old = sourceProposal(registry, r);
  registry.confirmAssignment(old.id, { expectedRevision: soundcheckRevision('vinculo', old) });
  const binding = registry.bindInputSource({ sessionId: r.session.id, inputId: 'input-1', assignmentId: old.id });
  const review = reviewSoundcheckCorrectionAssist(reader, baseProposal(I.REPLACE_SOURCE, old.id, r.session.id, r.otherPerson.id, r.otherEquipment.id, 2));
  assert.deepEqual(review.entradasAssociadas.map(item => item.inputId), ['input-1']);
  const result = dispatchSoundcheckCorrectionAssist(registry, review, auth(review));
  assert.equal(result.anterior.status, 'revogado'); assert.equal(result.proposta.status, 'proposto');
  assert.deepEqual(JSON.parse(JSON.stringify(result.entradasDesvinculadas)), [{ inputId: binding.inputId, bindingId: binding.bindingId }]);
  assert.deepEqual(registry.listInputSources(r.session.id), []);
  assert.equal(registry.listRetiredAssignments(r.session.id)[0].replacementId, result.proposta.id);
}));

test('autorização deve corresponder à revisão e recusas não mutam', async () => fixture(({ registry, reader }) => {
  const r = setupRefs(registry), item = sourceProposal(registry, r);
  const review = reviewSoundcheckCorrectionAssist(reader, baseProposal(I.SOURCE, item.id, r.session.id, r.otherPerson.id, r.otherEquipment.id, 2));
  assert.throws(() => dispatchSoundcheckCorrectionAssist(registry, review, { ...auth(review), reviewId: 'different' }), /Autorização explícita/);
  assert.equal(registry.listAssignments(r.session.id)[0].personId, r.person.id);
}));

test('nomes ambíguos e ausentes resultam em erro tipado sem selecionar arbitrariamente', async () => fixture(({ registry, reader }) => {
  const r = setupRefs(registry), item = sourceProposal(registry, r); registry.addPerson('Ana');
  assert.throws(() => reviewSoundcheckCorrectionAssist(reader, baseProposal(I.SOURCE, item.id, 'Ensaio', 'Ana', 'Mic B', 2)), error => error.code === 'reference_ambiguous' && error.matches.length === 2);
  assert.throws(() => reviewSoundcheckCorrectionAssist(reader, baseProposal(I.SOURCE, item.id, r.session.id, 'Inexistente', r.otherEquipment.id, 2)), error => error.code === 'reference_not_found' && error.matches.length === 0);
}));

test('revisões de proposta, referências e entradas bloqueiam correção/substituição concorrente', async t => {
  const cases = [
    ['source-reference', I.SOURCE, (registry, r) => sourceProposal(registry, r), (db, r) => db.prepare('UPDATE people SET name=? WHERE id=?').run('Bia alterada', r.otherPerson.id), 'person'],
    ['voice-reference', I.VOICE, (registry, r) => voiceProposal(registry, r), (db, r) => db.prepare('UPDATE equipment SET name=? WHERE id=?').run('Mic B alterado', r.otherEquipment.id), 'equipment'],
    ['source-entry', I.REPLACE_SOURCE, (registry, r) => { const item = sourceProposal(registry, r); registry.confirmAssignment(item.id, { expectedRevision: soundcheckRevision('vinculo', item) }); registry.bindInputSource({ sessionId: r.session.id, inputId: 'input-1', assignmentId: item.id }); return item; }, (db) => db.prepare('UPDATE input_sources SET binding_id=? WHERE input_id=?').run('00000000-0000-4000-8000-000000000000', 'input-1'), 'entry'],
  ];
  for (const [name, intent, create, mutate, kind] of cases) await t.test(name, async () => fixture(({ registry, reader, raw }) => {
    const r = setupRefs(registry), item = create(registry, r);
    const review = reviewSoundcheckCorrectionAssist(reader, baseProposal(intent, item.id, r.session.id, r.otherPerson.id, r.otherEquipment.id, 2));
    mutate(raw, r);
    assert.throws(() => dispatchSoundcheckCorrectionAssist(registry, review, auth(review)), error => /alterad|removid|Revisão/i.test(error.message));
    if (kind === 'source') assert.equal(registry.listAssignments(r.session.id)[0].personId, r.person.id);
    if (kind === 'voice') assert.equal(registry.listVoiceProposals(r.session.id)[0].equipmentId, r.equipment.id);
    if (kind === 'entry') assert.equal(registry.listRetiredAssignments(r.session.id).length, 0);
  }));
});
