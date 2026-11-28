import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createLocalService } from '../src/local-service.js';
import { runLocalServiceCli } from '../src/local-service-cli.js';
import { createJevProvider } from '../src/jev-provider.js';
import { parseSoundcheckRelation } from '../src/soundcheck-relation.js';

const variants = ['confirmar_vinculo', 'confirmar_retorno', 'rejeitar_retorno', 'revogar_retorno', 'confirmar_ligacao', 'rejeitar_ligacao', 'revogar_ligacao', 'confirmar_voz', 'rejeitar_voz'];
const envelope = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });

test('adaptador Jev mapeia todos os contratos para intenções tipadas e bloqueia discordâncias', async () => {
  let choice;
  const jev = createJevProvider({ enabled: true, model: 'teste', env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope(choice) });
  for (const target of variants) {
    choice = target;
    const result = await jev.interpret({ text: `revisar passagem ${target}`, consent: true });
    assert.equal(result.action, 'review_soundcheck'); assert.equal(result.target, target);
    choice = 'other'; assert.equal((await jev.interpret({ text: `revisar passagem ${target}`, consent: true })).intent, 'clarify');
  }
  for (const target of ['physical', 'internal', 'patch']) {
    choice = target;
    const result = await jev.interpret({ text: `propor ligação física ${target}`, consent: true });
    assert.equal(result.action, 'propose_physical_link'); assert.equal(result.target, target);
  }
});

test('gramática exige sessão, item e origem quando aplicável, sem interpretar negação', () => {
  for (const target of variants) {
    const [action, kind] = target.split('_');
    const text = `${action} ${kind} id 4 da sessão "123"${target === 'confirmar_ligacao' ? ' origem "técnico"' : ''}`;
    const parsed = parseSoundcheckRelation(text);
    assert.equal(parsed.intent, target); assert.equal(parsed.session, '123');
    assert.equal(parseSoundcheckRelation(`não ${text}`), null);
    assert.equal(parseSoundcheckRelation(`${text} e apague tudo`), null);
    assert.equal(parseSoundcheckRelation(text.replace('id 4', 'id 0')), null);
  }
  assert.equal(parseSoundcheckRelation('confirmar ligação id 1 da sessão id 1'), null);
  assert.equal(parseSoundcheckRelation('rejeitar vínculo id 1 da sessão id 1'), null);
});

test('terminal propõe ligação e revisa passagem com confirmação distinta e transporte simulado', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'soundcheck-http-'));
  const db = path.join(dir, 'cadastros.sqlite'), registry = openRegistry(db);
  const session = registry.createSession('123');
  const from = registry.addSignalPoint({ type: 'other', label: 'Saída', direction: 'output' });
  const to = registry.addSignalPoint({ type: 'other', label: 'Entrada', direction: 'input' });
  registry.close();
  let choice = 'physical'; const calls = [];
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async (_, options) => { calls.push(JSON.parse(options.body)); return envelope(choice); } });
  llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 10 });
  const service = await createLocalService({ port: 0, runtimeDirectory: dir, llm, readConfig: async () => null });
  const lines = [], cli = (...args) => runLocalServiceCli(args, { directory: dir, stdout: s => lines.push(s), stderr: () => {} });
  try {
    const request = `propor ligação física na sessão "123" da origem id ${from.id} para destino id ${to.id}`;
    const manifest = JSON.parse(await readFile(service.manifestPath, 'utf8'));
    const send = (headers) => globalThis.fetch(`http://127.0.0.1:${manifest.port}/llm/registry-create`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ text: request, consent: true }),
    });
    assert.equal((await send({})).status, 401);
    assert.equal((await send({ 'x-soundcraft-token': manifest.token, origin: 'http://localhost' })).status, 403);
    assert.equal(calls.length, 0);
    assert.equal(await cli('cadastro-llm', '--consinto', request), 0);
    const proposal = JSON.parse(lines.at(-1));
    assert.equal(proposal.status, 'proposal'); assert.doesNotMatch(JSON.stringify(calls.at(-1).state), /123|Saída|Entrada/);
    let check = openRegistry(db); assert.equal(check.listSignalLinks(session.id).length, 0); check.close();
    assert.equal(await cli('cadastro-confirmar', proposal.id), 0);
    const created = JSON.parse(lines.at(-1)); assert.equal(created.status, 'proposed'); assert.equal(created.item.status, 'proposto');
    choice = 'confirmar_ligacao';
    const command = `confirmar ligação id ${created.item.id} da sessão "123" origem "técnico"`;
    assert.equal(await cli('cadastro-llm', '--consinto', command), 0);
    const review = JSON.parse(lines.at(-1));
    assert.equal(review.status, 'proposal'); assert.equal(review.operation.session.name, '123');
    assert.match(review.operation.limitation, /não comprova/); assert.doesNotMatch(JSON.stringify(calls.at(-1).state), /123|técnico/);
    check = openRegistry(db); assert.equal(check.listSignalLinks(session.id)[0].status, 'proposto'); check.close();
    assert.equal(await cli('cadastro-confirmar', review.id), 0);
    assert.equal(JSON.parse(lines.at(-1)).item.status, 'confirmado');
    assert.equal(await cli('cadastro-confirmar', review.id), 1);
  } finally { await service.close(); await rm(dir, { recursive: true, force: true }); }
});

