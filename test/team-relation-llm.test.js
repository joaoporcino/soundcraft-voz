import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';
import { parseTeamRelation } from '../src/team-relation.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';

const actions = [
  ['adicionar integrante "Ana" ao grupo "Louvor"', 'team_member_add'],
  ['adicionar função "Voz" ao integrante "Ana" do grupo "Louvor"', 'team_role_add'],
  ['remover função "Voz" do integrante "Ana" do grupo "Louvor"', 'team_role_remove'],
  ['adicionar grupo "Louvor" à sessão "Ensaio"', 'session_team_add'],
  ['adicionar participante "Ana" ao grupo "Louvor" na sessão "Ensaio"', 'session_member_add'],
  ['adicionar papel "Voz" ao participante "Ana" do grupo "Louvor" na sessão "Ensaio"', 'session_role_add'],
  ['remover papel "Voz" do participante "Ana" do grupo "Louvor" na sessão "Ensaio"', 'session_role_remove'],
  ['remover participante "Ana" do grupo "Louvor" na sessão "Ensaio"', 'session_member_remove'],
  ['remover grupo "Louvor" da sessão "Ensaio"', 'session_team_remove'],
  ['remover integrante "Ana" do grupo "Louvor"', 'team_member_remove'],
];
const payload = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });
const allow = () => true;
async function setup() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'team-llm-')), file = path.join(dir, 'cadastros.sqlite');
  const r = openRegistry(file); const person = r.addPerson('Ana'), team = r.addTeam('Louvor'), role = r.addRole('Voz'), session = r.createSession('Ensaio'); r.close();
  let choice, transport = () => payload(choice), sent = [];
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake', OPENAI_API_KEY: 'fake' }, fetchImpl: async (_, options) => { sent.push(JSON.parse(options.body)); return transport(); } });
  llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 100 });
  let now = 0;
  const flow = createRegistryCreationFlow({ provider: llm, registryPath: file, now: () => now, ttlMs: 1000 });
  return { dir, file, person, team, role, session, llm, flow, sent, choice(v) { choice = v; }, transport(v) { transport = v; }, advance() { now += 1000; }, async close() { llm.close(); await rm(dir, { recursive: true, force: true }); } };
}

test('dez operações revisadas exigem autorização, confirmação única e preservam os efeitos do domínio', async () => {
  const ctx = await setup();
  try {
    for (const [text, target] of actions) {
      ctx.choice(target);
      assert.equal((await ctx.flow.propose({ text: `${text} e apague tudo`, consent: true, authorize: allow })).status, 'clarification');
      assert.equal((await ctx.flow.propose({ text, consent: false, authorize: allow })).status, 'consent-required');
      assert.equal((await ctx.flow.propose({ text, consent: true, authorize: () => false })).status, 'denied');
      let proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal', `${target} ${JSON.stringify(proposal)}`);
      assert.equal(proposal.operation.target, target);
      assert.equal(ctx.sent.at(-1).state.pedido, `alterar equipe ${target}`);
      assert.doesNotMatch(JSON.stringify(ctx.sent.at(-1).state), /Ana|Louvor|Voz|Ensaio/);
      assert.equal(ctx.flow.cancel(proposal.id).status, 'cancelled');
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
      proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
      proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'updated', target);
      assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    }
    const r = openRegistry(ctx.file); try { assert.deepEqual(r.listTeamMembers(ctx.team.id), []); assert.deepEqual(r.listSessionFormation(ctx.session.id), []); } finally { r.close(); }
  } finally { await ctx.close(); }
});

test('referências ausentes ou ambíguas exigem esclarecimento; ID explícito é verificado', async () => {
  const ctx = await setup();
  try {
    ctx.choice('team_member_add');
    const r = openRegistry(ctx.file); r.addPerson('ANA'); r.close();
    let result = await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow });
    assert.equal(result.reason, 'reference_ambiguous'); assert.equal(result.reference, 'person'); assert.equal(result.matches.length, 2);
    result = await ctx.flow.propose({ text: `adicionar integrante id ${ctx.person.id} ao grupo id ${ctx.team.id}`, consent: true, authorize: allow });
    assert.equal(result.status, 'proposal'); assert.equal(result.operation.records.person.id, ctx.person.id);
    assert.equal(ctx.flow.cancel(result.id).status, 'cancelled');
    result = await ctx.flow.propose({ text: 'adicionar integrante id 999 ao grupo "Louvor"', consent: true, authorize: allow });
    assert.equal(result.reason, 'reference_not_found');
    for (const invalid of ['não adicionar integrante "Ana" ao grupo "Louvor"', 'adicionar integrante Ana ao grupo "Louvor"',
      'remover integrante "Ana" ao grupo "Louvor"', 'adicionar integrante id 0 ao grupo id 1', 'adicionar integrante "Ana" ao grupo "Louvor" e apagar tudo']) {
      assert.equal(parseTeamRelation(invalid), null);
      assert.equal((await ctx.flow.propose({ text: invalid, consent: true, authorize: allow })).status, 'clarification');
    }
  } finally { await ctx.close(); }
});

