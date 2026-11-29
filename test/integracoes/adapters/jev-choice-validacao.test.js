import test from "node:test";
import assert from "node:assert/strict";
import { validarRespostaJevChoice } from "../../../src/integracoes/adapters/jev-choice-validacao.js";

function entrada(overrides = {}) {
  return {
    perguntas: [
      { id: "acao_1", opcoes: ["mute", "outra"] },
      { id: "acao_2", opcoes: ["fader", "outra"] },
    ],
    resposta: {
      answers: {
        acao_1: { type: "choice", choice: "mute", confidence: 0.7, probabilities: { mute: 0.7, outra: 0.3 } },
        acao_2: { type: "choice", choice: "fader" },
      },
    },
    ...overrides,
  };
}

test("aceita IDs exatos, choices esperados e scores opcionais estruturais", () => {
  assert.deepEqual(validarRespostaJevChoice(entrada()), { valido: true, erros: [] });
});

test("recusa IDs ausentes, adicionais ou divergentes", () => {
  const resposta = entrada();
  delete resposta.resposta.answers.acao_2;
  resposta.resposta.answers.extra = { type: "choice", choice: "mute" };
  assert.equal(validarRespostaJevChoice(resposta).valido, false);
});

test("recusa tipo incorreto e choice fora das opções explícitas", () => {
  const resposta = entrada();
  resposta.resposta.answers.acao_1.choice = "desconhecida";
  resposta.resposta.answers.acao_2.type = "score";
  assert.equal(validarRespostaJevChoice(resposta).valido, false);
});

test("confidence e probabilities são opcionais e não exigem soma ou maior escolha", () => {
  const resposta = entrada();
  resposta.resposta.answers.acao_1.confidence = 0;
  resposta.resposta.answers.acao_1.probabilities = { escolha_qualquer: 0.2, outro: 0.4 };
  assert.equal(validarRespostaJevChoice(resposta).valido, true);
  delete resposta.resposta.answers.acao_1.confidence;
  delete resposta.resposta.answers.acao_1.probabilities;
  assert.equal(validarRespostaJevChoice(resposta).valido, true);
});

test("recusa scores não finitos ou fora do intervalo inclusivo", () => {
  for (const valor of [NaN, Infinity, -0.01, 1.01, "0.5"]) {
    const resposta = entrada();
    resposta.resposta.answers.acao_1.confidence = valor;
    assert.equal(validarRespostaJevChoice(resposta).valido, false);
  }
  const resposta = entrada();
  resposta.resposta.answers.acao_1.probabilities.mute = Infinity;
  assert.equal(validarRespostaJevChoice(resposta).valido, false);
});

test("recusa expectativas inválidas, duplicatas e listas vazias", () => {
  assert.equal(validarRespostaJevChoice(entrada({ perguntas: [] })).valido, false);
  assert.equal(validarRespostaJevChoice(entrada({
    perguntas: [{ id: "acao_1", opcoes: ["mute", "mute"] }],
  })).valido, false);
});

test("getters em entradas inspecionadas falham fechados sem escapar", () => {
  const perguntas = Object.defineProperty({}, "id", { get() { throw new Error("getter"); } });
  assert.equal(validarRespostaJevChoice(entrada({ perguntas: [perguntas] })).valido, false);

  const answer = Object.defineProperty({}, "type", { get() { throw new Error("getter"); } });
  const resposta = entrada();
  resposta.resposta.answers.acao_1 = answer;
  assert.equal(validarRespostaJevChoice(resposta).valido, false);
});
