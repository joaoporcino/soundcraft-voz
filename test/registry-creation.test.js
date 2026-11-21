import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, access } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';
import { parseRegistryCreation } from '../src/registry-creation.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';

const answer = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });
const variants = [
  ['cadastrar pessoa "Ana"', 'pessoa', 'listPeople', 'Ana'],
  ['cadastrar equipamento "Mic" tipo "microfone"', 'equipamento', 'listEquipment', 'Mic'],
  ['criar sessão "Ensaio"', 'sessao', 'listSessions', 'Ensaio'],
  ['adicionar grupo "Louvor"', 'grupo', 'listTeams', 'Louvor'],
  ['cadastrar papel "Voz"', 'papel', 'listRoles', 'Voz'],
  ['criar dispositivo físico "Mesa" tipo mesa', 'dispositivo', 'listPhysicalDevices', 'Mesa'],
];
const allowed = () => true;

async function setup() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'registry-create-'));
  const file = path.join(dir, 'cadastros.sqlite'); openRegistry(file).close();
  let choice = 'pessoa', response = () => answer(choice), captured = [];
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake', OPENAI_API_KEY: 'fake-openai' }, fetchImpl: async (_, options) => {
    captured.push(JSON.parse(options.body)); return response();
  } });
  llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 100 });
  let clock = 100;
  const flow = createRegistryCreationFlow({ provider: llm, registryPath: file, now: () => clock, ttlMs: 1000 });
  return { dir, file, llm, flow, captured, setChoice(value) { choice = value; }, setResponse(value) { response = value; }, advance(ms) { clock += ms; },
    async close() { llm.close(); await rm(dir, { recursive: true, force: true }); } };
}

test('cada criação requer proposta, confirmação única e preserva parâmetros locais', async () => {
  const ctx = await setup();
  try {
    for (const [text, category, list, name] of variants) {
      ctx.setChoice(category);
      const denied = await ctx.flow.propose({ text, consent: true, authorize: () => false });
      assert.equal(denied.status, 'denied');
      const noConsent = await ctx.flow.propose({ text, consent: false, authorize: allowed });
      assert.equal(noConsent.status, 'consent-required');
      const proposal = await ctx.flow.propose({ text, consent: true, authorize: allowed });
      assert.equal(proposal.status, 'proposal'); assert.equal(proposal.creation.name, name);
      assert.equal(ctx.captured.at(-1).state.pedido, `criar cadastro ${category}`);
      assert.doesNotMatch(JSON.stringify(ctx.captured.at(-1)), new RegExp(name, 'u'));
      let registry = openRegistry(ctx.file); assert.equal(registry[list]().length, 0); registry.close();
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
      const approved = await ctx.flow.propose({ text, consent: true, authorize: allowed });
      assert.equal(ctx.flow.confirm({ id: approved.id, authorize: allowed }).status, 'created');
      assert.equal(ctx.flow.confirm({ id: approved.id, authorize: allowed }).status, 'not-found');
      registry = openRegistry(ctx.file); assert.equal(registry[list]()[0].name, name); registry.close();
    }
  } finally { await ctx.close(); }
});

test('provedor alternativo usa o contrato genérico e não recebe o nome', async () => {
  const ctx = await setup();
  try {
    ctx.llm.configure({ provider: 'openai', model: 'modelo-falso', dailyLimit: 100 });
    const structured = { intent: 'command', target: 'pessoa', action: 'create_registry', value: null, relative: false, clarification: null };
    ctx.setResponse(() => ({ ok: true, json: async () => ({ status: 'completed', output: [{ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: JSON.stringify(structured) }] }] }) }));
    const result = await ctx.flow.propose({ text: 'cadastrar pessoa "Ana"', consent: true, authorize: allowed });
    assert.equal(result.status, 'proposal');
    assert.doesNotMatch(JSON.stringify(ctx.captured.at(-1)), /Ana/);
    assert.equal(ctx.flow.confirm({ id: result.id, authorize: allowed }).status, 'created');
  } finally { await ctx.close(); }
});

test('dados inválidos, negação, ambiguidade e classificação divergente não criam proposta', async () => {
  const ctx = await setup();
  try {
    for (const text of ['não cadastrar pessoa "Ana"', 'cadastrar pessoa Ana', 'cadastrar pessoa ""', 'cadastrar pessoa "Ana" e grupo "X"',
      'cadastrar equipamento "Mic"', 'criar dispositivo físico "Mesa" tipo invalido', 'criar sessão "A" tipo "X"']) {
      assert.equal(parseRegistryCreation(text), null);
      assert.equal((await ctx.flow.propose({ text, consent: true, authorize: allowed })).status, 'clarification');
    }
    assert.equal(ctx.captured.length, 0);
    ctx.setChoice('grupo');
    assert.equal((await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed })).status, 'clarification');
    ctx.setResponse(() => ({ ok: true, json: async () => ({}) }));
    assert.equal((await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed })).status, 'failed');
    ctx.setResponse(() => { throw Error('segredo'); });
    assert.equal((await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed })).status, 'failed');
  } finally { await ctx.close(); }
});

