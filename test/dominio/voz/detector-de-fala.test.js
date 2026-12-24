import assert from "node:assert/strict";
import test from "node:test";
import { criarDetectorDeFala } from "../../../src/dominio/voz/detector-de-fala.js";
import { amplitudeDe, fala, pcm, TAXA } from "../../fixtures/audio-sintetico.js";

function alimentar(detector, audio, bloco = 3200) {
  const eventos = [];
  for (let i = 0; i < audio.length; i += bloco) eventos.push(...detector.receber(audio.subarray(i, i + bloco)));
  return eventos;
}

test("o detector separa as falas por silêncio, com qualquer tamanho de bloco", () => {
  for (const bloco of [3200, 1001, 64_000]) {
    const eventos = alimentar(criarDetectorDeFala({ taxa: TAXA }), Buffer.concat([fala(8000), fala(12_000)]), bloco);
    assert.deepEqual(eventos.map(({ tipo }) => tipo), ["inicio", "trecho", "inicio", "trecho"], String(bloco));
    assert.deepEqual([eventos[1], eventos[3]].map((evento) => amplitudeDe(evento.pcm)), [8000, 12_000]);
  }
  assert.deepEqual(alimentar(criarDetectorDeFala({ taxa: TAXA }), pcm(3000, 50)), []);
});

test("som curto e fala acima do máximo são descartados inteiros, e a fala seguinte vale", () => {
  const detector = criarDetectorDeFala({ taxa: TAXA, maximoMs: 2000 });
  const eventos = alimentar(detector, Buffer.concat([fala(8000, 60), fala(8000, 5000), fala(9000)]));
  assert.deepEqual(eventos.map(({ tipo, motivo }) => motivo ?? tipo),
    ["inicio", "trecho_curto", "inicio", "trecho_longo", "inicio", "trecho"]);
  assert.equal(amplitudeDe(eventos.at(-1).pcm), 9000);
});
