import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';

const allow = () => true;
const personPhrase = 'corrigir pessoa id 1 da sessão "Ensaio privado 821" para nome "Ana corrigida 731"';
const equipmentPhrase = 'corrigir equipamento id 1 da sessão id 1 para nome "Mic corrigido 419" tipo "microfone especial" cor "violeta confidencial" sem fio sim cápsula "cápsula confidencial" modelo "Modelo secreto 688"';
const otherValues = { name: 'Outro', kind: 'microfone', color: null, wireless: null, capsule: null, model: null };
const response = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-global-correction-flow-'));
  const filename = path.join(directory, 'cadastros.sqlite'), registry = openRegistry(filename);
  const session = registry.createSession('Ensaio privado 821'), secondSession = registry.createSession('Culto secundário');
  const person = registry.addPerson('Ana privada 731');
  const equipment = registry.addEquipment({ name: 'Mic privado 419', kind: 'microfone', color: 'preto', wireless: false, capsule: 'dinâmica', model: 'Modelo secreto 688' });
  const assignmentA = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 1 });
  const assignmentB = registry.proposeAssignment({ sessionId: secondSession.id, personId: person.id, equipmentId: equipment.id, channel: 2 });
  registry.close();
  const requests = []; let mode = 'valid';
  const llm = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-jeV-secret-938' }, fetchImpl: async (_url, init) => {
    const payload = JSON.parse(init.body); requests.push(payload);
    if (mode === 'error') throw new Error('simulated Jev failure');
    if (mode === 'invalid') return { ok: true, json: async () => ({ answers: { acao: { type: 'text', text: 'corrigir' } } }) };
    const expected = payload.state.pedido.includes('corrigir_pessoa_global') ? 'corrigir_pessoa_global' : 'corrigir_equipamento_global';
    return response(mode === 'divergent' ? 'other' : expected);
  } });
  llm.configure({ provider: 'jev', model: 'fake-global-correction', dailyLimit: 50 });
  const flow = createRegistryCreationFlow({ provider: llm, registryPath: filename });
  return { directory, filename, session, secondSession, person, equipment, assignmentA, assignmentB, requests, llm, flow,
    setMode(value) { mode = value; }, close: async () => { llm.close(); await rm(directory, { recursive: true, force: true }); } };
}

function readRegistry(filename, callback) {
  const registry = openRegistry(filename, { requireExisting: true });
  try { return callback(registry); } finally { registry.close(); }
}

test('Jev propõe correção global de pessoa e equipamento, exibe antes/depois/alcance e confirma uma vez', async () => {
  const ctx = await setup();
  try {
    const personProposal = await ctx.flow.propose({ text: personPhrase, consent: true, authorize: allow });
    assert.equal(personProposal.status, 'proposal', JSON.stringify(personProposal));
    assert.deepEqual(personProposal.operation.item, { id: ctx.person.id, name: 'Ana privada 731' });
    assert.deepEqual(personProposal.operation.values, { name: 'Ana corrigida 731' });
    assert.match(personProposal.operation.effect, /global|todas as sessões/iu);
    assert.equal(readRegistry(ctx.filename, r => r.listPeople()[0].name), 'Ana privada 731', 'proposta não grava antes da confirmação');
    const personResult = ctx.flow.confirm({ id: personProposal.id, authorize: allow });
    assert.equal(personResult.status, 'updated'); assert.equal(personResult.item.name, 'Ana corrigida 731');
    assert.equal(ctx.flow.confirm({ id: personProposal.id, authorize: allow }).status, 'not-found');

    const equipmentProposal = await ctx.flow.propose({ text: equipmentPhrase, consent: true, authorize: allow });
    assert.equal(equipmentProposal.status, 'proposal', JSON.stringify(equipmentProposal));
    assert.deepEqual(equipmentProposal.operation.item, { id: ctx.equipment.id, name: 'Mic privado 419', kind: 'microfone', color: 'preto', wireless: false, capsule: 'dinâmica', model: 'Modelo secreto 688' });
    assert.deepEqual(equipmentProposal.operation.values, { name: 'Mic corrigido 419', kind: 'microfone especial', color: 'violeta confidencial', wireless: true, capsule: 'cápsula confidencial', model: 'Modelo secreto 688' });
    assert.match(equipmentProposal.operation.effect, /global|todas as sessões/iu);
    const equipmentResult = ctx.flow.confirm({ id: equipmentProposal.id, authorize: allow });
    assert.equal(equipmentResult.status, 'updated'); assert.equal(equipmentResult.item.kind, 'microfone especial');
    const final = readRegistry(ctx.filename, r => ({ people: r.listPeople(), equipment: r.listEquipment(),
      corrections: r.listRegistryCorrections(), a: r.listAssignments(ctx.session.id), b: r.listAssignments(ctx.secondSession.id) }));
    assert.equal(final.people[0].name, 'Ana corrigida 731'); assert.equal(final.equipment[0].name, 'Mic corrigido 419'); assert.equal(final.equipment[0].color, 'violeta confidencial');
    assert.equal(final.corrections.length, 2);
    assert.deepEqual(final.corrections.map(row => [row.entityType, row.before.name, row.after.name]), [
      ['pessoa', 'Ana privada 731', 'Ana corrigida 731'], ['equipamento', 'Mic privado 419', 'Mic corrigido 419']]);
    assert.equal(final.a[0].personId, ctx.person.id); assert.equal(final.b[0].equipmentId, ctx.equipment.id, 'cadastros são globais e continuam referenciados nas duas sessões');
    assert.equal(ctx.requests.length, 2);
    for (const payload of ctx.requests) {
      assert.deepEqual(Object.keys(payload.state), ['pedido']);
      assert.doesNotMatch(JSON.stringify(payload), /Ana privada|Ana corrigida|Ensaio privado|Mic privado|Mic corrigido|violeta confidencial|Modelo secreto|cápsula confidencial|731|821|419|688|fake-jeV-secret|expectedRevision|expectedSession/u);
    }
  } finally { await ctx.close(); }
});

