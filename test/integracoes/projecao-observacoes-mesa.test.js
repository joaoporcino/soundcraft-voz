import test from "node:test";
import assert from "node:assert/strict";
import { criarProjecaoObservacoesMesa } from "../../src/integracoes/projecao-observacoes-mesa.js";

const ALVO = { mesa: "mesa-A", canal: "canal-17" };

test("inicia campos desconhecidos e registra apenas mute/fader recebidos", () => {
  const projecao = criarProjecaoObservacoesMesa();
  assert.equal(projecao.receberMute({ geracao: null, alvo: ALVO, valor: true, recebidoEm: 999 }), false);
  assert.equal(projecao.receberFader({ geracao: null, alvo: ALVO, valor: 0, unidade: "dB", recebidoEm: 999 }), false);
  assert.equal(projecao.desconectar(null), false);
  projecao.abrirGeracao("g1");
  assert.deepEqual(projecao.consultar(ALVO, "mute"), { alvo: ALVO, campo: "mute", situacao: "desconhecido" });
  assert.deepEqual(projecao.consultar(ALVO, "fader"), { alvo: ALVO, campo: "fader", situacao: "desconhecido" });

  assert.equal(projecao.receberMute({ geracao: "g1", alvo: ALVO, valor: true, recebidoEm: 1000 }), true);
  assert.equal(projecao.receberFader({ geracao: "g1", alvo: ALVO, valor: -12.5, unidade: "dB", recebidoEm: 1010 }), true);
  assert.deepEqual(projecao.consultar(ALVO, "mute"), {
    alvo: ALVO, campo: "mute", situacao: "observado", valor: true, geracao: "g1", recebidoEm: 1000,
  });
  assert.deepEqual(projecao.consultar(ALVO, "fader"), {
    alvo: ALVO, campo: "fader", situacao: "observado", valor: -12.5, unidade: "dB", geracao: "g1", recebidoEm: 1010,
  });
});

test("rejeita callbacks inválidos sem alterar observação anterior", () => {
  const projecao = criarProjecaoObservacoesMesa();
  projecao.abrirGeracao("g1");
  projecao.receberMute({ geracao: "g1", alvo: ALVO, valor: false, recebidoEm: 10 });
  const antes = projecao.consultar(ALVO, "mute");

  for (const entrada of [
    { geracao: "g1", alvo: ALVO, valor: "true", recebidoEm: 11 },
    { geracao: "g1", alvo: { ...ALVO, extra: true }, valor: true, recebidoEm: 11 },
    { geracao: "g1", alvo: { mesa: " ", canal: "canal-17" }, valor: true, recebidoEm: 11 },
    { geracao: "g1", alvo: ALVO, valor: true, recebidoEm: NaN },
    { geracao: "g1", alvo: ALVO, valor: true, recebidoEm: -1 },
  ]) assert.equal(projecao.receberMute(entrada), false);

  for (const entrada of [
    { geracao: "g1", alvo: ALVO, valor: NaN, unidade: "dB", recebidoEm: 12 },
    { geracao: "g1", alvo: ALVO, valor: Infinity, unidade: "dB", recebidoEm: 12 },
    { geracao: "g1", alvo: ALVO, valor: 0, unidade: " ", recebidoEm: 12 },
    { geracao: "g1", alvo: ALVO, valor: 0, recebidoEm: 12 },
    { geracao: "g1", alvo: ALVO, valor: 0, unidade: "dB", recebidoEm: Infinity },
  ]) assert.equal(projecao.receberFader(entrada), false);

  assert.deepEqual(projecao.consultar(ALVO, "mute"), antes);
  assert.equal(projecao.consultar(ALVO, "fader").situacao, "desconhecido");
});

test("desconexão torna valores desatualizados e rejeita callbacks da geração encerrada", () => {
  const projecao = criarProjecaoObservacoesMesa();
  projecao.abrirGeracao("g1");
  projecao.receberMute({ geracao: "g1", alvo: ALVO, valor: true, recebidoEm: 20 });
  assert.equal(projecao.desconectar("outra-geracao"), false);
  assert.equal(projecao.desconectar("g1"), true);
  assert.equal(projecao.desconectar("g1"), false);
  assert.equal(projecao.desconectar(null), false);
  assert.deepEqual(projecao.consultar(ALVO, "mute"), {
    alvo: ALVO, campo: "mute", situacao: "desatualizado", valor: true, geracao: "g1", recebidoEm: 20,
  });
  assert.equal(projecao.receberMute({ geracao: "g1", alvo: ALVO, valor: false, recebidoEm: 21 }), false);
});

