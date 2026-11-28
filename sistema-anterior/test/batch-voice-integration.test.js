import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DBToFaderValue } from 'soundcraft-ui-connection';
import { createServiceLlm } from '../src/service-llm.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';

const answer = choice => ({ type: 'choice', choice, confidence: 0.99 });

test('uma captura Whisper simulada produz uma chamada Jev e uma fila confirmada de dois ajustes', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'voice-batch-'));
  let captures = 0, inbound, onStatus;
  const sent = [], calls = [], output = [];
  const phrase = 'mesa, aumenta canal 3 em 5 pontos e diminui canal 5 em 3 pontos';
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async (_, options) => {
    calls.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ answers: { acao0: answer('adjust_points'), acao1: answer('adjust_points') } }) };
  } });
  llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 10 });
  const voice = { start: async () => {}, getStatus: () => ({ state: 'ready' }), stop: async () => {},
    transcribe: async () => { captures++; return phrase; } };
  const service = await createLocalService({ port: 0, runtimeDirectory: dir, llm, readConfig: async () => ({ ip: '192.0.2.1' }),
    createVoice: () => voice,
    createConnection: options => {
      inbound = options.onInbound; onStatus = options.onStatus;
      return { status: 'conectada', start() { onStatus('conectada'); }, stop: async () => {}, isConnected: () => true,
        mixer: { master: { input: channel => ({ setFaderLevelDB: db => sent.push({ channel, db }) }) } } };
    } });
  const cli = (...args) => runLocalServiceCli(args, { directory: dir, stdout: s => output.push(s), stderr: s => output.push(s) });
  try {
    assert.equal(await cli('modo', 'passagem'), 0);
    assert.equal(await cli('voz-iniciar'), 0);
    inbound(`SETD^i.2.mix^${DBToFaderValue(-30)}`); inbound(`SETD^i.4.mix^${DBToFaderValue(-30)}`);
    assert.equal(await cli('voz-capturar-llm', '--consinto'), 0);
    const proposal = JSON.parse(output.at(-1));
    assert.equal(proposal.status, 'proposal'); assert.equal(proposal.batch.actions.length, 2);
    assert.equal(captures, 1); assert.equal(calls.length, 1);
    assert.equal(calls[0].state.pedido, 'aumenta canal 3 em 5 pontos e diminui canal 5 em 3 pontos');
    assert.deepEqual(Object.keys(calls[0].questions), ['acao0', 'acao1']); assert.deepEqual(sent, []);
    assert.equal(await cli('confirmar', proposal.id), 0);
    const completed = JSON.parse(output.at(-1));
    assert.equal(completed.status, 'batch-completed');
    assert.deepEqual(completed.results.map(item => item.status), ['sent_unverified', 'sent_unverified']);
    assert.deepEqual(sent.map(item => item.channel), [3, 5]);
    assert.ok(Math.abs(sent[0].db - (-27)) < 1e-6); assert.ok(Math.abs(sent[1].db - (-31.8)) < 1e-6);
    assert.equal(await cli('confirmar', proposal.id), 1);
    assert.equal(calls.length, 1); assert.equal(captures, 1); assert.equal(sent.length, 2);
    inbound(`SETD^i.2.mix^${DBToFaderValue(-30)}`); inbound(`SETD^i.4.mix^${DBToFaderValue(-30)}`);
    assert.equal(await cli('voz-capturar-llm', '--consinto'), 0);
    const cancelled = JSON.parse(output.at(-1));
    assert.equal(await cli('cancelar', cancelled.id), 0);
    assert.equal(JSON.parse(output.at(-1)).status, 'cancelled');
    assert.equal(await cli('confirmar', cancelled.id), 1);
    assert.equal(sent.length, 2);
  } finally { await service.close(); await rm(dir, { recursive: true, force: true }); }
});
