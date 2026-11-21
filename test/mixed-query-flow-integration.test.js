import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import os from 'node:os';
import path from 'node:path';
import { createLocalService } from '../src/local-service.js';
import { createServiceLlm } from '../src/service-llm.js';
import { openRegistry } from '../src/registry.js';

const key = 'fake-jev-key';
const simple = 'Mesa, mute canal 3 e listar pessoas';
const referenced = 'Mesa, cadastrar pessoa "Bia" e mostrar formação da sessão "Ensaio"';
async function makeService(t, { utterance = simple, choices, failMixer = false } = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mixed-query-flow-'));
  const dbPath = path.join(directory, 'cadastros.sqlite');
  const db = openRegistry(dbPath);
  const session = db.createSession('Ensaio'), group = db.addTeam('Louvor'), person = db.addPerson('Ana');
  const mic = db.addEquipment({ name: 'Mic', kind: 'microfone', color: 'Azul' });
  db.addEquipment({ name: 'Mic B', kind: 'microfone', color: 'Preto' });
  const assignment = db.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: mic.id, channel: 1 });
  db.confirmAssignment(assignment.id);
  db.bindInputSource({ sessionId: session.id, inputId: 'principal', assignmentId: assignment.id });
  db.addTeamMember({ teamId: group.id, personId: person.id });
  db.addSessionTeam({ sessionId: session.id, teamId: group.id }); db.close();
  let phrase = utterance, captures = 0;
  const calls = [], sent = [];
  const voice = { start: async () => {}, stop: async () => {}, getStatus: () => ({ state: 'ready', error: null }),
    transcribe: async () => { captures += 1; return phrase; } };
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: key }, fetchImpl: async (url, options) => {
    const body = JSON.parse(options.body); calls.push({ url, body });
    const questions = body.questions ?? {}, ids = Object.keys(questions), answers = {};
    ids.forEach((id, i) => {
      const criteria = questions[id].criteria ?? {};
      const expected = Object.keys(criteria).find(name => name !== 'other');
      answers[id] = { type: 'choice', choice: choices?.[i] ?? expected ?? 'other', confidence: 0.99 };
    });
    return { ok: true, json: async () => ({ answers }) };
  } });
  llm.configure({ provider: 'jev', model: 'integration-test', dailyLimit: 20 });
  const service = await createLocalService({ port: 0, runtimeDirectory: directory, llm,
    readConfig: async () => ({ ip: '192.0.2.1' }), createVoice: () => voice,
    createConnection: options => {
      options.onStatus('conectada');
      return { status: 'conectada', start() {}, stop: async () => {}, isConnected: () => true,
        mixer: { master: { input: channel => ({
          mute: () => { sent.push({ action: 'mute', channel }); if (failMixer) throw new Error('fake mixer fail'); },
          unmute: () => sent.push({ action: 'unmute', channel }),
          setFaderLevelDB: dbValue => sent.push({ action: 'fader', channel, db: dbValue }),
        }) } } };
    } });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const request = (route, body, token = manifest.token, headers = {}) => globalThis.fetch(
    'http://127.0.0.1:' + service.address.port + route, { method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { 'x-soundcraft-token': token } : {}), ...headers },
      body: JSON.stringify(body) });
  const post = async (route, body, token = manifest.token, headers = {}) => {
    const response = await request(route, body, token, headers);
    const raw = await response.text();
    return { http: response.status, body: raw ? JSON.parse(raw) : null };
  };
  const setup = async () => {
    assert.equal((await post('/commands/mode', { mode: 'passage' })).body.ok, true);
    assert.equal((await post('/commands/session', { sessionId: session.id })).body.ok, true);
    assert.equal((await post('/voice/start', { inputId: 'principal' })).body.status, 'ready');
  };
  t.after(async () => { await service.close(); await rm(directory, { recursive: true, force: true }); });
  return { directory, dbPath, service, manifest, llm, calls, sent, session, group, person, mic, get captures() { return captures; },
    get phrase() { return phrase; }, set phrase(value) { phrase = value; }, request, post, setup };
}
async function capture(ctx, consent = true) {
  return (await ctx.post('/voice/capture', { inputId: 'principal', consentToProvider: consent })).body;
}
const readDb = (ctx, callback) => { const db = openRegistry(ctx.dbPath, { readOnly: true, requireExisting: true }); try { return callback(db); } finally { db.close(); } };

