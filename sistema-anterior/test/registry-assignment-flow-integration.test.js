import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openRegistry } from '../src/registry.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';

const envelope = choice => ({ ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) });
async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-assignment-flow-'));
  const filename = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(filename);
  registry.setAuxConfig(8);
  const session = registry.createSession('Sessão Secreta 781');
  const person = registry.addPerson('Pessoa Secreta 924');
  const equipment = registry.addEquipment({ name: 'Microfone Secreto 367', kind: 'microfone' });
  const ret = registry.addMonitorReturn({ sessionId: session.id, aux: 2 });
  registry.close();
  const requests = []; let disagreement = false;
  const service = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-key' }, fetchImpl: async (_url, init) => {
    const payload = JSON.parse(init.body); requests.push(payload);
    const desired = payload.state.pedido.match(/^gerenciar atribuição (.+)$/u)?.[1] ?? 'other';
    return envelope(disagreement ? 'other' : desired);
  } });
  service.configure({ provider: 'jev', model: 'fake-model', dailyLimit: 30 });
  const flow = createRegistryCreationFlow({ provider: service, registryPath: filename });
  return { directory, filename, session, person, equipment, ret, requests, service, flow,
    disagree: value => { disagreement = value; }, close: async () => { service.close(); await rm(directory, { recursive: true, force: true }); } };
}
const allow = () => true;
const source = () => `propor vínculo de fonte na sessão "Sessão Secreta 781" para pessoa "Pessoa Secreta 924", equipamento "Microfone Secreto 367", canal 3`;
const monitor = ctx => `propor vínculo de retorno na sessão id ${ctx.session.id} para pessoa id ${ctx.person.id}, retorno id ${ctx.ret.id}`;
const createReturn = () => 'cadastrar retorno na sessão "Sessão Secreta 781", AUX 3';

test('as três variantes usam Jev uma vez com prompt sem nomes e só alteram domínio após confirmação', async () => {
  const ctx = await setup();
  try {
    const cases = [
      [source(ctx), 'propor_vinculo_fonte', 'source'],
      [monitor(ctx), 'propor_vinculo_retorno', 'monitor'],
      [createReturn(ctx), 'cadastrar_retorno', 'create'],
    ];
    let sourceCount = 0, monitorCount = 0, returnCount = 1;
    for (const [text, intent, kind] of cases) {
      const callsBefore = ctx.requests.length;
      const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
      assert.equal(ctx.requests.length, callsBefore + 1, 'uma chamada de provedor por proposta');
      assert.doesNotMatch(JSON.stringify(ctx.requests.at(-1)), /Sessão Secreta|Pessoa Secreta|Microfone Secreto|781|924|367/);
      const check = openRegistry(ctx.filename);
      try {
        assert.equal(check.listAssignments(ctx.session.id).length, sourceCount);
        assert.equal(check.listMonitorAssignments(ctx.session.id).length, monitorCount);
        assert.equal(check.listMonitorReturns(ctx.session.id).length, returnCount);
      } finally { check.close(); }
      const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
      assert.equal(result.status, kind === 'create' ? 'created' : 'proposed');
      assert.equal(result.target, intent);
      if (kind === 'source') sourceCount += 1;
      if (kind === 'monitor') monitorCount += 1;
      if (kind === 'create') returnCount += 1;
    }
    const check = openRegistry(ctx.filename);
    try {
      assert.equal(check.listAssignments(ctx.session.id).length, 1);
      assert.equal(check.listMonitorAssignments(ctx.session.id).length, 1);
      assert.equal(check.listMonitorReturns(ctx.session.id).length, 2);
    } finally { check.close(); }
  } finally { await ctx.close(); }
});

test('consentimento e autorização são exigidos antes da chamada Jev', async () => {
  const ctx = await setup();
  try {
    assert.equal((await ctx.flow.propose({ text: source(ctx), consent: false, authorize: allow })).status, 'consent-required');
    assert.equal((await ctx.flow.propose({ text: source(ctx), consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.requests.length, 0);
  } finally { await ctx.close(); }
});

test('cancelamento deixa somente proposta pendente não executada e remove sua confirmação', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: monitor(ctx), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.cancel(proposal.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: allow }).status, 'not-found');
    const check = openRegistry(ctx.filename);
    try { assert.equal(check.listMonitorAssignments(ctx.session.id).length, 0); } finally { check.close(); }
  } finally { await ctx.close(); }
});

test('confirmação também revalida autorização antes de despachar', async () => {
  const ctx = await setup();
  try {
    const proposal = await ctx.flow.propose({ text: source(ctx), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    const check = openRegistry(ctx.filename);
    try { assert.equal(check.listAssignments(ctx.session.id).length, 0); } finally { check.close(); }
  } finally { await ctx.close(); }
});

test('parâmetros incompletos, ambiguidade e discordância não criam proposta', async () => {
  const ctx = await setup();
  try {
    const invalid = await ctx.flow.propose({ text: 'propor vínculo de fonte na sessão "Sessão Secreta 781" para pessoa "Pessoa Secreta 924", equipamento "Microfone Secreto 367"', consent: true, authorize: allow });
    assert.equal(invalid.status, 'clarification');
    assert.equal(ctx.requests.length, 0);
    const db = openRegistry(ctx.filename); db.addPerson('Pessoa Secreta 924'); db.close();
    const ambiguous = await ctx.flow.propose({ text: source(ctx), consent: true, authorize: allow });
    assert.equal(ambiguous.status, 'clarification');
    assert.equal(ambiguous.reason, 'reference_ambiguous');
    assert.equal(ambiguous.reference.value, 'Pessoa Secreta 924');
    ctx.disagree(true);
    const disagree = await ctx.flow.propose({ text: createReturn(ctx), consent: true, authorize: allow });
    assert.equal(disagree.status, 'clarification');
    assert.equal(disagree.reason, 'provider_disagreement');
  } finally { await ctx.close(); }
});

test('revisões concorrentes nas três variantes impedem a mutação na confirmação', async t => {
  for (const [kind, makeText, mutate] of [
    ['source', source, (db, ctx) => db.prepare('UPDATE people SET name=? WHERE id=?').run('Pessoa alterada', ctx.person.id)],
    ['monitor', monitor, (db, ctx) => db.prepare('UPDATE monitor_returns SET aux=4 WHERE id=?').run(ctx.ret.id)],
    ['create', createReturn, db => db.prepare('UPDATE monitor_config SET aux_count=6 WHERE id=1').run()],
  ]) {
    await t.test(kind, async () => {
      const ctx = await setup();
      try {
        const proposal = await ctx.flow.propose({ text: makeText(ctx), consent: true, authorize: allow });
        assert.equal(proposal.status, 'proposal', kind);
        const { DatabaseSync } = await import('node:sqlite');
        const raw = new DatabaseSync(ctx.filename);
        try { mutate(raw, ctx); } finally { raw.close(); }
        const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
        assert.equal(result.status, 'stale', `${kind}: ${JSON.stringify(result)}`);
        const check = openRegistry(ctx.filename);
        try {
          assert.equal(check.listAssignments(ctx.session.id).length, 0);
          assert.equal(check.listMonitorAssignments(ctx.session.id).length, 0);
          assert.equal(check.listMonitorReturns(ctx.session.id).length, 1);
        } finally { check.close(); }
      } finally { await ctx.close(); }
    });
  }
});
