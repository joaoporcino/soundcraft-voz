import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';

const text = count => `definir quantidade de AUX para ${count}`;
const response = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });
const allow = () => true;

async function setup({ legacy = false, count = null } = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-aux-flow-'));
  const filename = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(filename);
  if (count !== null) registry.setAuxConfig(count);
  const session = registry.createSession('Ensaio privado 821');
  registry.close();
  if (legacy) {
    const db = new DatabaseSync(filename);
    db.prepare("UPDATE monitor_config SET aux_count = 8, source = 'legado' WHERE id = 1").run();
    db.close();
  }

  const calls = [];
  let mode = 'valid';
  let pending = null;
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-jev-secret' }, fetchImpl: async (_url, init) => {
    calls.push(JSON.parse(init.body));
    if (pending) {
      const wait = pending;
      pending = null;
      wait.started();
      return new Promise(resolve => { wait.resolve = resolve; });
    }
    if (mode === 'error') throw new Error('simulated provider failure');
    if (mode === 'invalid') return { ok: true, json: async () => ({ answers: { acao: { type: 'text', text: 'set_aux_config' } } }) };
    const choice = mode === 'other' ? 'other' : 'set_aux_config';
    return response(choice);
  } });
  llm.configure({ provider: 'jev', model: 'fake-model', dailyLimit: 30 });
  const flow = createRegistryCreationFlow({ provider: llm, registryPath: filename });
  return { directory, filename, session, calls, llm, flow,
    setMode(value) { mode = value; }, defer() {
      let started;
      const startedPromise = new Promise(resolve => { started = resolve; });
      pending = { started, startedPromise, resolve: null };
      return pending;
    },
    close: async () => { llm.close(); await rm(directory, { recursive: true, force: true }); } };
}

function readConfig(filename) {
  const registry = openRegistry(filename);
  try { return registry.getAuxConfig(); } finally { registry.close(); }
}

test('Jev fake recebe intenção fixa sem quantidade/config e nenhuma gravação ocorre antes da confirmação', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: text(12), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
    assert.equal(proposal.requiresConfirmation, true);
    assert.deepEqual(proposal.operation.config, { auxCount: null, source: 'nao_configurado' });
    assert.equal(proposal.operation.maxAux, null);
    assert.equal(readConfig(ctx.filename).auxCount, null);
    assert.equal(ctx.calls.length, 1);
    assert.deepEqual(ctx.calls[0].state, { pedido: 'configurar quantidade aux' });
    assert.doesNotMatch(JSON.stringify(ctx.calls[0]), /12|nao_configurado|expectedConfigRevision|auxCount|maxAux|Ensaio privado|821|fake-jev-secret/u);
    const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
    assert.equal(result.status, 'updated');
    assert.deepEqual({ ...readConfig(ctx.filename) }, { auxCount: 12, source: 'configurado' });
  } finally { await ctx.close(); }
});

