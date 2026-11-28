import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';

const FILTER = 'azul reservado';
const KEY = 'fake-typesafe-secret';
const PROMPT = 'consultar cadastro equipamentos';

test('CLI and local service query equipment color locally with Jev fake and fail closed', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'equipment-filter-flow-'));
  let service;
  const providerCalls = [];
  let answerMode = 'valid';
  let deferredFetch;
  let pendingProviderResolve;
  t.after(async () => {
    await service?.close();
    await rm(directory, { recursive: true, force: true });
  });

  const setupRegistry = openRegistry(path.join(directory, 'cadastros.sqlite'));
  setupRegistry.addEquipment({ name: 'Mic azul A', kind: 'microfone', color: FILTER, wireless: true });
  setupRegistry.addEquipment({ name: 'Mic azul B', kind: 'microfone', color: FILTER, wireless: false });
  setupRegistry.addEquipment({ name: 'Mic preto', kind: 'microfone', color: 'preto', wireless: true });
  setupRegistry.close();

  const llm = createServiceLlm({
    directory,
    env: { TYPESAFE_API_KEY: KEY },
    fetchImpl: async (url, options) => {
      const request = JSON.parse(options.body);
      providerCalls.push({ url, request });
      if (deferredFetch) {
        const current = deferredFetch;
        deferredFetch = null;
        current.started();
        return new Promise(resolve => { pendingProviderResolve = resolve; });
      }
      const choice = answerMode === 'valid' ? 'equipamentos' : 'other';
      const body = answerMode === 'invalid'
        ? { answers: { acao: { type: 'text', text: 'cor privada' } } }
        : { answers: { acao: { type: 'choice', choice, confidence: 0.99 } } };
      return { ok: true, json: async () => body };
    },
  });
  llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 30 });
  service = await createLocalService({ port: 0, runtimeDirectory: directory, llm, readConfig: async () => null });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const endpoint = `http://127.0.0.1:${service.address.port}/llm/registry-query`;
  const post = (body, token = manifest.token) => globalThis.fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { 'x-soundcraft-token': token } : {}) },
    body: JSON.stringify(body),
  });
  const cli = async text => {
    const stdout = [], stderr = [];
    const code = await runLocalServiceCli(['consulta-llm', '--consinto', text], {
      directory, stdout: value => stdout.push(value), stderr: value => stderr.push(value),
    });
    return { code, stdout, stderr, result: stdout.length ? JSON.parse(stdout.at(-1)) : null };
  };

  // Local capability and per-request consent are checked before asking the provider.
  assert.equal((await post({ text: `listar equipamentos de cor "${FILTER}"`, consent: true }, null)).status, 401);
  assert.equal((await (await post({ text: `listar equipamentos de cor "${FILTER}"`, consent: false })).json()).status, 'consent-required');
  assert.equal(providerCalls.length, 0);

  const matching = await cli(`listar equipamentos de cor "${FILTER}"`);
  assert.equal(matching.code, 0);
  assert.equal(matching.result.status, 'ok');
  assert.equal(matching.result.target, 'equipamentos');
  assert.deepEqual(matching.result.items.map(item => item.name), ['Mic azul A', 'Mic azul B']);
  assert.equal(providerCalls.length, 1);
  assert.equal(providerCalls[0].request.state.pedido, PROMPT);
  assert.doesNotMatch(JSON.stringify(providerCalls[0].request), /azul reservado|Mic azul|fake-typesafe-secret/u);
  assert.doesNotMatch(JSON.stringify(matching.result), /fake-typesafe-secret/u);

  const empty = await cli('listar equipamentos de cor "cor-inexistente-reservada"');
  assert.equal(empty.code, 0);
  assert.deepEqual(empty.result.items, []);
  assert.equal(providerCalls.length, 2);
  assert.equal(providerCalls[1].request.state.pedido, PROMPT);
  assert.doesNotMatch(JSON.stringify(providerCalls[1].request), /cor-inexistente-reservada/u);

  const invalidInput = await cli('listar equipamentos de cor azul reservado');
  assert.equal(invalidInput.code, 1);
  assert.equal(invalidInput.result.status, 'clarification');
  assert.equal(providerCalls.length, 2, 'gramática inválida não consome chamada ao provider');

  answerMode = 'disagree';
  const disagreement = await cli(`listar equipamentos de cor "${FILTER}"`);
  assert.equal(disagreement.code, 1);
  assert.equal(disagreement.result.status, 'clarification');
  assert.equal(providerCalls.length, 3);
  answerMode = 'invalid';
  const malformed = await cli(`listar equipamentos de cor "${FILTER}"`);
  assert.equal(malformed.code, 1);
  assert.equal(malformed.result.status, 'failed');
  assert.equal(providerCalls.length, 4);

  // A changed provider invalidates a pending Jev answer before local dispatch.
  let providerStarted;
  const started = new Promise(resolve => { providerStarted = resolve; });
  deferredFetch = { started: providerStarted };
  const pendingCli = cli(`listar equipamentos de cor "${FILTER}"`);
  await started;
  llm.configure({ provider: 'none' });
  pendingProviderResolve({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice: 'equipamentos', confidence: 0.99 } } }) });
  const switched = await pendingCli;
  assert.equal(switched.code, 1);
  assert.equal(switched.result.status, 'failed');
  assert.equal(providerCalls.length, 5);
  assert.equal(llm.status().selected, 'none');

  const check = openRegistry(path.join(directory, 'cadastros.sqlite'), { readOnly: true });
  try {
    assert.deepEqual(check.listEquipment({ color: FILTER }).map(item => item.name), ['Mic azul A', 'Mic azul B']);
    assert.equal(check.listEquipment().length, 3, 'consultas filtradas não modificam os registros');
  } finally { check.close(); }
});
