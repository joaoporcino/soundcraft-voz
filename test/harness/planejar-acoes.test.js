import assert from "node:assert/strict";
import test from "node:test";
import { criarCatalogoOperacoesMesa } from "../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js";
import { planejarRetornoTexto } from "../../src/harness/planejar-retorno-texto.js";
import { projetarOperacoesHarness } from "../../src/harness/projetar-catalogo.js";

const registros = criarCatalogoOperacoesMesa().filter(({ exposicao }) => exposicao.harness);
const catalogo = { operacoes: projetarOperacoesHarness(registros) };
const regras = Object.fromEntries(registros.filter(({ regra }) => regra).map(({ id, regra }) => [id, regra]));
const opcoes = new Map(["d1", "c1", "c2"].map((id) => [id, {}]));
const ALVO = { mesa: "mesa-teste", destino: "d1", canal: "c1" };
const LIMITE = 3;

const operacao = (id) => ({ estado: "operacao", id });
const FIM = { estado: "fim" };
const argumentos = (parametros) => ({ estado: "argumentos", parametros });
const subir = [operacao("ajustar_nivel"), argumentos({ ...ALVO, variacao: 5 })];

/** Devolve uma resposta por chamada, na ordem, e registra o plano visto em cada uma. */
async function planejar(respostas, { limite = LIMITE, ...opcoesDoLaco } = {}) {
  const chamadas = [];
  const responder = (etapa, plano, id) => {
    chamadas.push([etapa, plano.length, ...(id ? [id] : [])]);
    assert.ok(chamadas.length <= respostas.length, "chamada além das respostas do cenário");
    return respostas[chamadas.length - 1];
  };
  const resultado = await planejarRetornoTexto({ catalogo, opcoes }, {
    escolher: async (plano) => responder("escolher", plano),
    resolver: async (plano, id) => responder("resolver", plano, id),
  }, limite, opcoesDoLaco.regras ?? regras);
  assert.equal(chamadas.length, respostas.length);
  return { resultado, chamadas };
}

test("monta argumentos genéricos das operações e encerra no fim, sem rodada para operação sem parâmetros", async () => {
  const definir = { ...ALVO, canal: "c2", valor: 0 };
  const mute = { ...ALVO, mute: false };
  const { resultado, chamadas } = await planejar([
    ...subir,
    operacao("ajustar_nivel"), argumentos(definir),
    operacao("definir_mute"), argumentos(mute),
    operacao("desfazer_ajuste"),
    FIM,
  ], { limite: 4 });
  assert.deepEqual(resultado, { estado: "proposta", acoes: [
    { posicao: 1, operacao_id: "ajustar_nivel", parametros: { ...ALVO, variacao: 5 } },
    { posicao: 2, operacao_id: "ajustar_nivel", parametros: definir },
    { posicao: 3, operacao_id: "definir_mute", parametros: mute },
    { posicao: 4, operacao_id: "desfazer_ajuste", parametros: {} },
  ] });
  assert.deepEqual(chamadas, [
    ["escolher", 0], ["resolver", 0, "ajustar_nivel"],
    ["escolher", 1], ["resolver", 1, "ajustar_nivel"],
    ["escolher", 2], ["resolver", 2, "definir_mute"],
    ["escolher", 3], ["escolher", 4],
  ]);
});

test("fim sem ação encerra sem comando", async () => {
  assert.deepEqual((await planejar([FIM])).resultado, { estado: "sem_comando" });
});

test("dúvida ou falha em qualquer etapa descarta o plano reunido", async () => {
  for (const final of [{ estado: "duvida" }, { estado: "falha" }, { estado: "cancelado" }]) {
    assert.deepEqual((await planejar([...subir, final])).resultado, final);
    assert.deepEqual((await planejar([...subir, operacao("definir_mute"), final])).resultado, final);
  }
});

test("ação além do limite encerra sem resolver argumentos", async () => {
  const outra = [operacao("definir_mute"), argumentos({ ...ALVO, mute: true })];
  const { resultado, chamadas } = await planejar([...subir, ...outra, operacao("desfazer_ajuste")], { limite: 2 });
  assert.deepEqual(resultado, { estado: "limite" });
  assert.deepEqual(chamadas.at(-1), ["escolher", 2]);
});

test("ação repetida encerra em dúvida, independentemente da ordem dos parâmetros", async () => {
  const invertida = argumentos({ variacao: 5, canal: "c1", destino: "d1", mesa: "mesa-teste" });
  assert.deepEqual((await planejar([...subir, operacao("ajustar_nivel"), invertida])).resultado, { estado: "duvida", motivo: "pedido_ambiguo" });
  assert.deepEqual((await planejar([operacao("desfazer_ajuste"), operacao("desfazer_ajuste")])).resultado,
    { estado: "duvida", motivo: "pedido_ambiguo" });
});

test("argumentos fora da declaração da operação invalidam a interpretação", async () => {
  const casos = [
    ["ajustar_nivel", { ...ALVO }],
    ["ajustar_nivel", { ...ALVO, variacao: 5, valor: 50 }],
    ["ajustar_nivel", { ...ALVO, variacao: 0 }],
    ["ajustar_nivel", { ...ALVO, variacao: 101 }],
    ["ajustar_nivel", { ...ALVO, valor: -1 }],
    ["ajustar_nivel", { ...ALVO, valor: 50.5 }],
    ["ajustar_nivel", { ...ALVO, valor: "50" }],
    ["ajustar_nivel", { ...ALVO, valor: 50, nivel: 50 }],
    ["ajustar_nivel", { mesa: "mesa-teste", canal: "c1", valor: 50 }],
    ["ajustar_nivel", { ...ALVO, destino: "d9", valor: 50 }],
    ["ajustar_nivel", { ...ALVO, canal: "c9", valor: 50 }],
    ["definir_mute", { ...ALVO }],
    ["definir_mute", { ...ALVO, mute: "true" }],
    ["definir_mute", null],
    ["definir_mute", undefined],
  ];
  for (const [id, parametros] of casos) {
    const { resultado } = await planejar([operacao(id), argumentos(parametros)]);
    assert.deepEqual(resultado, { estado: "interpretacao_invalida" }, `${id} ${JSON.stringify(parametros)}`);
  }
  assert.deepEqual((await planejar([operacao("mutar_envio")])).resultado, { estado: "interpretacao_invalida" });
});

test("sem regra injetada o laço confere somente a declaração dos parâmetros", async () => {
  const ambos = { ...ALVO, variacao: 5, valor: 50 };
  const { resultado } = await planejar([operacao("ajustar_nivel"), argumentos(ambos), FIM], { regras: {} });
  assert.equal(resultado.estado, "proposta");
});
