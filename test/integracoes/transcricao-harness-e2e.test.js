import test from 'node:test';
import assert from 'node:assert/strict';
import { criarTranscritorLocal } from '../../src/integracoes/transcricao-porta.js';
import { validarEnvelopeResposta } from '../../src/harness/validar-envelope-resposta.js';
import { criarPlanoAcoes } from '../../src/harness/criar-plano-acoes.js';

test('transcrição fictícia entra na interpretação simulada sem selecionar provedor', async () => {
  const transcritor = criarTranscritorLocal({ motor: async () => ({ estado: 'transcrito', texto: 'silencie o canal' }) });
  const transcricao = await transcritor.transcrever({ solicitacao: 'p1', audio: { fixture: true }, consentimento: true });
  assert.equal(transcricao.estado, 'transcrito');
  const pedido = { versao: 'harness.v1', pedido_id: transcricao.solicitacao, retrato_id: 'r1', catalogo_versao: 'v1', texto: transcricao.texto };
  const catalogo = { versao: 'v1', operacoes: [{ id: 'mute_envio' }] };
  const resposta = { versao: pedido.versao, pedido_id: pedido.pedido_id, retrato_id: pedido.retrato_id, catalogo_versao: pedido.catalogo_versao, tipo: 'proposta', acoes: [{ posicao: 1, operacao_id: 'mute_envio', parametros: {}, trecho: transcricao.texto }], esclarecimento: null, erro: null };
  assert.equal(validarEnvelopeResposta(pedido, catalogo, resposta).valido, true);
  assert.equal(criarPlanoAcoes(resposta.acoes).plano.acoes[0].trecho, transcricao.texto);
});

test('transcrição sem consentimento não chama motor nem produz texto', async () => {
  let chamadas = 0;
  const transcritor = criarTranscritorLocal({ motor: async () => { chamadas++; return { estado: 'transcrito', texto: 'fixture' }; } });
  const resultado = await transcritor.transcrever({ solicitacao: 'p1', audio: {}, consentimento: false });
  assert.equal(resultado.estado, 'recusado');
  assert.equal(chamadas, 0);
  assert.equal(Object.hasOwn(resultado, 'texto'), false);
});
