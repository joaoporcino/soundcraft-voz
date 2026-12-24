import test from "node:test";
import assert from "node:assert/strict";
import { criarFaderSimulado } from "../../src/integracoes/fader-simulada.js";

const alvo = Object.freeze({ mesa: "mesa-fixture", canal: "canal-fixture", saida: "saida-fixture" });
const capacidade = Object.freeze({ suportado: true, unidade: "unidade-simulada", minimo: -20, maximo: 5 });

function criarMesa(overrides = {}) {
  return criarFaderSimulado([{
    alvo,
    nivel: { valor: 0, unidade: capacidade.unidade },
    capacidade,
    ...overrides,
  }]);
}

test("lê capacidade e aplica nível absoluto com revisão nova", async () => {
  const mesa = criarMesa();
  const observado = await mesa.observar(alvo);
  assert.deepEqual(observado, { ...capacidade, nivel: 0, revisao: "1" });
  assert.deepEqual(mesa.lerObservacao(alvo), observado);
  assert.equal(await mesa.aplicarNivel({ alvo, nivel: { valor: -10, unidade: capacidade.unidade }, revisao: "1" }), "aplicado_simulado");
  assert.deepEqual(mesa.consultarParaTeste(alvo), {
    alvo,
    nivel: { valor: -10, unidade: capacidade.unidade },
    capacidade,
    revisao: "2",
  });
});

test("limites inclusivos aplicam e valores incompatíveis não alteram estado", async () => {
  const mesa = criarMesa();
  for (const valor of [capacidade.minimo, capacidade.maximo]) {
    const revisao = (await mesa.observar(alvo)).revisao;
    assert.equal(await mesa.aplicarNivel({ alvo, nivel: { valor, unidade: capacidade.unidade }, revisao }), "aplicado_simulado");
  }
  const antes = mesa.consultarParaTeste(alvo);
  await assert.rejects(mesa.aplicarNivel({ alvo, nivel: { valor: 6, unidade: capacidade.unidade }, revisao: antes.revisao }), RangeError);
  await assert.rejects(mesa.aplicarNivel({ alvo, nivel: { valor: 1, unidade: "outra" }, revisao: antes.revisao }), RangeError);
  assert.deepEqual(mesa.consultarParaTeste(alvo), antes);
});

test("suporte desconhecido ou falso bloqueia escrita", async () => {
  const mesa = criarMesa({ capacidade: { ...capacidade, suportado: false } });
  await assert.rejects(mesa.aplicarNivel({ alvo, nivel: { valor: 1, unidade: capacidade.unidade }, revisao: "1" }), RangeError);
  assert.equal(mesa.consultarParaTeste(alvo).nivel.valor, 0);
});

test("revisão otimista impede sobrescrita concorrente", async () => {
  const mesa = criarMesa();
  const resultado = await Promise.all([
    mesa.aplicarNivel({ alvo, nivel: { valor: -5, unidade: capacidade.unidade }, revisao: "1" }),
    mesa.aplicarNivel({ alvo, nivel: { valor: 3, unidade: capacidade.unidade }, revisao: "1" }),
  ]);
  assert.deepEqual(resultado.sort(), ["aplicado_simulado", "conflito"]);
  assert.equal(mesa.consultarParaTeste(alvo).revisao, "2");
});

test("recusa referências incompletas, duplicadas e envio inexistente", async () => {
  assert.throws(() => criarMesa({ alvo: { ...alvo, saida: "" } }), TypeError);
  assert.throws(() => criarFaderSimulado([
    { alvo, nivel: { valor: 0, unidade: capacidade.unidade }, capacidade },
    { alvo, nivel: { valor: 1, unidade: capacidade.unidade }, capacidade },
  ]), TypeError);
  const mesa = criarMesa();
  await assert.rejects(mesa.observar({ ...alvo, saida: "outro" }), RangeError);
});
