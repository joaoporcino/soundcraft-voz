import test from "node:test";
import assert from "node:assert/strict";
import { gerarCandidatosTrecho } from "../../src/harness/candidatos-trecho.js";
import { planejarRetornoTexto } from "../../src/harness/planejar-retorno-texto.js";
import { projetarOperacoesHarness } from "../../src/harness/projetar-catalogo.js";
import { validarSemanticaLote } from "../../src/harness/validar-semantica-lote.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";

const TRANSCRICAO = "cadastra a Maria Souza, cadastra o microfone dela, um SM58, e põe na entrada 5";
const ID = "equipamento_cadastrar";

/** Registro fictício: nenhuma operação real é exposta ao harness nesta etapa. */
function registro(harness = {}, parametros) {
  return {
    id: ID,
    descricao: "Cadastra um equipamento.",
    parametros: parametros ?? [
      { nome: "id", tipo: "texto", obrigatorio: true },
      { nome: "nome", tipo: "texto", obrigatorio: true },
      { nome: "tipo", tipo: "texto", obrigatorio: true },
      { nome: "funcao-audio", tipo: "enum", valores: ["entrada", "saida"], obrigatorio: false },
      { nome: "entrada", tipo: "inteiro", minimo: 1, maximo: 20, obrigatorio: false },
      { nome: "dono", tipo: "texto", obrigatorio: false },
    ],
    exposicao: {
      harness: {
        escopo: "cadastro", efeito: "cadastro", capacidade: ID, confirmacao: "politica_local",
        revisao_exigida: false, referencias: { dono: "modelo.pessoa" }, valores: { tipo: ["microfone", "fone"] },
        origens: {
          id: "local", nome: "trecho", tipo: "fechado", "funcao-audio": "fechado", entrada: "fechado",
          dono: "referencia",
        },
        ...harness,
      },
    },
  };
}

/** Laço com provedor simulado; o contador é a única escrita e só recebe plano aceito. */
async function planejarEExecutar(argumentos, { trechos, permitido = true } = {}) {
  const escritas = [];
  const fachada = criarFachadaOperacoes([{
    ...registro(),
    autorizar: () => permitido,
    executar: (parametros) => { escritas.push(parametros); },
  }]);
  let rodada = 0;
  const resultado = await planejarRetornoTexto(
    { catalogo: { operacoes: projetarOperacoesHarness([registro()]) }, opcoes: new Map([["p1", {}]]), trechos },
    {
      escolher: async () => (rodada++ ? { estado: "fim" } : { estado: "operacao", id: ID }),
      resolver: async () => ({ estado: "argumentos", parametros: argumentos }),
    },
    3,
  );
  const despachos = [];
  for (const acao of resultado.acoes ?? []) {
    despachos.push(await fachada.despachar("harness", {
      ator: "ator-ficticio", operacao: acao.operacao_id, parametros: { id: "local-1", ...acao.parametros },
    }, {}));
  }
  return { resultado, despachos, escritas };
}

test("candidatos são cópias da transcrição, sem pontuação nas bordas e sem repetição", () => {
  const { valido, trechos } = gerarCandidatosTrecho(TRANSCRICAO);
  assert.equal(valido, true);
  for (const esperado of ["Maria", "Maria Souza", "SM58", "Souza, cadastra", "um SM58, e põe na entrada"]) {
    assert.ok(trechos.includes(esperado), esperado);
  }
  assert.ok(trechos.every((trecho) => TRANSCRICAO.includes(trecho) && !/^\W|[,.]$/.test(trecho)));
  assert.ok(trechos.every((trecho) => trecho.split(/\s+/).length <= 6));
  assert.equal(new Set(trechos).size, trechos.length);
  assert.deepEqual(gerarCandidatosTrecho("«Jean-Pierre»  -  ele, ele!", { maximoPalavras: 2 }).trechos,
    ["Jean-Pierre", "Jean-Pierre»  -  ele", "ele", "ele, ele"]);
});

test("acima do limite recusa sem truncar e opção inválida recusa", () => {
  const palavras = (quantas) => Array.from({ length: quantas }, (_, indice) => `p${indice}`).join(" ");
  assert.equal(gerarCandidatosTrecho(palavras(44)).trechos.length, 249);
  // Acima de 44 palavras os trechos encurtam, até 4 palavras; além disso, recusa.
  assert.equal(gerarCandidatosTrecho(palavras(45)).trechos.length, 215);
  assert.equal(gerarCandidatosTrecho(palavras(65)).trechos.length, 254);
  assert.deepEqual(gerarCandidatosTrecho(palavras(66)), { valido: false, erro: "limite" });
  assert.deepEqual(gerarCandidatosTrecho(palavras(45), { maximoPalavras: 6 }), { valido: false, erro: "limite" });
  assert.deepEqual(gerarCandidatosTrecho("um dois", { maximoTrechos: 2 }), { valido: false, erro: "limite" });
  for (const [texto, opcoes] of [["  "], [null], ["um", { maximoTrechos: 255 }], ["um", { maximoPalavras: 0 }]]) {
    assert.deepEqual(gerarCandidatosTrecho(texto, opcoes), { valido: false, erro: "entrada_invalida" });
  }
});

