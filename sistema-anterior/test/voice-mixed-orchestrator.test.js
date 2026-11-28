import assert from 'node:assert/strict';
import test from 'node:test';
import { createModePolicy } from '../src/mode-policy.js';
import { createVoiceOrchestrator } from '../src/voice-orchestrator.js';
import { parseMixedBatch, projectMixedBatchForProvider } from '../src/mixed-batch-contract.js';

const activePolicy = () => {
  const policy = createModePolicy({ passageInputs: ['mic-a'], masterInputId: 'mic-a' });
  policy.setMode('passage', { type: 'terminal', authorized: true });
  return policy;
};
const utterance = 'Mesa, muta canal 3 e cadastrar pessoa "Ana"';
function providerResult(text = 'muta canal 3 e cadastrar pessoa "Ana"') {
  return projectMixedBatchForProvider(parseMixedBatch(text)).map(item => ({ ...item, confidence: 0.95 }));
}
function createProvider(overrides = {}) {
  return { status: () => ({ available: true }), interpretMixedBatch: async () => providerResult(), ...overrides };
}

test('transcrição mista gera uma proposta local imutável em uma chamada, sem efeitos', async () => {
  const calls = [], commands = [], registries = [];
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(),
    provider: createProvider({ interpretMixedBatch: async input => { calls.push(input); return providerResult(); } }),
    authorizeCommand: command => { commands.push(command); return true; },
    authorizeRegistry: (inputId, item) => { registries.push([inputId, item]); return true; } });
  const result = await orchestrator.process({ inputId: 'mic-a', text: utterance, consentToProvider: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].consent, true);
  assert.equal(calls[0].text, 'muta canal 3 e cadastrar pessoa "Ana"');
  assert.equal(result.status, 'mixed-batch-proposal');
  assert.equal(result.requiresConfirmation, true);
  assert.equal(result.confirmed, false);
  assert.equal(result.items.length, 2);
  assert.deepEqual(result.items.map(item => item.family), ['mixer', 'registry_creation']);
  assert.equal(result.items[1].candidate.name, 'Ana');
  assert.equal(Object.isFrozen(result.items), true);
  assert.equal(Object.isFrozen(result.items[1].candidate), true);
  assert.deepEqual(commands, [{ action: 'mute', channel: 3 }, { action: 'mute', channel: 3 }]);
  assert.equal(registries.length, 2);
  assert.equal(registries[0][0], 'mic-a');
});

test('nega sem capacidade explícita de cadastro e sem consentimento não chama o provedor', async () => {
  let calls = 0;
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(),
    provider: createProvider({ interpretMixedBatch: async () => { calls += 1; return providerResult(); } }),
    authorizeCommand: () => true });
  assert.equal((await orchestrator.process({ inputId: 'mic-a', text: utterance })).status, 'consent-required');
  const denied = await orchestrator.process({ inputId: 'mic-a', text: utterance, consentToProvider: true });
  assert.equal(denied.status, 'denied');
  assert.equal(denied.reason, 'registry_not_authorized');
  assert.equal(calls, 0);
});

test('nega capacidades de cada família e falha fechada em respostas malformed', async () => {
  let calls = 0;
  const provider = createProvider({ interpretMixedBatch: async () => { calls += 1; return providerResult(); } });
  const noMixer = createVoiceOrchestrator({ modePolicy: activePolicy(), provider,
    authorizeCommand: () => false, authorizeRegistry: () => true });
  assert.equal((await noMixer.process({ inputId: 'mic-a', text: utterance, consentToProvider: true })).status, 'denied');
  assert.equal(calls, 0);

  const noRegistry = createVoiceOrchestrator({ modePolicy: activePolicy(), provider,
    authorizeCommand: () => true, authorizeRegistry: () => false });
  assert.equal((await noRegistry.process({ inputId: 'mic-a', text: utterance, consentToProvider: true })).status, 'denied');
  assert.equal(calls, 0);

  const corruptions = [
    items => items.slice(0, 1),
    items => [...items, items[1]],
    items => items.map((item, index) => index ? item : { ...item, id: 'wrong' }),
    items => items.map((item, index) => index ? item : { ...item, order: 1 }),
    items => items.map((item, index) => index ? item : { ...item, family: 'registry_creation' }),
    items => items.map((item, index) => index ? item : { ...item, intent: { ...item.intent, target: 'canal 4' } }),
    items => items.map(item => ({ ...item, unexpected: true })),
  ];
  for (const corrupt of corruptions) {
    const subject = createVoiceOrchestrator({ modePolicy: activePolicy(), provider: createProvider({
      interpretMixedBatch: async () => corrupt(providerResult()),
    }), authorizeCommand: () => true, authorizeRegistry: () => true });
    const result = await subject.process({ inputId: 'mic-a', text: utterance, consentToProvider: true });
    assert.equal(result.status, 'clarification');
    assert.equal(result.items, undefined);
  }
});

test('cancelamento durante a chamada invalida a resposta tardia', async () => {
  let resolveInterpretation;
  const orchestrator = createVoiceOrchestrator({ modePolicy: activePolicy(),
    provider: createProvider({ interpretMixedBatch: () => new Promise(resolve => { resolveInterpretation = resolve; }) }),
    authorizeCommand: () => true, authorizeRegistry: () => true });
  const pending = orchestrator.process({ inputId: 'mic-a', text: utterance, consentToProvider: true });
  await orchestrator.process({ inputId: 'mic-a', text: 'cancelar' });
  resolveInterpretation(providerResult());
  assert.equal((await pending).status, 'cancelled');
});
