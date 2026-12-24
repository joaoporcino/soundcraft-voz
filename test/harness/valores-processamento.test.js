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
