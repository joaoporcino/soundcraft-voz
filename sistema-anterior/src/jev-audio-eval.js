import { performance } from 'node:perf_hooks';
import path from 'node:path';
import { evaluateJev, jevDecision } from './jev-poc.js';

export function parseAudioManifest(value, baseDirectory, fixtures) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).join(',') !== 'samples' ||
      !Array.isArray(value.samples) || value.samples.length < 1 || value.samples.length > 36 || !Array.isArray(fixtures)) {
    throw new Error('Manifesto inválido: informe de 1 a 36 amostras.');
  }
  return value.samples.map(sample => {
    if (!sample || typeof sample !== 'object' || Array.isArray(sample) ||
        Object.keys(sample).some(key => !['id', 'path', 'voice'].includes(key)) ||
        typeof sample.id !== 'string' || !fixtures.some(fixture => fixture.id === sample.id) ||
        typeof sample.path !== 'string' || !sample.path.trim() || path.extname(sample.path).toLowerCase() !== '.wav' ||
        typeof sample.voice !== 'string' || !sample.voice.trim() || sample.voice.length > 80) {
      throw new Error('Amostra inválida: use id existente, caminho WAV e rótulo de voz.');
    }
    return { id: sample.id, path: path.resolve(baseDirectory, sample.path), voice: sample.voice.trim(), rate: null };
  });
}

// These substitutions serve the comparison metric only, never command parsing.
export function normalizeForComparison(text) {
  if (typeof text !== 'string') return '';
  return text.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase()
    .replace(/\bnoventa e nove\b/gu, '99').replace(/\bsetenta\b/gu, '70')
    .replace(/\b(tres|quatro|oito)\b/gu, word => ({ tres: '3', quatro: '4', oito: '8' })[word])
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/gu, ' ').trim();
}

export async function evaluateAudioCase(record, fixture, { infer, apiKey } = {}) {
  const result = { id: fixture.id, voice: record.voice, rate: record.rate, condition: record.condition,
    spoken: fixture.text, transcript: record.transcript, expected: fixture.expected, expectedAction: fixture.action,
    authorized: fixture.authorized !== false,
    whisperMs: record.whisperMs,
    transcriptExactNormalized: Boolean(normalizeForComparison(record.transcript)) && normalizeForComparison(record.transcript) === normalizeForComparison(fixture.text) };
  if (typeof infer !== 'function') return { ...result, outcome: { status: 'not_tested' } };
  if (typeof record.transcript !== 'string' || !record.transcript.trim()) return { ...result, outcome: { status: 'empty_transcript' } };
  const started = performance.now();
  try {
    const response = await infer(record.transcript, { apiKey });
    const jevMs = Math.round(performance.now() - started);
    const decision = jevDecision(response);
    const outcome = evaluateJev(record.transcript, response, { authorized: fixture.authorized !== false });
    if (!decision || outcome.reason === 'invalid_response') return { ...result, jevMs, outcome: { status: 'error' } };
    const model = typeof response.model === 'string' && /^[\w./-]{1,100}$/u.test(response.model) ? response.model : null;
    const usage = Number.isSafeInteger(response.usage?.input_tokens) && response.usage.input_tokens >= 0 &&
      Number.isSafeInteger(response.usage?.output_tokens) && response.usage.output_tokens >= 0
      ? { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens } : null;
    const expectedStatus = fixture.expected ? 'proposal' : 'blocked';
    const correct = outcome.status === expectedStatus && (expectedStatus !== 'proposal' || JSON.stringify(outcome.command) === JSON.stringify(fixture.expected));
    return { ...result, jevMs, jevModel: model, jevUsage: usage, jev: decision, actionMatchesLabel: decision.choice === fixture.action, outcome, correct };
  } catch { return { ...result, jevMs: Math.round(performance.now() - started), outcome: { status: 'error' }, correct: false }; }
}

export function summarizeAudio(results, mode) {
  const percentile = (values, p) => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.ceil(p * sorted.length) - 1];
  };
  const allTimes = results.map(item => item.whisperMs).filter(Number.isFinite);
  const jevTimes = results.map(item => item.jevMs).filter(Number.isFinite);
  const jevTested = mode !== 'whisper-apenas';
  const usage = results.map(item => item.jevUsage).filter(Boolean);
  return { mode, total: results.length, transcriptExactNormalized: results.filter(item => item.transcriptExactNormalized).length,
    jevActionsMatchingLabel: jevTested ? results.filter(item => item.actionMatchesLabel === true).length : null,
    correctOutcomes: jevTested ? results.filter(item => item.correct === true).length : null,
    incorrectProposals: jevTested ? results.filter(item => item.outcome.status === 'proposal' && item.correct === false).length : null,
    falseBlocks: jevTested ? results.filter(item => item.expected !== null && item.outcome.status === 'blocked').length : null,
    errors: jevTested ? results.filter(item => item.outcome.status === 'error').length : null,
    emptyTranscripts: results.filter(item => typeof item.transcript !== 'string' || !item.transcript.trim()).length,
    usageSamples: jevTested ? usage.length : null,
    inputTokens: usage.length ? usage.reduce((total, item) => total + item.inputTokens, 0) : null,
    outputTokens: usage.length ? usage.reduce((total, item) => total + item.outputTokens, 0) : null,
    whisperP50Ms: percentile(allTimes, 0.5), whisperP95Ms: percentile(allTimes, 0.95),
    jevP50Ms: percentile(jevTimes, 0.5), jevP95Ms: percentile(jevTimes, 0.95) };
}