test('uma captura e uma chamada Jev geram proposta; mixer e consulta simples só produzem efeitos na confirmação', async t => {
  const ctx = await makeService(t, { utterance: simple, choices: ['mute', 'pessoas'] });
  await ctx.setup();
  const proposal = await capture(ctx);
  assert.equal(proposal.status, 'proposal');
  assert.deepEqual(proposal.mixedBatch.actions.map(x => [x.index, x.family]), [[0, 'mixer'], [1, 'registry_query']]);
  assert.equal(ctx.captures, 1); assert.equal(ctx.calls.length, 1);
  assert.doesNotMatch(JSON.stringify(ctx.calls[0].body), /Ensaio|Louvor|Ana|Mic/u);
  assert.deepEqual(ctx.sent, []);
  const confirmed = (await ctx.post('/commands/confirm', { id: proposal.id })).body;
  assert.equal(confirmed.status, 'batch-completed');
  assert.deepEqual(confirmed.results.map(x => [x.index, x.status]), [[0, 'sent_unverified'], [1, 'queried']]);
  assert.deepEqual(confirmed.results[1].result.items.map(x => x.name), ['Ana']);
  assert.deepEqual(ctx.sent, [{ action: 'mute', channel: 3 }]);
  assert.equal(readDb(ctx, db => db.listPeople().length), 1);
  assert.equal(ctx.captures, 1); assert.equal(ctx.calls.length, 1);
});

test('consultas simples, referenciadas e filtradas revalidam localmente e devolvem dados atuais', async t => {
  const ctx = await makeService(t, { utterance: 'Mesa, listar pessoas e cadastrar grupo "Vozes"', choices: ['pessoas', 'grupo'] });
  await ctx.setup();
  const proposal = await capture(ctx);
  assert.equal(proposal.status, 'proposal');
  assert.deepEqual(proposal.mixedBatch.actions.map(x => x.family), ['registry_query', 'registry_creation']);
  assert.doesNotMatch(JSON.stringify(ctx.calls[0].body), /Bia|Ensaio|Louvor|Ana/u);
  const external = openRegistry(ctx.dbPath); external.addPerson('Caio'); external.close();
  const result = (await ctx.post('/commands/confirm', { id: proposal.id })).body;
  assert.equal(result.status, 'batch-completed');
  assert.deepEqual(result.results.map(x => x.status), ['queried', 'committed']);
  assert.deepEqual(result.results[0].result.items.map(x => x.name), ['Ana', 'Caio']);

  const refCtx = await makeService(t, { utterance: 'Mesa, mostrar formação da sessão "Ensaio" e mute canal 3', choices: ['formacao', 'mute'] });
  await refCtx.setup();
  const refProposal = await capture(refCtx);
  assert.equal(refProposal.status, 'proposal');
  assert.deepEqual(refProposal.mixedBatch.actions.map(x => x.family), ['registry_query', 'mixer']);
  assert.deepEqual(refProposal.mixedBatch.actions[0].display.references.ref, { kind: 'sessao', id: refCtx.session.id, name: 'Ensaio' });
  assert.doesNotMatch(JSON.stringify(refCtx.calls[0].body), /Ensaio|Louvor|Ana/u);
  const refResult = (await refCtx.post('/commands/confirm', { id: refProposal.id })).body;
  assert.equal(refResult.status, 'batch-completed');
  assert.deepEqual(refResult.results.map(x => x.status), ['queried', 'sent_unverified']);

  const filterCtx = await makeService(t, { utterance: 'Mesa, cadastrar grupo "Vozes" e listar equipamentos de cor "Azul"', choices: ['grupo', 'equipamentos'] });
  await filterCtx.setup();
  const filterProposal = await capture(filterCtx);
  assert.equal(filterProposal.status, 'proposal');
  assert.deepEqual(filterProposal.mixedBatch.actions.map(x => x.family), ['registry_creation', 'registry_query']);
  assert.equal(filterProposal.mixedBatch.actions[1].display.color, 'Azul');
  assert.doesNotMatch(JSON.stringify(filterCtx.calls[0].body), /Azul|Mic/u);
  const filtered = (await filterCtx.post('/commands/confirm', { id: filterProposal.id })).body;
  assert.equal(filtered.status, 'batch-completed');
  assert.deepEqual(filtered.results.map(x => x.status), ['committed', 'queried']);
  assert.deepEqual(filtered.results[1].result.items.map(x => x.name), ['Mic']);
});

test('token, Origin, consentimento e autorização são verificados antes dos efeitos', async t => {
  const ctx = await makeService(t);
  await ctx.setup();
  assert.equal((await ctx.request('/voice/capture', { inputId: 'principal', consentToProvider: true }, null)).status, 401);
  assert.equal((await ctx.post('/voice/capture', { inputId: 'principal', consentToProvider: true }, ctx.manifest.token, { origin: 'http://localhost' })).http, 403);
  const noConsent = await capture(ctx, false);
  assert.equal(noConsent.status, 'consent-required');
  assert.equal(ctx.calls.length, 0); assert.equal(ctx.captures, 1);
  const proposal = await capture(ctx, true);
  assert.equal(proposal.status, 'proposal');
  assert.equal((await ctx.request('/commands/confirm', { id: proposal.id }, null)).status, 401);
  assert.deepEqual(ctx.sent, []);
  assert.equal((await ctx.post('/commands/confirm', { id: proposal.id })).body.status, 'batch-completed');
});

