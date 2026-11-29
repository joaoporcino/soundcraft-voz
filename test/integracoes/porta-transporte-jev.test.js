import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPortaInterpretacao } from '../../src/harness/porta-interpretacao.js';
import { criarTransporteJev } from '../../src/integracoes/adapters/jev-transporte.js';

test('porta seleciona Jev explicitamente e encaminha sinal ao fetch fake', async () => {
  let chamadas = 0, sinal;
  const jev = criarTransporteJev({
    endpoint: 'https://api.typesafe.ai/v1/systemone', model: 'modelo-fixture', maxBytes: 5000,
    obterCredencial: () => 'chave-fixture',
    fetchImpl: async (_url, init) => { chamadas++; sinal = init.signal; return {
      ok: true, status: 200, body: new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode(JSON.stringify({ answers: { p: { type: 'choice', choice: 'x' } } })));
        controller.close();
      } }),
    }; },
  });
  const porta = criarPortaInterpretacao({ provedores: { jev }, verificarVigencia: () => true,
    validarResultado: () => true, limiteBytes: 5000, prazoMs: 1000 });
  const resultado = await porta.interpretar({ selecao: { id: 'jev', revisao: '1' }, consentimentoId: 'c',
    projecao: { state: { texto: 'fixture' }, questions: { p: { type: 'choice', criteria: { x: 'opção' } } },
      expectativas: [{ id: 'p', opcoes: ['x'] }] } });
  assert.equal(resultado.estado, 'interpretado');
  assert.equal(resultado.resposta.answers.p.choice, 'x');
  assert.equal(chamadas, 1);
  assert.ok(sinal instanceof AbortSignal);
});
