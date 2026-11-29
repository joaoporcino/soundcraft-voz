import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPortaInterpretacao } from '../../src/harness/porta-interpretacao.js';
import { validarRespostaJevChoice } from '../../src/integracoes/adapters/jev-choice-validacao.js';

test('porta comum encaminha Choice fake e valida estrutura sem despachar ações', async () => {
  const chamadas = [];
  const perguntas = [{ id: 'op', opcoes: ['mute', 'duvida'] }];
  const porta = criarPortaInterpretacao({
    provedores: { jev: async (projecao) => {
      chamadas.push(projecao);
      return { answers: { op: { type: 'choice', choice: 'mute' } } };
    } },
    verificarVigencia: () => true,
    validarResultado: (_projecao, resposta) => validarRespostaJevChoice({ perguntas, resposta }).valido,
    limiteBytes: 1000, prazoMs: 1000,
  });
  const resultado = await porta.interpretar({
    selecao: { id: 'jev', revisao: 'revisao-fixture' }, consentimentoId: 'consent-fixture',
    projecao: { texto: 'silencie', perguntas },
  });
  assert.equal(resultado.estado, 'interpretado');
  assert.equal(resultado.resposta.answers.op.choice, 'mute');
  assert.equal(chamadas.length, 1);
  assert.equal(Object.hasOwn(chamadas[0], 'consentimentoId'), false);
});