test("nova geração não herda atualidade e callback tardio anterior não sobrescreve", () => {
  const projecao = criarProjecaoObservacoesMesa();
  projecao.abrirGeracao("g1");
  projecao.receberFader({ geracao: "g1", alvo: ALVO, valor: -3, unidade: "dB", recebidoEm: 30 });
  projecao.abrirGeracao("g2");
  assert.deepEqual(projecao.consultar(ALVO, "fader"), {
    alvo: ALVO, campo: "fader", situacao: "desatualizado", valor: -3, unidade: "dB", geracao: "g1", recebidoEm: 30,
  });
  assert.equal(projecao.consultar(ALVO, "mute").situacao, "desconhecido");
  assert.equal(projecao.receberFader({ geracao: "g1", alvo: ALVO, valor: -6, unidade: "dB", recebidoEm: 31 }), false);
  assert.deepEqual(projecao.consultar(ALVO, "fader").valor, -3);
  assert.equal(projecao.receberFader({ geracao: "g2", alvo: ALVO, valor: -9, unidade: "dB", recebidoEm: 32 }), true);
  assert.equal(projecao.consultar(ALVO, "fader").valor, -9);
});

test("gerações vazias ou repetidas são rejeitadas durante a vida da instância", () => {
  const projecao = criarProjecaoObservacoesMesa();
  assert.throws(() => projecao.abrirGeracao(" "), /geracao_invalida/);
  projecao.abrirGeracao("g1");
  projecao.desconectar("g1");
  assert.throws(() => projecao.abrirGeracao("g1"), /geracao_reutilizada/);
  projecao.abrirGeracao("g2");
  assert.throws(() => projecao.abrirGeracao("g2"), /geracao_reutilizada/);
});

test("consultas são cópias e a projeção não expõe operações de escrita", () => {
  const projecao = criarProjecaoObservacoesMesa();
  projecao.abrirGeracao("g1");
  const alvoMutavel = { ...ALVO };
  projecao.receberMute({ geracao: "g1", alvo: alvoMutavel, valor: true, recebidoEm: 40 });
  alvoMutavel.mesa = "mutada-pelo-caller";
  const consulta = projecao.consultar(ALVO, "mute");
  consulta.alvo.mesa = "mutada-pelo-consumidor";
  consulta.valor = false;
  assert.deepEqual(projecao.consultar(ALVO, "mute"), {
    alvo: ALVO, campo: "mute", situacao: "observado", valor: true, geracao: "g1", recebidoEm: 40,
  });
  assert.equal("enviar" in projecao, false);
  assert.equal("escrever" in projecao, false);
});

test("novos alvos e campos sem eventos continuam desconhecidos", () => {
  const projecao = criarProjecaoObservacoesMesa();
  projecao.abrirGeracao("g1");
  projecao.receberMute({ geracao: "g1", alvo: ALVO, valor: true, recebidoEm: 50 });
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-18" }, "mute").situacao, "desconhecido");
  assert.equal(projecao.consultar(ALVO, "fader").situacao, "desconhecido");
});

test('getters não são executados nem alteram observações', () => {
  const projecao = criarProjecaoObservacoesMesa();
  projecao.abrirGeracao('g1');
  let leituras = 0;
  const alvo = { mesa: 'mesa-A', get canal() { leituras++; return 'canal-17'; } };
  assert.equal(projecao.receberMute({ geracao: 'g1', alvo, valor: true, recebidoEm: 1 }), false);
  assert.equal(leituras, 0);
  assert.equal(projecao.consultar(ALVO, 'mute').situacao, 'desconhecido');
});

test("projeção com gerações sequenciais recusa identificadores antigos sem perder atualidade", () => {
  const projecao = criarProjecaoObservacoesMesa("sessao:");
  const alvo = { mesa: "fixture", canal: "canal-1" };
  projecao.abrirGeracao("sessao:1");
  projecao.desconectar("sessao:1");
  projecao.abrirGeracao("sessao:3");
  assert.equal(projecao.receberMute({ alvo, geracao: "sessao:3", valor: true, recebidoEm: 0 }), true);
  for (const antiga of ["sessao:1", "sessao:2", "sessao:3", "sessao:03", "outra:4"]) {
    assert.throws(() => projecao.abrirGeracao(antiga), /geracao_reutilizada/);
  }
  assert.equal(projecao.receberMute({ alvo, geracao: "sessao:1", valor: false, recebidoEm: 1 }), false);
  assert.equal(projecao.consultar(alvo, "mute").valor, true);
});
