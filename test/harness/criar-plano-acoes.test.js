import test from "node:test";
import assert from "node:assert/strict";
import { criarPlanoAcoes } from "../../src/harness/criar-plano-acoes.js";

function acao(posicao, parametros = { canal: { tipo: "modelo.canal", id: `ch-${posicao}`, escopo: "mesa-A" } }) {
  return { posicao, operacao_id: "som.mute", parametros, trecho: `mute canal ${posicao}` };
}

test("gera plano em ordem recebida e preserva operações repetidas", () => {
  const acoes = [acao(1), acao(2)];
  const resultado = criarPlanoAcoes(acoes);
  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.plano.acoes, acoes);
  assert.deepEqual(resultado.plano.acoes.map((item) => item.operacao_id), ["som.mute", "som.mute"]);
});

test("não aceita array vazio ou valor que não seja uma lista", () => {
  assert.equal(criarPlanoAcoes([]).erro, "acoes_invalidas");
  assert.equal(criarPlanoAcoes(null).erro, "acoes_invalidas");
});

test("rejeita campos extras ou obrigatórios ausentes", () => {
  assert.equal(criarPlanoAcoes([{ ...acao(1), confirmacao: true }]).erro, "campos_acao_invalidos");
  const semTrecho = acao(1);
  delete semTrecho.trecho;
  assert.equal(criarPlanoAcoes([semTrecho]).erro, "campos_acao_invalidos");
});

test("rejeita posições inválidas, id vazio e formas inválidas de parâmetros/trecho", () => {
  assert.equal(criarPlanoAcoes([acao(2)]).erro, "posicao_acao_invalida");
  assert.equal(criarPlanoAcoes([{ ...acao(1), operacao_id: " " }]).erro, "operacao_id_invalido");
  assert.equal(criarPlanoAcoes([{ ...acao(1), parametros: [] }]).erro, "parametros_invalidos");
  assert.equal(criarPlanoAcoes([{ ...acao(1), trecho: 7 }]).erro, "trecho_invalido");
});

test("devolve cópia isolada e não modifica as ações recebidas", () => {
  const acoes = [acao(1)];
  const original = structuredClone(acoes);
  const resultado = criarPlanoAcoes(acoes);
  assert.deepEqual(acoes, original);
  resultado.plano.acoes[0].parametros.canal.id = "alterado-no-plano";
  assert.deepEqual(acoes, original);
});

test("falha se os dados tipados não puderem ser copiados com structuredClone", () => {
  const resultado = criarPlanoAcoes([acao(1, { invalid: () => undefined })]);
  assert.deepEqual(resultado, { valido: false, erro: "acoes_nao_copiaveis" });
});
