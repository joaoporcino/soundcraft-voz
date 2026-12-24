import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { DBToFaderValue } from "soundcraft-ui-connection";
import { acao, FIM, operacao, preparar } from "../fixtures/voz-laco-cli.js";

// c1 é o violão (canal 1), c2 a voz guia (canal 3); d1 é o retorno da pessoa (AUX 10).
const quadros = (...pares) => pares.map((par) => `3:::SETD^${par}`);
const BASE = { mgmask: 0 };
const SOLO = acao("solo_canal_mesa", { canal: "c2", solo: "k1" });

/** Diz a frase, confere o desfecho e devolve somente os quadros novos. */
async function pedir(c, frase, roteiro, opcoes) {
  const antes = (await c.escritas()).length;
  const dito = await c.falar(frase, roteiro, opcoes);
  return { ...dito, novos: (await c.escritas()).slice(antes) };
}

async function conferir(c, frase, roteiro, esperados) {
  const { codigo, resultado, novos, corpos } = await pedir(c, frase, roteiro);
  assert.deepEqual([codigo, resultado.estado], [0, "aplicado_simulado"], `${frase}: ${JSON.stringify(resultado)}`);
  assert.deepEqual(novos, quadros(...esperados), frase);
  return corpos;
}

test("controles por voz chegam à mesa com a ferramenta, o destino e o valor ditos", async (t) => {
  const c = await preparar(t, { sobrescritas: { ...BASE, "i.4.src": "hw.2" } });
  const ganho = await conferir(c, "coloca o ganho do canal 3 em 20 dB",
    [...acao("ganho_canal_mesa", { canal: "c2", "ganho-db": "k1" }), ...FIM], [`hw.2.gain^${26 / 63}`]);
  assert.deepEqual(Object.keys(ganho[1].questions), ["canal", "ganho-db"]);
  assert.deepEqual(Object.keys(ganho[1].questions["ganho-db"].criteria), ["k1", "nao_informado", "indefinido"]);
  assert.doesNotMatch(JSON.stringify(ganho), /127\.0\.0\.1|mesa-1|canal-\d|aux-\d|controlesDitos|Operador/);

  await conferir(c, "joga o pan do violão 30 para a esquerda",
    [...acao("pan_canal_mesa", { canal: "c1", posicao: "k1" }), ...FIM], ["i.0.pan^0.35"]);
  await conferir(c, "liga o phantom do canal 3",
    [...acao("phantom_canal_mesa", { canal: "c2", ligado: "k1" }), ...FIM], ["hw.2.phantom^1"]);
  await conferir(c, "tira o phantom do canal 3",
    [...acao("phantom_canal_mesa", { canal: "c2", ligado: "k1" }), ...FIM], ["hw.2.phantom^0"]);
  // O desfazer por voz nunca religa o phantom que acabou de ser desligado.
  const desfeito = await pedir(c, "desfaz", [operacao("desfazer_ajuste"), ...FIM]);
  assert.deepEqual([desfeito.resultado.estado, desfeito.novos], ["sem_ajuste_para_desfazer", []]);
  await conferir(c, "liga o solo do canal 3", [...SOLO, ...FIM], ["i.2.solo^1"]);
  await conferir(c, "desliga o solo do canal 3", [...SOLO, ...FIM], ["i.2.solo^0"]);
  await conferir(c, "manda o canal 3 no efeito um em menos 6 dB",
    [...acao("nivel_envio_fx_mesa", { canal: "c2", efeito: "fx-1", "nivel-db": "k1" }), ...FIM],
    [`i.2.fx.0.value^${DBToFaderValue(-6)}`]);
  await conferir(c, "liga o grupo de mute 2",
    [...acao("grupo_mute_mesa", { grupo: "2", mute: "k1" }), ...FIM], ["mgmask^2"]);
  await conferir(c, "desliga o grupo de mute 2",
    [...acao("grupo_mute_mesa", { grupo: "2", mute: "k1" }), ...FIM], ["mgmask^0"]);
  await conferir(c, "coloca o envio do canal 3 no meu retorno em pós-fader",
    [...acao("prepos_envio_mesa", { canal: "c2", saida: "d1", pos: "k1" }), ...FIM], ["i.2.aux.9.post^1"]);
});

