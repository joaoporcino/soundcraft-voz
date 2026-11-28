import test from "node:test";
import assert from "node:assert/strict";
import { resolverReferenciaContexto } from "../../src/harness/resolver-referencia-contexto.js";

function fixtures() {
  const entidade = {
    ref: { tipo: "modelo.canal", id: "ch-3", escopo: "mesa-A" },
    atributos: { nome: "Voz" },
  };
  const contexto = { entidades: [entidade] };
  const referencia = { ...entidade.ref };
  return { entidade, contexto, referencia };
}

test("resolve identidade tipada única com escopo correspondente", () => {
  const { entidade, contexto, referencia } = fixtures();
  assert.deepEqual(resolverReferenciaContexto(referencia, contexto), { resolvida: true, entidade });
});

test("não confunde referências com escopos diferentes", () => {
  const { contexto, referencia } = fixtures();
  assert.deepEqual(resolverReferenciaContexto({ ...referencia, escopo: "mesa-B" }, contexto), {
    resolvida: false,
    erro: "referencia_nao_resolvida",
  });
});

test("rejeita correspondência ausente ou ambígua", () => {
  const { contexto, referencia } = fixtures();
  assert.equal(resolverReferenciaContexto({ ...referencia, id: "ch-99" }, contexto).erro, "referencia_nao_resolvida");
  const duplicado = structuredClone(contexto.entidades[0]);
  assert.equal(resolverReferenciaContexto(referencia, { entidades: [contexto.entidades[0], duplicado] }).erro, "referencia_ambigua");
});

test("rejeita referência e retrato malformados", () => {
  const { referencia } = fixtures();
  assert.equal(resolverReferenciaContexto(null, { entidades: [] }).erro, "referencia_invalida");
  assert.equal(resolverReferenciaContexto({ ...referencia, id: " " }, { entidades: [] }).erro, "referencia_invalida");
  assert.equal(resolverReferenciaContexto(referencia, {}).erro, "contexto_invalido");
  assert.equal(resolverReferenciaContexto(referencia, { entidades: {} }).erro, "contexto_invalido");
});

test("não altera a referência nem as entidades do contexto", () => {
  const { contexto, referencia } = fixtures();
  const originalContexto = structuredClone(contexto);
  const originalReferencia = structuredClone(referencia);
  resolverReferenciaContexto(referencia, contexto);
  assert.deepEqual(contexto, originalContexto);
  assert.deepEqual(referencia, originalReferencia);
});
