import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { soundcheckRevision } from '../src/soundcheck-review.js';
import { createServiceLlm } from '../src/service-llm.js';
import { createRegistryCreationFlow } from '../src/registry-creation-flow.js';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-correction-flow-'));
  const filename = path.join(directory, 'registry.sqlite'); const registry = openRegistry(filename);
  const session = registry.createSession('Ensaio Confidencial 683'), person = registry.addPerson('Ana Confidencial 295');
  const otherPerson = registry.addPerson('Bia Nova 481');
  const equipment = registry.addEquipment({ name: 'Mic Confidencial 719', kind: 'microfone' });
  const otherEquipment = registry.addEquipment({ name: 'Mic Novo 536', kind: 'microfone' });
  const source = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: equipment.id, channel: 2 });
  const voice = registry.createVoiceProposal({ sessionId: session.id, phrase: 'fala original', origin: 'local mic', personId: person.id, equipmentId: equipment.id, channel: 2, authorized: true });
  const confirmed = registry.proposeAssignment({ sessionId: session.id, personId: person.id, equipmentId: otherEquipment.id, channel: 4 });
  registry.confirmAssignment(confirmed.id, { expectedRevision: soundcheckRevision('vinculo', confirmed) });
  const binding = registry.bindInputSource({ sessionId: session.id, inputId: 'input-b', assignmentId: confirmed.id });
  registry.close();
  let choiceMode = 'match'; const requests = [];
  const service = createServiceLlm({ directory, env: { TYPESAFE_API_KEY: 'fake-key' }, fetchImpl: async (_url, init) => {
    const request = JSON.parse(init.body); requests.push(request);
    if (choiceMode === 'invalid') return { ok: true, json: async () => ({ answers: {} }) };
    const expected = request.state.pedido.match(/^corrigir passagem (.+)$/u)?.[1] ?? 'other';
    const choice = choiceMode === 'disagree' ? 'other' : expected;
    return { ok: true, json: async () => ({ answers: { acao: { type: 'choice', choice, confidence: 0.99 } } }) };
  } });
  service.configure({ provider: 'jev', model: 'fake-model', dailyLimit: 40 });
  const flow = createRegistryCreationFlow({ provider: service, registryPath: filename });
  return { directory, filename, session, person, otherPerson, equipment, otherEquipment, source, voice, confirmed, binding,
    requests, service, flow, setChoice: value => { choiceMode = value; }, close: async () => { service.close(); await rm(directory, { recursive: true, force: true }); } };
}
const allow = () => true;
const sourceText = ctx => `corrigir vínculo id ${ctx.source.id} da sessão id ${ctx.session.id} para pessoa id ${ctx.otherPerson.id} equipamento id ${ctx.otherEquipment.id} canal desconhecido`;
const voiceText = ctx => `corrigir voz id ${ctx.voice.id} da sessão id ${ctx.session.id} para pessoa desconhecido equipamento id ${ctx.otherEquipment.id} canal 7`;
const replaceText = ctx => `substituir vínculo id ${ctx.confirmed.id} da sessão id ${ctx.session.id} para pessoa id ${ctx.otherPerson.id} equipamento id ${ctx.equipment.id} canal 5`;

