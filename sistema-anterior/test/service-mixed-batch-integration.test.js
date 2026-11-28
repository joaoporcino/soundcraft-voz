import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createServiceCommandFlow } from '../src/service-command-flow.js';
import { createMixedRegistryAdapter } from '../src/mixed-registry-adapter.js';
import { openRegistry } from '../src/registry.js';
import { parseMixedBatch, projectMixedBatchForProvider } from '../src/mixed-batch-contract.js';

const phrase = 'Mesa, muta canal 3 e cadastrar pessoa "Ana"';
const itemsFor = text => projectMixedBatchForProvider(parseMixedBatch(text)).map(item => ({ ...item, confidence: 0.95 }));
const provider = (onCall = () => {}) => ({ status: () => ({ available: true }), getRevision: () => 7,
  interpretMixedBatch: async ({ text, consent }) => { onCall({ text, consent }); return itemsFor(text); } });

async function seedRegistry(directory) {
  const registry = openRegistry(path.join(directory, 'cadastros.sqlite'));
  registry.close();
}

async function withDirectFlow(t, options = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-mixed-flow-'));
  await seedRegistry(directory);
  let flow;
  const sent = [];
  flow = createServiceCommandFlow({ modeConfig: { passageInputs: ['mic-a', 'mic-b'], masterInputId: null },
    provider: options.provider ?? provider(), registryPath: path.join(directory, 'cadastros.sqlite'),
    mixedRegistryAdapter: createMixedRegistryAdapter({ registryPath: path.join(directory, 'cadastros.sqlite') }),
    authorizeRegistry: options.authorizeRegistry ?? (() => true),
    getInputContext: () => ({ sessionId: 1, source: 'fake' }), isConnected: () => true,
    getObservedFader: options.getObservedFader ?? (() => null), invalidateFader: () => {},
    sendCommand: command => { sent.push(command); options.onSend?.(command, flow); if (options.failSend) throw new Error('send failed'); },
    now: options.now ?? (() => 1000), batchTtlMs: 10000 });
  flow.setMode('passage');
  t.after(async () => { flow.shutdown(); await rm(directory, { recursive: true, force: true }); });
  return { flow, directory, sent };
}

test('uma captura simulada faz uma chamada Jev e só cria/envia após confirmar na ordem apresentada', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-mixed-http-'));
  await seedRegistry(directory);
  let captures = 0, providerCalls = [], statusCallback;
  const sent = [];
  const voice = { start: async () => {}, getStatus: () => ({ state: 'ready', error: null }), stop: async () => {},
    transcribe: async () => { captures += 1; return phrase; } };
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-key' }, factories: { jev: () => ({
    interpret: async () => { throw new Error('unused'); },
    interpretMixedBatch: async ({ projection }) => {
      providerCalls.push(projection);
      return projection.map(item => ({ ...item, confidence: 0.95 }));
    },
  }) } });
  llm.configure({ provider: 'jev', model: 'fake-jev', dailyLimit: 10 });
  const service = await createLocalService({ port: 0, runtimeDirectory: directory, llm,
    readConfig: async () => ({ ip: '192.0.2.1' }), createVoice: () => voice,
    createConnection: options => { statusCallback = options.onStatus; return { status: 'conectada', start() { statusCallback('conectada'); },
      stop: async () => {}, isConnected: () => true,
      mixer: { master: { input: channel => ({ mute: () => sent.push({ channel, action: 'mute' }),
        unmute: () => sent.push({ channel, action: 'unmute' }), setFaderLevelDB: db => sent.push({ channel, db }) }) } } }; },
  });
  const manifest = JSON.parse(await readFile(path.join(directory, 'local-service.json'), 'utf8'));
  const post = async (route, body) => {
    const response = await globalThis.fetch(`http://127.0.0.1:${service.address.port}${route}`, { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-soundcraft-token': manifest.token }, body: JSON.stringify(body) });
    return response.json();
  };
  try {
    assert.equal((await post('/commands/mode', { mode: 'passage' })).ok, true);
    assert.equal((await post('/voice/start', {})).status, 'ready');
    const proposal = await post('/voice/capture', { consentToProvider: true });
    assert.equal(proposal.status, 'proposal');
    assert.equal(proposal.mixedBatch.actions.length, 2);
    assert.deepEqual(proposal.mixedBatch.actions.map(item => [item.index, item.family]), [[0, 'mixer'], [1, 'registry_creation']]);
    assert.equal(captures, 1);
    assert.equal(providerCalls.length, 1);
    assert.doesNotMatch(JSON.stringify(providerCalls[0]), /Ana/u);
    assert.deepEqual(sent, []);
    let registry = openRegistry(path.join(directory, 'cadastros.sqlite'), { readOnly: true });
    assert.deepEqual(registry.listPeople(), []);
    registry.close();

    const cliOutput = [];
    const cliStatus = await runLocalServiceCli(['confirmar', proposal.id], { directory,
      stdout: value => cliOutput.push(value), stderr: value => cliOutput.push(value) });
    assert.equal(cliStatus, 0);
    const completed = JSON.parse(cliOutput.at(-1));
    assert.equal(completed.status, 'batch-completed');
    assert.deepEqual(completed.results.map(result => [result.index, result.family, result.status]), [
      [0, 'mixer', 'sent_unverified'], [1, 'registry_creation', 'committed'],
    ]);
    assert.deepEqual(sent, [{ channel: 3, action: 'mute' }]);
    registry = openRegistry(path.join(directory, 'cadastros.sqlite'), { readOnly: true });
    assert.deepEqual(registry.listPeople().map(person => person.name), ['Ana']);
    registry.close();
    assert.equal((await post('/commands/confirm', { id: proposal.id })).status, 'not-found');
    assert.equal(providerCalls.length, 1);
    assert.equal(captures, 1);
  } finally { await service.close(); await rm(directory, { recursive: true, force: true }); }
});

