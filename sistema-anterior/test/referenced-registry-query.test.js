import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createLocalService } from '../src/local-service.js';
import { dispatchRegistryQuery, parseReferencedRegistryQuery } from '../src/registry-query.js';

const cases = [
  ['mostrar formação da sessão "Ensaio"', 'formacao', 'Louvor'],
  ['listar vínculos da sessão "Ensaio"', 'vinculos', 'confirmado'],
  ['listar retornos da sessão "Ensaio"', 'retornos', 'aux'],
  ['listar vínculos de retorno da sessão "Ensaio"', 'vinculos_retorno', 'proposto'],
  ['listar entradas de fonte da sessão "Ensaio"', 'entradas_fonte', 'mic-a'],
  ['listar ligações da sessão "Ensaio"', 'ligacoes', 'physical'],
  ['listar propostas de voz da sessão "Ensaio"', 'propostas_voz', 'proposto'],
  ['mostrar passagem da sessão "Ensaio"', 'passagem', 'Ensaio'],
  ['listar integrantes do grupo "Louvor"', 'integrantes', 'Ana'],
  ['consultar caminho do ponto "Mic" na sessão "Ensaio"', 'caminho', 'Mic'],
];
const decision = target => ({ intent: 'query', target, action: 'none', value: null, relative: false, clarification: null });
const payload = target => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice: target, confidence: 0.99 } } }) });

async function setup() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'registry-ref-query-'));
  const file = path.join(dir, 'cadastros.sqlite');
  const r = openRegistry(file);
  const session = r.createSession('Ensaio'), person = r.addPerson('Ana'), equipment = r.addEquipment({ name: 'Mic', kind: 'microfone' });
  const team = r.addTeam('Louvor'); r.addTeamMember({ teamId: team.id, personId: person.id }); r.addSessionTeam({ sessionId: session.id, teamId: team.id });
  const assignment = r.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 3 });
  r.confirmAssignment(assignment.id); r.bindInputSource({ sessionId: session.id, inputId: 'mic-a', assignmentId: assignment.id });
  r.setAuxConfig(8); const monitor = r.addMonitorReturn({ sessionId: session.id, aux: 1 });
  r.proposeMonitorAssignment({ sessionId: session.id, personId: person.id, returnId: monitor.id });
  const a = r.addSignalPoint({ type: 'equipment', label: 'Mic', equipmentId: equipment.id, direction: 'output' });
  const b = r.addSignalPoint({ type: 'channel', label: 'Canal', channel: 3, direction: 'input' });
  r.proposeSignalLink({ sessionId: session.id, fromPointId: a.id, toPointId: b.id, kind: 'physical' });
  r.createVoiceProposal({ sessionId: session.id, phrase: 'teste', origin: 'mic-a', authorized: true });
  r.close();
  let choice = 'formacao', captured = [], transport = () => payload(choice);
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake', OPENAI_API_KEY: 'fake-openai' }, fetchImpl: async (_, options) => { captured.push(JSON.parse(options.body)); return transport(); } });
  llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 100 });
  const service = await createLocalService({ port: 0, runtimeDirectory: dir, llm, readConfig: async () => null });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const send = (text, consent = true, headers = {}) => globalThis.fetch(`http://127.0.0.1:${manifest.port}/llm/registry-query`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-soundcraft-token': manifest.token, ...headers }, body: JSON.stringify({ text, consent }),
  });
  return { dir, file, llm, service, session, team, captured, send, setChoice(value) { choice = value; }, setTransport(fn) { transport = fn; },
    async close() { await service.close(); await rm(dir, { recursive: true, force: true }); } };
}

test('dez consultas usam operações reais e não enviam a referência ao provedor', async () => {
  const ctx = await setup();
  try {
    for (const [text, target, expected] of cases) {
      ctx.setChoice(target);
      const result = await (await ctx.send(text)).json();
      assert.equal(result.status, 'ok', `${text}: ${JSON.stringify(result)}`);
      assert.equal(result.target, target); assert.ok(JSON.stringify(result.items).includes(expected));
      assert.equal(ctx.captured.at(-1).state.pedido, `consultar cadastro ${target}`);
      assert.doesNotMatch(JSON.stringify(ctx.captured.at(-1).state), /Ensaio|Louvor|Ana/);
    }
    ctx.setChoice('formacao');
    assert.equal((await (await ctx.send(`mostrar formação da sessão id ${ctx.session.id}`)).json()).status, 'ok');
    ctx.setChoice('integrantes');
    assert.equal((await (await ctx.send(`listar integrantes do grupo id ${ctx.team.id}`)).json()).status, 'ok');
    ctx.setChoice('caminho');
    assert.equal((await (await ctx.send(`consultar caminho do ponto id 1 na sessão id ${ctx.session.id}`)).json()).status, 'ok');
  } finally { await ctx.close(); }
});

test('consulta por referência usa contrato genérico com outro provedor simulado', async () => {
  const ctx = await setup();
  try {
    ctx.llm.configure({ provider: 'openai', model: 'teste', dailyLimit: 100 });
    ctx.setTransport(() => ({ ok: true, json: async () => ({ status: 'completed', output: [{ type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: JSON.stringify(decision('formacao')) }] }] }) }));
    const result = await (await ctx.send(cases[0][0])).json();
    assert.equal(result.status, 'ok'); assert.match(JSON.stringify(result.items), /Louvor/);
    assert.doesNotMatch(JSON.stringify(ctx.captured.at(-1)), /Ensaio|Louvor|Ana/);
  } finally { await ctx.close(); }
});

