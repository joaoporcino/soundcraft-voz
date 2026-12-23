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
    ["i", "gate.enabled"], ["i", "dyn.gain"], ["m", "gate.thresh"], ["m", "dyn.linked"], ["l", "deesser.freq"],
    ["i", "digitech.gain"], ["i", "digitech.level"], ["i", "digitech.amp"], ["i", "eq.b5.freq"],
    ["i", "eq.peak.0"], ["a", "eq.peak.31"], ["m", "eq.hpf.freq"], ["a", "eq.hpf"], ["a", "eq.b1.freq"],
    ["l", "eq.lpf.freq"], ["s", "eq.lpf.slope"], ["p", "invert"], ["a", "dyn.autogain"], ["v", "eq.b1.freq"],
    ["i", "toString"],
  ];
  for (const [variante, campo] of casos) {
    assert.deepEqual(converter({ variante, campo, valor: 1 }), { ok: false, motivo: "campo_sem_conversao" }, `${variante}.${campo}`);
  }
  assert.deepEqual(converter(), { ok: false, motivo: "campo_sem_conversao" });
});

test("conversão dos processamentos leva os extremos a 0 e 1 e recusa fora da faixa", () => {
  const linhas = [
    ["i", "gate.thresh", -90, 6], ["a", "gate.attack", 1, 400], ["s", "gate.hold", 1, 2000],
    ["f", "gate.release", 5, 2000], ["p", "gate.depth", -60, 0], ["m", "dyn.threshold", -90, 6],
    ["i", "dyn.attack", 1, 400], ["l", "dyn.release", 10, 2000], ["a", "dyn.outgain", -24, 48],
    ["i", "deesser.freq", 2000, 15000], ["i", "deesser.threshold", -90, 6], ["a", "eq.peak.0", -15, 15],
    ["m", "eq.peak.30", -15, 15], ["i", "digitech.bass", -100, 100],
  ];
  for (const [variante, campo, minimo, maximo] of linhas) {
    assert.equal(normalizado(variante, campo, minimo), 0, campo);
    assert.equal(normalizado(variante, campo, maximo), 1, campo);
    for (const valor of [minimo - 0.01, maximo + 0.01]) {
      assert.deepEqual(converter({ variante, campo, valor }), { ok: false, motivo: "fora_da_faixa" }, `${campo}=${valor}`);
    }
  }
  for (const campo of ["dyn.ratio", "deesser.ratio"]) {
    assert.equal(normalizado("i", campo, 1), 1);
    assert.equal(normalizado("i", campo, 50), 0.02);
    for (const valor of [0.99, 50.01]) {
      assert.deepEqual(converter({ variante: "i", campo, valor }), { ok: false, motivo: "fora_da_faixa" });
    }
  }
});

test("conversão de chaves exige booleano", () => {
  for (const campo of ["eq.bypass", "gate.bypass", "dyn.bypass", "dyn.softknee", "deesser.enabled", "digitech.enabled", "invert"]) {
    assert.equal(normalizado("i", campo, true), 1);
    assert.equal(normalizado("i", campo, false), 0);
    for (const valor of [1, 0, "true", undefined]) {
      assert.deepEqual(converter({ variante: "i", campo, valor }), { ok: false, motivo: "valor_invalido" });
    }
  }
});

test("conversão dos processamentos se aproxima dos valores padrão da fixture", () => {
  const casos = [
    ["dyn.threshold", -6, "i.0.dyn.threshold"], ["dyn.attack", 30, "i.0.dyn.attack"],
    ["dyn.release", 500, "i.0.dyn.release"], ["dyn.outgain", 0, "i.0.dyn.outgain"],
    ["gate.hold", 50, "i.0.gate.hold"], ["gate.release", 120, "i.0.gate.release"],
  ];
  for (const [campo, valor, chave] of casos) {
    const obtido = normalizado("i", campo, valor);
    assert.ok(Math.abs(obtido - estado[chave]) < 0.002, `${campo}: ${obtido} != ${estado[chave]}`);
  }
});
