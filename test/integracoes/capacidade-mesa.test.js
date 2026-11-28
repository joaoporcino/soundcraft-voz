import test from "node:test";
import assert from "node:assert/strict";
import { resolverCapacidadeMesa } from "../../src/integracoes/capacidade-mesa.js";

const MESA = Object.freeze({ tipo: "modelo.equipamento_mesa", id: "mesa-fixture", escopo: "escopo-fixture" });
const CONTEXTO = Object.freeze({
  modelo: "modelo-fixture",
  firmware: "firmware-fixture",
  adapter: "adapter-fixture",
  versaoAdapter: "1-fixture",
  geracao: "geracao-fixture",
});

function criarCapacidade({
  mesa = { ...MESA },
  recurso = "recurso.fixture",
  operacao = { id: "fixture.consultar", direcao: "leitura" },
  contextoAvaliacao = { ...CONTEXTO },
  suporteMesa = "suportado",
  suporteAdapter = "suportado",
  restricoes = {},
  evidencia = [{ origem: "fonte-fixture", metodo: "fixture", afirmacao: "declaração de teste", escopo: {}, versoes: {} }],
} = {}) {
  return { mesa, recurso, operacao, contextoAvaliacao, suporteMesa, suporteAdapter, restricoes, evidencia };
}

function consultar(capacidades, operacao = { id: "fixture.consultar", direcao: "leitura" }) {
  return resolverCapacidadeMesa({
    capacidades,
    mesa: { tipo: MESA.tipo, id: MESA.id, escopo: MESA.escopo },
    recurso: "recurso.fixture",
    operacao,
    contextoAvaliacao: { ...CONTEXTO },
  });
}

test("resolve declaração única por igualdade estrutural da chave completa", () => {
  const declaracao = criarCapacidade({
    mesa: { escopo: MESA.escopo, id: MESA.id, tipo: MESA.tipo },
    contextoAvaliacao: { geracao: CONTEXTO.geracao, adapter: CONTEXTO.adapter, modelo: CONTEXTO.modelo, versaoAdapter: CONTEXTO.versaoAdapter, firmware: CONTEXTO.firmware },
  });
  const resultado = consultar([declaracao]);

  assert.equal(resultado.estado, "encontrada");
  assert.equal(resultado.capacidade.suporteMesa, "suportado");
  assert.equal(resultado.capacidade.suporteAdapter, "suportado");
  assert.deepEqual(resultado.capacidade.evidencia, declaracao.evidencia);
  assert.equal(Object.hasOwn(resultado, "liberada"), false);
  assert.notEqual(resultado.capacidade, declaracao);
});

test("ausência de correspondência não é declarada como não suportada", () => {
  const resultado = consultar([]);

  assert.deepEqual(resultado, { estado: "ausente" });
});

test("duplicidade para a mesma chave é ambígua, mesmo com estados iguais", () => {
  const registro = criarCapacidade();

  assert.deepEqual(consultar([registro, structuredClone(registro)]), { estado: "ambigua" });
});

test("leitura e escrita são operações distintas com estados de suporte independentes", () => {
  const leitura = criarCapacidade({ operacao: { id: "fixture.consultar", direcao: "leitura" } });
  const escrita = criarCapacidade({
    operacao: { id: "fixture.definir", direcao: "escrita" },
    suporteMesa: "suportado",
    suporteAdapter: "desconhecido",
  });

  const resultadoLeitura = consultar([leitura, escrita]);
  const resultadoEscrita = consultar([leitura, escrita], { id: "fixture.definir", direcao: "escrita" });

  assert.equal(resultadoLeitura.estado, "encontrada");
  assert.deepEqual([resultadoLeitura.capacidade.suporteMesa, resultadoLeitura.capacidade.suporteAdapter], ["suportado", "suportado"]);
  assert.equal(resultadoEscrita.estado, "encontrada");
  assert.deepEqual([resultadoEscrita.capacidade.suporteMesa, resultadoEscrita.capacidade.suporteAdapter], ["suportado", "desconhecido"]);
});

test("diferença de mesa, contexto ou operação não usa fallback", () => {
  const registro = criarCapacidade({
    mesa: { ...MESA, id: "outra-mesa" },
  });
  assert.deepEqual(consultar([registro]), { estado: "ausente" });
  assert.deepEqual(consultar([criarCapacidade({ contextoAvaliacao: { ...CONTEXTO, firmware: "outro" } })]), { estado: "ausente" });
  assert.deepEqual(consultar([criarCapacidade({ operacao: { id: "fixture.definir", direcao: "escrita" } })]), { estado: "ausente" });
});

test("falha fechada para declaração ou consulta malformada", () => {
  const comCampoExtra = criarCapacidade();
  comCampoExtra.campoExtra = true;
  assert.deepEqual(consultar([criarCapacidade({ suporteMesa: "talvez" })]), { estado: "invalida" });
  assert.deepEqual(consultar([criarCapacidade({ evidencia: [undefined] })]), { estado: "invalida" });
  assert.deepEqual(consultar([comCampoExtra]), { estado: "invalida" });
  assert.deepEqual(consultar([criarCapacidade()], { id: "fixture.definir", direcao: "mista" }), { estado: "invalida" });
  assert.deepEqual(resolverCapacidadeMesa({ capacidades: [], mesa: MESA, recurso: "recurso.fixture", operacao: { id: "r", direcao: "leitura" }, contextoAvaliacao: null }), { estado: "invalida" });
});

test("getter nos campos de entrada não é executado", () => {
  let leituras = 0;
  const consulta = {
    capacidades: [criarCapacidade()],
    mesa: { ...MESA },
    recurso: "recurso.fixture",
    operacao: { id: "fixture.consultar", direcao: "leitura" },
    contextoAvaliacao: { ...CONTEXTO },
  };
  Object.defineProperty(consulta, "recurso", { enumerable: true, get() { leituras += 1; throw new Error("getter inesperado"); } });

  assert.deepEqual(resolverCapacidadeMesa(consulta), { estado: "invalida" });
  assert.equal(leituras, 0);
});
