import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServiceLlm } from '../src/service-llm.js';
import { createServiceCommandFlow } from '../src/service-command-flow.js';
import { createJevProvider } from '../src/jev-provider.js';

const envelope = (choice = 'mute', confidence = 0.99) => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence } } }) });

test('Jev selecionado explicitamente preserva consentimento, cota, persistência e confirmação', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'jev-service-'));
  const sent = [], calls = [];
  const make = () => createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake-key' }, fetchImpl: async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) }); return envelope();
  } });
  let llm = make();
  try {
    assert.equal(llm.status().selected, 'none');
    llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 2 });
    const flow = createServiceCommandFlow({ provider: llm, isConnected: () => true, sendCommand: c => sent.push(c) });
    flow.setMode('passage');
    assert.equal((await flow.process({ text: 'mesa, por favor desligar o canal 8' })).status, 'consent-required');
    assert.equal(calls.length, 0);
    const proposal = await flow.process({ text: 'mesa, por favor desligar o canal 8', consentToProvider: true });
    assert.equal(proposal.status, 'proposal');
    assert.deepEqual(sent, []);
    assert.equal(flow.confirm({ id: proposal.id }).status, 'sent');
    assert.deepEqual(sent, [{ action: 'mute', channel: 8 }]);
    assert.equal(flow.confirm({ id: proposal.id }).status, 'not-found');
    assert.equal(calls[0].body.model, 'jev-test');
    llm.close(); llm = make();
    assert.equal(llm.status().selected, 'jev');
    assert.equal(llm.status().used, 1);
    await llm.interpret({ text: 'por favor desligar o canal 8', consent: true });
    await assert.rejects(llm.interpret({ text: 'por favor desligar o canal 8', consent: true }));
    assert.equal(calls.length, 2);
  } finally { llm.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('parâmetros locais, negação e decisões contraditórias fecham a operação', async () => {
  let calls = 0, choice = 'mute';
  const jev = createJevProvider({ enabled: true, model: 'jev-test', env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => { calls++; return envelope(choice); } });
  for (const text of ['não desligar o canal 8', 'desligar o canal 8 e canal 9', 'desligar o canal 25', 'definir canal 3 para 101 pontos', 'definir canal 3', 'desligar canal João']) {
    assert.equal((await jev.interpret({ text, consent: true })).intent, 'clarify');
  }
  assert.equal(calls, 0);
  choice = 'unmute';
  assert.equal((await jev.interpret({ text: 'desligar canal 8', consent: true })).intent, 'clarify');
  choice = 'set_points';
  assert.deepEqual(await jev.interpret({ text: 'definir canal 3 para 45 pontos', consent: true }),
    { intent: 'command', target: 'canal 3', action: 'set_points', value: 45, relative: false, clarification: null });
  await assert.rejects(jev.interpret({ text: 'desligar canal 8', consent: false }));
});

test('resposta inválida, falha e timeout não retornam proposta', async () => {
  for (const fetchImpl of [async () => envelope('invalid'), async () => ({ ok: false }), async () => { throw Error('secret'); }, () => new Promise(() => {})]) {
    const provider = createJevProvider({ enabled: true, model: 'jev-test', env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl, timeoutMs: 5 });
    await assert.rejects(provider.interpret({ text: 'desligar canal 8', consent: true }), /jev_unavailable/);
  }
});

test('mudança de provedor e cancelamento descartam resposta pendente', async () => {
  let complete;
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: () => new Promise(resolve => { complete = resolve; }) });
  try {
    llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 10 });
    const sent = [];
    const flow = createServiceCommandFlow({ provider: llm, isConnected: () => true, sendCommand: c => sent.push(c) });
    flow.setMode('passage');
    const pending = flow.process({ text: 'mesa, por favor desligar canal 8', consentToProvider: true });
    flow.invalidate();
    llm.configure({ provider: 'none' });
    complete(envelope());
    assert.notEqual((await pending).status, 'proposal');
    assert.deepEqual(sent, []);
  } finally { llm.close(); }
});

test('unmute e pontos requerem confirmação e respeitam modo e autorização', async () => {
  const { createVoiceOrchestrator } = await import('../src/voice-orchestrator.js');
  const { createModePolicy } = await import('../src/mode-policy.js');
  let choice = 'unmute';
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope(choice) });
  try {
    llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 10 });
    const sent = [];
    const flow = createServiceCommandFlow({ provider: llm, isConnected: () => true, sendCommand: c => sent.push(c) });
    assert.equal((await flow.process({ text: 'mesa, por favor ligar canal 3', consentToProvider: true })).status, 'blocked');
    flow.setMode('passage');
    let result = await flow.process({ text: 'mesa, por favor ligar canal 3', consentToProvider: true });
    assert.equal(result.status, 'proposal');
    assert.deepEqual(sent, []);
    assert.equal(flow.confirm({ id: result.id }).status, 'sent');
    assert.deepEqual(sent[0], { action: 'unmute', channel: 3 });
    choice = 'set_points';
    result = await flow.process({ text: 'mesa, por favor definir canal 3 para 45 pontos', consentToProvider: true });
    assert.equal(result.status, 'proposal');
    assert.equal(flow.confirm({ id: result.id }).status, 'sent');
    assert.deepEqual(sent[1], { action: 'level', channel: 3, db: -33 });
    const policy = createModePolicy({ passageInputs: ['principal'], masterInputId: null });
    policy.setMode('passage', { type: 'terminal', authorized: true });
    const denied = createVoiceOrchestrator({ modePolicy: policy, provider: llm, authorizeCommand: () => false });
    choice = 'mute';
    result = await denied.process({ inputId: 'principal', text: 'mesa, por favor desligar canal 3', consentToProvider: true });
    assert.equal(result.status, 'rejected');
    assert.equal(result.reason, 'not_authorized');
  } finally { llm.close(); }
});