test('homônimos, referência inexistente, campos inválidos e autorização negada não escolhem alvo', async () => {
  const ctx = await setup();
  try {
    const other = openRegistry(ctx.file); other.createSession('ENSAIO'); other.close();
    const ambiguous = await (await ctx.send(cases[0][0])).json();
    assert.equal(ambiguous.status, 'clarification'); assert.equal(ambiguous.reason, 'reference_ambiguous'); assert.equal(ambiguous.matches.length, 2);
    const absent = await (await ctx.send('mostrar formação da sessão "Inexistente"')).json();
    assert.equal(absent.reason, 'reference_not_found');
    const missingId = await (await ctx.send('mostrar formação da sessão id 999')).json();
    assert.equal(missingId.reason, 'reference_not_found');
    ctx.setChoice('caminho');
    const missingPoint = await (await ctx.send('consultar caminho do ponto "Ausente" na sessão id 1')).json();
    assert.equal(missingPoint.reason, 'reference_not_found'); assert.equal(missingPoint.reference, 'ponto');
    const more = openRegistry(ctx.file); more.addTeam('LOUVOR'); more.addSignalPoint({ type: 'other', label: 'MIC' }); more.close();
    const ambiguousPoint = await (await ctx.send('consultar caminho do ponto "Mic" na sessão id 1')).json();
    assert.equal(ambiguousPoint.reason, 'reference_ambiguous'); assert.equal(ambiguousPoint.reference, 'ponto');
    ctx.setChoice('integrantes');
    const ambiguousGroup = await (await ctx.send('listar integrantes do grupo "Louvor"')).json();
    assert.equal(ambiguousGroup.reason, 'reference_ambiguous'); assert.equal(ambiguousGroup.reference, 'grupo');
    ctx.setChoice('formacao');
    for (const invalid of ['não mostrar formação da sessão "Ensaio"', 'mostrar formação da sessão Ensaio', 'mostrar formação da sessão id 0',
      'mostrar formação do grupo "Louvor"', 'mostrar passagem da sessão "Ensaio" e listar pessoas', 'listar integrantes do grupo id 9007199254740992']) {
      assert.equal(parseReferencedRegistryQuery(invalid), null);
      assert.equal((await (await ctx.send(invalid)).json()).status, 'clarification');
    }
    const registry = openRegistry(ctx.file, { readOnly: true });
    try {
      for (const [text, target] of cases) {
        assert.throws(() => dispatchRegistryQuery({ text, decision: decision(target), registry, authorize: () => false }), /not_authorized/);
        assert.throws(() => dispatchRegistryQuery({ text, decision: { ...decision(target), value: 1 }, registry, authorize: () => true }), /invalid_query/);
      }
    } finally { registry.close(); }
    assert.equal((await ctx.send(cases[0][0], true, { 'x-soundcraft-token': 'bad' })).status, 401);
    assert.equal((await ctx.send(cases[0][0], true, { origin: 'http://localhost' })).status, 403);
    assert.equal((await (await ctx.send(cases[0][0], false)).json()).status, 'consent-required');
  } finally { await ctx.close(); }
});

test('falha, decisão divergente e mudança de provedor não entregam dados', async () => {
  const ctx = await setup();
  try {
    ctx.setChoice('retornos');
    assert.equal((await (await ctx.send(cases[0][0])).json()).status, 'clarification');
    ctx.setTransport(() => ({ ok: true, json: async () => ({}) }));
    assert.equal((await (await ctx.send(cases[0][0])).json()).status, 'failed');
    let release, entered;
    const started = new Promise(resolve => { entered = resolve; });
    ctx.setTransport(() => new Promise(resolve => { release = resolve; entered(); }));
    const pending = ctx.send(cases[0][0]); await started;
    ctx.llm.configure({ provider: 'none' }); release(payload('formacao'));
    assert.notEqual((await (await pending).json()).status, 'ok');
    ctx.llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 100 });
    const startedAgain = new Promise(resolve => { entered = resolve; });
    const controller = new AbortController();
    const manifest = JSON.parse(await readFile(ctx.service.manifestPath, 'utf8'));
    const abandoned = globalThis.fetch(`http://127.0.0.1:${manifest.port}/llm/registry-query`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-soundcraft-token': manifest.token },
      body: JSON.stringify({ text: cases[0][0], consent: true }), signal: controller.signal,
    });
    await startedAgain; controller.abort(); await assert.rejects(abandoned); release(payload('formacao'));
  } finally { await ctx.close(); }
});

test('transação de leitura mantém retrato único durante escrita concorrente em WAL', async () => {
  const ctx = await setup();
  try {
    const raw = new DatabaseSync(ctx.file); raw.exec('PRAGMA journal_mode=WAL'); raw.close();
    const reader = openRegistry(ctx.file, { readOnly: true }), writer = openRegistry(ctx.file);
    try {
      reader.withReadSnapshot(r => {
        const before = r.listSessions();
        writer.createSession('Nova');
        assert.deepEqual(r.listSessions(), before);
      });
      assert.equal(reader.listSessions().length, 2);
    } finally { reader.close(); writer.close(); }
  } finally { await ctx.close(); }
});