test("duas ações do mesmo pedido escrevem na ordem dita", async (t) => {
  const c = await preparar(t);
  await conferir(c, "liga o solo do canal 3 e coloca o pan do violão 30 para a esquerda", [
    ...SOLO, ...acao("pan_canal_mesa", { canal: "c1", posicao: "k2" }), ...FIM,
  ], ["i.2.solo^1", "i.0.pan^0.35"]);
});

test("frase de sentido duvidoso ou plano diferente do dito não escreve", async (t) => {
  const c = await preparar(t, { sobrescritas: BASE });
  const phantom = acao("phantom_canal_mesa", { canal: "c2", ligado: "k1" });
  for (const [frase, roteiro] of [
    ["não liga o phantom do canal 3", [...phantom, ...FIM]],
    ["não deixa o solo do canal 3 ligado", [...SOLO, ...FIM]],
    ["phantom do canal 3", [...phantom, ...FIM]],
    ["liga o phantom do canal 3 e coloca o pan do violão no centro",
      [...phantom, ...acao("pan_canal_mesa", { canal: "c1", posicao: "k2" }), ...FIM]],
    // O provedor troca o canal, a ação ou o grupo.
    ["liga o solo do canal 3", [...acao("solo_canal_mesa", { canal: "c1", solo: "k1" }), ...FIM]],
    ["tira o phantom do canal 3", [...acao("phantom_canal_mesa", { canal: "c1", ligado: "k1" }), ...FIM]],
    ["liga o grupo de mute 2", [...acao("grupo_mute_mesa", { grupo: "todos", mute: "k1" }), ...FIM]],
    ["muta todos", [...acao("grupo_mute_mesa", { grupo: "todos", mute: "indefinido" }), ...FIM]],
    ["liga o solo do canal 3", [...SOLO, ...acao("definir_mute", { destino: "d1", canal: "c2", estado: "silenciar" }), ...FIM]],
  ]) {
    const { resultado, novos } = await pedir(c, frase, roteiro);
    assert.notEqual(resultado.estado, "aplicado_simulado", frase);
    assert.deepEqual(novos, [], frase);
  }
});

test("músico não recebe os controles e a resposta forçada do provedor não escreve", async (t) => {
  const c = await preparar(t, { sobrescritas: BASE });
  for (const roteiro of [[operacao("duvida")], [...SOLO, ...FIM]]) {
    const { resultado, novos, corpos } = await pedir(c, "liga o solo do canal 3", roteiro, { pessoa: "musico" });
    assert.notEqual(resultado.estado, "aplicado_simulado");
    assert.deepEqual(novos, []);
    assert.doesNotMatch(Object.keys(corpos[0].questions.operacao.criteria).join(),
      /phantom|solo|pan_|ganho|fx|grupo|delay|inversao|bpm|prepos/);
  }
});

test("permissão retirada entre a interpretação e o efeito não escreve", async (t) => {
  const c = await preparar(t, { papelOperador: "tecnico" });
  const revogar = () => {
    c.banco.acesso.revogar({ papel: "tecnico", permissao: "solo_canal_mesa", contexto: "ev-voz",
      escopo: { mesa: c.mesa, canal: "canal-3" } });
    return FIM[0];
  };
  const { codigo, resultado, novos } = await pedir(c, "liga o solo do canal 3", [...SOLO, revogar]);
  assert.equal(codigo, 1);
  assert.equal(resultado.estado, "contexto_obsoleto", JSON.stringify(resultado));
  assert.deepEqual(novos, []);
});

test("confirmação perdida vira resultado desconhecido, sem reenvio nem a ação seguinte", async (t) => {
  const c = await preparar(t, { simulacao: { semRepasse: true } });
  const { codigo, resultado } = await c.falar("liga o solo do canal 3 e coloca o pan do violão no centro", [
    ...SOLO, ...acao("pan_canal_mesa", { canal: "c1", posicao: "k2" }), ...FIM,
  ]);
  assert.deepEqual([codigo, resultado.estado], [1, "resultado_desconhecido"], JSON.stringify(resultado));
  assert.equal(resultado.acoes.length, 1);
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), quadros("i.2.solo^1"));
});
