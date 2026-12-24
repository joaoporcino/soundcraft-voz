import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoVozMesa } from "../../src/composicao/voz-mesa.js";
import { acao, FIM, LIMITES, operacao, preparar } from "../fixtures/voz-laco-cli.js";

const LISTAS = { shows: {
  Domingo: { snapshots: ["Louvor", "Abertura"], cues: ["Um"] },
  Ensaio: { snapshots: ["Louvor"], cues: [] },
} };
const PARADOS = {
  "var.currentShow": "Ensaio", "var.currentSnapshot": "", "var.currentCue": "", "var.mtk.soundcheck": 0, "var.recBusy": 0, "var.mtk.currentState": 0,
  "var.currentState": 0, "a.2.matrix": 0, "i.0.stereoIndex": -1, "a.9.stereoIndex": -1, "m.eq.linked": 1,
};
const preparado = (t, opcoes) => preparar(t, { sobrescritas: PARADOS, simulacao: { listas: LISTAS }, ...opcoes });
const PEDIDOS = [
  ["carrega o snapshot abertura", "carregar_snapshot_mesa", { show: "k1", snapshot: "k2" },
    "3:::LOADSNAPSHOT^Domingo^Abertura"],
  ["carrega o snapshot louvor do show ensaio", "carregar_snapshot_mesa", { show: "k1", snapshot: "k2" },
    "3:::LOADSNAPSHOT^Ensaio^Louvor"],
  ["carrega o cue um", "carregar_cue_mesa", { show: "k1", cue: "k2" }, "3:::LOADCUE^Domingo^Um"],
  ["liga o soundcheck", "soundcheck_mesa", { ligado: "k1" }],
  ["coloca o aux 3 em modo matriz", "modo_matriz_mesa", { saida: "m3", matriz: "k1" }],
];
const roteiro = (ferramenta, campos) => [...acao(ferramenta, campos), ...FIM];

async function pedir(c, frase, respostas, opcoes) {
  const antes = (await c.escritas()).length;
  const dito = await c.falar(frase, respostas, opcoes);
  return { ...dito, novos: (await c.escritas()).slice(antes) };
}

test("com evento definido, o comando sem volta dito sozinho chega à mesa sem as listas no provedor", async (t) => {
  const c = await preparado(t);
  for (const [frase, ferramenta, campos, mensagem] of PEDIDOS) {
    const { codigo, resultado, novos, corpos } = await pedir(c, frase, roteiro(ferramenta, campos));
    assert.deepEqual([codigo, resultado.estado], [0, "aplicado_simulado"], `${frase}: ${JSON.stringify(resultado)}`);
    assert.equal(novos.length, 1, frase);
    if (mensagem) assert.equal(novos[0], mensagem, frase);
    for (const corpo of corpos) assert.doesNotMatch(JSON.stringify(corpo), /Domingo|Ensaio|Louvor|Abertura/, frase);
  }
});

test("no evento padrão o comando sem volta e o phantom são recusados sem chamar o provedor nem escrever", async (t) => {
  const c = await preparado(t, { semEvento: true });
  for (const [frase] of [...PEDIDOS, ["liga o phantom do canal 3"], ["desliga o phantom do canal 3"]]) {
    const { resultado, novos, corpos } = await pedir(c, frase, []);
    assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "evento_nao_definido"], frase);
    assert.deepEqual([novos, corpos], [[], []], frase);
  }
  // Os demais controles continuam valendo no evento padrão, e o provedor não recebe a operação sem volta.
  const { resultado, novos, corpos } = await pedir(c, "toca o player", roteiro("player_mesa", { estado: "k1" }));
  assert.equal(resultado.estado, "aplicado_simulado", JSON.stringify(resultado));
  assert.deepEqual(novos, ["3:::MEDIA_PLAY"]);
  assert.doesNotMatch(JSON.stringify(corpos), /soundcheck_mesa|carregar_snapshot_mesa|carregar_cue_mesa|phantom_canal_mesa/);
});

test("evento encerrado entre a interpretação e o efeito não escreve o comando sem volta", async (t) => {
  const c = await preparado(t);
  const [escolha, argumentos, fim] = roteiro("soundcheck_mesa", { ligado: "k1" });
  const { resultado, novos } = await pedir(c, "liga o soundcheck", [escolha, argumentos, () => {
    c.banco.calendario.encerrar({});
    return fim;
  }]);
  assert.notEqual(resultado.estado, "aplicado_simulado", JSON.stringify(resultado));
  assert.deepEqual(novos, []);
});

test("forma recusada, nome fora dos shows, pedido composto e pessoa sem concessão não escrevem", async (t) => {
  const c = await preparado(t);
  for (const [frase, opcoes] of [
    ["carrega o snapshot louvor", {}], ["carrega o snapshot encerramento", {}],
    ["carrega o cue um do show ensaio", {}], ["carrega o snapshot abertura e toca o player", {}],
    ["carrega o snapshot abertura", { pessoa: "musico" }],
  ]) {
    const { resultado, novos, corpos } = await pedir(c, frase, [], opcoes);
    assert.equal(resultado.estado, "duvida", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual([novos, corpos], [[], []], frase);
  }
  const soundcheck = roteiro("soundcheck_mesa", { ligado: "k1" });
  for (const [frase, respostas, opcoes] of [
    ["não liga o soundcheck", soundcheck],
    ["liga o dim e liga o soundcheck", [...acao("dim_mesa", { ligado: "k1" }), ...soundcheck]],
    ["liga o soundcheck", [operacao("duvida")], { pessoa: "musico" }],
  ]) {
    const { resultado, novos } = await pedir(c, frase, respostas, opcoes);
    assert.notEqual(resultado.estado, "aplicado_simulado", frase);
    assert.deepEqual(novos, [], frase);
  }
});

test("desfaz depois de um comando sem volta não desfaz nada", async (t) => {
  const c = await preparado(t);
  const { laco, config, falha, encerrar } = await criarLacoVozMesa({ arquivo: c.config, banco: c.banco, ambiente: LIMITES });
  assert.equal(falha, undefined);
  t.after(encerrar);
  let pedidos = 0;
  async function dizer(texto, respostas) {
    const antes = (await c.escritas()).length;
    let chamada = 0;
    const escolha = await laco.interpretar(
      { config, pessoa: "operador", texto, autorizarJev: true, prazoMs: 5000, pedidoId: `pedido-${++pedidos}` },
      { fetchImpl: async () => Response.json(respostas[chamada++]), obterCredencial: () => "credencial-de-teste" },
    );
    const resultado = escolha.comando ? await laco.executar(escolha.comando) : escolha;
    return { resultado, novos: (await c.escritas()).slice(antes) };
  }
  const desfaz = [operacao("desfazer_ajuste"), ...FIM];
  const dim = roteiro("dim_mesa", { ligado: "k1" });
  // Sem comando sem volta no meio, o desfaz devolve o ajuste anterior.
  assert.equal((await dizer("liga o dim", dim)).novos.length, 1);
  assert.equal((await dizer("desfaz", desfaz)).novos.length, 1);
  assert.equal((await dizer("liga o dim", dim)).novos.length, 1);
  assert.equal((await dizer("liga o soundcheck", roteiro("soundcheck_mesa", { ligado: "k1" }))).novos.length, 1);
  const { resultado, novos } = await dizer("desfaz", desfaz);
  assert.notEqual(resultado.estado, "aplicado_simulado", JSON.stringify(resultado));
  assert.deepEqual(novos, []);
});
