import assert from "node:assert/strict";
import test from "node:test";
import { DBToFaderValue } from "soundcraft-ui-connection";
import { acao, FIM, operacao, preparar } from "../fixtures/voz-laco-cli.js";

// c1 é o violão (canal 1), c2 a voz guia (canal 3); d1 é o retorno da pessoa (AUX 10).
const quadros = (...pares) => pares.map((par) => `3:::SETD^${par}`);
const SEM_ID_LOCAL = /127\.0\.0\.1|mesa-1|canal-\d|aux-\d|controlesDitos|Operador/;
const BASE = { "settings.playMode": 0, "a.2.matrix": 1, "i.0.stereoIndex": -1, "a.9.stereoIndex": -1, "m.eq.linked": 1 };

async function pedir(c, frase, roteiro, opcoes) {
  const antes = (await c.escritas()).length;
  const dito = await c.falar(frase, roteiro, opcoes);
  return { ...dito, novos: (await c.escritas()).slice(antes) };
}

async function conferir(c, frase, roteiro, esperados) {
  const { codigo, resultado, novos, corpos } = await pedir(c, frase, roteiro);
  assert.deepEqual([codigo, resultado.estado], [0, "aplicado_simulado"], `${frase}: ${JSON.stringify(resultado)}`);
  assert.deepEqual(novos, esperados, frase);
  for (const corpo of corpos) assert.doesNotMatch(JSON.stringify(corpo), SEM_ID_LOCAL, frase);
  return corpos;
}

test("saídas, matriz e DigiTech por voz chegam à mesa com a ferramenta, o destino e o valor ditos", async (t) => {
  const c = await preparar(t, { sobrescritas: BASE });
  await conferir(c, "coloca o canal 3 no grupo B do automix",
    [...acao("automix_canal_mesa", { canal: "c2", "grupo-automix": "k1" }), ...FIM],
    quadros("i.2.amixgroup^1"));
  await conferir(c, "liga o dim", [...acao("dim_mesa", { ligado: "k1" }), ...FIM], quadros("m.dim^1"));
  const eq = await conferir(c, "sobe 1 kHz do gráfico do meu retorno para mais 3 dB",
    [...acao("eq_grafico_mesa", { destino: "d1", "banda18-ganho-db": "k1" }), ...FIM],
    quadros(`a.9.eq.peak.17^${18 / 30}`));
  assert.deepEqual(Object.keys(eq[1].questions), ["destino", "banda18-ganho-db"]);
  const matriz = await conferir(c, "manda o principal na matriz do aux 3 em menos 6 dB",
    [...acao("envio_matriz_mesa", { saida: "m3", fonte: "f1", "nivel-db": "k1" }), ...FIM],
    quadros(`m.mtx.2.value^${DBToFaderValue(-6)}`));
  assert.deepEqual(Object.keys(matriz[1].questions), ["saida", "fonte", "nivel-db"]);
  assert.deepEqual(matriz[2].state.plano[0].parametros, { saida: "m3", fonte: "f1", "nivel-db": -6 });
  await conferir(c, "liga o digitech do canal 1",
    [...acao("digitech_canal_mesa", { canal: "c1", ligado: "k1" }), ...FIM], quadros("i.0.digitech.enabled^1"));
  await conferir(c, "inclui o canal 3 na gravação multipista",
    [...acao("selecao_multipista_mesa", { canal: "c2", selecionado: "k1" }), ...FIM], quadros("i.2.mtkrec^1"));
  await conferir(c, "coloca o player em modo automático",
    [...acao("modo_player_mesa", { modo: "k1" }), ...FIM], quadros("settings.playMode^3"));
});

test("o nome dito é gravado como foi falado e não volta ao provedor como valor", async (t) => {
  const c = await preparar(t, { sobrescritas: BASE });
  const corpos = await conferir(c, "muda o nome do canal 3 para Violão do Zé",
    [...acao("nome_canal_mesa", { canal: "c2", nome: "k1" }), ...FIM], ["3:::SETS^i.2.name^VIOLÃO DO ZÉ"]);
  for (const corpo of corpos) {
    // O nome só aparece no próprio texto do pedido.
    const { pedido, ...estado } = corpo.state;
    assert.equal(pedido, "muda o nome do canal 3 para Violão do Zé");
    assert.doesNotMatch(JSON.stringify([estado, corpo.questions]), /viol[ãa]o do z/i);
  }
});

test("forma recusada, plano diferente do dito e pessoa sem concessão não escrevem nas saídas", async (t) => {
  const c = await preparar(t, { sobrescritas: BASE });
  const dim = acao("dim_mesa", { ligado: "k1" });
  for (const [frase, roteiro] of [
    ["não liga o dim", [...dim, ...FIM]],
    ["sobe 1 kHz do gráfico do meu retorno em 3 dB",
      [operacao("eq_grafico_mesa"), ...FIM]],
    ["liga o dim", [...acao("automix_mesa", { "grupo-a-ligado": "indefinido" }), ...FIM]],
    ["manda o principal na matriz do aux 3 em menos 6 dB",
      [...acao("envio_matriz_mesa", { saida: "m4", fonte: "f1", "nivel-db": "k1" }), ...FIM]],
    ["muda o nome do canal 3 para Viola e liga o dim", [...dim, ...FIM]],
  ]) {
    const { resultado, novos } = await pedir(c, frase, roteiro);
    assert.notEqual(resultado.estado, "aplicado_simulado", frase);
    assert.deepEqual(novos, [], frase);
  }
  for (const [frase, roteiro] of [["liga o dim", [...dim, ...FIM]],
    ["manda o principal na matriz do aux 3 em menos 6 dB", [operacao("duvida")]]]) {
    const { resultado, novos, corpos } = await pedir(c, frase, roteiro, { pessoa: "musico" });
    assert.notEqual(resultado.estado, "aplicado_simulado", frase);
    assert.deepEqual(novos, [], frase);
    assert.doesNotMatch(JSON.stringify(corpos[0]), /dim_mesa|matriz_mesa|eq_grafico|permitidosNaSaida/);
  }
});
