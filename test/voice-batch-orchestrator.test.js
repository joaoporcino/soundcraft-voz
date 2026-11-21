import assert from 'node:assert/strict';
import test from 'node:test';
import { createModePolicy } from '../src/mode-policy.js';
import { createVoiceOrchestrator } from '../src/voice-orchestrator.js';

const terminal = { type: 'terminal', authorized: true };
const allow = () => true;
const activePolicy = () => {
  const policy = createModePolicy({ passageInputs: ['mic-a'], masterInputId: 'mic-a' });
  policy.setMode('passage', terminal);
  return policy;
};
const mute = channel => ({ intent: 'command', target: `canal ${channel}`, action: 'mute', value: null, relative: false, clarification: null });

test('uma transcrição composta produz um lote em uma única chamada provider e não executa ações', async () => {
  const calls = [], authorizeCalls = [];
  const provider = { status: () => ({ available: true }), interpretBatch: async input => {
    calls.push(input);
    return [mute(3), { ...mute(4), action: 'unmute' }];
  } };
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(), provider,
    authorizeCommand: command => { authorizeCalls.push(command); return true; } });
  const result = await orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal 3 e depois desmute canal 4', consentToProvider: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].text, 'mute canal 3 e depois desmute canal 4');
  assert.equal(calls[0].consent, true);
  assert.deepEqual(result, { status: 'batch-proposal', inputId: 'mic-a', source: 'provider',
    proposals: [{ action: 'mute', channel: 3 }, { action: 'unmute', channel: 4 }],
    requiresConfirmation: true, confirmed: false });
  assert.equal(authorizeCalls.length, 2);
});

test('negação, ambiguidade e segmentação incompleta não chamam provider nem viram ação singular', async () => {
  let calls = 0;
  const provider = { status: () => ({ available: true }),
    interpret: async () => { calls += 1; return mute(3); },
    interpretBatch: async () => { calls += 1; return [mute(3), mute(4)]; } };
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(), provider, authorizeCommand: allow });
  for (const text of [
    'Mesa, não mute canal 3 e depois desmute canal 4',
    'Mesa, mute canal 3 e depois desligue o retorno',
    'Mesa, mute canal 3, depois desmute canal 4',
    'Mesa, mute canal 3 depois desmute canal 4',
    'Mesa, mute canal 3 em seguida desmute canal 4',
    'Mesa, mute canal 3 então desmute canal 4',
    'Mesa, mute canal 3. Desmute canal 4',
    'Mesa, mute canal 3 mas desmute',
    'Mesa, mute canal 3 porém desmute',
    'Mesa, mute canal 3 além disso desmute',
    'Mesa, mute canal 3 desmute 4',
    'Mesa, não mute canal 3',
  ]) {
    const result = await orchestrator.process({ inputId: 'mic-a', text, consentToProvider: true });
    assert.equal(result.status, 'clarification', text);
  }
  assert.equal(calls, 0);
});

test('lote válido exige consentimento e autorização de ativação', async () => {
  let calls = 0, permitted = true;
  const provider = { status: () => ({ available: true }), interpretBatch: async () => { calls += 1; return [mute(3), { ...mute(4), action: 'unmute' }]; } };
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(), provider,
    authorizeActivation: () => permitted, authorizeCommand: allow });
  assert.equal((await orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal 3 e depois desmute canal 4' })).status, 'consent-required');
  assert.equal(calls, 0);
  permitted = false;
  assert.equal((await orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal 3 e depois desmute canal 4', consentToProvider: true })).status, 'denied');
  assert.equal(calls, 0);
});

test('cancelamento durante a única chamada descarta a resposta do lote', async () => {
  let resolveBatch, calls = 0;
  const provider = { status: () => ({ available: true }), interpretBatch: () => {
    calls += 1;
    return new Promise(resolve => { resolveBatch = resolve; });
  } };
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(), provider, authorizeCommand: allow });
  const pending = orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal 3 e depois desmute canal 4', consentToProvider: true });
  await orchestrator.process({ inputId: 'mic-a', text: 'cancelar' });
  resolveBatch([mute(3), { ...mute(4), action: 'unmute' }]);
  assert.equal((await pending).status, 'cancelled');
  assert.equal(calls, 1);
});

test('autorização revogada durante a chamada impede a criação do lote', async () => {
  let permitted = true, resolveBatch;
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(), authorizeActivation: () => permitted,
    authorizeCommand: allow, provider: { status: () => ({ available: true }), interpretBatch: () => new Promise(resolve => { resolveBatch = resolve; }) } });
  const pending = orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal 3 e depois desmute canal 4', consentToProvider: true });
  permitted = false;
  resolveBatch([mute(3), { ...mute(4), action: 'unmute' }]);
  assert.equal((await pending).status, 'denied');
});

test('divergência, quantidade errada e autorização de comando recusada fecham o lote', async () => {
  for (const [interpretBatch, authorizeCommand, expected] of [
    [async () => [mute(4), { ...mute(3), action: 'unmute' }], allow, 'batch_provider_disagreement'],
    [async () => [mute(3)], allow, 'batch_response_mismatch'],
    [async () => [{ ...mute(3), clarification: 'Qual ação?' }, { ...mute(4), action: 'unmute' }], allow, 'ambiguous_proposal'],
    [async () => [mute(3), { ...mute(4), action: 'unmute' }], () => false, 'not_authorized'],
  ]) {
    const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(),
      provider: { status: () => ({ available: true }), interpretBatch }, authorizeCommand });
    const result = await orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal 3 e depois desmute canal 4', consentToProvider: true });
    assert.ok(['clarification', 'denied'].includes(result.status));
    assert.equal(result.reason, expected);
    assert.equal(result.proposals, undefined);
  }
});

test('pedido local válido com canal por extenso continua singular e não usa provider', async () => {
  let calls = 0;
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(),
    provider: { interpret: async () => { calls += 1; return mute(23); }, interpretBatch: async () => { calls += 1; return []; } },
    authorizeCommand: allow });
  const result = await orchestrator.process({ inputId: 'mic-a', text: 'Mesa, mute canal vinte e três', consentToProvider: true });
  assert.equal(result.status, 'proposal');
  assert.deepEqual(result.proposal, { action: 'mute', channel: 23 });
  assert.equal(calls, 0);
});

test('vírgula decimal e vírgula de cortesia não são confundidas com segmentação de lote', async () => {
  let calls = 0;
  const provider = { interpret: async () => {
    calls += 1;
    return { intent: 'command', target: 'canal 3', action: 'set_level', value: -12.5, relative: false, clarification: null };
  }, interpretBatch: async () => { calls += 1; return []; } };
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(), provider, authorizeCommand: allow });
  const result = await orchestrator.process({ inputId: 'mic-a', text: 'Mesa, por favor, definir canal 3 para -12,5 dB', consentToProvider: true });
  assert.equal(result.status, 'proposal');
  assert.deepEqual(result.proposal, { action: 'level', channel: 3, db: -12.5 });
  assert.equal(calls, 1);
});