test('homônimos são mostrados e concorrência invalida a revisão transacional', async () => {
  const ctx = await setup();
  try {
    let registry = openRegistry(ctx.file); registry.addPerson('ANA'); registry.close();
    let proposal = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    assert.equal(proposal.matches[0].name, 'ANA');
    registry = openRegistry(ctx.file); registry.addPerson('Bia'); registry.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allowed }).status, 'stale');
    registry = openRegistry(ctx.file); assert.deepEqual(registry.listPeople().map(p => p.name), ['ANA', 'Bia']); registry.close();
    proposal = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allowed }).status, 'created');
  } finally { await ctx.close(); }
});

test('alterar a cópia apresentada não altera a proposta que será confirmada', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    proposal.creation.name = 'Outra pessoa';
    const result = ctx.flow.confirm({ id: proposal.id, authorize: allowed });
    assert.equal(result.status, 'created'); assert.equal(result.item.name, 'Ana');
  } finally { await ctx.close(); }
});

test('cancelamento, expiração, revogação e ausência do banco bloqueiam gravação', async () => {
  const ctx = await setup();
  try {
    let p = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    assert.equal(ctx.flow.cancel(p.id).status, 'cancelled'); assert.equal(ctx.flow.confirm({ id: p.id, authorize: allowed }).status, 'not-found');
    p = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    ctx.advance(1000); assert.equal(ctx.flow.confirm({ id: p.id, authorize: allowed }).status, 'denied');
    p = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    assert.equal(ctx.flow.confirm({ id: p.id, authorize: () => false }).status, 'denied');
    p = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    ctx.llm.configure({ provider: 'none' }); assert.equal(ctx.flow.confirm({ id: p.id, authorize: allowed }).status, 'denied');
    ctx.llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 100 });
    p = await ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    await rm(ctx.file); assert.equal(ctx.flow.confirm({ id: p.id, authorize: allowed }).status, 'failed');
    await assert.rejects(access(ctx.file));
  } finally { await ctx.close(); }
});

test('cancelamento e nova proposta invalidam resposta tardia', async () => {
  const ctx = await setup(); let release, releases = [];
  try {
    ctx.setResponse(() => new Promise(resolve => { release = resolve; }));
    const pending = ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    ctx.flow.cancel(); release(answer('pessoa'));
    assert.notEqual((await pending).status, 'proposal');
    ctx.setResponse(() => new Promise(resolve => { releases.push(resolve); }));
    const first = ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    const second = ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    releases[0](answer('pessoa')); releases[1](answer('pessoa'));
    assert.equal((await first).status, 'cancelled');
    assert.equal((await second).status, 'proposal');
    ctx.flow.cancel();
    releases = [];
    const abandoned = ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed, isActive: () => false });
    releases[0](answer('pessoa')); assert.equal((await abandoned).status, 'cancelled');
    await rm(ctx.file);
    releases = [];
    const missing = ctx.flow.propose({ text: variants[0][0], consent: true, authorize: allowed });
    releases[0](answer('pessoa')); assert.equal((await missing).status, 'failed');
    await assert.rejects(access(ctx.file));
  } finally { await ctx.close(); }
});

test('terminal e HTTP exigem capacidade local e confirmação da proposta', async () => {
  const ctx = await setup();
  const service = await createLocalService({ port: 0, runtimeDirectory: ctx.dir, llm: ctx.llm, readConfig: async () => null });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const url = `http://127.0.0.1:${manifest.port}/llm/registry-confirm`;
  const lines = [];
  const cli = (...args) => runLocalServiceCli(args, { directory: ctx.dir, stdout: s => lines.push(s), stderr: () => {} });
  try {
    const unauthorized = await globalThis.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'x' }) });
    assert.equal(unauthorized.status, 401);
    const origin = await globalThis.fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-soundcraft-token': manifest.token, origin: 'http://127.0.0.1' }, body: JSON.stringify({ id: 'x' }) });
    assert.equal(origin.status, 403);
    assert.equal(await cli('cadastro-llm', '--consinto', variants[0][0]), 0);
    const proposal = JSON.parse(lines.at(-1));
    assert.equal(await cli('cadastro-confirmar', proposal.id), 0);
    assert.equal(JSON.parse(lines.at(-1)).status, 'created');
    assert.equal(await cli('cadastro-confirmar', proposal.id), 1);
  } finally { await service.close(); await rm(ctx.dir, { recursive: true, force: true }); }
});
