import test from 'node:test';
import assert from 'node:assert/strict';
import { createServiceCommandFlow } from '../src/service-command-flow.js';
import { parseMixerBatch } from '../src/mixer-batch-contract.js';

function harness({ send = () => {}, observed = () => null, invalidateFader = () => {}, interpretBatch } = {}) {
  let providerRevision = 1;
  const requests = [], sent = [];
  const provider = { status: () => ({ available: true }), getRevision: () => providerRevision,
    interpretBatch: async input => {
      requests.push(input);
      return interpretBatch ? interpretBatch(input) : parseMixerBatch(input.text).map(item => item.candidate);
    } };
  const flow = createServiceCommandFlow({ provider, isConnected: () => true, getObservedFader: observed,
    invalidateFader, sendCommand: command => { sent.push(command); send(command); },
    modeConfig: { passageInputs: ['a', 'b'], masterInputId: 'a' } });
  flow.setMode('passage');
  return { flow, sent, requests, setRevision: value => { providerRevision = value; } };
}

const request = (flow, text, inputId = 'a') => flow.process({ inputId, text: `mesa, ${text}`, consentToProvider: true });

test('propõe lote ordenado, exige confirmação única e mantém resultado não verificado', async () => {
  const h = harness();
  const proposal = await request(h.flow, 'mute canal 3 e desmutar canal 4');
  assert.equal(proposal.status, 'proposal');
  assert.equal(proposal.requiresConfirmation, true);
  assert.equal(proposal.confirmed, false);
  assert.deepEqual(proposal.batch.actions.map(item => item.channel), [3, 4]);
  assert.deepEqual(h.sent, []);
  const result = await h.flow.confirm({ id: proposal.id });
  assert.equal(result.status, 'batch-completed');
  assert.deepEqual(result.results.map(item => item.status), ['sent_unverified', 'sent_unverified']);
  assert.deepEqual(h.sent, [{ action: 'mute', channel: 3 }, { action: 'unmute', channel: 4 }]);
  assert.equal((await h.flow.confirm({ id: proposal.id })).status, 'not-found');
});

test('converte pontos absolutos e relativos e recusa observação relativa obsoleta', async () => {
  let observation = { value: 0.5, revision: 1, observedAt: new Date().toISOString() };
  const invalidated = [];
  const h = harness({ observed: () => observation, invalidateFader: channel => invalidated.push(channel) });
  const absolute = await request(h.flow, 'coloque canal 3 em 50 pontos e mute canal 4');
  assert.equal(absolute.status, 'proposal');
  assert.equal(absolute.batch.actions[0].db, -30);
  assert.equal((await h.flow.confirm({ id: absolute.id })).status, 'batch-completed');
  assert.deepEqual(h.sent[0], { action: 'level', channel: 3, db: -30 });
  const relative = await request(h.flow, 'aumente canal 5 em 5 pontos e mute canal 6');
  assert.equal(relative.status, 'proposal');
  observation = { ...observation, revision: 2 };
  const stale = await h.flow.confirm({ id: relative.id });
  assert.equal(stale.status, 'batch-stale');
  assert.deepEqual(stale.results.map(item => item.status), ['skipped', 'skipped']);
  assert.equal(h.sent.length, 2);
  assert.deepEqual(invalidated, [3]);
});

test('lote detecta envio singular concorrente antes ou depois de sua proposta', async () => {
  const h = harness();
  const olderSingle = await request(h.flow, 'mute canal 3', 'b');
  const batch = await request(h.flow, 'mute canal 3 e mute canal 4', 'a');
  assert.equal((await h.flow.confirm({ id: batch.id })).status, 'batch-completed');
  assert.equal(h.flow.confirm({ id: olderSingle.id }).status, 'stale');

  let release;
  const slow = harness({ interpretBatch: () => new Promise(resolve => { release = resolve; }) });
  const pending = request(slow.flow, 'mute canal 7 e mute canal 8', 'a');
  const single = await request(slow.flow, 'mute canal 7', 'b');
  assert.equal(slow.flow.confirm({ id: single.id }).status, 'sent');
  release(parseMixerBatch('mute canal 7 e mute canal 8').map(item => item.candidate));
  const lateBatch = await pending;
  assert.equal(lateBatch.status, 'proposal');
  assert.equal((await slow.flow.confirm({ id: lateBatch.id })).status, 'batch-stale');
});

