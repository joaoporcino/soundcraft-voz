import test from "node:test";
import assert from "node:assert/strict";
import { analisarPedidoProcessamento, conferirPlanoProcessamento } from "../../src/harness/valores-processamento.js";

const ditos = (frase) => analisarPedidoProcessamento(frase).ditos.map(({ campo, valor }) => [campo, valor]);

test("os valores ditos viram campo e número, por algarismo ou por extenso", () => {
  for (const [frase, esperado] of [
    ["abre o gate do canal 3 com limiar de menos 40 dB", [["limiar-db", -40]]],
    ["limiar do gate no canal 3 para menos quarenta decibéis", [["limiar-db", -40]]],
    ["abaixa o limiar do gate do canal 3 para -42 dB", [["limiar-db", -42]]],
    ["desliga o compressor do violão", [["bypass", true]]],
    ["tira o bypass do equalizador do canal 3", [["bypass", false]]],
    ["no canal 5, corta 3 dB em 400 hertz na banda 2", [["banda2-ganho-db", -3], ["banda2-frequencia-hz", 400]]],
    ["reforça 2,5 dB em 2 kHz na terceira banda do violão com Q 1,5",
      [["banda3-ganho-db", 2.5], ["banda3-frequencia-hz", 2000], ["banda3-q", 1.5]]],
    ["no gate do canal três, ataque de 10 ms e retenção de cento e vinte milissegundos",
      [["ataque-ms", 10], ["retencao-ms", 120]]],
    ["-40 dB de limiar e 3 dB de ganho no compressor do canal 3", [["limiar-db", -40], ["ganho-db", 3]]],
    ["compressor do violão com razão 4 para 1 e joelho suave", [["razao", 4], ["joelho-suave", true]]],
    ["ataque de um segundo no compressor do canal 3", [["ataque-ms", 1000]]],
    ["passa-altas em 100 hertz no canal 3 com 24 dB por oitava",
      [["hpf-frequencia-hz", 100], ["hpf-inclinacao-db", 24]]],
  ]) {
    assert.deepEqual(ditos(frase), esperado, frase);
    assert.equal(analisarPedidoProcessamento(frase).incerto, false, frase);
  }
});

test("vago, negado, relativo ou sem campo único é incerto", () => {
  for (const frase of [
    "tira um pouco de grave", "não desliga o compressor do violão", "aumenta o limiar do gate em 3 dB",
    "gate do canal 3 em -40 dB", "compressor do canal 3 em -20 dB", "corta 3 dB no equalizador",
    "corta em 400 hertz na banda 2", "ataque do gate em 10",
  ]) {
    const analise = analisarPedidoProcessamento(frase);
    assert.ok(analise.incerto || analise.ditos.length === 0, frase);
  }
});

const chaves = (frase) => {
  const { ditos: achados, incerto } = analisarPedidoProcessamento(frase);
  return { incerto, ditos: achados.map(({ campo, valor, processamentos }) => [campo, valor, processamentos[0]]) };
};

test("tirar, desligar ou negar o bypass nunca vira bypass ligado", () => {
  for (const [frase, processamento] of [
    ["desliga o bypass do gate no canal 3", "gate"], ["desativa o bypass do compressor do canal 3", "compressor"],
    ["sem bypass no gate do canal 3", "gate"], ["tira o bypass do gate do canal 3", "gate"],
    ["remove o bypass do equalizador", "eq"], ["sai do bypass no gate", "gate"],
    ["tira o gate do canal 3 do bypass", "gate"], ["no gate do canal 3, tira o bypass", "gate"],
    ["retirar o bypass do compressor", "compressor"],
  ]) assert.deepEqual(chaves(frase), { incerto: false, ditos: [["bypass", false, processamento]] }, frase);
  assert.deepEqual(chaves("desligar o bypass do de-esser"), { incerto: false, ditos: [["ativo", true, "deesser"]] });
});

