import test from "node:test";
import assert from "node:assert/strict";
import { criarCatalogoOperacoesMesa } from "../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js";
import { criarCatalogoOperacoesPiloto } from "../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js";
import { preflightLoteProposto } from "../../src/harness/preflight-lote-proposto.js";
import { projetarOperacoesHarness } from "../../src/harness/projetar-catalogo.js";
import {
  montarContextoRetornoTexto, projetarOperacoesRetorno, validarPropostaRetornoTexto,
} from "../../src/harness/retorno-texto.js";
import { validarSemanticaLote } from "../../src/harness/validar-semantica-lote.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";

const MUTE = "mute_contribuicoes_mesa";

/** Fachada com o contrato real dos registros e executores substituídos por um contador. */
function prepararFachada(registros) {
  const despachos = [];
  const fachada = criarFachadaOperacoes(registros.map((registro) => ({
    ...registro,
    autorizar: () => true,
    executar: (parametros) => { despachos.push({ operacao: registro.id, parametros }); },
  })));
  return { fachada, despachos };
}

function entradaDe(operacoes, acoes) {
  const identidade = { versao: "harness.v1", pedido_id: "p-1", retrato_id: "r-1", catalogo_versao: "c-1" };
  return {
    pedido: {
      ...identidade, texto: "pedido fictício", origem: "texto", origem_voz: null, provedor: "jev",
      consentimento_id: "consent-1",
    },
    contexto: {
      versao: "harness.v1", retrato_id: "r-1", gerado_em: "2026-12-22T12:00:00Z",
      completude: "completa_no_escopo", escopo: "fixture", entidades: [], observacoes: [],
    },
    catalogo: { versao: "c-1", completude: "completa_no_escopo", operacoes },
    resultado: {
      ...identidade, tipo: "proposta", esclarecimento: null, erro: null,
      acoes: acoes.map(([operacao_id, parametros], indice) => ({
        posicao: indice + 1, operacao_id, parametros, trecho: "pedido fictício",
      })),
    },
  };
}

/** Único caminho até o despacho: preflight e semântica aprovados. */
async function tentarDespachar(fachada, entrada) {
  const preflight = preflightLoteProposto(entrada);
  const semantica = validarSemanticaLote({ preflight, catalogo: entrada.catalogo });
  if (preflight.valido && semantica.estado === "valido_no_recorte") {
    for (const { operacao_id, parametros } of preflight.plano.acoes) {
      await fachada.despachar("harness", { ator: "operador-fixture", operacao: operacao_id, parametros }, {});
    }
  }
  return preflight;
}

const muteValido = () => ({ mesa: "mesa-A", canal: "canal-1", saidas: ["principal", "aux-1"], mute: true });

test("projeção do harness deriva os parâmetros do catálogo comum sem registro paralelo", () => {
  const { fachada } = prepararFachada(criarCatalogoOperacoesMesa());
  const [operacao, ...demais] = projetarOperacoesHarness(fachada.listar("harness"));
  assert.deepEqual(demais.map(({ id }) => id), [
    "ajustar_nivel", "definir_mute", "desfazer_ajuste",
    "gate_canal_mesa", "compressor_canal_mesa", "deesser_canal_mesa", "eq_canal_mesa",
    // Os ajustes de controle vão ao harness; as consultas não.
    "pan_canal_mesa", "pan_envio_mesa", "prepos_envio_mesa", "ganho_canal_mesa", "phantom_canal_mesa",
    "solo_canal_mesa", "delay_canal_mesa", "inversao_canal_mesa", "nivel_envio_fx_mesa", "mute_envio_fx_mesa",
    "prepos_envio_fx_mesa", "nivel_retorno_fx_mesa", "mute_retorno_fx_mesa", "parametros_fx_mesa", "bpm_fx_mesa",
    "grupo_mute_mesa", "automix_canal_mesa", "automix_mesa", "eq_grafico_mesa", "nome_canal_mesa", "dim_mesa",
    "modo_matriz_mesa", "envio_matriz_mesa", "pan_matriz_mesa", "carregar_snapshot_mesa", "carregar_cue_mesa",
    "player_mesa", "playlist_player_mesa", "faixa_player_mesa", "aleatorio_player_mesa", "modo_player_mesa",
    "gravacao_estereo_mesa", "multipista_mesa", "gravacao_multipista_mesa", "soundcheck_mesa",
    "selecao_multipista_mesa", "digitech_canal_mesa",
  ]);
  assert.equal(operacao.id, MUTE);
  assert.deepEqual(operacao.parametros, [
    { nome: "mesa", tipo: "texto", obrigatorio: true, restricoes: {} },
    { nome: "canal", tipo: "texto", obrigatorio: true, restricoes: {} },
    {
      nome: "saidas", tipo: "lista", obrigatorio: true,
      restricoes: {
        schema: { type: "array", items: { type: "string", pattern: "\\S" }, minItems: 1, uniqueItems: true },
      },
    },
    { nome: "mute", tipo: "booleano", obrigatorio: true, restricoes: {} },
  ]);
});

