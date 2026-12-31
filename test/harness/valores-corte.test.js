import assert from "node:assert/strict";
import test from "node:test";
import { analisarPedidoProcessamento, conferirPlanoProcessamento } from "../../src/harness/valores-processamento.js";

const CANAIS = [
  { id: "c3", rotulo: "Violão", numero: 3 }, { id: "c5", rotulo: "Voz guia", numero: 5 }, { id: "c7", rotulo: "Baixo", numero: 7 },
  { id: "c9", rotulo: "Grave", numero: 9 }, { id: "c11", rotulo: "Voz", numero: 11 },
  { id: "c21", rotulo: "Computador", numero: 21 }, { id: "c22", rotulo: "Computador", numero: 22 },
];
const eq = (canal, valores) => ({ operacao_id: "eq_canal_mesa", parametros: { canal: `c${canal}`, ...valores } });
const G = (hz) => ({ "hpf-frequencia-hz": hz });
const A = (hz) => ({ "lpf-frequencia-hz": hz });
const incl = (filtro, db) => ({ [`${filtro}-inclinacao-db`]: db });
const mute = (canal) => ({ operacao_id: "definir_mute", parametros: { canal: `c${canal}`, destino: "aux-1", mute: true } });
const conferir = (frase, acoes) => conferirPlanoProcessamento({ analise: analisarPedidoProcessamento(frase), acoes, canais: CANAIS });

test("CORTE-GRAVES-AGUDOS: o plano igual ao corte dito passa", () => {
  for (const [frase, ...acoes] of [
    ["corta os graves do violão em 100 hertz.", eq(3, G(100))], ["Pode cortar os graves do violão em 100 hertz?", eq(3, G(100))],
    ["por favor, corta os graves do canal 3 abaixo dos 100 hertz", eq(3, G(100))],
    ["liga o corte de graves em 100 hertz no violão", eq(3, G(100))], ["ativa o passa-altas do violão em 100 hertz", eq(3, G(100))],
    ["coloca um filtro passa-alto em 100 hertz no violão", eq(3, G(100))], ["hi-cut em 8 mil hertz no violão", eq(3, A(8000))],
    ["passa-baixo em 8 kilohertz no violão", eq(3, A(8000))], ["no violão, coloca o passa-altas em 100 hertz", eq(3, G(100))],
    ["corta os graves do violão e da voz guia em 100 hertz", eq(3, G(100)), eq(5, G(100))],
    ["corta os graves do canal 3 em 100 hertz e os agudos do canal 5 em 8 quilohertz", eq(3, G(100)), eq(5, A(8000))],
    ["corta os graves em 100 hertz e os agudos em 8 quilohertz no violão", eq(3, { ...G(100), ...A(8000) })],
    ["passa-altas em 100 hertz no violão. Inclinação de 24 dB", eq(3, { ...G(100), ...incl("hpf", 24) })],
    ["passa-altas em 100 hertz no violão e silencia a voz guia", eq(3, G(100)), mute(5)],
    ["corta os graves do grave em 100 hertz", eq(9, G(100))], ["passa-altas em 100 hertz no canal 22", eq(22, G(100))],
    ["passa-altas em 100 hertz no canal 22 computador", eq(22, G(100))],
  ]) assert.equal(conferir(frase, acoes), true, frase);
});