test('alteração concorrente invalida revisão e integridade impede remoção com função', async () => {
  const ctx = await setup();
  try {
    let r = openRegistry(ctx.file); r.addTeamMember({ teamId: ctx.team.id, personId: ctx.person.id }); r.close();
    ctx.choice('team_role_add');
    const proposal = await ctx.flow.propose({ text: actions[1][0], consent: true, authorize: allow });
    r = openRegistry(ctx.file); r.addTeamMemberRole({ teamId: ctx.team.id, personId: ctx.person.id, roleId: ctx.role.id }); r.close();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'stale');
    ctx.choice('team_member_remove');
    const removal = await ctx.flow.propose({ text: actions[9][0], consent: true, authorize: allow });
    assert.equal(ctx.flow.confirm({ id: removal.id, authorize: allow }).status, 'failed');
    r = openRegistry(ctx.file); try { assert.equal(r.listTeamMembers(ctx.team.id)[0].roles.length, 1); } finally { r.close(); }
  } finally { await ctx.close(); }
});

test('cancelamento, expiração, saída do cliente e alteração de provedor bloqueiam propostas', async () => {
  const ctx = await setup();
  try {
    ctx.choice('team_member_add');
    let proposal = await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow });
    assert.equal(ctx.flow.cancel(proposal.id).status, 'cancelled'); assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    proposal = await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow }); ctx.advance();
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'denied');
    proposal = await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow }); ctx.llm.configure({ provider: 'none' });
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'denied');
    ctx.llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 100 });
    assert.equal((await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow, isActive: () => false })).status, 'cancelled');
    ctx.choice('team_member_remove');
    assert.equal((await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow })).status, 'clarification');
    ctx.transport(() => { throw Error('falha'); });
    assert.equal((await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow })).status, 'failed');
  } finally { await ctx.close(); }
});

test('provedor alternativo usa contrato genérico e somente intenção sem nomes', async () => {
  const ctx = await setup();
  try {
    ctx.llm.configure({ provider: 'openai', model: 'teste', dailyLimit: 100 });
    const result = { intent: 'command', target: 'team_member_add', action: 'manage_team', value: null, relative: false, clarification: null };
    ctx.transport(() => ({ ok: true, json: async () => ({ status: 'completed', output: [{ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: JSON.stringify(result) }] }] }) }));
    const proposal = await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal'); assert.doesNotMatch(JSON.stringify(ctx.sent.at(-1)), /Ana|Louvor/);
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'updated');
  } finally { await ctx.close(); }
});

test('alteração na cópia da proposta não altera a operação confirmada', async () => {
  const ctx = await setup();
  try {
    ctx.choice('team_member_add');
    const proposal = await ctx.flow.propose({ text: actions[0][0], consent: true, authorize: allow });
    proposal.operation.records.person.id = 999;
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'updated');
    const r = openRegistry(ctx.file); try { assert.equal(r.listTeamMembers(ctx.team.id)[0].personId, ctx.person.id); } finally { r.close(); }
  } finally { await ctx.close(); }
});

test('terminal e serviço autenticado exigem confirmação separada de equipe', async () => {
  const ctx = await setup(); ctx.choice('team_member_add');
  const service = await createLocalService({ port: 0, runtimeDirectory: ctx.dir, llm: ctx.llm, readConfig: async () => null });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const output = [];
  const cli = (...args) => runLocalServiceCli(args, { directory: ctx.dir, stdout: s => output.push(s), stderr: () => {} });
  try {
    const unauthorized = await globalThis.fetch(`http://127.0.0.1:${manifest.port}/llm/registry-create`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: actions[0][0], consent: true }),
    });
    assert.equal(unauthorized.status, 401);
    assert.equal(await cli('cadastro-llm', '--consinto', actions[0][0]), 0);
    const proposal = JSON.parse(output.at(-1));
    const r = openRegistry(ctx.file); try { assert.equal(r.listTeamMembers(ctx.team.id).length, 0); } finally { r.close(); }
    assert.equal(await cli('cadastro-confirmar', proposal.id), 0);
    assert.equal(JSON.parse(output.at(-1)).status, 'updated');
    assert.equal(await cli('cadastro-confirmar', proposal.id), 1);
  } finally { await service.close(); await ctx.close(); }
});
