import test from "node:test";
import assert from "node:assert/strict";
import { validarEnvelopeResposta } from "../../src/harness/validar-envelope-resposta.js";

function fixtures() {
  const pedido = {
    versao: "harness.v1", pedido_id: "p-1", retrato_id: "r-1", catalogo_versao: "cat-1",
  };
  const catalogo = { versao: "cat-1", operacoes: [{ id: "som.mute" }] };
  const proposta = {
    ...pedido,
    tipo: "proposta",
    acoes: [{ posicao: 1, operacao_id: "som.mute", parametros: { canal: "ch-1" } }],
    esclarecimento: null,
    erro: null,
  };
  return { pedido, catalogo, proposta };
}

test("aceita envelope correlacionado com ação catalogada", () => {
  const { pedido, catalogo, proposta } = fixtures();
  assert.deepEqual(validarEnvelopeResposta(pedido, catalogo, proposta), { valido: true, erros: [] });
});

test("rejeita correlação divergente, operação desconhecida e posição com lacuna", () => {
  const { pedido, catalogo, proposta } = fixtures();
  const resposta = structuredClone(proposta);
  resposta.pedido_id = "outro-pedido";
  resposta.acoes[0].operacao_id = "som.apagar";
  resposta.acoes[0].posicao = 2;
  const validacao = validarEnvelopeResposta(pedido, catalogo, resposta);
  assert.equal(validacao.valido, false);
  assert.deepEqual(validacao.erros, [
    "correlacao_pedido_id", "posicao_acao_1_invalida", "operacao_acao_1_desconhecida",
  ]);
});

test("exige esclarecimento sem ações e campos mínimos", () => {
  const { pedido, catalogo, proposta } = fixtures();
  const esclarecimento = {
    ...proposta, tipo: "esclarecimento", acoes: [],
    esclarecimento: { pergunta: "Qual canal?", opcoes: [] }, erro: null,
  };
  assert.equal(validarEnvelopeResposta(pedido, catalogo, esclarecimento).valido, true);
  esclarecimento.acoes = proposta.acoes;
  assert.ok(validarEnvelopeResposta(pedido, catalogo, esclarecimento).erros.includes("esclarecimento_com_acoes"));
});

test("exige erro sem ações e nunca altera as entradas", () => {
  const { pedido, catalogo, proposta } = fixtures();
  const original = structuredClone(proposta);
  const falha = {
    ...proposta, tipo: "erro", acoes: [], esclarecimento: null,
    erro: { codigo: "timeout", mensagem: "Sem resposta" },
  };
  assert.equal(validarEnvelopeResposta(pedido, catalogo, falha).valido, true);
  assert.deepEqual(proposta, original);
});

test("recusa tipos desconhecidos e formas não objeto", () => {
  const { pedido, catalogo, proposta } = fixtures();
  assert.deepEqual(validarEnvelopeResposta(pedido, catalogo, null), { valido: false, erros: ["resultado_invalido"] });
  const resposta = { ...proposta, tipo: "comando_shell" };
  assert.ok(validarEnvelopeResposta(pedido, catalogo, resposta).erros.includes("tipo_resultado_invalido"));
});

test("exige identificadores não vazios no pedido e na resposta", () => {
  const { pedido, catalogo, proposta } = fixtures();
  for (const campo of ["pedido_id", "retrato_id", "catalogo_versao"]) {
    const pedidoSemCampo = { ...pedido };
    const respostaSemCampo = { ...proposta };
    delete pedidoSemCampo[campo];
    delete respostaSemCampo[campo];
    const erros = validarEnvelopeResposta(pedidoSemCampo, catalogo, respostaSemCampo).erros;
    assert.ok(erros.includes(`pedido_${campo}_invalido`));
    assert.ok(erros.includes(`resultado_${campo}_invalido`));
  }
});

test("recusa versão de catálogo divergente da versão efetiva declarada", () => {
  const { pedido, catalogo, proposta } = fixtures();
  const resultado = validarEnvelopeResposta(pedido, { ...catalogo, versao: "cat-2" }, proposta);
  assert.ok(resultado.erros.includes("catalogo_versao_divergente"));
});
