import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';
import { createServiceLlm } from '../src/service-llm.js';

const prompt = 'consultar saude do servico';
const privateIp = '192.0.2.77';
const privateKey = 'fake-jev-secret';

test('CLI consulta status sanitizado via Jev fake sem reconciliação forçada nem dados locais no provedor', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'service-status-flow-'));
  let service;
  const realFetch = globalThis.fetch;
  const providerCalls = [];
  let answerMode = 'valid';
  let deferredCall;
  let pendingProviderResolve;
  let configReads = 0;
  let starts = 0;
  let stops = 0;
  t.after(async () => {
    globalThis.fetch = realFetch;
    await service?.close();
    await rm(directory, { recursive: true, force: true });
  });

  const llm = createServiceLlm({
    directory,
    env: { TYPESAFE_API_KEY: privateKey },
    fetchImpl: async (url, options) => {
      providerCalls.push({ url, request: JSON.parse(options.body) });
      if (deferredCall) {
        const current = deferredCall;
        deferredCall = null;
        current.started();
        return new Promise(resolve => { pendingProviderResolve = resolve; });
      }
      const choice = answerMode === 'valid' ? 'service_status' : 'other';
      const body = answerMode === 'invalid' ? { answers: { acao: { type: 'text', text: 'status privado' } } }
        : { answers: { acao: { type: 'choice', choice, confidence: 0.99 } } };
      return { ok: true, json: async () => body };
    },
  });
  llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 20 });
  service = await createLocalService({
    port: 0,
    runtimeDirectory: directory,
    llm,
    readConfig: async () => {
      configReads += 1;
      if (configReads === 1) return { ip: privateIp };
      // A forced target check would see drift, reset observation and require restart.
      return { ip: '198.51.100.9' };
    },
    createConnection: () => ({
      status: 'conectada',
      start() { starts += 1; },
      isConnected: () => true,
      async stop() { stops += 1; },
    }),
  });
  assert.equal(starts, 1);
  assert.equal(configReads, 1);
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const endpoint = `http://127.0.0.1:${service.address.port}/llm/registry-query`;
  const send = (body, token = manifest.token) => realFetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { 'x-soundcraft-token': token } : {}) },
    body: JSON.stringify(body),
  });

  // The protected route rejects missing capability before provider interpretation.
  assert.equal((await send({ text: 'status do serviço', consent: true }, null)).status, 401);
  assert.equal(providerCalls.length, 0);
  // Consent remains explicit and is checked before consuming a Jev request.
  assert.equal((await (await send({ text: 'status do serviço', consent: false })).json()).status, 'consent-required');
  assert.equal(providerCalls.length, 0);

  // Exercise the actual CLI and local endpoint without a /status preflight.
  const stdout = [], stderr = [];
  assert.equal(await runLocalServiceCli(['consulta-llm', '--consinto', 'status do serviço'], {
    directory, stdout: value => stdout.push(value), stderr: value => stderr.push(value),
  }), 0);
  assert.match(stderr.join('\n'), /poderá gerar custo/u);
  assert.equal(providerCalls.length, 1);
  const providerRequest = providerCalls[0].request;
  assert.equal(providerRequest.state.pedido, prompt);
  assert.doesNotMatch(JSON.stringify(providerRequest), /192\.0\.2\.77|198\.51\.100\.9|fake-jev-secret|token|pid|session|Ana/u);
  assert.deepEqual(JSON.parse(stdout.at(-1)), {
    status: 'ok', target: 'service_status',
    items: { service: 'ativo', mixer: { status: 'conectada', connected: true, restartRequired: false },
      mode: 'paused', voice: 'idle', physicalStateVerified: false },
    limitation: 'Retrato em memória; não verifica configuração externa nem estado físico.',
  });
  const returned = stdout.join('\n');
  for (const sensitive of [privateIp, '198.51.100.9', privateKey, 'credentialAvailable', 'activeSessionId', 'deviceIdentity', 'dailyLimit', '"used"']) {
    assert.equal(returned.includes(sensitive), false, `retorno não deve conter ${sensitive}`);
  }
  assert.equal(configReads, 1, 'a rota tipada não deve chamar checkTarget nem reler configuração');
  assert.equal(starts, 1);
  assert.equal(stops, 0);
  await assert.rejects(access(path.join(directory, 'cadastros.sqlite')));
  assert.deepEqual((await readdir(directory)).sort(), ['llm-state.sqlite', 'local-service.json']);

  answerMode = 'disagree';
  const disagreed = await (await send({ text: 'consultar saúde do serviço', consent: true })).json();
  assert.equal(disagreed.status, 'clarification');
  assert.equal(providerCalls.length, 2);
  answerMode = 'invalid';
  const invalid = await (await send({ text: 'consultar saúde do serviço', consent: true })).json();
  assert.equal(invalid.status, 'failed');
  assert.equal(providerCalls.length, 3);
  assert.equal(configReads, 1);
  assert.equal(starts, 1);
  assert.equal(stops, 0);
  assert.equal(llm.status().used, 3, 'somente a cota normal de interpretações consentidas é persistida');

  // A provider switch during a pending interpretation prevents delivery of its answer.
  let started;
  const providerStarted = new Promise(resolve => { started = resolve; });
  deferredCall = { started };
  const pendingOut = [], pendingErr = [];
  const pendingCli = runLocalServiceCli(['consulta-llm', '--consinto', 'status do serviço'], {
    directory, stdout: value => pendingOut.push(value), stderr: value => pendingErr.push(value),
  });
  await providerStarted;
  llm.configure({ provider: 'none' });
  pendingProviderResolve({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice: 'service_status', confidence: 0.99 } } }) });
  const pendingExitCode = await pendingCli;
  assert.equal(pendingExitCode, 1);
  assert.deepEqual(JSON.parse(pendingOut.at(-1)), { status: 'failed' });
  assert.match(pendingErr.join('\n'), /poderá gerar custo/u);
  assert.equal(providerCalls.length, 4);
  assert.equal(llm.status().selected, 'none');
  assert.equal(configReads, 1);
  assert.equal(stops, 0);
});
