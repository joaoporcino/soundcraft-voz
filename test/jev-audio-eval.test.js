import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { evaluateAudioCase, normalizeForComparison, parseAudioManifest, summarizeAudio } from '../src/jev-audio-eval.js';
import { audioCases, audioVoices } from '../fixtures/jev-audio.js';

const fixture = audioCases[0];
const record = { ...audioVoices[0], condition: 'limpo', transcript: 'Silencie o canal 3.', whisperMs: 123 };
const infer = async () => ({ model: 'jev-exemplo', usage: { input_tokens: 20, output_tokens: 3 }, answers: { acao: { type: 'choice', choice: 'mute', confidence: 0.99 } } });

test('compara transcrição com frase e proposta com rótulo independentemente', async () => {
  assert.equal(normalizeForComparison('Silencie o canal três.'), normalizeForComparison('silencie o canal 3'));
  const result = await evaluateAudioCase(record, fixture, { infer, apiKey: 'ficticia' });
  assert.equal(result.transcriptExactNormalized, true);
  assert.equal(result.actionMatchesLabel, true);
  assert.deepEqual(result.outcome.command, fixture.expected);
  assert.equal(result.correct, true);
  assert.equal(result.outcome.confirmationRequired, true);
  assert.equal(result.jevModel, 'jev-exemplo');
  assert.deepEqual(result.jevUsage, { inputTokens: 20, outputTokens: 3 });
  assert.equal(summarizeAudio([result], 'real').inputTokens, 20);
});

test('não confunde bloqueio, falha do modelo ou transcrição vazia com acerto', async () => {
  const blocked = audioCases.find(item => item.id === 'negacao');
  const wrong = await evaluateAudioCase(record, blocked, { infer });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.outcome.status, 'proposal');
  const empty = await evaluateAudioCase({ ...record, transcript: '' }, blocked, { infer });
  assert.equal(empty.outcome.status, 'empty_transcript');
  const failure = await evaluateAudioCase(record, blocked, { infer: async () => { throw Error('credential-secret'); } });
  assert.equal(failure.outcome.status, 'error');
  assert.equal(JSON.stringify(failure).includes('credential-secret'), false);
  assert.deepEqual(summarizeAudio([wrong, empty, failure], 'test').incorrectProposals, 1);
  assert.equal((await evaluateAudioCase(record, fixture)).outcome.status, 'not_tested');
  assert.equal(summarizeAudio([{ ...record, outcome: { status: 'not_tested' } }], 'whisper-apenas').correctOutcomes, null);
});

test('CLI recusa chamadas reais sem aceite e sem chave, antes de carregar Python', () => {
  const env = { ...process.env, TYPESAFE_API_KEY: '' };
  for (const args of [['--real'], ['--real', '--aceito-custos']]) {
    const result = spawnSync(process.execPath, ['scripts/jev-audio.js', ...args], { env, encoding: 'utf8' });
    assert.equal(result.status, 2);
  }
  const existingReport = spawnSync(process.execPath, ['scripts/jev-audio.js', '--transcrever', '--relatorio', 'test/jev-audio-eval.test.js'], { env, encoding: 'utf8' });
  assert.equal(existingReport.status, 2);
});

test('manifesto aceita somente rótulos conhecidos e caminhos WAV explícitos', () => {
  const input = { samples: [{ id: 'mute_3', path: 'audio/teste.wav', voice: 'Voz externa' }] };
  const result = parseAudioManifest(input, path.resolve('.'), audioCases);
  assert.equal(result[0].path, path.resolve('audio/teste.wav'));
  assert.equal(result[0].voice, 'Voz externa');
  for (const invalid of [
    { samples: [] }, { samples: [{ id: 'desconhecido', path: 'x.wav', voice: 'x' }] },
    { samples: [{ id: 'mute_3', path: 'x.mp3', voice: 'x' }] },
    { samples: [{ id: 'mute_3', path: 'x.wav', voice: 'x', extra: true }] },
  ]) assert.throws(() => parseAudioManifest(invalid, path.resolve('.'), audioCases));
});
