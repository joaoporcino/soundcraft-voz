import test from "node:test";
import assert from "node:assert/strict";
import { validarSemanticaLote } from "../../src/harness/validar-semantica-lote.js";

function criarAcao(posicao, operacao, parametros) {
  return { posicao, operacao_id: operacao.id, parametros, trecho: "fixture local" };
}

function preparar(operacoes, acoes) {
  return {
    preflight: { valido: true, plano: { acoes } },
    catalogo: { operacoes },
  };
}

function parametro(nome, tipo, restricoes = {}) {
  return { nome, tipo, obrigatorio: true, restricoes };
}

function operacao(id, parametros) {
  return { id, parametros };
}

test("nulidade escalar não dispensa validação das restrições declaradas", () => {
  const op = operacao("fixture", [parametro("x", "enum", { nulo_permitido: true })]);
  assert.equal(validarSemanticaLote(preparar([op], [criarAcao(1, op, { x: null })])).erro, "enum_obrigatorio");
  op.parametros[0].restricoes = { nulo_permitido: "true", enum: ["a"] };
  assert.equal(validarSemanticaLote(preparar([op], [criarAcao(1, op, { x: null })])).erro, "nulo_permitido_invalido");
});

test("enum e limites inclusivos são aplicados às declarações escalares", () => {
  const op = operacao("fixture", [
    parametro("modo", "enum", { enum: ["mono", "estereo"] }),
    parametro("nivel", "numero", { minimo: -12, maximo: 6, unidade: "fixture-unidade" }),
  ]);
  const validar = (modo, nivel) => validarSemanticaLote(preparar([op], [criarAcao(1, op, { modo, nivel })]));

  assert.deepEqual(validar("mono", -12), { estado: "valido_no_recorte" });
  assert.deepEqual(validar("estereo", 6), { estado: "valido_no_recorte" });
  assert.deepEqual(validar("surround", 0), { estado: "invalido", erro: "valor_fora_enum", posicao: 1, parametro: "modo" });
  assert.deepEqual(validar("mono", -12.01), { estado: "invalido", erro: "valor_abaixo_minimo", posicao: 1, parametro: "nivel" });
  assert.deepEqual(validar("mono", 6.01), { estado: "invalido", erro: "valor_acima_maximo", posicao: 1, parametro: "nivel" });
});

test("enum sem lista é inválido e não aceita qualquer escalar", () => {
  const op = operacao("fixture", [parametro("modo", "enum")]);
  const entrada = preparar([op], [criarAcao(1, op, { modo: "qualquer" })]);

  assert.deepEqual(validarSemanticaLote(entrada), {
    estado: "invalido",
    erro: "enum_obrigatorio",
    posicao: 1,
    parametro: "modo",
  });
});

test("restrições malformadas e desconhecidas falham fechadas", () => {
  const casos = [
    { parametro: parametro("x", "numero", { minimo: 4, maximo: 3 }), erro: "intervalo_incoerente" },
    { parametro: parametro("x", "texto", { minimo: 1 }), erro: "limite_tipo_invalido" },
    { parametro: parametro("x", "booleano", { enum: ["sim"] }), erro: "enum_tipo_invalido" },
    { parametro: parametro("x", "numero", { enum: [] }), erro: "enum_invalido" },
    { parametro: parametro("x", "numero", { unidade: " " }), erro: "unidade_invalida" },
    { parametro: parametro("x", "numero", { teto: 10 }), erro: "restricao_desconhecida" },
  ];
  for (const { parametro: definicao, erro } of casos) {
    const op = operacao("fixture", [definicao]);
    const valor = definicao.tipo === "texto" ? "1" : definicao.tipo === "booleano" ? true : 1;
    const resultado = validarSemanticaLote(preparar([op], [criarAcao(1, op, { x: valor })]));
    assert.deepEqual(resultado, { estado: "invalido", erro, posicao: 1, parametro: "x" });
  }
});

