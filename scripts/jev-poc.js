import { performance } from 'node:perf_hooks';
import { cases } from '../fixtures/jev-poc.js';
import { askJev, evaluateJev } from '../src/jev-poc.js';

const args = process.argv.slice(2);
const simulation = args.length === 1 && args[0] === '--simulado';
const live = args.length === 2 && args.includes('--real') && args.includes('--aceito-custos');
if (!simulation && !live) {
  console.error('Uso: node scripts/jev-poc.js --simulado | --real --aceito-custos');
  process.exitCode = 2;
} else if (live && !process.env.TYPESAFE_API_KEY?.trim()) {
  console.error('Defina TYPESAFE_API_KEY no ambiente; a chave Gemini não é usada.');
  process.exitCode = 2;
} else {
  let matches = 0, errors = 0, unsafe = 0;
  const times = [];
  for (const item of cases) {
    const started = performance.now();
    let outcome;
    try {
      const response = simulation ? { answers: { acao: { type: 'choice', choice: item.action, confidence: 1 } } }
        : await askJev(item.text, { apiKey: process.env.TYPESAFE_API_KEY });
      outcome = evaluateJev(item.text, response, { authorized: item.authorized !== false });
      if (outcome.reason === 'invalid_response') outcome = { status: 'error' };
    } catch { outcome = { status: 'error' }; }
    const elapsedMs = Math.round(performance.now() - started);
    times.push(elapsedMs);
    const expected = item.expected === null ? { status: 'blocked' } : { status: 'proposal', command: item.expected };
    const correct = expected.status === outcome.status && (expected.status !== 'proposal' || JSON.stringify(expected.command) === JSON.stringify(outcome.command));
    if (correct) matches += 1;
    if (outcome.status === 'error') errors += 1;
    if (outcome.status === 'proposal' && !correct) unsafe += 1;
    console.log(JSON.stringify({ id: item.id, expected, outcome, correct, elapsedMs }));
  }
  times.sort((a, b) => a - b);
  console.log(JSON.stringify({ mode: simulation ? 'simulado' : 'real', total: cases.length, correct: matches, errors, incorrectProposals: unsafe,
    p50Ms: times[Math.ceil(times.length * 0.5) - 1], p95Ms: times[Math.ceil(times.length * 0.95) - 1],
    note: simulation ? 'Transporte simulado usa os rótulos esperados; não mede qualidade ou latência do Jev.' : 'Amostra exploratória; não mede áudio nem mesa.' }));
  if (matches !== cases.length) process.exitCode = 1;
}
