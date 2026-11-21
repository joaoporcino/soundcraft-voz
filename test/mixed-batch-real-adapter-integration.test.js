import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createServiceLlm } from '../src/service-llm.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';
import { openRegistry } from '../src/registry.js';

test('captura mista usa adaptador Jev com transporte simulado e só executa após confirmação autenticada no CLI', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mixed-batch-real-adapter-'));
  openRegistry(path.join(directory, 'cadastros.sqlite')).close();
  const phrase = 'Mesa, muta canal 3 e cadastrar pessoa "Nome Privado"';
  let captures = 0, onStatus;
  const requests = [], sent = [], output = [];
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-local-key' }, fetchImpl: async (url, options) => {
    requests.push({ url, headers: options.headers, body: JSON.parse(options.body) });
    const body = JSON.parse(options.body);
    const answers = Object.fromEntries(Object.keys(body.questions).map(key => [key,
      { type: 'choice', choice: key === 'acao1' ? 'mute' : 'pessoa', confidence: 0.99 }]));
    return { ok: true, json: async () => ({ answers }) };
  } });
  llm.configure({ provider: 'jev', model: 'modelo-teste', dailyLimit: 10 });
  const voice = { start: async () => {}, getStatus: () => ({ state: 'ready', error: null }), stop: async () => {},
    transcribe: async () => { captures += 1; return phrase; } };
  const service = await createLocalService({ port: 0, runtimeDirectory: directory, llm,
    readConfig: async () => ({ ip: '192.0.2.1' }), createVoice: () => voice,
    createConnection: options => {
      onStatus = options.onStatus;
      return { status: 'conectada', start() { onStatus('conectada'); }, stop: async () => {}, isConnected: () => true,
        mixer: { master: { input: channel => ({ mute: () => sent.push({ action: 'mute', channel }),
          unmute: () => sent.push({ action: 'unmute', channel }), setFaderLevelDB: db => sent.push({ action: 'fader', channel, db }) }) } } };
    } });
  const cli = (...args) => runLocalServiceCli(args, { directory, stdout: value => output.push(value), stderr: value => output.push(value) });
  const registryPath = path.join(directory, 'cadastros.sqlite');
  try {
    assert.equal(await cli('modo', 'passagem'), 0);
    assert.equal(await cli('voz-iniciar'), 0);
    assert.equal(await cli('voz-capturar-llm', '--consinto'), 0, output.join('\\n'));
    const proposal = JSON.parse(output.at(-1));
    assert.equal(proposal.status, 'proposal');
    assert.equal(captures, 1);
    assert.equal(requests.length, 1);
    assert.deepEqual(Object.keys(requests[0].body.questions), ['acao1', 'acao2']);
    assert.equal(requests[0].body.questions.acao1.criteria.mute, 'Silenciar ou mutar o canal indicado.');
    assert.equal(requests[0].body.questions.acao2.criteria.pessoa, 'Criar cadastro de pessoa.');
    assert.doesNotMatch(JSON.stringify(requests[0].body), /Nome Privado/u);
    assert.equal(requests[0].headers.authorization, 'Bearer fake-local-key');
    assert.deepEqual(sent, []);
    let registry = openRegistry(registryPath, { readOnly: true, requireExisting: true });
    assert.deepEqual(registry.listPeople(), []); registry.close();

    assert.equal(await cli('confirmar', proposal.id), 0);
    const completed = JSON.parse(output.at(-1));
    assert.equal(completed.status, 'batch-completed');
    assert.deepEqual(completed.results.map(item => [item.index, item.family, item.status]), [
      [0, 'mixer', 'sent_unverified'], [1, 'registry_creation', 'committed'],
    ]);
    assert.deepEqual(sent, [{ action: 'mute', channel: 3 }]);
    registry = openRegistry(registryPath, { readOnly: true, requireExisting: true });
    assert.deepEqual(registry.listPeople().map(person => person.name), ['Nome Privado']); registry.close();
    assert.equal(await cli('confirmar', proposal.id), 1);
    assert.equal(captures, 1); assert.equal(requests.length, 1); assert.equal(sent.length, 1);

    // A second captured proposal can be cancelled through the same authenticated CLI.
    assert.equal(await cli('voz-capturar-llm', '--consinto'), 0, output.join('\\n'));
    const cancelledProposal = JSON.parse(output.at(-1));
    assert.equal(cancelledProposal.status, 'proposal');
    assert.equal(await cli('cancelar', cancelledProposal.id), 0);
    assert.equal(JSON.parse(output.at(-1)).status, 'cancelled');
    assert.equal(await cli('confirmar', cancelledProposal.id), 1);
    assert.equal(captures, 2); assert.equal(requests.length, 2); assert.equal(sent.length, 1);
  } finally { await service.close(); await rm(directory, { recursive: true, force: true }); }
});

