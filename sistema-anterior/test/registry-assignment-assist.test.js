import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { canonicalRegistryAssignmentIntent, dispatchRegistryAssignmentAssist, parseRegistryAssignmentAssist,
  reviewRegistryAssignmentAssist, validateRegistryAssignmentAssist, REGISTRY_ASSIGNMENT_INTENTS as I } from '../src/registry-assignment-assist.js';

async function fixture(fn) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-assignment-assist-'));
  const file = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(file); const reader = openRegistry(file, { readOnly: true, requireExisting: true }); const raw = new DatabaseSync(file);
  try { await fn({ registry, reader, raw }); } finally { raw.close(); reader.close(); registry.close(); await rm(directory, { recursive: true, force: true }); }
}
const auth = review => ({ allowed: true, scope: 'registry-assignment-assist', reviewId: review.id });

test('contrato canônico aceita apenas intent e parâmetros explícitos', () => {
  const valid = { intent: I.SOURCE, parameters: { session: 'Ensaio', person: 'Ana', equipment: 'Mic', channel: 3 } };
  assert.equal(canonicalRegistryAssignmentIntent(JSON.stringify(valid)), I.SOURCE);
  assert.equal(parseRegistryAssignmentAssist('propor vínculo para Ana'), null);
  assert.equal(validateRegistryAssignmentAssist({ ...valid, parameters: { ...valid.parameters, shell: 'delete' } }).valid, false);
  assert.equal(parseRegistryAssignmentAssist({ intent: I.SOURCE, parameters: { ...valid.parameters, channel: 25 } }), null);
  assert.equal(parseRegistryAssignmentAssist('propor vínculo de fonte na sessão "Ensaio" para pessoa "Ana", equipamento "Mic", canal 25'), null);
  assert.equal(parseRegistryAssignmentAssist('cadastrar retorno na sessão id 999999999999999999999, AUX 1'), null);
  const phrase = parseRegistryAssignmentAssist('propor vínculo de fonte na sessão "123" para pessoa id 4, equipamento "Mic", canal desconhecido');
  assert.deepEqual(phrase.parameters.session, { kind: 'name', value: '123' });
  assert.equal(phrase.parameters.channel, null);
  assert.equal(parseRegistryAssignmentAssist('não propor vínculo de fonte na sessão id 1 para pessoa id 2, equipamento id 3, canal 1'), null);
  assert.equal(parseRegistryAssignmentAssist('propor vínculo de fonte na sessão id 1 para pessoa id 2, equipamento id 3, canal 1 e cadastrar retorno na sessão id 1, AUX 2'), null);
});

test('revisa e despacha vínculo de fonte por nomes locais e revisões', async () => fixture(({ registry, reader }) => {
  const session = registry.createSession('Ensaio'); const person = registry.addPerson('Ana'); const equipment = registry.addEquipment({ name: 'Mic', kind: 'microfone' });
  const review = reviewRegistryAssignmentAssist(reader, { intent: I.SOURCE, parameters: { session: 'ensaio', person: person.id, equipment: 'Mic', channel: 3 } });
  assert.deepEqual(review.expectedReferences && Object.keys(review.expectedReferences).sort(), ['equipamento', 'pessoa', 'sessao']);
  assert.equal(dispatchRegistryAssignmentAssist(registry, review, auth(review)).status, 'proposto');
  assert.equal(registry.listAssignments(session.id)[0].equipmentId, equipment.id);
}));

test('revisa e despacha vínculo de retorno por ID/AUX dentro da sessão', async () => fixture(({ registry, reader }) => {
  registry.setAuxConfig(8); const session = registry.createSession('Ensaio'); const person = registry.addPerson('Ana');
  const monitorReturn = registry.addMonitorReturn({ sessionId: session.id, aux: 2 });
  const review = reviewRegistryAssignmentAssist(reader, { intent: I.RETURN, parameters: { session: session.id, person: 'Ana', return: 'AUX 2' } });
  assert.equal(review.monitorReturn.id, monitorReturn.id);
  assert.equal(dispatchRegistryAssignmentAssist(registry, review, auth(review)).status, 'proposto');
  assert.equal(registry.listMonitorAssignments(session.id)[0].personId, person.id);
}));

test('cria retorno revisado com sessão e configuração atuais', async () => fixture(({ registry, reader }) => {
  registry.setAuxConfig(4); const session = registry.createSession('Ensaio');
  const review = reviewRegistryAssignmentAssist(reader, { intent: I.CREATE_RETURN, parameters: { session: session.id, aux: 4 } });
  assert.equal(dispatchRegistryAssignmentAssist(registry, review, auth(review)).aux, 4);
}));

test('nomes numéricos entre aspas continuam nomes, IDs exigem marcador explícito', async () => fixture(({ registry, reader }) => {
  const session = registry.createSession('123'); registry.addPerson('456'); registry.addEquipment({ name: '789', kind: 'microfone' });
  const review = reviewRegistryAssignmentAssist(reader, 'propor vínculo de fonte na sessão "123" para pessoa "456", equipamento "789", canal 2');
  assert.equal(review.session.id, session.id);
  assert.equal(review.person.name, '456');
  assert.equal(review.equipment.name, '789');
}));