test('corrige vínculo e voz, substitui fonte com entradas preservadas em histórico após confirmação', async () => {
  const ctx = await setup();
  try {
    const cases = [[sourceText(ctx), 'corrigir_vinculo'], [voiceText(ctx), 'corrigir_voz'], [replaceText(ctx), 'substituir_vinculo']];
    for (const [text, intent] of cases) {
      const before = ctx.requests.length;
      const proposal = await ctx.flow.propose({ text, consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal', JSON.stringify(proposal));
      assert.equal(proposal.operation.intent, intent);
      assert.equal(ctx.requests.length, before + 1);
      assert.doesNotMatch(JSON.stringify(ctx.requests.at(-1)), /Confidencial|295|683|719|536|481/);
      const unchanged = openRegistry(ctx.filename);
      try {
        if (intent === 'corrigir_vinculo') assert.equal(unchanged.listAssignments(ctx.session.id).find(item => item.id === ctx.source.id).personId, ctx.person.id);
        if (intent === 'corrigir_voz') assert.equal(unchanged.listVoiceProposals(ctx.session.id).find(item => item.id === ctx.voice.id).personId, ctx.person.id);
        if (intent === 'substituir_vinculo') {
          assert.equal(unchanged.listAssignments(ctx.session.id).find(item => item.id === ctx.confirmed.id).status, 'confirmado');
          assert.deepEqual(unchanged.listInputSources(ctx.session.id).map(row => row.bindingId), [ctx.binding.bindingId]);
        }
      } finally { unchanged.close(); }
      const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
      assert.equal(result.status, 'updated', intent);
      assert.equal(result.target, intent);
    }
    const check = openRegistry(ctx.filename);
    try {
      const current = check.listAssignments(ctx.session.id);
      assert.equal(current.find(item => item.id === ctx.source.id).personId, ctx.otherPerson.id);
      assert.equal(current.find(item => item.id === ctx.confirmed.id).status, 'revogado');
      const voice = check.listVoiceProposals(ctx.session.id)[0]; assert.equal(voice.personId, null); assert.equal(voice.equipmentId, ctx.otherEquipment.id); assert.equal(voice.channel, 7);
      const [replacement] = current.filter(item => item.id !== ctx.source.id && item.id !== ctx.confirmed.id);
      assert.equal(replacement.status, 'proposto'); assert.equal(replacement.personId, ctx.otherPerson.id); assert.equal(replacement.equipmentId, ctx.equipment.id);
      assert.deepEqual(check.listInputSources(ctx.session.id), []);
      assert.equal(check.listRetiredAssignments(ctx.session.id).find(item => item.assignmentId === ctx.confirmed.id).inputs[0].bindingId, ctx.binding.bindingId);
    } finally { check.close(); }
  } finally { await ctx.close(); }
});

test('parâmetros inválidos, consentimento, autorização, confirmação negada e cancelamento', async () => {
  const ctx = await setup();
  try {
    const invalid = await ctx.flow.propose({ text: `corrigir vínculo id ${ctx.source.id} da sessão id ${ctx.session.id} para pessoa id ${ctx.otherPerson.id} equipamento id ${ctx.otherEquipment.id}`, consent: true, authorize: allow });
    assert.equal(invalid.status, 'clarification'); assert.equal(ctx.requests.length, 0);
    assert.equal((await ctx.flow.propose({ text: sourceText(ctx), consent: false, authorize: allow })).status, 'consent-required');
    assert.equal((await ctx.flow.propose({ text: sourceText(ctx), consent: true, authorize: () => false })).status, 'denied');
    assert.equal(ctx.requests.length, 0);
    const proposal = await ctx.flow.propose({ text: sourceText(ctx), consent: true, authorize: allow });
    assert.equal(proposal.status, 'proposal');
    assert.equal(ctx.flow.confirm({ id: proposal.id, authorize: () => false }).status, 'denied');
    const check = openRegistry(ctx.filename);
    try { assert.equal(check.listAssignments(ctx.session.id).find(item => item.id === ctx.source.id).personId, ctx.person.id); } finally { check.close(); }
    const cancelled = await ctx.flow.propose({ text: voiceText(ctx), consent: true, authorize: allow });
    assert.equal(ctx.flow.cancel(cancelled.id).status, 'cancelled');
    assert.equal(ctx.flow.confirm({ id: cancelled.id, authorize: allow }).status, 'not-found');
  } finally { await ctx.close(); }
});

test('ambiguidade de referência é apresentada sem propor correção', async () => {
  const ctx = await setup();
  try {
    const db = openRegistry(ctx.filename); db.addPerson('Bia Nova 481'); db.close();
    const result = await ctx.flow.propose({ text: `corrigir vínculo id ${ctx.source.id} da sessão id ${ctx.session.id} para pessoa "Bia Nova 481" equipamento id ${ctx.otherEquipment.id} canal 3`, consent: true, authorize: allow });
    assert.equal(result.status, 'clarification'); assert.equal(result.reason, 'reference_ambiguous');
    assert.equal(result.matches.length, 2);
  } finally { await ctx.close(); }
});

test('resposta inválida e discordante do Jev nunca geram proposta', async () => {
  const ctx = await setup();
  try {
    ctx.setChoice('invalid');
    const malformed = await ctx.flow.propose({ text: sourceText(ctx), consent: true, authorize: allow });
    assert.equal(malformed.status, 'failed');
    ctx.setChoice('disagree');
    const disagreement = await ctx.flow.propose({ text: sourceText(ctx), consent: true, authorize: allow });
    assert.equal(disagreement.status, 'clarification'); assert.equal(disagreement.reason, 'provider_disagreement');
    const check = openRegistry(ctx.filename);
    try { assert.equal(check.listAssignments(ctx.session.id).find(item => item.id === ctx.source.id).personId, ctx.person.id); } finally { check.close(); }
  } finally { await ctx.close(); }
});

test('revisões concorrentes recusam as três operações, inclusive mudança nas entradas afetadas', async t => {
  const cases = [
    ['correction-source-ref', sourceText, (db, ctx) => db.prepare('UPDATE people SET name=? WHERE id=?').run('Bia alterada', ctx.otherPerson.id)],
    ['correction-voice-ref', voiceText, (db, ctx) => db.prepare('UPDATE equipment SET name=? WHERE id=?').run('Mic novo alterado', ctx.otherEquipment.id)],
    ['replacement-input-binding', replaceText, (db, ctx) => db.prepare('UPDATE input_sources SET binding_id=? WHERE assignment_id=?').run('00000000-0000-4000-8000-000000000000', ctx.confirmed.id)],
  ];
  for (const [name, textFor, mutate] of cases) await t.test(name, async () => {
    const ctx = await setup();
    try {
      const proposal = await ctx.flow.propose({ text: textFor(ctx), consent: true, authorize: allow });
      assert.equal(proposal.status, 'proposal');
      const raw = new DatabaseSync(ctx.filename); try { mutate(raw, ctx); } finally { raw.close(); }
      const result = ctx.flow.confirm({ id: proposal.id, authorize: allow });
      const check = openRegistry(ctx.filename);
      try {
        assert.equal(check.listAssignments(ctx.session.id).find(item => item.id === ctx.source.id).personId, ctx.person.id);
        assert.equal(check.listVoiceProposals(ctx.session.id).find(item => item.id === ctx.voice.id).personId, ctx.person.id);
        assert.equal(check.listAssignments(ctx.session.id).find(item => item.id === ctx.confirmed.id).status, 'confirmado');
        assert.equal(check.listRetiredAssignments(ctx.session.id).length, 0);
      } finally { check.close(); }
        assert.equal(result.status, 'stale', JSON.stringify(result));
    } finally { await ctx.close(); }
  });
});