test('cada ação de passagem exige autorização e confirmação e executa o domínio revisado', async () => {
  const { createRegistryCreationFlow } = await import('../src/registry-creation-flow.js');
  for (const intent of variants) {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'soundcheck-variants-'));
    const db = path.join(dir, 'cadastros.sqlite'), registry = openRegistry(db);
    const session = registry.createSession('Ensaio'), person = registry.addPerson('Ana');
    const equipment = registry.addEquipment({ name: 'Mic', kind: 'microfone' });
    const [action, type] = intent.split('_'); let item;
    if (type === 'vinculo') item = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 1 });
    if (type === 'retorno') {
      registry.setAuxConfig(8); const ret = registry.addMonitorReturn({ sessionId: session.id, aux: 1 });
      item = registry.proposeMonitorAssignment({ sessionId: session.id, personId: person.id, returnId: ret.id });
      if (action === 'revogar') registry.confirmMonitorAssignment(item.id);
    }
    if (type === 'ligacao') {
      const from = registry.addSignalPoint({ type: 'other', label: 'Saída', direction: 'output' });
      const to = registry.addSignalPoint({ type: 'other', label: 'Entrada', direction: 'input' });
      item = registry.proposeSignalLink({ sessionId: session.id, fromPointId: from.id, toPointId: to.id, kind: 'physical' });
      if (action === 'revogar') registry.confirmSignalLink(item.id, { origin: 'operador' });
    }
    if (type === 'voz') {
      if (action === 'confirmar') {
        const board = registry.addPhysicalDevice({ name: 'Mesa', type: 'mesa' });
        const from = registry.addSignalPoint({ type: 'equipment', label: 'Mic', direction: 'output', equipmentId: equipment.id });
        const port = registry.addSignalPoint({ type: 'port', label: 'Porta', direction: 'input', deviceId: board.id });
        const channel = registry.addSignalPoint({ type: 'channel', label: 'Canal', direction: 'input', channel: 1 });
        const one = registry.proposeSignalLink({ sessionId: session.id, fromPointId: from.id, toPointId: port.id, kind: 'physical' });
        registry.confirmSignalLink(one.id, { origin: 'operador' });
        const two = registry.proposeSignalLink({ sessionId: session.id, fromPointId: port.id, toPointId: channel.id, kind: 'patch' });
        registry.confirmSignalLink(two.id, { origin: 'operador' });
      }
      item = registry.createVoiceProposal({ sessionId: session.id, phrase: 'teste', origin: 'entrada', personId: person.id, equipmentId: equipment.id, channel: 1, authorized: true });
    }
    registry.close();
    const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope(intent) });
    llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 20 });
    const flow = createRegistryCreationFlow({ provider: llm, registryPath: db });
    const text = `${action} ${type} id ${item.id} da sessão id ${session.id}${intent === 'confirmar_ligacao' ? ' origem "operador"' : ''}`;
    try {
      assert.equal((await flow.propose({ text, consent: false, authorize: () => true })).status, 'consent-required');
      assert.equal((await flow.propose({ text, consent: true, authorize: () => false })).status, 'denied');
      assert.equal((await flow.propose({ text: `não ${text}`, consent: true, authorize: () => true })).status, 'clarification');
      let proposal = await flow.propose({ text, consent: true, authorize: () => true });
      assert.equal(proposal.status, 'proposal', intent);
      assert.equal(flow.cancel(proposal.id).status, 'cancelled');
      assert.equal(flow.confirm({ id: proposal.id, authorize: () => true }).status, 'not-found');
      proposal = await flow.propose({ text, consent: true, authorize: () => true });
      assert.equal(flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
      proposal = await flow.propose({ text, consent: true, authorize: () => true });
      const result = flow.confirm({ id: proposal.id, authorize: () => true });
      assert.equal(result.status, 'updated', `${intent} ${JSON.stringify(result)}`);
      assert.equal(result.item.status, action === 'confirmar' ? 'confirmado' : action === 'rejeitar' ? 'rejeitado' : 'revogado');
      assert.equal(flow.confirm({ id: proposal.id, authorize: () => true }).status, 'not-found');
    } finally { llm.close(); await rm(dir, { recursive: true, force: true }); }
  }
});

test('revisão de passagem alterada depois da proposta retorna stale sem confirmar', async () => {
  const { createRegistryCreationFlow } = await import('../src/registry-creation-flow.js');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'soundcheck-stale-'));
  const db = path.join(dir, 'cadastros.sqlite'), r = openRegistry(db);
  const session = r.createSession('Ensaio'), person = r.addPerson('Ana'), equipment = r.addEquipment({ name: 'Mic', kind: 'microfone' });
  const item = r.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 1 }); r.close();
  const llm = createServiceLlm({ directory: dir, env: { TYPESAFE_API_KEY: 'fake' }, fetchImpl: async () => envelope('confirmar_vinculo') });
  llm.configure({ provider: 'jev', model: 'teste', dailyLimit: 10 });
  const flow = createRegistryCreationFlow({ provider: llm, registryPath: db });
  try {
    const proposal = await flow.propose({ text: `confirmar vínculo id ${item.id} da sessão id ${session.id}`, consent: true, authorize: () => true });
    assert.equal(proposal.status, 'proposal');
    const other = openRegistry(db);
    try { other.editAssignment(item.id, { personId: person.id, equipmentId: equipment.id, channel: 2, expectedRevision: proposal.operation.expectedRevision }); }
    finally { other.close(); }
    assert.equal(flow.confirm({ id: proposal.id, authorize: () => true }).status, 'stale');
    const check = openRegistry(db); try { assert.equal(check.listAssignments(session.id)[0].status, 'proposto'); } finally { check.close(); }
  } finally { llm.close(); await rm(dir, { recursive: true, force: true }); }
});