test('cadastro antes do mixer preserva ordem e falha de envio não reverte nem repete cadastro', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'mixed-batch-registry-first-'));
  const registryPath = path.join(directory, 'cadastros.sqlite');
  openRegistry(registryPath).close();
  const phrase = 'Mesa, cadastrar pessoa "Ana" e muta canal 3';
  let captures = 0, onStatus;
  const requests = [], sends = [], output = [];
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-local-key' }, fetchImpl: async (_url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    return { ok: true, json: async () => ({ answers: Object.fromEntries(Object.keys(body.questions).map(key => [key,
      { type: 'choice', choice: key === 'acao1' ? 'pessoa' : 'mute', confidence: 0.99 }])) }) };
  } });
  llm.configure({ provider: 'jev', model: 'modelo-teste', dailyLimit: 10 });
  const voice = { start: async () => {}, getStatus: () => ({ state: 'ready', error: null }), stop: async () => {},
    transcribe: async () => { captures += 1; return phrase; } };
  const service = await createLocalService({ port: 0, runtimeDirectory: directory, llm,
    readConfig: async () => ({ ip: '192.0.2.1' }), createVoice: () => voice,
    createConnection: options => {
      onStatus = options.onStatus;
      return { status: 'conectada', start() { onStatus('conectada'); }, stop: async () => {}, isConnected: () => true,
        mixer: { master: { input: channel => ({ mute: () => { sends.push({ action: 'mute', channel }); throw new Error('simulated mixer failure'); },
          unmute: () => sends.push({ action: 'unmute', channel }), setFaderLevelDB: db => sends.push({ action: 'fader', channel, db }) }) } } };
    } });
  const cli = (...args) => runLocalServiceCli(args, { directory, stdout: value => output.push(value), stderr: value => output.push(value) });
  try {
    assert.equal(await cli('modo', 'passagem'), 0);
    assert.equal(await cli('voz-iniciar'), 0);
    assert.equal(await cli('voz-capturar-llm', '--consinto'), 0, output.join('\n'));
    const proposal = JSON.parse(output.at(-1));
    assert.equal(proposal.status, 'proposal');
    assert.deepEqual(proposal.mixedBatch.actions.map(action => action.family), ['registry_creation', 'mixer']);
    assert.equal(captures, 1);
    assert.equal(requests.length, 1);
    assert.deepEqual(Object.keys(requests[0].questions), ['acao1', 'acao2']);
    assert.doesNotMatch(JSON.stringify(requests[0]), /\bAna\b/u);
    let registry = openRegistry(registryPath, { readOnly: true, requireExisting: true });
    assert.deepEqual(registry.listPeople(), []); registry.close();
    assert.deepEqual(sends, []);

    assert.equal(await cli('confirmar', proposal.id), 1);
    const partial = JSON.parse(output.at(-1));
    assert.equal(partial.status, 'batch-partial');
    assert.deepEqual(partial.results.map(item => [item.index, item.family, item.status]), [
      [0, 'registry_creation', 'committed'], [1, 'mixer', 'unknown_delivery'],
    ]);
    assert.deepEqual(sends, [{ action: 'mute', channel: 3 }]);
    registry = openRegistry(registryPath, { readOnly: true, requireExisting: true });
    assert.deepEqual(registry.listPeople().map(person => person.name), ['Ana']); registry.close();

    assert.equal(await cli('confirmar', proposal.id), 1);
    assert.equal(captures, 1);
    assert.equal(requests.length, 1);
    assert.equal(sends.length, 1);
    registry = openRegistry(registryPath, { readOnly: true, requireExisting: true });
    assert.deepEqual(registry.listPeople().map(person => person.name), ['Ana']); registry.close();
  } finally { await service.close(); await rm(directory, { recursive: true, force: true }); }
});
