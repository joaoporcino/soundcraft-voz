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

test("filtro opcional reduz componente grave na detecção e preserva o PCM entregue", () => {
  function tom(frequencia, duracaoMs) {
    const amostras = Math.round(TAXA * duracaoMs / 1000);
    const resultado = Buffer.alloc(amostras * 2);
    for (let i = 0; i < amostras; i += 1) {
      resultado.writeInt16LE(Math.round(1200 * Math.sin(2 * Math.PI * frequencia * i / TAXA)), i * 2);
    }
    return resultado;
  }
  const ajustes = { taxa: TAXA, limiarDbfs: -40, margemMs: 0 };
  const grave = Buffer.concat([tom(25, 1000), pcm(1000)]);
  assert.ok(alimentar(criarDetectorDeFala(ajustes), grave).some((evento) => evento.tipo === "trecho"));
  assert.deepEqual(alimentar(criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" }), grave), []);
  const audio = Buffer.concat([tom(1000, 1000), pcm(1000)]);
  const primeiro = alimentar(criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" }), audio, 1001);
  const segundo = alimentar(criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" }), audio, 3200);
  assert.deepEqual(primeiro, segundo);
  const trecho = primeiro.find((evento) => evento.tipo === "trecho");
  assert.ok(trecho);
  assert.deepEqual(Buffer.from(trecho.pcm), audio.subarray(0, trecho.pcm.length));
  const som = audio.subarray(0, TAXA * 2);
  let soma = 0;
  for (let i = 0; i < som.length; i += 2) soma += (som.readInt16LE(i) / 32768) ** 2;
  assert.ok(Math.abs(trecho.nivelDbfs - 10 * Math.log10(soma / TAXA)) < 0.001);
  const detector = criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" });
  const outro = criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" });
  const metade = 16000;
  const intercalado = [...detector.receber(audio.subarray(0, metade))];
  outro.receber(grave);
  intercalado.push(...detector.receber(audio.subarray(metade)));
  assert.deepEqual(intercalado, segundo);
  const silencioso = criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" });
  const excitado = criarDetectorDeFala({ ...ajustes, filtroDetector: "passa-altas" });
  const continuo = Buffer.alloc(TAXA * 20 / 1000 * 2);
  for (let i = 0; i < continuo.length; i += 2) continuo.writeInt16LE(20_000, i);
  assert.deepEqual(silencioso.receber(pcm(20)), []);
  excitado.receber(continuo);
  assert.deepEqual(silencioso.receber(pcm(20)), []);
  assert.throws(() => criarDetectorDeFala({ ...ajustes, filtroDetector: "invalido" }), /filtroDetector/);
});