test("lista de texto do mute por contribuição é aceita e despachada com os mesmos parâmetros", async () => {
  const { fachada, despachos } = prepararFachada(criarCatalogoOperacoesMesa());
  const operacoes = projetarOperacoesHarness(fachada.listar("harness"));
  const preflight = await tentarDespachar(fachada, entradaDe(operacoes, [[MUTE, muteValido()]]));
  assert.equal(preflight.valido, true);
  assert.deepEqual(despachos, [{ operacao: MUTE, parametros: muteValido() }]);
});

test("lista, campo ou tipo inválido no mute por contribuição recusa o lote sem despacho", async () => {
  const { fachada, despachos } = prepararFachada(criarCatalogoOperacoesMesa());
  const operacoes = projetarOperacoesHarness(fachada.listar("harness"));
  const semCanal = muteValido();
  delete semCanal.canal;
  const casos = [
    [{ ...muteValido(), saidas: "principal" }, "tipo_parametro_invalido", undefined],
    [{ ...muteValido(), saidas: ["principal", 2] }, "tipo_parametro_invalido", "[1]"],
    [{ ...muteValido(), saidas: ["principal", "  "] }, "formato_invalido", "[1]"],
    [{ ...muteValido(), saidas: [] }, "itens_insuficientes", undefined],
    [{ ...muteValido(), saidas: ["aux-1", "aux-1"] }, "itens_repetidos", undefined],
    [{ ...muteValido(), mute: "true" }, "tipo_parametro_invalido", undefined],
    [{ ...muteValido(), extra: 1 }, "parametro_acao_desconhecido", undefined],
    [semCanal, "parametro_obrigatorio_ausente", undefined],
  ];
  for (const [parametros, erro, caminho] of casos) {
    // A primeira ação é válida: a recusa da segunda impede o lote inteiro.
    const preflight = await tentarDespachar(fachada, entradaDe(operacoes, [[MUTE, muteValido()], [MUTE, parametros]]));
    assert.deepEqual([preflight.valido, preflight.erro, preflight.posicao, preflight.caminho],
      [false, erro, 2, caminho], JSON.stringify(parametros));
  }
  assert.deepEqual(despachos, []);
});

test("operação fora do catálogo projetado é recusada sem despacho", async () => {
  const { fachada, despachos } = prepararFachada(criarCatalogoOperacoesMesa());
  const operacoes = projetarOperacoesHarness(fachada.listar("harness"));
  for (const id of ["operacao_inventada", "mute_envio_mesa"]) {
    const entrada = entradaDe(operacoes, [[MUTE, muteValido()], [id, muteValido()]]);
    assert.equal((await tentarDespachar(fachada, entrada)).erro, "envelope_invalido", id);
    assert.deepEqual(await fachada.despachar("harness", { ator: "a", operacao: id, parametros: {} }, {}),
      { estado: "negado" });
  }
  assert.deepEqual(despachos, []);
});

const AJUSTE = {
  id: "ajuste_fixture",
  descricao: "Operação fictícia com objeto e lista de objetos.",
  parametros: [
    {
      nome: "nivel", tipo: "objeto", obrigatorio: true,
      propriedades: [
        { nome: "valor", tipo: "numero", obrigatorio: true, minimo: -20, maximo: 5 },
        { nome: "unidade", tipo: "enum", obrigatorio: true, valores: ["db"] },
        { nome: "passos", tipo: "inteiro", obrigatorio: false },
      ],
    },
    {
      nome: "alvos", tipo: "lista", obrigatorio: false,
      itens: { tipo: "objeto", propriedades: [{ nome: "canal", tipo: "texto", obrigatorio: true }] },
    },
  ],
  exposicao: {
    harness: { efeito: "mesa", capacidade: "fixture.ajuste", confirmacao: "politica_local", revisao_exigida: true },
  },
};

test("objeto e lista de objetos derivados do registro são aceitos quando cumprem o contrato", async () => {
  const { fachada, despachos } = prepararFachada([AJUSTE]);
  const operacoes = projetarOperacoesHarness(fachada.listar("harness"));
  const parametros = { nivel: { valor: -20, unidade: "db" }, alvos: [{ canal: "1" }, { canal: "2" }] };
  assert.equal((await tentarDespachar(fachada, entradaDe(operacoes, [["ajuste_fixture", parametros]]))).valido, true);
  assert.deepEqual(despachos, [{ operacao: "ajuste_fixture", parametros }]);
});

