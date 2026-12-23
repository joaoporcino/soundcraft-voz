import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { converterParametroProcessamento as converter } from "../../../src/integracoes/adapters/soundcraft-ui-processamentos.js";

const estado = JSON.parse(await readFile(new URL("../../fixtures/mesa-ui-estado-base.json", import.meta.url), "utf8"));

function normalizado(variante, campo, valor) {
  const resultado = converter({ variante, campo, valor });
  assert.equal(resultado.ok, true, `${variante}.${campo}=${valor}`);
  return resultado.valorNormalizado;
}

const proximo = (obtido, esperado) => assert.ok(Math.abs(obtido - esperado) < 1e-9, `${obtido} != ${esperado}`);

test("conversão reproduz valores padrão de frequência e Q presentes na fixture", () => {
  proximo(normalizado("s", "eq.b1.freq", 200), estado["s.0.eq.b1.freq"]);
  proximo(normalizado("i", "eq.b3.freq", 4000), estado["i.0.eq.b3.freq"]);
  proximo(normalizado("i", "eq.b2.q", 1), estado["i.0.eq.b2.q"]);
});

test("conversão leva os extremos documentados a 0 e 1 e o ganho é linear", () => {
  for (const variante of ["i", "l", "p", "f", "s"]) {
    for (const banda of [1, 2, 3, 4]) {
      assert.equal(normalizado(variante, `eq.b${banda}.freq`, 20), 0);
      assert.equal(normalizado(variante, `eq.b${banda}.freq`, 22050), 1);
      assert.equal(normalizado(variante, `eq.b${banda}.q`, 0.05), 0);
      assert.equal(normalizado(variante, `eq.b${banda}.q`, 15), 1);
      assert.equal(normalizado(variante, `eq.b${banda}.gain`, -20), 0);
      assert.equal(normalizado(variante, `eq.b${banda}.gain`, 0), 0.5);
      assert.equal(normalizado(variante, `eq.b${banda}.gain`, 20), 1);
    }
  }
});

test("filtros usam a escala de frequência comum e inclinação discreta", () => {
  assert.equal(normalizado("i", "eq.hpf.freq", 20), 0);
  assert.equal(normalizado("i", "eq.lpf.freq", 22050), 1);
  proximo(normalizado("s", "eq.hpf.freq", 1000), normalizado("s", "eq.b1.freq", 1000));
  proximo(normalizado("i", "eq.lpf.freq", 1000), normalizado("i", "eq.b1.freq", 1000));
  assert.deepEqual([12, 24, 36].map(valor => normalizado("p", "eq.hpf.slope", valor)), [0, 1, 2]);
  assert.equal(normalizado("i", "eq.lpf.slope", 36), 2);
});

test("conversão recusa valor fora da faixa sem ajustar ao extremo", () => {
  const casos = [
    ["eq.b1.freq", 19.99], ["eq.b1.freq", 22050.01], ["eq.b1.q", 0.049], ["eq.b1.q", 15.01],
    ["eq.b1.gain", -20.1], ["eq.b1.gain", 20.1], ["eq.hpf.freq", 19], ["eq.hpf.freq", 1001],
    ["eq.lpf.freq", 999], ["eq.lpf.freq", 22051], ["eq.hpf.slope", 18], ["eq.lpf.slope", 0],
  ];
  for (const [campo, valor] of casos) {
    assert.deepEqual(converter({ variante: "i", campo, valor }), { ok: false, motivo: "fora_da_faixa" }, `${campo}=${valor}`);
  }
});

test("conversão recusa valor não numérico", () => {
  for (const valor of [undefined, null, "200", Number.NaN, Infinity, -Infinity]) {
    assert.deepEqual(converter({ variante: "i", campo: "eq.b1.freq", valor }), { ok: false, motivo: "valor_invalido" });
  }
});

test("conversão recusa campo não confirmado e variante sem o campo", () => {
  const casos = [
    ["i", "gate.thresh"], ["i", "dyn.threshold"], ["i", "deesser.freq"], ["i", "digitech.gain"],
    ["i", "eq.b5.freq"], ["i", "eq.bypass"], ["a", "eq.peak.0"], ["m", "eq.hpf.freq"],
    ["a", "eq.b1.freq"], ["l", "eq.lpf.freq"], ["s", "eq.lpf.slope"], ["v", "eq.b1.freq"],
    ["i", "toString"],
  ];
  for (const [variante, campo] of casos) {
    assert.deepEqual(converter({ variante, campo, valor: 1 }), { ok: false, motivo: "campo_sem_conversao" }, `${variante}.${campo}`);
  }
  assert.deepEqual(converter(), { ok: false, motivo: "campo_sem_conversao" });
});