test('falha parcial informa entrega desconhecida e marca o restante como ignorado', async () => {
  const h = harness({ send: command => { if (command.channel === 4) throw new Error('socket'); } });
  const proposal = await request(h.flow, 'mute canal 3 e mute canal 4 e mute canal 5');
  const result = await h.flow.confirm({ id: proposal.id });
  assert.equal(result.status, 'batch-partial');
  assert.deepEqual(result.results.map(item => item.status), ['sent_unverified', 'unknown_delivery', 'skipped']);
  assert.equal(result.results[2].reason, 'failed');
  assert.deepEqual(h.sent.map(item => item.channel), [3, 4]);
});

test('cancelamento entre envios interrompe o lote e invalida sua proposta', async () => {
  const h = harness();
  const proposal = await request(h.flow, 'mute canal 3 e mute canal 4 e mute canal 5');
  const running = h.flow.confirm({ id: proposal.id });
  h.flow.invalidateProposal(proposal.id);
  const result = await running;
  assert.equal(result.status, 'batch-cancelled');
  assert.deepEqual(result.results.map(item => item.status), ['sent_unverified', 'skipped', 'skipped']);
  assert.deepEqual(h.sent.map(item => item.channel), [3]);
});

test('encerramento impede novas propostas e confirmações de lote ou item singular', async () => {
  const h = harness();
  const batch = await request(h.flow, 'mute canal 3 e mute canal 4');
  h.flow.shutdown();
  assert.equal((await h.flow.confirm({ id: batch.id })).status, 'cancelled');
  assert.equal((await request(h.flow, 'mute canal 5')).status, 'cancelled');
  assert.deepEqual(h.sent, []);
});

test('fila ativa impede confirmação concorrente e não consome a outra proposta', async () => {
  const h = harness();
  const first = await request(h.flow, 'mute canal 1 e mute canal 2', 'a');
  const second = await request(h.flow, 'mute canal 3 e mute canal 4', 'b');
  const running = h.flow.confirm({ id: first.id });
  assert.equal((await h.flow.confirm({ id: second.id })).status, 'busy');
  assert.equal((await running).status, 'batch-completed');
  assert.equal((await h.flow.confirm({ id: second.id })).status, 'batch-completed');
  assert.deepEqual(h.sent.map(command => command.channel), [1, 2, 3, 4]);
});

test('comando singular não interrompe fila ativa e requer nova confirmação explícita', async () => {
  const h = harness();
  const batch = await request(h.flow, 'mute canal 1 e mute canal 2', 'a');
  const single = await request(h.flow, 'mute canal 5', 'b');
  const running = h.flow.confirm({ id: batch.id });
  assert.equal(h.flow.confirm({ id: single.id }).status, 'busy');
  assert.equal((await running).status, 'batch-completed');
  assert.equal(h.flow.confirm({ id: single.id }).status, 'sent');
  assert.deepEqual(h.sent.map(command => command.channel), [1, 2, 5]);
});

test('falha inesperada na revalidação após envio preserva relatório parcial e interrompe', async () => {
  let failRevision = false;
  const sent = [];
  const provider = { status: () => ({ available: true }), getRevision: () => { if (failRevision) throw Error('armazenamento'); return 1; },
    interpretBatch: async ({ text }) => parseMixerBatch(text).map(item => item.candidate) };
  const flow = createServiceCommandFlow({ provider, isConnected: () => true, sendCommand: command => { sent.push(command); failRevision = true; } });
  flow.setMode('passage');
  const proposal = await flow.process({ text: 'mesa, mute canal 1 e mute canal 2', consentToProvider: true });
  const result = await flow.confirm({ id: proposal.id });
  assert.equal(result.status, 'batch-partial');
  assert.deepEqual(result.results.map(item => item.status), ['sent_unverified', 'skipped']);
  assert.equal(result.results[1].reason, 'failed');
  assert.deepEqual(sent.map(item => item.channel), [1]);
});