test("CORTE-GRAVES-AGUDOS: negação, cancelamento, ressalva, descrição e sentido trocado não viram corte", () => {
  const graves = eq(3, G(100));
  for (const frase of [
    "para de cortar os graves do violão em 100 hertz", "sem cortar os graves do violão em 100 hertz",
    "deixa de cortar os graves do violão em 100 hertz", "pare de cortar os graves do violão em 100 hertz",
    "silencia a voz guia sem cortar os graves do violão em 100 hertz",
    "desliga esse corte de graves do violão em 100 hertz", "remove o filtro de corte de graves em 100 hertz do violão",
    "retira do violão o corte de graves em 100 hertz", "cancela o corte de graves do violão em 100 hertz",
    "desfaz o corte de graves do violão em 100 hertz", "zera o corte de graves do violão em 100 hertz",
    "desliga o filtro passa-altas em 100 hertz do violão",
    "corta os graves de todos menos o violão em 100 hertz", "corta os graves em 100 hertz menos no violão",
    "corta os graves em 100 hertz exceto no violão", "passa-altas em 100 hertz menos no violão",
    "corta os graves da voz guia em 100 hertz e deixa o violão como está",
    "corta os graves do violão de 100 hertz para cima", "corta os graves do violão para cima de 100 hertz",
    "corta os graves do violão acima de 100 hertz", "corta os graves do violão a partir de 100 hertz", "corta os graves do violão acima dos 100 hertz",
    "o corte de graves do violão está em 100 hertz", "o passa-altas do violão está em 100 hertz?", "passa-altas do violão em 100 hertz?",
    "se o violão embolar, corta os graves em 100 hertz", "o violão embolou, corta os graves em 100 hertz",
    "corta os graves do violão em 100 hertz e segura a voz", "corta os graves do violão em 100 a 120 hertz",
    "corta os graves do violão em 100 hertz. A voz guia", "corta os graves em 100 hertz",
  ]) assert.equal(conferir(frase, [graves]), false, frase);
  for (const frase of ["corta os agudos do violão até 8 quilohertz", "corta os agudos do violão de 8 quilohertz para baixo",
    "corta os agudos do violão para baixo de 8 quilohertz", "corta os agudos do violão em 8 quilo e meio", "passa-baixas em 8 kHz e meio no violão"]) {
    assert.equal(conferir(frase, [eq(3, A(8000))]), false, frase);
  }
  assert.equal(conferir("corta os graves para baixo de 100 hertz", [eq(7, G(100))]), false);
});

test("CORTE-GRAVES-AGUDOS: canal ou filtro trocado, faltando ou a mais é recusado", () => {
  const dois = "corta os graves do canal 3 em 100 hertz e os agudos do canal 5 em 8 quilohertz";
  for (const [frase, ...acoes] of [
    [dois, eq(3, A(8000)), eq(5, G(100))], [dois, eq(3, { ...G(100), ...A(8000) }), eq(5, A(8000))], [dois, eq(3, G(100))],
    ["corta os graves em 100 hertz no violão e a inclinação da voz guia em 24 dB", eq(3, { ...G(100), ...incl("hpf", 24) })],
    ["corta os graves do violão e da voz guia em 100 hertz", eq(3, G(100))],
    ["passa-altas em 100 hertz no violão e silencia a voz guia", eq(5, G(100)), mute(5)],
    ["passa-altas em 100 hertz e passa-baixas em 8 quilohertz no violão com 24 dB por oitava em ambos",
      eq(3, { ...G(100), ...A(8000), ...incl("lpf", 24) })],
    ["passa-altas em 100 hertz e passa-baixas em 8 quilohertz no violão. Inclinação de 24 dB", eq(3, { ...G(100), ...A(8000), ...incl("lpf", 24) })],
    ["passa-altas em 100 hertz no computador", eq(21, G(100))],
  ]) assert.equal(conferir(frase, acoes), false, `${frase} ${JSON.stringify(acoes)}`);
});