test('homônimos, ausências e referências alteradas bloqueiam a consulta em lote', async t => {
  const duplicateCtx = await makeService(t, { utterance: referenced, choices: ['pessoa', 'formacao'] });
  await duplicateCtx.setup();
  let db = openRegistry(duplicateCtx.dbPath); db.createSession('ENSAIO'); db.close();
  const duplicate = await capture(duplicateCtx);
  assert.equal(duplicate.status, 'clarification'); assert.equal(duplicate.reason, 'reference_ambiguous');
  assert.equal(duplicate.matches.length, 2);
  assert.doesNotMatch(JSON.stringify(duplicateCtx.calls[0].body), /Bia|Ensaio/u);

  const absentCtx = await makeService(t, { utterance: 'Mesa, cadastrar pessoa "Bia" e mostrar formação da sessão "Inexistente"', choices: ['pessoa', 'formacao'] });
  await absentCtx.setup();
  const absent = await capture(absentCtx);
  assert.equal(absent.status, 'clarification'); assert.equal(absent.reason, 'reference_not_found');

  const staleCtx = await makeService(t, { utterance: referenced, choices: ['pessoa', 'formacao'] });
  await staleCtx.setup();
  const ready = await capture(staleCtx);
  assert.equal(ready.status, 'proposal');
  const raw = new DatabaseSync(staleCtx.dbPath);
  raw.prepare('UPDATE sessions SET name=? WHERE id=?').run('Alterada depois', staleCtx.session.id); raw.close();
  const stale = (await staleCtx.post('/commands/confirm', { id: ready.id })).body;
  assert.equal(stale.status, 'batch-partial');
  assert.equal(stale.results[0].status, 'committed'); assert.equal(stale.results[1].status, 'stale');
  assert.deepEqual(staleCtx.sent, []);
});

test('cancelamento, perda de contexto e falha parcial não repetem efeitos', async t => {
  const cancelCtx = await makeService(t);
  await cancelCtx.setup();
  const cancelledProposal = await capture(cancelCtx);
  assert.equal(cancelledProposal.status, 'proposal');
  assert.equal(cancelledProposal.results, undefined);
  assert.equal((await cancelCtx.post('/commands/cancel', { id: cancelledProposal.id })).body.status, 'cancelled');
  assert.equal((await cancelCtx.post('/commands/confirm', { id: cancelledProposal.id })).body.status, 'not-found');
  assert.deepEqual(cancelCtx.sent, []);

  const contextCtx = await makeService(t);
  await contextCtx.setup();
  const contextProposal = await capture(contextCtx);
  assert.equal(contextProposal.status, 'proposal');
  const db = openRegistry(contextCtx.dbPath); const extra = db.addTeam('Contexto mudou');
  db.addSessionTeam({ sessionId: contextCtx.session.id, teamId: extra.id }); db.close();
  const stale = (await contextCtx.post('/commands/confirm', { id: contextProposal.id })).body;
  assert.equal(stale.status, 'batch-stale'); assert.equal(contextCtx.sent.length, 0);

  const partialCtx = await makeService(t, { utterance: 'Mesa, listar pessoas e mute canal 3', choices: ['pessoas', 'mute'], failMixer: true });
  await partialCtx.setup();
  const proposal = await capture(partialCtx);
  assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
  const partial = (await partialCtx.post('/commands/confirm', { id: proposal.id })).body;
  assert.equal(partial.status, 'batch-partial');
  assert.deepEqual(partial.results.map(x => x.status), ['queried', 'unknown_delivery']);
  assert.deepEqual(partial.results[0].result.items.map(x => x.name), ['Ana']);
  assert.equal((await partialCtx.post('/commands/confirm', { id: proposal.id })).body.status, 'not-found');
  assert.equal(partialCtx.captures, 1); assert.equal(partialCtx.calls.length, 1);
});

test('consulta simples antiga permanece disponível pelo endpoint anterior', async t => {
  const ctx = await makeService(t);
  await ctx.setup();
  const response = await ctx.post('/llm/registry-query', { text: 'listar pessoas', consent: true });
  assert.equal(response.body.status, 'ok');
  assert.deepEqual(response.body.items.map(x => x.name), ['Ana']);
});
