import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { askJev, evaluateJev, JEV_ENDPOINT } from '../src/jev-poc.js';
import { cases } from '../fixtures/jev-poc.js';

const response = (choice, confidence = 1) => ({ answers: { acao: { type: 'choice', choice, confidence } } });

test('cenários rotulados exercitam propostas, bloqueios e autorização sem mesa', () => {
  for (const item of cases) {
    const result = evaluateJev(item.text, response(item.action), { authorized: item.authorized !== false });
    if (item.expected) {
      assert.equal(result.status, 'proposal', item.id);
      assert.deepEqual(result.command, item.expected, item.id);
      assert.equal(result.confirmationRequired, true);
    } else assert.equal(result.status, 'blocked', item.id);
  }
});

test('recusa resposta inválida, confiança baixa, múltiplos números e parâmetros fora do escopo', () => {
  for (const invalid of [null, {}, response('mute', 0.79), response('mute', NaN), response('inexistente')]) {
    assert.equal(evaluateJev('silencie canal 3', invalid, { authorized: true }).status, 'blocked');
  }
  for (const text of ['canal 3 em -5 pontos', 'canal 3 em 5.5 pontos', 'canal 3 em +10 pontos', 'canal 3 em 4 pontos e canal 4', 'canal 3 em 70']) {
    assert.equal(evaluateJev(text, response('set_points'), { authorized: true }).status, 'blocked', text);
  }
  assert.equal(evaluateJev('silencie canal 3', response('mute')).status, 'blocked');
});

test('requisição envia contrato oficial e falhas não expõem credencial', async () => {
  let sent;
  const fake = async (url, options) => { sent = { url, options }; return { ok: true, json: async () => response('mute') }; };
  assert.deepEqual(await askJev('silencie canal 3', { apiKey: 'chave-ficticia', fetchImpl: fake }), response('mute'));
  assert.equal(sent.url, JEV_ENDPOINT);
  assert.equal(sent.options.headers.authorization, 'Bearer chave-ficticia');
  const request = JSON.parse(sent.options.body);
  assert.equal(request.state.pedido, 'silencie canal 3');
  assert.equal(request.questions.acao.type, 'choice');
  assert.equal(sent.options.body.includes('chave-ficticia'), false);
  await assert.rejects(askJev('x', { apiKey: '' }), /missing_api_key/);
  await assert.rejects(askJev('x', { apiKey: 'chave-ficticia', fetchImpl: async () => { throw Error('chave-ficticia'); } }), /^Error: provider_error$/);
  await assert.rejects(askJev('x', { apiKey: 'chave-ficticia', fetchImpl: async () => ({ ok: false }) }), /^Error: provider_error$/);
  await assert.rejects(askJev('x', { apiKey: 'chave-ficticia', fetchImpl: () => new Promise(() => {}), timeoutMs: 5 }), /^Error: timeout$/);
});

test('CLI exige aceite de custo e funciona offline com cenários fictícios', () => {
  const env = { ...process.env, TYPESAFE_API_KEY: '' };
  const simulation = spawnSync(process.execPath, ['scripts/jev-poc.js', '--simulado'], { encoding: 'utf8', env });
  assert.equal(simulation.status, 0);
  const summary = JSON.parse(simulation.stdout.trim().split(/\r?\n/u).at(-1));
  assert.equal(summary.total, cases.length);
  assert.equal(summary.mode, 'simulado');
  assert.equal(summary.correct, cases.length);
  const missingConsent = spawnSync(process.execPath, ['scripts/jev-poc.js', '--real'], { encoding: 'utf8', env });
  assert.equal(missingConsent.status, 2);
  const missingKey = spawnSync(process.execPath, ['scripts/jev-poc.js', '--real', '--aceito-custos'], { encoding: 'utf8', env });
  assert.equal(missingKey.status, 2);
  assert.match(missingKey.stderr, /TYPESAFE_API_KEY/u);
});