test("CORTE-GRAVES-AGUDOS: o canal do pedido seguinte não entra no corte, e pedido sem ação no plano é recusado", () => {
  const compressor = (canal) => ({ operacao_id: "compressor_canal_mesa", parametros: { canal: `c${canal}`, bypass: true } });
  for (const [frase, ...acoes] of [
    ["corta os graves do violão em 100 hertz e na voz guia, corta os agudos em 8 quilohertz",
      eq(3, { ...G(100), ...A(8000) }), eq(5, { ...G(100), ...A(8000) })],
    ["corta os graves do violão em 100 hertz, na voz guia, corta os agudos em 8 quilohertz", eq(3, { ...G(100), ...A(8000) }), eq(5, { ...G(100), ...A(8000) })],
    ["passa-altas no violão em 100 hertz e na voz guia, passa-baixas em 8 quilohertz", eq(3, { ...G(100), ...A(8000) }), eq(5, { ...G(100), ...A(8000) })],
    ["corta os graves do violão em 100 hertz e na voz guia, desliga o compressor", eq(3, G(100)), eq(5, G(100)), compressor(5)],
    ["passa-altas em 100 hertz no violão e na voz guia, desliga o compressor", eq(3, G(100)), eq(5, G(100)), compressor(5)],
    ["corta os graves do violão em 100 hertz e na voz guia, corta 3 dB em 400 hertz na banda 2",
      eq(3, G(100)), eq(5, { ...G(100), "banda2-ganho-db": -3, "banda2-frequencia-hz": 400 })],
    ["corta os graves do violão em 100 hertz e a voz guia, silencia", eq(3, G(100)), eq(5, G(100))],
    ["para o corte de graves em 100 hertz no violão", eq(3, G(100))], ["para com o corte de graves do violão em 100 hertz", eq(3, G(100))],
    ["para de passa-altas em 100 hertz no violão", eq(3, G(100))], ["para no violão o corte de graves em 100 hertz", eq(3, G(100))],
    ["aumenta o violão com passa-altas em 100 hertz", eq(3, G(100))], ["corta os graves do violão em 100 hertz e silencia", eq(3, G(100))],
    ["corta os graves do violão em 100 hertz e tira o mute", eq(3, G(100))], ["corta os graves do violão em 100 hertz e abaixa", eq(3, G(100))],
    ["corta os graves do violão em 100 hertz e liga a voz guia", eq(3, G(100))],
    ["corta os graves do violão em 100 hertz e da voz guia em 200 hertz", eq(3, G(200)), eq(5, G(100))],
    ["corta os graves do violão em 100 hertz e do baixo e da voz guia em 200 hertz", eq(3, G(100)), eq(7, G(100)), eq(5, G(200))],
    ["passa-baixas em 8,5 mil hertz no violão", eq(3, A(8.5))], ["passa-baixas em oito vírgula cinco mil hertz no violão", eq(3, A(8.5))],
    ["reforça 3 dB em dois quilo e meio na banda 3 do violão", eq(3, { "banda3-ganho-db": 3, "banda3-frequencia-hz": 2000 })],
    ["corta os graves do violão em 100 hertz e os agudos em 8 quilohertz e da voz guia em 200 hertz", eq(3, { ...G(100), ...A(8000) }), eq(5, A(200))],
  ]) assert.equal(conferir(frase, acoes), false, frase);
  for (const [frase, ...acoes] of [
    ["corta os graves do violão em 100 hertz. Na voz guia, corta os agudos em 8 quilohertz", eq(3, G(100)), eq(5, A(8000))],
    ["corta os graves do violão em 100 hertz e da voz guia também", eq(3, G(100)), eq(5, G(100))],
    ["corta os graves do violão em 100 hertz e da voz guia em 200 hertz", eq(3, G(100)), eq(5, G(200))],
    ["coloca o passa-altas do violão em 100 hertz e na voz guia em 200 hertz", eq(3, G(100)), eq(5, G(200))],
    ["corta os graves do violão em 100 hertz e do baixo e da voz guia em 200 hertz", eq(3, G(100)), eq(7, G(200)), eq(5, G(200))],
    ["coloca o violão com passa-altas em 100 hertz", eq(3, G(100))], ["muda o corte de graves do violão para 120 hertz", eq(3, G(120))],
    ["corta os graves do violão em 100 hertz e desliga o compressor", eq(3, G(100)), compressor(3)],
    ["passa-baixas em oito vírgula cinco mil hertz no violão", eq(3, A(8500))], ["corta os agudos do violão em oito quilo e meio", eq(3, A(8500))],
    ["reforça 3 dB em dois quilo e meio na banda 3 do violão", eq(3, { "banda3-ganho-db": 3, "banda3-frequencia-hz": 2500 })],
    ["passa-baixas em 8,5 mil hertz no violão", eq(3, A(8500))], ["corta os agudos do violão em 8 quilo e meio", eq(3, A(8500))],
  ]) assert.equal(conferir(frase, acoes), true, frase);
});
