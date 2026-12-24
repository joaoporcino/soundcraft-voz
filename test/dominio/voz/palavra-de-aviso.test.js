import assert from "node:assert/strict";
import test from "node:test";
import { normalizarPalavra, PALAVRA_PADRAO, palavraValida } from "../../../src/dominio/voz/palavra-de-aviso.js";

test("a palavra de aviso tem de uma a cinco palavras e o padrão é mesa de som", () => {
  assert.equal(PALAVRA_PADRAO, "mesa de som");
  for (const valida of ["som", "mesa de som", "ô mesa de som aí", "Mesa,  de som!", "canal 3"]) {
    assert.equal(palavraValida(valida), true, valida);
  }
  for (const invalida of ["", "   ", "?!", "um dois três quatro cinco seis", 3, undefined]) {
    assert.equal(palavraValida(invalida), false, String(invalida));
  }
  assert.equal(normalizarPalavra("  ô   mesa \n de som "), "ô mesa de som");
});
