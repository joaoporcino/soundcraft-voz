import test from "node:test";
import assert from "node:assert/strict";
import { preflightLoteProposto } from "../../src/harness/preflight-lote-proposto.js";
import { validarSemanticaLote } from "../../src/harness/validar-semantica-lote.js";

function fixtures() {
  const pedido = {
    versao: "harness.v1",
    pedido_id: "p-1",
    texto: "reduza o canal 3 em 5 pontos",
    origem: "texto",
    origem_voz: null,
    provedor: "jev",
    consentimento_id: "consent-1",
    retrato_id: "r-1",
    catalogo_versao: "cat-1",
  };
  const contexto = {
    versao: "harness.v1",
    retrato_id: "r-1",
    gerado_em: "2026-11-28T12:00:00Z",
    completude: "completa_no_escopo",
    escopo: "mesa-A",
    entidades: [
      {
        ref: { tipo: "modelo.canal", id: "ch-3", escopo: "mesa-A" },
        fonte: { origem: "cadastro", revisao: "rev-1", observado_em: null },
        atributos: { codigo: "3" },
        relacoes: [],
      },
    ],
    observacoes: [],
  };
  const catalogo = {
    versao: "cat-1",
    completude: "completa_no_escopo",
    operacoes: [
      {
        id: "som.nivel",
        descricao: "Ajustar nível de canal.",
        parametros: [
          { nome: "canal", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.canal" } },
          { nome: "variacao", tipo: "numero", obrigatorio: true, restricoes: { unidade: "pontos" } },
        ],
        efeito: "mesa",
        capacidade: "nivel.relativo",
        confirmacao: "politica_local",
        revisao_exigida: true,
      },
    ],
  };
  const resultado = {
    versao: "harness.v1",
    pedido_id: "p-1",
    retrato_id: "r-1",
    catalogo_versao: "cat-1",
    tipo: "proposta",
    acoes: [{
      posicao: 1,
      operacao_id: "som.nivel",
      parametros: {
        canal: { tipo: "modelo.canal", id: "ch-3", escopo: "mesa-A" },
        variacao: -5,
      },
      trecho: "reduza o canal 3 em 5 pontos",
    }],
    esclarecimento: null,
    erro: null,
  };
  return { pedido, contexto, catalogo, resultado };
}

test("nulidade escalar exige declaração explícita e passa também na semântica", () => {
  for (const tipo of ["texto", "numero", "inteiro", "booleano", "enum"]) {
    const entrada = fixtures();
    const definicao = entrada.catalogo.operacoes[0].parametros[1];
    definicao.tipo = tipo;
    definicao.restricoes = { nulo_permitido: true, ...(tipo === "enum" ? { enum: ["opcao"] } : {}) };
    entrada.resultado.acoes[0].parametros.variacao = null;
    const preflight = preflightLoteProposto(entrada);
    assert.equal(preflight.valido, true, tipo);
    assert.equal(validarSemanticaLote({ preflight, catalogo: entrada.catalogo }).estado, "valido_no_recorte", tipo);
    for (const flag of [false, undefined, "true"]) {
      if (flag === undefined) delete definicao.restricoes.nulo_permitido;
      else definicao.restricoes.nulo_permitido = flag;
      assert.equal(preflightLoteProposto(entrada).erro, "tipo_parametro_invalido", `${tipo}: ${flag}`);
    }
  }
});

test("nulidade declarada não dispensa parâmetro obrigatório nem habilita referência ou composto", () => {
  const entrada = fixtures();
  const definicao = entrada.catalogo.operacoes[0].parametros[1];
  definicao.restricoes.nulo_permitido = true;
  delete entrada.resultado.acoes[0].parametros.variacao;
  assert.equal(preflightLoteProposto(entrada).erro, "parametro_obrigatorio_ausente");
  for (const tipo of ["objeto", "lista", "referencia"]) {
    definicao.tipo = tipo;
    definicao.restricoes = {
      nulo_permitido: true,
      ...(tipo === "referencia" ? { tipo: "modelo.canal" } : {}),
      ...(tipo === "lista" ? { schema: { type: "array", items: { type: "string" } } } : {}),
      ...(tipo === "objeto"
        ? { schema: { type: "object", properties: {}, required: [], additionalProperties: false } } : {}),
    };
    entrada.resultado.acoes[0].parametros.variacao = null;
    assert.equal(preflightLoteProposto(entrada).erro, "tipo_parametro_invalido", tipo);
  }
});

test("preflight completo retorna plano e referências sem alterar entradas", () => {
  const entrada = fixtures();
  const original = structuredClone(entrada);
  const resultado = preflightLoteProposto(entrada);
  assert.equal(resultado.valido, true);
  assert.equal(resultado.plano.acoes[0].operacao_id, "som.nivel");
  assert.equal(resultado.referencias[0].referencias[0].entidade.ref.id, "ch-3");
  assert.deepEqual(entrada, original);
});

test("recusa envelope com identificadores divergentes ou resposta não proposta", () => {
  const entrada = fixtures();
  assert.equal(preflightLoteProposto({
    ...entrada,
    resultado: { ...entrada.resultado, retrato_id: "outro" },
  }).erro, "envelope_invalido");
  assert.equal(preflightLoteProposto({
    ...entrada,
    resultado: { ...entrada.resultado, tipo: "esclarecimento", acoes: [], esclarecimento: { pergunta: "Qual canal?", opcoes: [] } },
  }).erro, "resultado_sem_proposta");
});

test("recusa contexto ou catálogo parciais", () => {
  const entrada = fixtures();
  assert.equal(preflightLoteProposto({
    ...entrada, contexto: { ...entrada.contexto, completude: "parcial" },
  }).erro, "contexto_parcial");
  assert.equal(preflightLoteProposto({
    ...entrada, catalogo: { ...entrada.catalogo, completude: "parcial" },
  }).erro, "catalogo_parcial");
});

test("exige origem de captura resolvida para propostas originadas de transcrição", () => {
  const entrada = fixtures();
  const transcritaSemOrigem = { ...entrada.pedido, origem: "transcricao" };
  assert.equal(preflightLoteProposto({ ...entrada, pedido: transcritaSemOrigem }).erro, "origem_voz_ausente");

  const contexto = structuredClone(entrada.contexto);
  contexto.entidades.push({
    ref: { tipo: "modelo.origem_captura_voz", id: "mic-1", escopo: "mesa-A" },
    fonte: { origem: "cadastro", revisao: "origem-rev-1", observado_em: null },
    atributos: {},
    relacoes: [],
  });
  const pedido = {
    ...entrada.pedido,
    origem: "transcricao",
    origem_voz: { tipo: "modelo.origem_captura_voz", id: "mic-1", escopo: "mesa-A" },
  };
  assert.equal(preflightLoteProposto({ ...entrada, pedido, contexto }).valido, true);
});

test("valor histórico confirmacao exigida não solicita aprovação no preflight", () => {
  const entrada = fixtures();
  const catalogo = structuredClone(entrada.catalogo);
  catalogo.operacoes[0].confirmacao = "exigida";
  const resultado = preflightLoteProposto({ ...entrada, catalogo });
  assert.equal(resultado.valido, true);
  assert.equal(Object.hasOwn(resultado, "aprovacao"), false);
});

test("recusa catálogo duplicado ou definições de parâmetro repetidas", () => {
  const entrada = fixtures();
  const duplicado = structuredClone(entrada.catalogo.operacoes[0]);
  assert.equal(preflightLoteProposto({
    ...entrada, catalogo: { ...entrada.catalogo, operacoes: [...entrada.catalogo.operacoes, duplicado] },
  }).erro, "operacao_catalogo_duplicada");

  const parametrosDuplicados = structuredClone(entrada.catalogo);
  parametrosDuplicados.operacoes[0].parametros[1].nome = "canal";
  assert.equal(preflightLoteProposto({ ...entrada, catalogo: parametrosDuplicados }).erro, "parametro_catalogo_duplicado");
});

test("valida parâmetros declarados, obrigatoriedade, ausência de chaves desconhecidas e tipos", () => {
  const entrada = fixtures();
  const semVariacao = structuredClone(entrada.resultado);
  delete semVariacao.acoes[0].parametros.variacao;
  assert.equal(preflightLoteProposto({ ...entrada, resultado: semVariacao }).erro, "parametro_obrigatorio_ausente");

  const extra = structuredClone(entrada.resultado);
  extra.acoes[0].parametros.shell = "echo bad";
  assert.equal(preflightLoteProposto({ ...entrada, resultado: extra }).erro, "parametro_acao_desconhecido");

  const tipoErrado = structuredClone(entrada.resultado);
  tipoErrado.acoes[0].parametros.variacao = Infinity;
  assert.equal(preflightLoteProposto({ ...entrada, resultado: tipoErrado }).erro, "tipo_parametro_invalido");
});

test("resolve referências e falha em identidade ausente, tipo divergente ou ambiguidade", () => {
  const entrada = fixtures();
  const ausente = structuredClone(entrada.resultado);
  ausente.acoes[0].parametros.canal.id = "ch-99";
  assert.equal(preflightLoteProposto({ ...entrada, resultado: ausente }).erro, "referencia_nao_resolvida");

  const tipoDivergente = structuredClone(entrada.resultado);
  tipoDivergente.acoes[0].parametros.canal.tipo = "modelo.pessoa";
  assert.equal(preflightLoteProposto({ ...entrada, resultado: tipoDivergente }).erro, "tipo_referencia_divergente");

  const contextoAmbiguo = structuredClone(entrada.contexto);
  contextoAmbiguo.entidades.push(structuredClone(contextoAmbiguo.entidades[0]));
  assert.equal(preflightLoteProposto({ ...entrada, contexto: contextoAmbiguo }).erro, "referencia_ambigua");
});

test("não devolve plano parcial quando uma ação posterior tem parâmetro inválido", () => {
  const entrada = fixtures();
  const acoes = [
    ...structuredClone(entrada.resultado.acoes),
    {
      posicao: 2,
      operacao_id: "som.nivel",
      parametros: { canal: { tipo: "modelo.canal", id: "ch-3", escopo: "mesa-A" }, variacao: "muito" },
      trecho: "aumente muito",
    },
  ];
  const resultado = preflightLoteProposto({ ...entrada, resultado: { ...entrada.resultado, acoes } });
  assert.deepEqual(resultado, { valido: false, erro: "tipo_parametro_invalido", posicao: 2 });
  assert.equal(Object.hasOwn(resultado, "plano"), false);
});
