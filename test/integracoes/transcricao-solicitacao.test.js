import test from "node:test";
import assert from "node:assert/strict";
import { validarSolicitacaoTranscricao } from "../../src/integracoes/transcricao-solicitacao.js";

test("aceita campos mínimos presentes sem interpretar o conteúdo de áudio", () => {
  const solicitacao = { solicitacao: "req-1", audio: { payload: "fixture" } };
  assert.deepEqual(validarSolicitacaoTranscricao(solicitacao), { valido: true, erros: [] });
  assert.deepEqual(solicitacao, { solicitacao: "req-1", audio: { payload: "fixture" } });
});

test("rejeita identificador ausente, não textual ou vazio", () => {
  for (const identificador of [undefined, null, 12, "  "]) {
    const resultado = validarSolicitacaoTranscricao({ solicitacao: identificador, audio: {} });
    assert.equal(resultado.valido, false);
    assert.ok(resultado.erros.includes("identificador_solicitacao_invalido"));
  }
});

test("rejeita áudio ausente ou nulo, sem presumir um formato executável", () => {
  assert.ok(validarSolicitacaoTranscricao({ solicitacao: "req-1" }).erros.includes("audio_ausente"));
  assert.ok(validarSolicitacaoTranscricao({ solicitacao: "req-1", audio: null }).erros.includes("audio_ausente"));
});

test("rejeita entrada que não seja objeto", () => {
  for (const entrada of [null, undefined, [], "audio"]) {
    assert.deepEqual(validarSolicitacaoTranscricao(entrada), {
      valido: false,
      erros: ["solicitacao_invalida"],
    });
  }
});
