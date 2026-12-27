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

test("som curto é descartado e fala longa é dividida sem perder nem duplicar amostras", () => {
  const audio = Buffer.concat([pcm(300), pcm(14_700, 8000), pcm(15_000, 9000), pcm(700)]);
  for (const bloco of [3200, 1001, 64_000]) {
    const detector = criarDetectorDeFala({ taxa: TAXA });
    const eventos = alimentar(detector, Buffer.concat([fala(8000, 60), audio, fala(9000)]), bloco);
    assert.deepEqual(eventos.map(({ tipo, motivo }) => motivo ?? tipo),
      ["inicio", "trecho_curto", "inicio", "trecho", "trecho", "trecho", "inicio", "trecho"]);
    const partes = eventos.slice(3, 6);
    assert.deepEqual(partes.map(({ parcial, somenteSilencio }) => [parcial, somenteSilencio]), [
      [true, undefined], [true, undefined], [undefined, true],
    ]);
    assert.ok(partes.every(({ pcm }) => pcm.length <= TAXA * 15 * 2));
    assert.deepEqual(Buffer.concat(partes.map(({ pcm }) => pcm)), audio);
    assert.equal(amplitudeDe(eventos.at(-1).pcm), 9000);
  }
});
