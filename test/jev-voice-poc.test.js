import test from 'node:test';
import assert from 'node:assert/strict';
import { runJevVoicePoc } from '../src/jev-voice-poc.js';

function setup({ transcript = 'silencie canal 3', replies = ['', 'SIM'], failure = false } = {}) {
  const events = [], outputs = [];
  const worker = { async start() { events.push('start'); }, async transcribe() { events.push('capture'); return transcript; }, async close() { events.push('close'); } };
  const interpret = async text => { events.push(`send:${text}`); if (failure) throw Error('provider_error'); return { answers: { acao: { type: 'choice', choice: 'mute', confidence: 1 } } }; };
  return { events, outputs, options: { worker, interpret, apiKey: 'ficticia', question: async () => replies.shift() ?? null,
    write: value => outputs.push(value) } };
}

test('captura, pede consentimento antes do envio e produz somente proposta', async () => {
  const testCase = setup();
  const result = await runJevVoicePoc(testCase.options);
  assert.deepEqual(testCase.events, ['start', 'capture', 'send:silencie canal 3', 'close']);
  assert.deepEqual(result.outcome.command, { action: 'mute', channel: 3 });
  assert.equal(result.outcome.confirmationRequired, true);
  assert.match(testCase.outputs.join('\n'), /Escolha Jev: mute \| Confiança: 1/u);
  assert.match(testCase.outputs.join('\n'), /nenhum comando foi enviado à mesa/u);
});

test('diagnóstico distingue escolha não suportada, baixa confiança e resposta inválida', async () => {
  for (const [answer, expected] of [
    [{ type: 'choice', choice: 'other', confidence: 0.95 }, /Escolha Jev: other \| Confiança: 0.95/u],
    [{ type: 'choice', choice: 'mute', confidence: 0.3 }, /Escolha Jev: mute \| Confiança: 0.3/u],
    [{ type: 'choice', choice: 'NAO_EXIBIR', confidence: 1 }, /não contém escolha e confiança válidas/u],
  ]) {
    const testCase = setup();
    testCase.options.interpret = async () => ({ answers: { acao: answer } });
    const result = await runJevVoicePoc(testCase.options);
    assert.equal(result.outcome.status, 'blocked');
    assert.match(testCase.outputs.join('\n'), expected);
    assert.doesNotMatch(testCase.outputs.join('\n'), /NAO_EXIBIR/u);
  }
});

test('cancelamento, EOF e transcrição vazia nunca enviam', async () => {
  for (const options of [{ replies: ['sair'] }, { replies: [] }, { replies: ['', 'não'] }, { replies: [''] }, { transcript: '' }]) {
    const testCase = setup(options);
    const result = await runJevVoicePoc(testCase.options);
    assert.notEqual(result.status, 'completed');
    assert.equal(testCase.events.some(value => value.startsWith('send:')), false);
    assert.equal(testCase.events.at(-1), 'close');
  }
});

test('falha de provedor encerra worker e não anuncia proposta', async () => {
  const testCase = setup({ failure: true });
  await assert.rejects(runJevVoicePoc(testCase.options), /provider_error/u);
  assert.equal(testCase.events.at(-1), 'close');
  assert.equal(testCase.outputs.some(value => value.startsWith('Resultado:')), false);
});
