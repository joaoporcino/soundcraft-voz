import assert from "node:assert/strict";
import test from "node:test";
import { analisarPedidoProcessamento, conferirPlanoProcessamento } from "../../src/harness/valores-processamento.js";
import { CANAIS } from "../fixtures/frases-conferencia.js";

const acao = (operacao) => (canal, valores) => ({ operacao_id: operacao, parametros: { canal: `c${canal}`, ...valores } });
const eq = acao("eq_canal_mesa");
const comp = acao("compressor_canal_mesa");
const gate = acao("gate_canal_mesa");
const nivel = (canal, variacao) => acao("ajustar_nivel")(canal, { destino: "aux-1", variacao });
const DESLIGADO = { bypass: true };
const limiar = (db) => ({ "limiar-db": db });
const conferir = (frase, acoes) => conferirPlanoProcessamento({ analise: analisarPedidoProcessamento(frase), acoes, canais: CANAIS });
const todos = (casos, esperado) => {
  for (const [frase, ...acoes] of casos) assert.equal(conferir(frase, acoes), esperado, `${frase} ${JSON.stringify(acoes)}`);
};

test("PROCESSAMENTO-NO-CANAL: cada ajuste passa só no canal do trecho que o pediu", () => {
  const cruzar = (frase, a, b, fa, fb) => [[[frase, fa(a), fb(b)]], [[frase, fa(b), fb(a)], [frase, fa(b), fb(b)], [frase, fa(a), fb(a)]]];
  for (const [certos, errados] of [
    cruzar("desliga o compressor do violão e corta os graves da voz guia em 100 hertz", 3, 5, (c) => comp(c, DESLIGADO), (c) => eq(c, { "hpf-frequencia-hz": 100 })),
    cruzar("abre o gate do violão com limiar de menos 40 dB e desliga o compressor da voz guia", 3, 5, (c) => gate(c, limiar(-40)), (c) => comp(c, DESLIGADO)),
    cruzar("no canal 3 desliga o gate e no canal 5 desliga o compressor", 3, 5, (c) => gate(c, DESLIGADO), (c) => comp(c, DESLIGADO)),
    cruzar("liga o equalizador da voz guia e desliga o compressor do violão", 5, 3, (c) => eq(c, { bypass: false }), (c) => comp(c, DESLIGADO)),
    cruzar("corta 3 dB em 400 hertz na banda 2 do violão e reforça 2 dB em 3 kHz na banda 3 da voz guia", 3, 5,
      (c) => eq(c, { "banda2-ganho-db": -3, "banda2-frequencia-hz": 400 }), (c) => eq(c, { "banda3-ganho-db": 2, "banda3-frequencia-hz": 3000 })),
  ]) {
    todos(certos, true);
    todos(errados, false);
  }
  todos([["aumenta a voz guia em 5 e desliga o compressor do violão", nivel(5, 5), comp(3, DESLIGADO)]], true);
  todos([["aumenta a voz guia em 5 e desliga o compressor do violão", nivel(5, 5), comp(5, DESLIGADO)]], false);
});

test("PROCESSAMENTO-NO-CANAL: lista de canais exige todos, e o mesmo campo repetido não esconde o que faltou", () => {
  todos([
    ["desliga o compressor do violão e da voz guia", comp(3, DESLIGADO), comp(5, DESLIGADO)],
    ["desliga o compressor dos canais 3 e 5", comp(3, DESLIGADO), comp(5, DESLIGADO)],
    ["desliga o gate no canal 3 e no canal 5", gate(3, DESLIGADO), gate(5, DESLIGADO)],
    ["limiar do gate do violão em menos 40 dB. Limiar do gate da voz guia em menos 40 dB", gate(3, limiar(-40)), gate(5, limiar(-40))],
  ], true);
  todos([
    ["desliga o compressor do violão e da voz guia", comp(3, DESLIGADO)],
    ["desliga o compressor do violão e da voz guia", comp(3, DESLIGADO), comp(3, DESLIGADO)],
    ["corta os graves do violão e da voz guia em 100 hertz", eq(3, { "hpf-frequencia-hz": 100 }), eq(3, { "hpf-frequencia-hz": 100 })],
    ["limiar do gate do violão em menos 40 dB. Limiar do gate da voz guia em menos 30 dB", gate(3, limiar(-30)), gate(5, limiar(-40))],
  ], false);
});

test("PROCESSAMENTO-NO-CANAL: quando a fala não diz de quem é o canal, nenhum plano passa", () => {
  for (const [frase, ...planos] of [
    ["desliga o gate do violão e na voz guia, desliga o compressor", [gate(3, DESLIGADO), comp(5, DESLIGADO)],
      [gate(3, DESLIGADO), gate(5, DESLIGADO), comp(5, DESLIGADO)]],
    ["desliga o gate no canal 3 e no canal 5, desliga o compressor", [gate(3, DESLIGADO), comp(5, DESLIGADO)],
      [gate(3, DESLIGADO), gate(5, DESLIGADO), comp(3, DESLIGADO), comp(5, DESLIGADO)]],
    ["limiar do gate do violão em menos 40 dB e da voz guia em menos 30 dB", [gate(3, limiar(-40)), gate(5, limiar(-30))],
      [gate(3, limiar(-30)), gate(5, limiar(-40))]],
  ]) for (const acoes of planos) todos([[frase, ...acoes]], false);
});

test("PROCESSAMENTO-NO-CANAL: canal dito que não está entre os concedidos, ou desconhecido, não cai no outro canal", () => {
  const canais = CANAIS.map((canal) => (canal.id === "c9" ? { ...canal, id: "sem-concessao:c9" } : canal));
  const passa = (frase, acoes) => conferirPlanoProcessamento({ analise: analisarPedidoProcessamento(frase), acoes, canais });
  for (const frase of ["desliga o compressor do bumbo e abre o gate do violão com limiar de menos 40 dB",
    "desliga o compressor da guitarra e abre o gate do violão com limiar de menos 40 dB"]) {
    assert.equal(passa(frase, [comp(3, DESLIGADO), gate(3, limiar(-40))]), false, frase);
  }
  assert.equal(passa("desliga o compressor do violão e do bumbo", [comp(3, DESLIGADO)]), false);
  assert.equal(passa("desliga o compressor do violão", [comp(3, DESLIGADO)]), true);
});
