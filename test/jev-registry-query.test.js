import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRegistrySchema, openRegistry } from '../src/registry.js';
import { DatabaseSync } from 'node:sqlite';
import { createServiceLlm } from '../src/service-llm.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';
import { dispatchRegistryQuery, parseRegistryQuery } from '../src/registry-query.js';

const payload = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });
const decision = target => ({ intent: 'query', target, action: 'none', value: null, relative: false, clarification: null });
const cases = [ ['listar pessoas', 'pessoas', 'Ana'], ['mostrar equipamentos', 'equipamentos', 'Microfone'],
  ['listar sessões', 'sessoes', 'Ensaio'], ['listar grupos', 'grupos', 'Louvor'],
  ['listar papéis', 'papeis', 'Cantor'], ['listar pontos físicos', 'pontos', 'Canal 2'],
  ['listar dispositivos físicos', 'dispositivos', 'Mesa'], ['mostrar configuração aux', 'aux', '12'] ];

async function setup(fetchImpl) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'jev-query-'));
  const registry = openRegistry(path.join(dir, 'cadastros.sqlite'));
  registry.addPerson('Ana'); registry.addEquipment({ name: 'Microfone', kind: 'microfone' }); registry.createSession('Ensaio');
  registry.addTeam('Louvor'); registry.addRole('Cantor'); registry.addSignalPoint({ type: 'channel', label: 'Canal 2', channel: 2 });
  registry.addPhysicalDevice({ name: 'Mesa', type: 'mesa' }); registry.setAuxConfig(12);
  registry.close();
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake-key', OPENAI_API_KEY: 'fake-openai' }, fetchImpl });
  llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 50 });
  const service = await createLocalService({ port: 0, runtimeDirectory: dir, llm, readConfig: async () => null });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const send = (body, options = {}) => globalThis.fetch(`http://127.0.0.1:${manifest.port}/llm/registry-query`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-soundcraft-token': manifest.token, ...options.headers },
    body: JSON.stringify(body), signal: options.signal,
  });
  return { dir, llm, service, manifest, send, async close() { await service.close(); await rm(dir, { recursive: true, force: true }); } };
}

test('cada listagem é resolvida e despachada localmente sem enviar cadastros ao provedor', async () => {
  let choice; const bodies = [];
  const ctx = await setup(async (_, options) => { bodies.push(JSON.parse(options.body)); return payload(choice); });
  try {
    for (const [text, target, expected] of cases) {
      choice = target;
      const response = await ctx.send({ text, consent: true });
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.status, 'ok'); assert.equal(result.target, target);
      assert.ok(JSON.stringify(result.items).includes(expected));
      assert.deepEqual(bodies.at(-1).state, { pedido: text });
      assert.doesNotMatch(JSON.stringify(bodies.at(-1)), /Ana|Louvor|Microfone|fake-key/);
    }
    const lines = [], errors = []; choice = 'pessoas';
    assert.equal(await runLocalServiceCli(['consulta-llm', '--consinto', 'listar pessoas'], { directory: ctx.dir, stdout: s => lines.push(s), stderr: s => errors.push(s) }), 0);
    assert.match(lines.at(-1), /Ana/); assert.match(errors[0], /custo/);
  } finally { await ctx.close(); }
});

test('contrato rejeita parâmetros, campos extras e autorização negada antes de ler', () => {
  let reads = 0; const registry = { listPeople: () => { reads++; return []; } };
  for (const bad of ['não listar pessoas', 'listar pessoas e grupos', 'listar pessoa Ana', 'listar pessoas 1', '', 'listar']) assert.equal(parseRegistryQuery(bad), null);
  for (const [text, target] of cases) {
    assert.throws(() => dispatchRegistryQuery({ text, decision: decision(target), registry, authorize: () => false }), /not_authorized/);
    assert.throws(() => dispatchRegistryQuery({ text, decision: { ...decision(target), value: 3 }, registry, authorize: () => true }));
  }
  for (const d of [decision('grupos'), { ...decision('pessoas'), extra: true }, { ...decision('pessoas'), value: 1 }, null]) {
    assert.throws(() => dispatchRegistryQuery({ text: 'listar pessoas', decision: d, registry, authorize: () => true }));
  }
  assert.equal(reads, 0);
});

test('consulta utiliza o cadastro atual depois da interpretação pendente', async () => {
  let release, started;
  const entered = new Promise(resolve => { started = resolve; });
  const ctx = await setup(() => new Promise(resolve => { release = resolve; started(); }));
  try {
    const pending = ctx.send({ text: 'listar pessoas', consent: true }); await entered;
    const registry = openRegistry(path.join(ctx.dir, 'cadastros.sqlite'));
    try { registry.addPerson('Bia'); } finally { registry.close(); }
    release(payload('pessoas'));
    const result = await (await pending).json();
    assert.equal(result.status, 'ok'); assert.deepEqual(result.items.map(item => item.name), ['Ana', 'Bia']);
  } finally { await ctx.close(); }
});

