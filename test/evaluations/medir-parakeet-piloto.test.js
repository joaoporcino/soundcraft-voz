import test from "node:test";
import assert from "node:assert/strict";
import { atrasoAteEntrega, resumo, ultimoQuadroNaoZeroMs } from "../../scripts/medir-parakeet-piloto.js";

function wavComSomENoFim() {
  const dados = Buffer.alloc(44 + 8);
  dados.write("RIFF", 0); dados.writeUInt32LE(44, 4); dados.write("WAVE", 8);
  dados.write("fmt ", 12); dados.writeUInt32LE(16, 16); dados.writeUInt16LE(1, 20);
  dados.writeUInt16LE(1, 22); dados.writeUInt32LE(16_000, 24); dados.writeUInt32LE(32_000, 28);
  dados.writeUInt16LE(2, 32); dados.writeUInt16LE(16, 34); dados.write("data", 36);
  dados.writeUInt32LE(8, 40); dados.writeInt16LE(100, 44); dados.writeInt16LE(-100, 46);
  return dados;
}

test("resumo usa mediana e nearest-rank p95 com denominador explícito", () => {
  assert.deepEqual(resumo([]), { n: 0, mediana_ms: null, p95_ms: null, maximo_ms: null });
  assert.deepEqual(resumo([8]), { n: 1, mediana_ms: 8, p95_ms: 8, maximo_ms: 8 });
  assert.deepEqual(resumo([40, 10, 20, 30]), { n: 4, mediana_ms: 25, p95_ms: 40, maximo_ms: 40 });
  assert.deepEqual(resumo(Array.from({ length: 20 }, (_, indice) => indice + 1)), {
    n: 20, mediana_ms: 10.5, p95_ms: 19, maximo_ms: 20,
  });
});

test("marco sintético espera até o fim do WAV antes de entregar o buffer", () => {
  assert.equal(atrasoAteEntrega(2500, 1800), 700);
  assert.equal(atrasoAteEntrega(1800, 2500), 0);
  assert.throws(() => atrasoAteEntrega(Number.NaN, 0), /marco_sintetico_invalido/);
});

test("proxy SAPI marca o último quadro PCM16 não nulo", () => {
  assert.equal(ultimoQuadroNaoZeroMs(wavComSomENoFim()), 0.125);
});