test("limites ausentes não são inferidos e restrições explícitas válidas passam", () => {
  const op = operacao("fixture", [parametro("nivel", "numero", { unidade: "unidade-fixture" })]);
  const entrada = preparar([op], [criarAcao(1, op, { nivel: 1e9 })]);

  assert.deepEqual(validarSemanticaLote(entrada), { estado: "valido_no_recorte" });
});

test("objetos e listas são validados pelo schema declarado", () => {
  const schema = {
    type: "object", properties: { valor: { type: "number" } }, required: ["valor"], additionalProperties: false,
  };
  const op = operacao("fixture", [
    parametro("nivel", "objeto", { schema }),
    parametro("rotas", "lista", { schema: { type: "array", items: { type: "string" }, minItems: 1 } }),
  ]);
  const validar = (nivel, rotas) => validarSemanticaLote(preparar([op], [criarAcao(1, op, { nivel, rotas })]));

  assert.deepEqual(validar({ valor: 1 }, ["a"]), { estado: "valido_no_recorte" });
  assert.deepEqual(validar({ valor: "1" }, ["a"]), {
    estado: "invalido", erro: "tipo_parametro_invalido", posicao: 1, parametro: "nivel", caminho: "valor",
  });
  assert.deepEqual(validar({ valor: 1 }, []), {
    estado: "invalido", erro: "itens_insuficientes", posicao: 1, parametro: "rotas",
  });
});

test("enum sobre referência não é confundido com resolução estrutural", () => {
  const op = operacao("fixture", [parametro("canal", "referencia", {
    tipo: "modelo.canal",
    enum: [{ tipo: "modelo.canal", id: "canal-fixture", escopo: "mesa-fixture" }],
  })]);
  const entrada = preparar([op], [criarAcao(1, op, {
    canal: { tipo: "modelo.canal", id: "canal-fixture", escopo: "mesa-fixture" },
  })]);

  assert.deepEqual(validarSemanticaLote(entrada), {
    estado: "incompleto",
    pendencias: [{ posicao: 1, parametro: "canal", motivo: "enum_para_referencia_nao_avaliado" }],
  });
});

test("objeto não é declarado validado se schema estiver ausente ou malformado", () => {
  for (const [restricoes, erro] of [[{}, "schema_obrigatorio"], [{ schema: "não é objeto" }, "schema_invalido"]]) {
    const op = operacao("fixture", [parametro("payload", "objeto", restricoes)]);
    assert.deepEqual(validarSemanticaLote(preparar([op], [criarAcao(1, op, { payload: {} })])), {
      estado: "invalido", erro, posicao: 1, parametro: "payload",
    });
  }
});

test("parâmetro obrigatório ausente em preflight forjado é recusado", () => {
  const op = operacao("fixture", [parametro("nivel", "numero")]);
  assert.deepEqual(validarSemanticaLote(preparar([op], [criarAcao(1, op, {})])), {
    estado: "invalido", erro: "parametro_obrigatorio_ausente", posicao: 1, parametro: "nivel",
  });
});

test("invalidade em ação posterior invalida o lote sem resultado parcial", () => {
  const op = operacao("fixture", [parametro("nivel", "numero", { minimo: -5, maximo: 5 })]);
  const entrada = preparar([op], [
    criarAcao(1, op, { nivel: 2 }),
    criarAcao(2, op, { nivel: 6 }),
  ]);

  assert.deepEqual(validarSemanticaLote(entrada), {
    estado: "invalido",
    erro: "valor_acima_maximo",
    posicao: 2,
    parametro: "nivel",
  });
});

test("preflight inválido não pode ser tratado como semântica validada", () => {
  assert.deepEqual(validarSemanticaLote({ preflight: { valido: false }, catalogo: { operacoes: [] } }), {
    estado: "incompleto",
    motivo: "preflight_ou_catalogo_indisponivel",
  });
});