test("projeção do cadastro marca a origem e omite o parâmetro local", () => {
  const [operacao] = projetarOperacoesHarness([registro()]);
  assert.deepEqual(operacao.parametros.map(({ nome, tipo, restricoes }) => [nome, tipo, restricoes]), [
    ["nome", "texto", { origem: "trecho" }],
    ["tipo", "texto", { enum: ["microfone", "fone"], origem: "fechado" }],
    ["funcao-audio", "enum", { enum: ["entrada", "saida"], origem: "fechado" }],
    ["entrada", "inteiro", { minimo: 1, maximo: 20, origem: "fechado" }],
    ["dono", "referencia", { tipo: "modelo.pessoa", origem: "referencia" }],
  ]);
});

test("declaração de cadastro incompleta ou incoerente não é projetada", () => {
  const origens = registro().exposicao.harness.origens;
  const semId = Object.fromEntries(Object.entries(origens).filter(([nome]) => nome !== "id"));
  const invalidas = [
    { referenciaOpcional: "nome" }, { referenciaOpcional: "ausente" },
    { origens: undefined }, { origens: semId }, { origens: { ...origens, extra: "local" } },
    { origens: { ...origens, nome: "modelo" } }, { origens: { ...origens, nome: "fechado" } },
    { origens: { ...origens, entrada: "trecho" } }, { origens: { ...origens, dono: "trecho" } },
    { origens: { ...origens, nome: "referencia" } },
    { efeito: "mesa" }, { capacidade: "outra" }, { confirmacao: "exigida" },
    { valores: { tipo: [] } }, { valores: { tipo: ["a", "a"] } }, { valores: { nome: ["a"] } },
    { valores: { tipo: ["a"], entrada: [21] } }, { valores: { tipo: ["a"], "funcao-audio": ["a"] } },
    { escopo: "proprio_retorno" },
  ];
  for (const harness of invalidas) {
    assert.throws(() => projetarOperacoesHarness([registro(harness)]), TypeError, JSON.stringify(harness));
  }
  const semMaximo = [{ nome: "canal", tipo: "inteiro", minimo: 1, obrigatorio: true }];
  const canal = { referencias: {}, origens: { canal: "fechado" }, valores: {} };
  assert.throws(() => projetarOperacoesHarness([registro(canal, semMaximo)]), TypeError);
  assert.equal(projetarOperacoesHarness([registro({ ...canal, valores: { canal: [1, 2] } }, semMaximo)]).length, 1);
});

test("validação semântica recusa origem incoerente com o tipo", () => {
  const catalogo = { operacoes: [{ id: ID, parametros: [
    { nome: "entrada", tipo: "inteiro", obrigatorio: true, restricoes: { origem: "trecho" } },
  ] }] };
  const preflight = { valido: true, plano: { acoes: [{ posicao: 1, operacao_id: ID, parametros: { entrada: 1 } }] } };
  assert.equal(validarSemanticaLote({ preflight, catalogo }).erro, "origem_invalida");
});

test("trecho dito é aceito e chega à escrita sem alteração", async () => {
  const { trechos } = gerarCandidatosTrecho(TRANSCRICAO);
  const { resultado, escritas } = await planejarEExecutar({ nome: "SM58", tipo: "microfone" }, { trechos });
  assert.equal(resultado.estado, "proposta");
  assert.deepEqual(escritas, [{ id: "local-1", nome: "SM58", tipo: "microfone" }]);
});

test("valor inventado, parâmetro local ou falta de candidatos não gera escrita", async () => {
  const { trechos } = gerarCandidatosTrecho(TRANSCRICAO);
  const casos = [
    [{ nome: "Shure SM58", tipo: "microfone" }, trechos],
    [{ nome: "maria souza", tipo: "microfone" }, trechos],
    [{ nome: "SM58", tipo: "guitarra" }, trechos],
    [{ nome: "SM58", tipo: "microfone", entrada: 21 }, trechos],
    [{ nome: "SM58", tipo: "microfone", id: "escolhido-pelo-modelo" }, trechos],
    [{ nome: "SM58", tipo: "microfone", dono: "p9" }, trechos],
    [{ nome: "SM58", tipo: "microfone" }, undefined],
  ];
  for (const [argumentos, lista] of casos) {
    const { resultado, escritas } = await planejarEExecutar(argumentos, { trechos: lista });
    assert.deepEqual(resultado, { estado: "interpretacao_invalida" }, JSON.stringify(argumentos));
    assert.deepEqual(escritas, []);
  }
});

test("recusa de autorização não chama o executor", async () => {
  const { trechos } = gerarCandidatosTrecho(TRANSCRICAO);
  const { despachos, escritas } = await planejarEExecutar(
    { nome: "SM58", tipo: "microfone" }, { trechos, permitido: false },
  );
  assert.deepEqual(despachos, [{ estado: "negado" }]);
  assert.deepEqual(escritas, []);
});