test("objeto ou item fora do contrato recusa o lote com caminho determinístico e sem despacho", async () => {
  const { fachada, despachos } = prepararFachada([AJUSTE]);
  const operacoes = projetarOperacoesHarness(fachada.listar("harness"));
  const nivel = { valor: 0, unidade: "db" };
  const casos = [
    [{ nivel: 0 }, "tipo_parametro_invalido", undefined],
    [{ nivel: { valor: "0", unidade: "db" } }, "tipo_parametro_invalido", "valor"],
    [{ nivel: { valor: 0 } }, "campo_obrigatorio_ausente", "unidade"],
    [{ nivel: { ...nivel, extra: true } }, "campo_desconhecido", "extra"],
    [{ nivel: { ...nivel, valor: -20.5 } }, "valor_abaixo_minimo", "valor"],
    [{ nivel: { ...nivel, valor: 6 } }, "valor_acima_maximo", "valor"],
    [{ nivel: { ...nivel, unidade: "%" } }, "valor_fora_enum", "unidade"],
    [{ nivel: { ...nivel, passos: 1.5 } }, "tipo_parametro_invalido", "passos"],
    [{ nivel, alvos: [{ canal: "1" }, "2"] }, "tipo_parametro_invalido", "[1]"],
    [{ nivel, alvos: [{}] }, "campo_obrigatorio_ausente", "[0].canal"],
    [{ nivel, alvos: [] }, "itens_insuficientes", undefined],
    [{ nivel, alvos: [{ canal: "1" }, { canal: "1" }] }, "itens_repetidos", undefined],
    [{ alvos: [{ canal: "1" }] }, "parametro_obrigatorio_ausente", undefined],
  ];
  for (const [parametros, erro, caminho] of casos) {
    const preflight = await tentarDespachar(fachada, entradaDe(operacoes, [["ajuste_fixture", parametros]]));
    assert.deepEqual([preflight.valido, preflight.erro, preflight.caminho], [false, erro, caminho],
      JSON.stringify(parametros));
  }
  assert.deepEqual(despachos, []);
});

test("schema ausente ou fora do subconjunto fechado invalida o catálogo no preflight e na semântica", () => {
  const lista = { type: "array", items: { type: "string" } };
  const objeto = { type: "object", properties: {}, required: [], additionalProperties: false };
  const casos = [
    ["lista", {}, "schema_obrigatorio"],
    ["lista", { schema: "não é objeto" }, "schema_invalido"],
    ["lista", { schema: objeto }, "schema_invalido"],
    ["lista", { schema: { type: "array" } }, "schema_invalido"],
    ["lista", { schema: { ...lista, maxItems: 1 } }, "schema_invalido"],
    ["lista", { schema: { type: "array", items: { $ref: "https://exemplo.invalid/s" } } }, "schema_invalido"],
    ["objeto", { schema: { ...objeto, additionalProperties: true } }, "schema_invalido"],
    ["objeto", { schema: { ...objeto, required: ["x"] } }, "schema_invalido"],
  ];
  for (const [tipo, restricoes, erro] of casos) {
    const operacoes = [{
      id: "op", descricao: "fixture", efeito: "mesa", capacidade: null, confirmacao: "politica_local",
      revisao_exigida: true, parametros: [{ nome: "p", tipo, obrigatorio: true, restricoes }],
    }];
    const valor = tipo === "lista" ? ["a"] : {};
    const entrada = entradaDe(operacoes, [["op", { p: valor }]]);
    assert.equal(preflightLoteProposto(entrada).erro, "schema_catalogo_invalido", JSON.stringify(restricoes));
    const forjado = { valido: true, plano: { acoes: entrada.resultado.acoes } };
    assert.equal(validarSemanticaLote({ preflight: forjado, catalogo: entrada.catalogo }).erro, erro,
      JSON.stringify(restricoes));
  }
});

test("declaração do catálogo que o harness não representa é recusada na projeção", () => {
  for (const parametro of [
    { nome: "p", tipo: "texto", obrigatorio: true, formato: "^a$" },
    { nome: "p", tipo: "objeto", obrigatorio: true },
    { nome: "p", tipo: "data", obrigatorio: true },
    { nome: "p", tipo: "lista", obrigatorio: true, itens: { tipo: "referencia" } },
  ]) {
    assert.throws(() => projetarOperacoesHarness([{ ...AJUSTE, parametros: [parametro] }]), TypeError,
      JSON.stringify(parametro));
  }
});

test("retorno por texto usa o contrato de nível do catálogo do piloto e recusa operação fora dele", () => {
  const dependencias = new Proxy({}, { get: () => () => {} });
  const { fachada } = prepararFachada(criarCatalogoOperacoesPiloto(dependencias));
  const operacoes = projetarOperacoesRetorno(fachada.listar("harness"));
  assert.deepEqual(operacoes.map(({ id, parametros }) => [id, parametros.map(({ restricoes }) => restricoes)]),
    [["nivel_envio", [{ tipo: "modelo.canal" }, { minimo: 0, maximo: 100 }]]]);
  const dados = montarContextoRetornoTexto({
    fontes: [{ rotulo: "Violão", canal: 4 }], revisao: "r-1", operacoes, texto: "violão em 55",
    consentimentoId: "consent-1",
  });
  const acao = { operacao_id: "nivel_envio", parametros: { fonte: "fonte_1", nivel: 55 } };
  assert.deepEqual(validarPropostaRetornoTexto(dados, [acao]),
    [{ operacao: "nivel_envio", parametros: { fonte: 4, nivel: 55 } }]);
  assert.equal(validarPropostaRetornoTexto(dados, [{ ...acao, operacao_id: MUTE }]), null);
  assert.equal(validarPropostaRetornoTexto(dados, [{ ...acao, parametros: { fonte: "fonte_1", nivel: 101 } }]), null);
});