test('recusa referências ambíguas, ausentes, retorno fora da sessão e sem configuração', async () => fixture(({ registry, reader }) => {
  registry.setAuxConfig(8); const session = registry.createSession('Ensaio'); const other = registry.createSession('Ensaio');
  registry.addPerson('Ana'); registry.addPerson('ana'); registry.addEquipment({ name: 'Mic', kind: 'microfone' });
  const foreign = registry.addMonitorReturn({ sessionId: other.id, aux: 1 });
  assert.throws(() => reviewRegistryAssignmentAssist(reader, { intent: I.SOURCE, parameters: { session: 'Ensaio', person: 'Ana', equipment: 'Mic', channel: 1 } }), error => error.code === 'reference_ambiguous' && error.reference === 'Ensaio' && error.matches.length === 2);
  assert.throws(() => reviewRegistryAssignmentAssist(reader, { intent: I.SOURCE, parameters: { session: session.id, person: 'Ana', equipment: 'ausente', channel: 1 } }), error => error.code === 'reference_ambiguous' && error.reference === 'Ana' && error.matches.length === 2);
  assert.throws(() => reviewRegistryAssignmentAssist(reader, { intent: I.SOURCE, parameters: { session: session.id, person: 'Ausente', equipment: 'Mic', channel: 1 } }), error => error.code === 'reference_not_found' && error.reference === 'Ausente' && error.matches.length === 0);
  assert.throws(() => reviewRegistryAssignmentAssist(reader, { intent: I.RETURN, parameters: { session: session.id, person: registry.listPeople()[0].id, return: foreign.id } }), /Retorno não encontrado/);
}));

test('cadastro assistido recusa AUX ausente', async () => fixture(({ registry, reader }) => {
  const session = registry.createSession('Ensaio');
  assert.throws(() => reviewRegistryAssignmentAssist(reader, { intent: I.CREATE_RETURN, parameters: { session: session.id, aux: 1 } }), /AUX não configurada/);
}));

test('autorização vinculada à revisão é exigida e recusa não grava', async () => fixture(({ registry, reader }) => {
  const session = registry.createSession('Ensaio'); registry.addPerson('Ana'); registry.addEquipment({ name: 'Mic', kind: 'microfone' });
  const review = reviewRegistryAssignmentAssist(reader, { intent: I.SOURCE, parameters: { session: session.id, person: 'Ana', equipment: 'Mic', channel: 1 } });
  assert.throws(() => dispatchRegistryAssignmentAssist(registry, review, { ...auth(review), reviewId: 'outra' }), /Autorização explícita/);
  assert.equal(registry.listAssignments(session.id).length, 0);
}));

test('domínio revalida revisões em transação e não grava em alterações concorrentes', async () => fixture(({ registry, reader, raw }) => {
  const session = registry.createSession('Ensaio'); const person = registry.addPerson('Ana'); registry.addEquipment({ name: 'Mic', kind: 'microfone' });
  const review = reviewRegistryAssignmentAssist(reader, { intent: I.SOURCE, parameters: { session: session.id, person: person.id, equipment: 'Mic', channel: 1 } });
  raw.prepare('UPDATE people SET name=? WHERE id=?').run('Ana atualizada', person.id);
  assert.throws(() => dispatchRegistryAssignmentAssist(registry, review, auth(review)), /alterada ou removida desde a revisão/);
  assert.equal(registry.listAssignments(session.id).length, 0);
}));

test('proposta de retorno e criação recusam revisões vencidas sem gravação', async () => fixture(({ registry, reader, raw }) => {
  registry.setAuxConfig(8); const session = registry.createSession('Ensaio'); const person = registry.addPerson('Ana');
  const monitorReturn = registry.addMonitorReturn({ sessionId: session.id, aux: 1 });
  const proposal = reviewRegistryAssignmentAssist(reader, { intent: I.RETURN, parameters: { session: session.id, person: person.id, return: monitorReturn.id } });
  raw.prepare('UPDATE monitor_returns SET aux=2 WHERE id=?').run(monitorReturn.id);
  assert.throws(() => dispatchRegistryAssignmentAssist(registry, proposal, auth(proposal)), /alterado desde a revisão/);
  assert.equal(registry.listMonitorAssignments(session.id).length, 0);
  const create = reviewRegistryAssignmentAssist(reader, { intent: I.CREATE_RETURN, parameters: { session: session.id, aux: 3 } });
  raw.prepare('UPDATE monitor_config SET aux_count=? WHERE id=1').run(6);
  assert.throws(() => dispatchRegistryAssignmentAssist(registry, create, auth(create)), /alterado desde a revisão/);
  assert.equal(registry.listMonitorReturns(session.id).length, 1);
}));