test('consentimento e autorização locais são necessários antes da interpretação', async () => {
  const ctx = await setup();
  try {
    assert.equal((await ctx.flow.propose({ text: text(10), consent: false, authorize: allow })).status, 'consent-required');
    assert.equal((await ctx.flow.propose({ text: text(10), consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.calls.length, 0);
    assert.equal(readConfig(ctx.filename).auxCount, null);
  } finally { await ctx.close(); }
});

test('confirmação revalida autorização e não grava quando o acesso foi revogado', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: text(10), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    assert.equal(readConfig(ctx.filename).auxCount, null);
  } finally { await ctx.close(); }
});

test('frases incompletas, ambíguas, negadas e parâmetros inválidos não criam proposta', async () => {
  const ctx = await setup();
  try {
    for (const invalid of ['definir quantidade de AUX', 'definir quantidade de AUX para 12 e cadastrar retorno',
      'não definir quantidade de AUX para 12', 'definir quantidade de AUX para 0', 'definir quantidade de AUX para doze']) {
      const result = await ctx.flow.propose({ text: invalid, consent: true, authorize: allow });
      assert.equal(result.status, 'clarification', invalid);
      assert.equal(result.reason, 'invalid_parameters');
    }
    assert.equal(ctx.calls.length, 0);
    assert.equal(readConfig(ctx.filename).auxCount, null);
  } finally { await ctx.close(); }
});

test('discordância do Jev, resposta inválida e falha do transporte falham fechadas', async t => {
  for (const mode of ['other', 'invalid', 'error']) await t.test(mode, async () => {
    const ctx = await setup();
    try {
      ctx.setMode(mode);
      const result = await ctx.flow.propose({ text: text(11), consent: true, authorize: allow });
      assert.notEqual(result.status, 'proposal');
      assert.equal(readConfig(ctx.filename).auxCount, null);
    } finally { await ctx.close(); }
  });
});

test('cancelamento de proposta e cancelamento durante chamada impedem execução', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: text(10), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.cancel(proposal.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    assert.equal(readConfig(ctx.filename).auxCount, null);

    const blocked = ctx.defer();
    const running = ctx.flow.propose({ text: text(9), consent: true, authorize: allow });
    await blocked.startedPromise;
    assert.equal(ctx.flow.cancel().status, 'cancelled');
    blocked.resolve(response('set_aux_config'));
    assert.equal((await running).status, 'cancelled');
    assert.equal(readConfig(ctx.filename).auxCount, null);
  } finally { await ctx.close(); }
});

test('troca de provedor durante interpretação invalida resultado e confirmação', async () => {
  const ctx = await setup();
  try {
    const blocked = ctx.defer();
    const running = ctx.flow.propose({ text: text(10), consent: true, authorize: allow });
    await blocked.startedPromise;
    ctx.llm.configure({ provider: 'none' });
    blocked.resolve(response('set_aux_config'));
    assert.notEqual((await running).status, 'proposal');
    assert.equal(readConfig(ctx.filename).auxCount, null);
  } finally { await ctx.close(); }
});