test("pôr em bypass ou desligado desliga o processamento, e ligado o liga", () => {
  for (const [frase, ditos] of [
    ["coloca o gate do canal 3 em bypass", [["bypass", true, "gate"]]],
    ["no canal 3 coloca o compressor em bypass", [["bypass", true, "compressor"]]],
    ["gate do canal 3 desligado", [["bypass", true, "gate"]]],
    ["bypass no compressor do violão", [["bypass", true, "compressor"]]],
    ["liga o bypass do gate", [["bypass", true, "gate"]]],
    ["ativa o bypass do gate e do compressor", [["bypass", true, "gate"], ["bypass", true, "compressor"]]],
    ["deixa o gate do violão ligado", [["bypass", false, "gate"]]],
    ["coloca o de-esser em bypass", [["ativo", false, "deesser"]]],
    ["o de-esser da voz guia desligado", [["ativo", false, "deesser"]]],
  ]) assert.deepEqual(chaves(frase), { incerto: false, ditos }, frase);
});

test("forma de chave ou de joelho não reconhecida é incerta", () => {
  for (const frase of [
    "cancela o bypass do gate", "o gate do canal 3 está desligado", "volta o gate do bypass", "bypass",
    "não quero bypass no gate", "para de desligar o gate", "sem ligar o gate", "tira o bypass do passa-altas",
    "desliga o passa-altas", "gate do canal 3 desligado com limiar -40 dB", "tira o joelho duro",
    "cancela o joelho suave", "joelho suave desligado no compressor", "tira o limiar e o joelho suave",
  ]) assert.equal(analisarPedidoProcessamento(frase).incerto, true, frase);
});

test("o joelho suave tirado é falso e o afirmado é verdadeiro", () => {
  for (const [frase, valor] of [
    ["joelho suave no compressor do violão", true], ["compressor do violão com razão 4 para 1 e joelho suave", true],
    ["joelho duro no compressor", false], ["desligar o joelho suave do compressor", false],
    ["tira o joelho suave do compressor", false], ["compressor sem joelho suave", false],
  ]) {
    const { incerto, ditos } = chaves(frase);
    assert.deepEqual([incerto, ditos.filter(([campo]) => campo === "joelho-suave")],
      [false, [["joelho-suave", valor, "compressor"]]], frase);
  }
});

const CANAIS = [{ id: "c1", rotulo: "violão", numero: 3 }, { id: "c2", rotulo: "violão 2", numero: 4 }];
const conferir = (frase, acoes) =>
  conferirPlanoProcessamento({ analise: analisarPedidoProcessamento(frase), acoes, canais: CANAIS });
const gate = (parametros) => ({ operacao_id: "gate_canal_mesa", parametros });
const nivel = (parametros) => ({ operacao_id: "ajustar_nivel", parametros });

test("a conferência exige processamento, canal e valores ditos, sem tocar em plano só de nível", () => {
  const limiar = gate({ canal: "c2", "limiar-db": -40 });
  assert.equal(conferir("limiar do gate do violão 2 em menos 40 dB", [limiar]), true);
  assert.equal(conferir("limiar do gate do violão 2 em menos 40 dB", [gate({ canal: "c1", "limiar-db": -40 })]), false);
  assert.equal(conferir("limiar do gate do violão em menos 40 dB", [limiar]), false);
  assert.equal(conferir("limiar do gate do violão 2 em menos 40 dB", [gate({ canal: "c2", "limiar-db": -30 })]), false);
  assert.equal(conferir("limiar do gate do violão 2 em menos 40 dB e 7", [limiar]), false);
  assert.equal(conferir("limiar do gate do violão 2 em menos 40 dB", [nivel({ canal: "c2", variacao: -40 })]), false);
  assert.equal(conferir("aumenta cinco no violão", [nivel({ canal: "c1", variacao: 5 })]), true);
  assert.equal(conferir("tira um pouco de grave do violão", [nivel({ canal: "c1", variacao: -5 })]), false);
  assert.equal(conferir("desfaz", [{ operacao_id: "desfazer_ajuste", parametros: {} }]), true);
});