test('backup de seleção Jev restaura cota bloqueada até revisão explícita', async () => {
  const { createLlmState } = await import('../src/llm-state.js');
  const { createBackup, restoreBackup } = await import('../src/backup.js');
  const parent = mkdtempSync(path.join(os.tmpdir(), 'jev-backup-'));
  const source = path.join(parent, 'source'), destination = path.join(parent, 'backup.json'), restoredDir = path.join(parent, 'restored');
  const state = createLlmState({ directory: source });
  try {
    const row = state.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 3 });
    state.reserve(row.generation);
    await createBackup({ directory: source, destination });
    await restoreBackup({ directory: restoredDir, source: destination });
    const restored = createLlmState({ directory: restoredDir });
    try {
      assert.equal(restored.read().provider, 'jev');
      assert.equal(restored.read().used, 1);
      assert.throws(() => restored.reserve(restored.read().generation));
      restored.acknowledgeRestore();
      assert.equal(restored.reserve(restored.read().generation).used, 2);
    } finally { restored.close(); }
  } finally { state.close(); rmSync(parent, { recursive: true, force: true }); }
});

test('terminal configura Jev e serviço exige confirmação separada', async () => {
  const { createLocalService } = await import('../src/local-service.js');
  const { runLocalServiceCli } = await import('../src/local-service-cli.js');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'jev-http-'));
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope() });
  const sent = [];
  const service = await createLocalService({ port: 0, runtimeDirectory: dir, llm, readConfig: async () => ({ ip: '192.0.2.1' }),
    createConnection: () => ({ status: 'conectada', start() {}, stop: async () => {}, isConnected: () => true,
      mixer: { master: { input: channel => ({ mute: () => sent.push(channel) }) } } }) });
  const lines = [];
  const cli = (...args) => runLocalServiceCli(args, { directory: dir, stdout: s => lines.push(s), stderr: s => lines.push(s) });
  try {
    assert.equal(await cli('modo', 'passagem'), 0);
    assert.equal(await cli('llm', 'jev', 'jev-test', '5'), 0);
    assert.equal(await cli('texto-llm', '--consinto', 'mesa, por favor desligar canal 8'), 0);
    const proposal = JSON.parse(lines.at(-1));
    assert.equal(proposal.status, 'proposal');
    assert.deepEqual(sent, []);
    assert.equal(await cli('confirmar', proposal.id), 0);
    assert.deepEqual(sent, [8]);
  } finally { await service.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('Jev propõe dB explícitos e ajustes relativos apenas com observação e confirmação', async () => {
  let choice = 'set_level', observed = null;
  const llm = createServiceLlm({ env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope(choice) });
  const sent = [];
  try {
    llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 30 });
    const flow = createServiceCommandFlow({ provider: llm, isConnected: () => true, getObservedFader: () => observed, sendCommand: command => sent.push(command) });
    flow.setMode('passage');
    let result = await flow.process({ text: 'mesa, por favor definir canal 3 para -12,5 dB', consentToProvider: true });
    assert.equal(result.status, 'proposal'); assert.deepEqual(sent, []);
    assert.equal(flow.confirm({ id: result.id }).status, 'sent');
    assert.deepEqual(sent, [{ action: 'level', channel: 3, db: -12.5 }]);
    choice = 'adjust_points';
    result = await flow.process({ text: 'mesa, por favor aumentar canal 3 em 5 pontos', consentToProvider: true });
    assert.equal(result.status, 'clarification');
    observed = { value: 0.5, revision: 1, observedAt: new Date().toISOString() };
    result = await flow.process({ text: 'mesa, por favor aumentar canal 3 em 5 pontos', consentToProvider: true });
    assert.equal(result.status, 'proposal');
    observed = { ...observed, revision: 2 };
    assert.equal(flow.confirm({ id: result.id }).status, 'stale-observation');
    result = await flow.process({ text: 'mesa, por favor reduzir canal 3 em 5 pontos', consentToProvider: true });
    assert.equal(result.status, 'proposal');
    assert.equal(result.proposal.points, -5);
    assert.equal(flow.confirm({ id: result.id }).status, 'sent');
    assert.equal(sent.length, 2);
  } finally { llm.close(); }
});

test('Jev não infere valores, unidade, negação ou direção e bloqueia discordância de escala', async () => {
  let calls = 0, choice = 'set_level';
  const provider = createJevProvider({ enabled: true, model: 'teste', env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => { calls++; return envelope(choice); } });
  for (const text of ['não definir canal 3 para -10 dB', 'definir canal 3 para -61 dB', 'definir canal 3 para 1 dB',
    'definir canal 3 para -10', 'aumentar canal 3 em 0 pontos', 'aumentar canal 3 em 101 pontos',
    'reduzir canal 3 em -5 pontos', 'aumentar canal 3 em 5 dB', 'aumentar canal 3 em 5 pontos e mutar canal 4']) {
    assert.equal((await provider.interpret({ text, consent: true })).intent, 'clarify', text);
  }
  assert.equal(calls, 0);
  choice = 'set_points';
  assert.equal((await provider.interpret({ text: 'definir canal 3 para -10 dB', consent: true })).intent, 'clarify');
});