test('revisão concorrente da quantidade e do máximo global impede commit', async t => {
  for (const kind of ['config', 'max']) await t.test(kind, async () => {
    const ctx = await setup({ count: 12 });
    const concurrent = openRegistry(ctx.filename);
    try {
      const proposal = await ctx.flow.propose({ text: text(10), consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal');
      if (kind === 'config') concurrent.setAuxConfig(11);
      else concurrent.addMonitorReturn({ sessionId: ctx.session.id, aux: 9 });
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
      assert.equal(readConfig(ctx.filename).auxCount, kind === 'config' ? 11 : 12);
      const reader = openRegistry(ctx.filename);
      try { assert.equal(reader.reviewAuxConfig().maxAux, kind === 'config' ? null : 9); } finally { reader.close(); }
    } finally { concurrent.close(); await ctx.close(); }
  });
});

test('limite abaixo do máximo é recusado e config legada é apresentada e mantida até confirmação', async () => {
  const ctx = await setup({ count: 12 });
  try {
    const registry = openRegistry(ctx.filename);
    registry.addMonitorReturn({ sessionId: ctx.session.id, aux: 8 });
    registry.close();
    const tooLow = await ctx.flow.propose({ text: text(7), consent: true, authorize: allow });
    assert.equal(tooLow.status, 'proposal');
    assert.equal(tooLow.operation.maxAux, 8);
    assert.equal(ctx.flow.confirm({ id: tooLow.id, authorize: allow }).status, 'failed');
    assert.equal(readConfig(ctx.filename).auxCount, 12);
  } finally { await ctx.close(); }

  const legacy = await setup({ legacy: true });
  try {
    const proposal = await legacy.flow.propose({ text: text(10), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
    assert.deepEqual(proposal.operation.config, { auxCount: 8, source: 'legado' });
    assert.equal(readConfig(legacy.filename).source, 'legado', 'revisão não promove o valor legado automaticamente');
    assert.equal(legacy.flow.confirm({ id: proposal.id, authorize: allow }).status, 'updated');
    assert.deepEqual({ ...readConfig(legacy.filename) }, { auxCount: 10, source: 'configurado' });
  } finally { await legacy.close(); }
});

test('provedor alternativo simulado usa o mesmo contrato local fechado', async () => {
  const ctx = await setup();
  try {
    const alternate = {
      status: () => ({ available: true }), getRevision: () => 1,
      async interpret({ text: prompt, context, consent }) {
        assert.equal(prompt, 'configurar quantidade aux');
        assert.match(context, /Não forneça nem altere quantidade AUX/u);
        assert.equal(consent, true);
        return { intent: 'command', action: 'set_aux_config', target: 'aux_config', value: null, relative: false, clarification: null };
      },
    };
    const flow = createRegistryCreationFlow({ provider: alternate, registryPath: ctx.filename });
    const proposal = await flow.propose({ text: text(14), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(readConfig(ctx.filename).auxCount, null);
    assert.equal(flow.confirm({ id: proposal.id, authorize: allow }).status, 'updated');
    assert.equal(readConfig(ctx.filename).auxCount, 14);
  } finally { await ctx.close(); }
});

test('HTTP e CLI exigem token, recusam Origin e só atualizam AUX após confirmação CLI', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-aux-http-'));
  const filename = path.join(directory, 'cadastros.sqlite');
  const initial = openRegistry(filename); initial.createSession('Ensaio HTTP 552'); initial.close();
  const providerCalls = [];
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-jev-secret' }, fetchImpl: async (_url, init) => {
    providerCalls.push(JSON.parse(init.body));
    return response('set_aux_config');
  } });
  llm.configure({ provider: 'jev', model: 'fake-model', dailyLimit: 20 });
  let service;
  const realFetch = globalThis.fetch;
  t.after(async () => { globalThis.fetch = realFetch; await service?.close(); llm.close(); await rm(directory, { recursive: true, force: true }); });
  service = await createLocalService({
    port: 0, runtimeDirectory: directory, llm,
    readConfig: async () => ({ ip: '127.0.0.2' }),
    createConnection: () => ({ status: 'conectada', start() {}, isConnected: () => true, async stop() {} }),
  });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const endpoint = `http://127.0.0.1:${service.address.port}/llm/registry-create`;
  const send = (body, { token = manifest.token, origin } = {}) => realFetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { 'x-soundcraft-token': token } : {}), ...(origin ? { Origin: origin } : {}) },
    body: JSON.stringify(body),
  });

  assert.equal((await send({ text: text(12), consent: true }, { token: null })).status, 401);
  assert.equal((await send({ text: text(12), consent: true }, { origin: 'http://evil.example' })).status, 403);
  assert.equal(providerCalls.length, 0);
  const noConsent = await (await send({ text: text(12), consent: false })).json();
  assert.equal(noConsent.status, 'consent-required');
  assert.equal(providerCalls.length, 0);
  assert.equal(readConfig(filename).auxCount, null);

  const stdout = [], stderr = [];
  assert.equal(await runLocalServiceCli(['cadastro-llm', '--consinto', text(12)], {
    directory, stdout: value => stdout.push(value), stderr: value => stderr.push(value),
  }), 0);
  const proposal = JSON.parse(stdout.at(-1));
  assert.equal(proposal.status, 'proposal');
  assert.equal(proposal.requiresConfirmation, true);
  assert.equal(providerCalls.length, 1);
  assert.deepEqual(providerCalls[0].state, { pedido: 'configurar quantidade aux' });
  assert.doesNotMatch(JSON.stringify(providerCalls[0]), /12|auxCount|maxAux|expectedConfigRevision|nao_configurado|fake-jev-secret/u);
  assert.equal(readConfig(filename).auxCount, null);

  const confirmOut = [], confirmErr = [];
  assert.equal(await runLocalServiceCli(['cadastro-confirmar', proposal.id], {
    directory, stdout: value => confirmOut.push(value), stderr: value => confirmErr.push(value),
  }), 0);
  assert.equal(JSON.parse(confirmOut.at(-1)).status, 'updated');
  assert.deepEqual({ ...readConfig(filename) }, { auxCount: 12, source: 'configurado' });
  assert.equal(providerCalls.length, 1, 'confirmar não chama novamente o provedor');
});