test("CORTE-GRAVES-AGUDOS: os nomes do filtro e o corte dito com a frequência viram o campo certo", () => {
  const graves = (hz) => ["hpf-frequencia-hz", hz];
  const agudos = (hz) => ["lpf-frequencia-hz", hz];
  for (const [frase, ...esperado] of [
    ["corta os graves do canal 3 em 100 hertz", graves(100)],
    ["corta os graves abaixo de cem hertz no violão", graves(100)],
    ["aumenta o corte de graves do canal 3 para 120 hertz", graves(120)],
    ["corta os agudos do canal 3 acima de 8 quilohertz", agudos(8000)],
    ["corte de agudos do canal 3 em 8k com 24 dB por oitava", agudos(8000), ["lpf-inclinacao-db", 24]],
    ["passa baixa em 10 khz no canal 3", agudos(10000)], ["high cut em 10 khz no canal 3", agudos(10000)],
    ["LPF em 22050 hertz no canal 3", agudos(22050)],
    ["passa-baixas em 8 quilohertz no canal 3. Inclinação de 24 dB", agudos(8000), ["lpf-inclinacao-db", 24]],
    ["corta os graves em 100 hertz e os agudos em 8 quilohertz no canal 3", graves(100), agudos(8000)],
    ["passa-altas em 100 hertz com 24 dB por oitava e passa-baixas em 8 quilohertz com 12 dB por oitava no canal 3",
      graves(100), ["hpf-inclinacao-db", 24], agudos(8000), ["lpf-inclinacao-db", 12]],
    ["corta 3 dB em 400 hertz na banda 2 e passa-baixas em 8 quilohertz no canal 3",
      ["banda2-ganho-db", -3], ["banda2-frequencia-hz", 400], agudos(8000)],
  ]) {
    assert.deepEqual(ditos(frase), esperado, frase);
    assert.equal(analisarPedidoProcessamento(frase).incerto, false, frase);
  }
});

test("CORTE-GRAVES-AGUDOS: corte sem frequência, com decibéis, contraditório ou negado é incerto", () => {
  for (const frase of [
    "corta os graves do canal 3", "corta os agudos", "corta 3 dB dos graves em 100 hertz", "corta os graves em 3 dB no canal 3",
    "corta os graves em 100 hertz com 12 dB", "corta os agudos abaixo de 8 quilohertz",
    "corta os graves e os agudos em 100 hertz", "passa-altas e passa-baixas em 100 hertz", "high cut e low cut em 100 hertz",
    "24 dB por oitava no equalizador do canal 3", "desliga o corte de graves", "desliga o passa-baixas",
    "não corta os graves em 100 hertz", "corta os graves em 100 hertz na banda 1", "corta um pouco os graves em 100 hertz",
    "sobe o corte de agudos do canal 3 em 500 hertz",
  ]) assert.equal(analisarPedidoProcessamento(frase).incerto, true, frase);
});

test("CORTE-GRAVES-AGUDOS: o plano com o outro filtro, outra frequência ou timbre a mais é recusado", () => {
  const eq = (parametros) => [{ operacao_id: "eq_canal_mesa", parametros: { canal: "c1", ...parametros } }];
  const frase = "corta os agudos do canal 3 em 8 quilohertz";
  assert.equal(conferir(frase, eq({ "lpf-frequencia-hz": 8000 })), true);
  for (const errado of [{ "hpf-frequencia-hz": 8000 }, { "lpf-frequencia-hz": 800 }, {}, { "lpf-frequencia-hz": 8000, "lpf-inclinacao-db": 24 }]) {
    assert.equal(conferir(frase, eq(errado)), false, JSON.stringify(errado));
  }
  assert.equal(conferir(frase, [nivel({ canal: "c1", variacao: -5 })]), false);
  assert.equal(conferir(`${frase} e capricha nos graves`, eq({ "lpf-frequencia-hz": 8000 })), false);
});