test('o mesmo despachante aceita outro provedor selecionado sem confiar no alvo devolvido', async () => {
  let answer = decision('pessoas');
  const ctx = await setup(async (url, options) => {
    assert.match(url, /openai/);
    assert.match(options.body, /sessoes/);
    return { ok: true, json: async () => ({ status: 'completed', output: [{ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: JSON.stringify(answer) }] }] }) };
  });
  try {
    ctx.llm.configure({ provider: 'openai', model: 'modelo-falso', dailyLimit: 10 });
    let result = await (await ctx.send({ text: 'listar pessoas', consent: true })).json();
    assert.equal(result.status, 'ok'); assert.equal(result.items[0].name, 'Ana');
    answer = decision('grupos');
    result = await (await ctx.send({ text: 'listar pessoas', consent: true })).json();
    assert.equal(result.status, 'failed');
  } finally { await ctx.close(); }
});

test('abertura somente leitura não cria banco e não migra versão antiga', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'registry-query-readonly-'));
  try {
    const missing = path.join(dir, 'missing.sqlite');
    assert.throws(() => openRegistry(missing, { readOnly: true }));
    await assert.rejects(access(missing));
    const old = path.join(dir, 'old.sqlite');
    const db = new DatabaseSync(old); createRegistrySchema(db, { version: 6 }); db.close();
    assert.throws(() => openRegistry(old, { readOnly: true }), /migração/);
    const verify = new DatabaseSync(old, { readOnly: true });
    try { assert.equal(verify.prepare('PRAGMA user_version').get().user_version, 6); } finally { verify.close(); }
    const current = path.join(dir, 'current.sqlite');
    const writable = openRegistry(current); writable.addPerson('Ana'); writable.close();
    const readOnly = openRegistry(current, { readOnly: true });
    try { assert.throws(() => readOnly.addPerson('Não gravar')); assert.equal(readOnly.listPeople().length, 1); }
    finally { readOnly.close(); }
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('autenticação, origem, consentimento, ambiguidade e resposta incorreta impedem leitura', async () => {
  let calls = 0, choice = 'pessoas';
  const ctx = await setup(async () => { calls++; return payload(choice); });
  try {
    assert.equal((await ctx.send({ text: 'listar pessoas', consent: true }, { headers: { 'x-soundcraft-token': 'wrong' } })).status, 401);
    assert.equal((await ctx.send({ text: 'listar pessoas', consent: true }, { headers: { origin: 'http://127.0.0.1' } })).status, 403);
    assert.equal((await (await ctx.send({ text: 'listar pessoas', consent: false })).json()).status, 'consent-required');
    for (const text of ['não listar pessoas', 'listar pessoas e grupos', 'listar pessoas Ana']) assert.equal((await (await ctx.send({ text, consent: true })).json()).status, 'clarification');
    assert.equal(calls, 0);
    choice = 'grupos';
    assert.equal((await (await ctx.send({ text: 'listar pessoas', consent: true })).json()).status, 'clarification');
    choice = 'inexistente';
    assert.equal((await (await ctx.send({ text: 'listar pessoas', consent: true })).json()).status, 'failed');
  } finally { await ctx.close(); }
});

test('falha, troca concorrente e abandono não entregam consulta atrasada', async () => {
  let release, started;
  let entered = new Promise(resolve => { started = resolve; });
  let fail = false;
  const ctx = await setup(() => { if (fail) throw Error('secret'); return new Promise(resolve => { release = resolve; started(); }); });
  try {
    let pending = ctx.send({ text: 'listar pessoas', consent: true }); await entered;
    ctx.llm.configure({ provider: 'none' }); release(payload('pessoas'));
    assert.notEqual((await (await pending).json()).status, 'ok');
    ctx.llm.configure({ provider: 'jev', model: 'jev-test', dailyLimit: 50 }); fail = true;
    assert.equal((await (await ctx.send({ text: 'listar pessoas', consent: true })).json()).status, 'failed');
    fail = false; entered = new Promise(resolve => { started = resolve; });
    const controller = new AbortController();
    pending = ctx.send({ text: 'listar pessoas', consent: true }, { signal: controller.signal }); await entered;
    controller.abort(); await assert.rejects(pending); release(payload('pessoas'));
  } finally { await ctx.close(); }
});