test('trava compartilhada retorna busy sem consumir proposta singular concorrente', async t => {
  let singularId, duringSend;
  const { flow } = await withDirectFlow(t, { onSend: (_command, service) => { duringSend = service.confirm({ id: singularId }); } });
  const singular = await flow.process({ inputId: 'mic-b', text: 'Mesa, mute canal 4' });
  singularId = singular.id;
  const mixed = await flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  const result = await flow.confirm({ id: mixed.id });
  assert.equal(result.status, 'batch-completed');
  assert.equal(duringSend.status, 'busy');
  assert.equal(flow.confirm({ id: singularId }).status, 'sent');
});

test('mudança concorrente do mixer ou SQLite invalida item e interrompe fila sem rollback/retry', async t => {
  const { flow, directory, sent } = await withDirectFlow(t);
  const registryFirst = 'Mesa, cadastrar pessoa "Ana" e muta canal 3';
  const proposal = await flow.process({ inputId: 'mic-a', text: registryFirst, consentToProvider: true });
  const registry = openRegistry(path.join(directory, 'cadastros.sqlite'));
  const concurrent = { category: 'pessoa', name: 'Concorrente' };
  const review = registry.reviewRegistryCreation(concurrent);
  registry.createRegistryReviewed(concurrent, review.revision);
  registry.close();
  const stale = await flow.confirm({ id: proposal.id });
  assert.equal(stale.status, 'batch-partial');
  assert.equal(sent.length, 0);
  assert.equal(stale.results[0].status, 'stale');
  assert.equal(stale.results[1].status, 'skipped');

  const controls = await flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  const singular = await flow.process({ inputId: 'mic-b', text: 'Mesa, mute canal 3' });
  assert.equal((await flow.confirm({ id: singular.id })).status, 'sent');
  const controlStale = await flow.confirm({ id: controls.id });
  assert.equal(controlStale.status, 'batch-stale');
  assert.equal(controlStale.results[0].reason, 'stale');
  assert.equal(controlStale.results[1].status, 'skipped');
});

test('nega cadastro sem capacidade explícita e cancelamento impede qualquer efeito', async t => {
  const { flow, sent } = await withDirectFlow(t, { authorizeRegistry: () => false });
  const denied = await flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  assert.equal(denied.status, 'denied');
  assert.deepEqual(sent, []);
});

