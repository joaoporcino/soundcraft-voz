import test from "node:test";
import assert from "node:assert/strict";
import { avaliarCapacidadeMesa } from "../../src/integracoes/avaliar-capacidade-mesa.js";

function criarResolucao(overrides = {}) {
  const capacidade = {
    mesa: { tipo: "modelo.equipamento_mesa", id: "mesa-fixture", escopo: "escopo-fixture" },
    recurso: "recurso.fixture",
    operacao: { id: "op.fixture.escrita", direcao: "escrita" },
    contextoAvaliacao: { modelo: "fixture", adapter: "adapter-fixture", versaoAdapter: "1-fixture" },
    suporteMesa: "suportado",
    suporteAdapter: "suportado",
    restricoes: {},
    evidencia: [{ origem: "manual-fixture", metodo: "documento", afirmacao: "afirmação fixture", escopo: { modelo: "fixture" }, versoes: {} }],
    ...overrides,
  };
  return { estado: "encontrada", capacidade };
}

test("classifica candidata somente após verificador injetado aceitar evidências", () => {
  let chamada;
  const resolucao = criarResolucao();
  const resultado = avaliarCapacidadeMesa(resolucao, {
    verificarEvidencias: (evidencias, capacidade) => {
      chamada = { evidencias, capacidade };
      return true;
    },
  });

  assert.deepEqual(resultado, { estado: "candidata" });
  assert.deepEqual(chamada.evidencias, resolucao.capacidade.evidencia);
  assert.deepEqual(chamada.capacidade, resolucao.capacidade);
  assert.notEqual(chamada.capacidade, resolucao.capacidade);
  assert.equal(Object.hasOwn(resultado, "liberada"), false);
});

test("recusa suporte declarado não suportado sem chamar verificador", () => {
  for (const [campo, motivo] of [
    ["suporteMesa", "mesa_nao_suportada"],
    ["suporteAdapter", "adapter_nao_suportado"],
  ]) {
    let chamadas = 0;
    const resultado = avaliarCapacidadeMesa(criarResolucao({ [campo]: "nao_suportado" }), {
      verificarEvidencias: () => { chamadas += 1; return true; },
    });
    assert.deepEqual(resultado, { estado: "negada", motivos: [motivo] });
    assert.equal(chamadas, 0);
  }
});

test("falha fechada se suporte da mesa ou adapter estiver desconhecido", () => {
  for (const campo of ["suporteMesa", "suporteAdapter"]) {
    let chamadas = 0;
    const resultado = avaliarCapacidadeMesa(criarResolucao({ [campo]: "desconhecido" }), {
      verificarEvidencias: () => { chamadas += 1; return true; },
    });
    assert.deepEqual(resultado, { estado: "desconhecida", motivo: "suporte_desconhecido" });
    assert.equal(chamadas, 0);
  }
});

test("evidência ausente, malformada ou não verificada não gera candidata", () => {
  assert.deepEqual(avaliarCapacidadeMesa(criarResolucao({ evidencia: [] }), {
    verificarEvidencias: () => true,
  }), { estado: "desconhecida", motivo: "evidencia_ausente" });
  assert.deepEqual(avaliarCapacidadeMesa(criarResolucao({ evidencia: [null] }), {
    verificarEvidencias: () => true,
  }), { estado: "invalida", motivo: "evidencia_invalida" });
  assert.deepEqual(avaliarCapacidadeMesa(criarResolucao(), {}), {
    estado: "desconhecida",
    motivo: "verificador_evidencia_ausente",
  });
  assert.deepEqual(avaliarCapacidadeMesa(criarResolucao(), { verificarEvidencias: () => false }), {
    estado: "desconhecida",
    motivo: "evidencia_nao_verificada",
  });
  assert.deepEqual(avaliarCapacidadeMesa(criarResolucao(), { verificarEvidencias: () => { throw new Error("falha fixture"); } }), {
    estado: "desconhecida",
    motivo: "falha_no_verificador_evidencia",
  });
});

test("preserva restrições ausentes como desconhecidas e não libera execução", () => {
  const resultado = avaliarCapacidadeMesa(criarResolucao({ restricoes: {} }), { verificarEvidencias: () => true });

  assert.deepEqual(resultado, { estado: "candidata" });
  assert.equal(Object.hasOwn(resultado, "liberada"), false);
  assert.equal(Object.hasOwn(resultado, "autorizada"), false);
});

test("resultado de resolução ausente, ambígua ou inválida nunca é candidato", () => {
  for (const estado of ["ausente", "ambigua", "invalida"]) {
    assert.deepEqual(avaliarCapacidadeMesa({ estado }, { verificarEvidencias: () => true }), {
      estado: "bloqueada",
      motivo: estado,
    });
  }
});

test("não invoca getters em declaração ou evidência", () => {
  let chamadas = 0;
  const resolucao = criarResolucao();
  Object.defineProperty(resolucao.capacidade.evidencia[0], "origem", {
    enumerable: true,
    get() { chamadas += 1; throw new Error("getter inesperado"); },
  });

  assert.deepEqual(avaliarCapacidadeMesa(resolucao, { verificarEvidencias: () => true }), {
    estado: "invalida",
  });
  assert.equal(chamadas, 0);
});