test('consentimento e autorização negados, cancelamento e confirmação negada não alteram cadastro', async () => {
  const ctx = await setup();
  try {
    assert.equal((await ctx.flow.propose({ text: personPhrase, consent: false, authorize: allow })).status, 'consent-required');
    assert.equal((await ctx.flow.propose({ text: personPhrase, consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.requests.length, 0);
    let proposal = await ctx.flow.propose({ text: personPhrase, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    proposal = await ctx.flow.propose({ text: personPhrase, consent: true, authorize: allow });
    assert.equal(ctx.flow.cancel(proposal.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    assert.equal(readRegistry(ctx.filename, r => r.listPeople()[0].name), 'Ana privada 731');
    assert.deepEqual(readRegistry(ctx.filename, r => r.listRegistryCorrections()), []);
  } finally { await ctx.close(); }
});

test('referências homônimas ou ausentes e dados inválidos pedem esclarecimento sem enviar dados locais ao Jev', async () => {
  const ctx = await setup();
  try {
    const db = new DatabaseSync(ctx.filename); db.prepare('INSERT INTO sessions(name) VALUES(?)').run('Ensaio privado 821'); db.close();
    const cases = [
      [personPhrase, 'reference_ambiguous'],
      ['corrigir pessoa id 1 da sessão "Sessão que não existe" para nome "X"', 'reference_not_found'],
      ['corrigir pessoa id 1 da sessão id 1 para nome ""', 'invalid_parameters'],
      ['corrigir equipamento id 1 da sessão id 1 para nome "Mic" tipo "microfone" cor desconhecido sem fio sim cápsula desconhecido', 'invalid_parameters'],
    ];
    for (const [text, reason] of cases) {
      const result = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(result.status, 'clarification', JSON.stringify(result)); assert.equal(result.reason, reason);
    }
    assert.equal(ctx.requests.length, 2, 'referências são verificadas localmente após classificação canônica');
    for (const request of ctx.requests) assert.doesNotMatch(JSON.stringify(request), /Ensaio privado|Sessão que não existe|Ana privada|corrigir pessoa id|Ana corrigida/u);
    assert.deepEqual(readRegistry(ctx.filename, r => r.listRegistryCorrections()), []);
  } finally { await ctx.close(); }
});

test('resposta Jev inválida, divergente e falha de transporte falham fechadas', async t => {
  for (const [mode, status, reason] of [['invalid', 'failed', undefined], ['divergent', 'clarification', 'provider_disagreement'], ['error', 'failed', undefined]]) {
    await t.test(mode, async () => {
      const ctx = await setup();
      try {
        ctx.setMode(mode);
        const result = await ctx.flow.propose({ text: personPhrase, consent: true, authorize: allow });
        assert.equal(result.status, status); if (reason) assert.equal(result.reason, reason);
        assert.equal(readRegistry(ctx.filename, r => r.listPeople()[0].name), 'Ana privada 731');
        assert.deepEqual(readRegistry(ctx.filename, r => r.listRegistryCorrections()), []);
      } finally { await ctx.close(); }
    });
  }
});

test('troca de provedor durante interpretação ou antes da confirmação invalida a proposta', async () => {
  const ctx = await setup();
  try {
    let started; const startedPromise = new Promise(resolve => { started = resolve; }); let resume;
    const original = ctx.llm;
    const flow = createRegistryCreationFlow({ provider: {
      status: () => original.status(), getRevision: () => original.getRevision(),
      async interpret() { started(); await new Promise(resolve => { resume = resolve; });
        return { intent: 'command', action: 'corrigir_pessoa_global', target: 'global_registry', value: null, relative: false, clarification: null }; },
    }, registryPath: ctx.filename });
    const pending = flow.propose({ text: personPhrase, consent: true, authorize: allow });
    await startedPromise; ctx.llm.configure({ provider: 'none' }); resume();
    assert.equal((await pending).status, 'cancelled');
    assert.equal(readRegistry(ctx.filename, r => r.listPeople()[0].name), 'Ana privada 731');

    ctx.llm.configure({ provider: 'jev', model: 'fake-global-correction', dailyLimit: 50 });
    const proposal = await ctx.flow.propose({ text: personPhrase, consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal'); ctx.llm.configure({ provider: 'none' });
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'denied');
    assert.deepEqual(readRegistry(ctx.filename, r => r.listRegistryCorrections()), []);
  } finally { await ctx.close(); }
});

test('revisões concorrentes da sessão ou do cadastro impedem correção e histórico', async t => {
  for (const mutation of ['session-rename', 'session-delete', 'person', 'equipment']) await t.test(mutation, async () => {
    const ctx = await setup(), concurrent = openRegistry(ctx.filename);
    try {
      if (mutation === 'session-delete') concurrent.createSession('Contexto temporário');
      const phrase = mutation === 'equipment' ? equipmentPhrase : mutation === 'session-delete'
        ? personPhrase.replace('da sessão "Ensaio privado 821"', 'da sessão id 3') : personPhrase;
      const proposal = await ctx.flow.propose({ text: phrase, consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal');
      if (mutation === 'session-rename') {
        const db = new DatabaseSync(ctx.filename); db.prepare('UPDATE sessions SET name=? WHERE id=?').run('Sessão renomeada por concorrência', ctx.session.id); db.close();
      } else if (mutation === 'session-delete') {
        const db = new DatabaseSync(ctx.filename); db.prepare('DELETE FROM sessions WHERE name=?').run('Contexto temporário'); db.close();
      } else if (mutation === 'person') concurrent.correctPerson(ctx.person.id, { name: 'Ana alterada por concorrência', expectedRevision: proposal.operation.expectedRevision });
      else concurrent.correctEquipment(ctx.equipment.id, { ...otherValues, expectedRevision: proposal.operation.expectedRevision });
      const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
      assert.equal(result.status, 'stale', JSON.stringify(result));
      const final = readRegistry(ctx.filename, r => ({ people: r.listPeople(), equipment: r.listEquipment(), corrections: r.listRegistryCorrections() }));
      assert.equal(final.corrections.length, ['person', 'equipment'].includes(mutation) ? 1 : 0,
        'sessões não geram histórico de correção de cadastro; somente mutações concorrentes da entidade geram histórico');
      if (mutation === 'person') assert.equal(final.people[0].name, 'Ana alterada por concorrência');
      else if (mutation === 'equipment') assert.equal(final.equipment[0].name, 'Outro');
      else assert.equal(final.people[0].name, 'Ana privada 731');
    } finally { concurrent.close(); await ctx.close(); }
  });
});

test('HTTP exige token e rejeita Origin estrangeira; CLI propõe e confirma sem repetir chamada', async t => {
  const ctx = await setup();
  // This test uses the real local service guardrails and an inexpensive Jev fake already installed in setup.
  const realFetch = globalThis.fetch;
  let service;
  t.after(async () => { globalThis.fetch = realFetch; await service?.close(); await ctx.close(); });
  service = await createLocalService({ port: 0, runtimeDirectory: ctx.directory, llm: ctx.llm,
    readConfig: async () => ({ ip: '127.0.0.2' }),
    createConnection: () => ({ status: 'conectada', start() {}, isConnected: () => true, async stop() {} }),
  });
  const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
  const endpoint = `http://127.0.0.1:${service.address.port}/llm/registry-create`;
  const send = (body, { token = manifest.token, origin } = {}) => realFetch(endpoint, { method: 'POST', headers: {
    'content-type': 'application/json', ...(token ? { 'x-soundcraft-token': token } : {}), ...(origin ? { Origin: origin } : {}),
  }, body: JSON.stringify(body) });
  assert.equal((await send({ text: personPhrase, consent: true }, { token: null })).status, 401);
  assert.equal((await send({ text: personPhrase, consent: true }, { origin: 'http://evil.example' })).status, 403);
  assert.equal(ctx.requests.length, 0);
  const noConsent = await (await send({ text: personPhrase, consent: false })).json();
  assert.equal(noConsent.status, 'consent-required');
  assert.equal(ctx.requests.length, 0);
  assert.equal(readRegistry(ctx.filename, r => r.listPeople()[0].name), 'Ana privada 731');
  const stdout = [], stderr = [];
  assert.equal(await runLocalServiceCli(['cadastro-llm', '--consinto', personPhrase], { directory: ctx.directory,
    stdout: value => stdout.push(value), stderr: value => stderr.push(value) }), 0);
  const proposal = JSON.parse(stdout.at(-1)); assert.equal(proposal.status, 'proposal');
  assert.equal(ctx.requests.length, 1);
  const confirmed = [], confirmError = [];
  assert.equal(await runLocalServiceCli(['cadastro-confirmar', proposal.id], { directory: ctx.directory,
    stdout: value => confirmed.push(value), stderr: value => confirmError.push(value) }), 0);
  assert.equal(JSON.parse(confirmed.at(-1)).status, 'updated');
  assert.equal(ctx.requests.length, 1, 'confirmação CLI não chama o provedor novamente');
  assert.equal(readRegistry(ctx.filename, r => r.listPeople()[0].name), 'Ana corrigida 731');
});