test('nova fala invalida a proposta e cancelamento ativo interrompe os itens restantes', async t => {
  let activeId, cancellation;
  const { flow, sent } = await withDirectFlow(t, { onSend: (_command, service) => {
    if (activeId) cancellation = service.invalidateProposal(activeId);
  } });
  const replaced = await flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  await flow.process({ inputId: 'mic-a', text: 'Mesa, mute canal 5' });
  assert.equal((await flow.confirm({ id: replaced.id })).status, 'not-found');
  const active = await flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  activeId = active.id;
  const result = await flow.confirm({ id: active.id });
  assert.equal(cancellation, 'mic-a');
  assert.equal(result.status, 'batch-cancelled');
  assert.deepEqual(result.results.map(item => item.status), ['sent_unverified', 'skipped']);
  assert.equal(sent.length, 1);
});

test('pontos absolutos e relativos são normalizados e relativos revalidam a observação', async t => {
  const observation = { revision: 4, value: 0.5, observedAt: new Date().toISOString() };
  const { flow, sent } = await withDirectFlow(t, { getObservedFader: () => observation });
  const absolute = await flow.process({ inputId: 'mic-a',
    text: 'Mesa, definir canal 3 para 50 pontos e cadastrar pessoa "Ana"', consentToProvider: true });
  assert.equal(absolute.mixedBatch.actions[0].display.action, 'points_absolute');
  const absoluteResult = await flow.confirm({ id: absolute.id });
  assert.equal(absoluteResult.results[0].status, 'sent_unverified');
  assert.equal(sent[0].db, -30);

  const relative = await flow.process({ inputId: 'mic-a',
    text: 'Mesa, aumenta canal 3 em 5 pontos e cadastrar pessoa "Bia"', consentToProvider: true });
  assert.equal(relative.mixedBatch.actions[0].display.action, 'points_relative');
  const relativeResult = await flow.confirm({ id: relative.id });
  assert.equal(relativeResult.results[0].status, 'sent_unverified');
  assert.equal(relative.mixedBatch.actions[0].display.targetPoints, relative.mixedBatch.actions[0].display.previousPoints + 5);
  assert.equal(sent[1].db, relative.mixedBatch.actions[0].display.db);

  const staleRelative = await flow.process({ inputId: 'mic-a',
    text: 'Mesa, aumenta canal 3 em 5 pontos e cadastrar pessoa "Caio"', consentToProvider: true });
  observation.revision += 1;
  const staleResult = await flow.confirm({ id: staleRelative.id });
  assert.equal(staleResult.results[0].reason, 'stale');
  assert.equal(sent.length, 2);
});

test('expiração antes do despacho e reentrada da autorização impedem gravação', async t => {
  let clock = 1000;
  const expiring = await withDirectFlow(t, { now: () => clock });
  const expiredProposal = await expiring.flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  clock = 11000;
  const expired = await expiring.flow.confirm({ id: expiredProposal.id });
  assert.equal(expired.status, 'batch-stale');
  assert.deepEqual(expiring.sent, []);

  let subject, calls = 0;
  const reentrant = await withDirectFlow(t, { authorizeRegistry: () => {
    calls += 1;
    if (calls === 7) subject.shutdown();
    return true;
  } });
  subject = reentrant.flow;
  const proposal = await subject.process({ inputId: 'mic-a', text: 'Mesa, cadastrar pessoa "Ana" e muta canal 3', consentToProvider: true });
  const result = await subject.confirm({ id: proposal.id });
  assert.equal(result.status, 'batch-partial');
  assert.ok(calls >= 7);
  assert.equal(result.results[0].status, 'stale');
  assert.deepEqual(reentrant.sent, []);
  const registry = openRegistry(path.join(reentrant.directory, 'cadastros.sqlite'), { readOnly: true });
  assert.deepEqual(registry.listPeople(), []);
  registry.close();
});

test('falha de envio é entrega desconhecida e pula os efeitos restantes sem replay', async t => {
  const { flow, sent } = await withDirectFlow(t, { failSend: true });
  const proposal = await flow.process({ inputId: 'mic-a', text: phrase, consentToProvider: true });
  const result = await flow.confirm({ id: proposal.id });
  assert.equal(result.status, 'batch-partial');
  assert.deepEqual(result.results.map(item => item.status), ['unknown_delivery', 'skipped']);
  assert.equal(sent.length, 1);
  assert.equal((await flow.confirm({ id: proposal.id })).status, 'not-found');
});
