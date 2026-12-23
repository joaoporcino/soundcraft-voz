import test from "node:test";
import assert from "node:assert/strict";
import {
  definirVinculoComputador, removerVinculoComputador, situacaoEntradaComputador, vinculosComputadorValidos,
} from "../../../src/dominio/voz/vinculo-entrada-computador.js";

const ana = { pessoa: "ana", dispositivo: "Interface Fictícia", api: "Windows WASAPI", via: 2, canalMesa: 7 };
const entrada = (mudancas = {}) => ({ nome: "Interface Fictícia", api: "Windows WASAPI", canais: 2, ...mudancas });

test("um vínculo por pessoa e uma pessoa por dispositivo, API e via", () => {
  const definido = definirVinculoComputador([], ana);
  assert.deepEqual(definido.vinculos, [ana]);
  assert.deepEqual(definirVinculoComputador(definido.vinculos, ana).inalterado, true);
  // O apelido da API e a caixa do nome não contornam a ocupação.
  const outra = { pessoa: "bia", dispositivo: " interface fictícia ", api: "wasapi", via: 2 };
  assert.deepEqual(definirVinculoComputador(definido.vinculos, outra).recusa, { motivo: "via_ocupada", pessoa: "ana" });
  assert.equal(definirVinculoComputador(definido.vinculos, { ...outra, via: 1 }).vinculos.length, 2);
  const trocado = definirVinculoComputador(definido.vinculos, { pessoa: "ana", dispositivo: "Headset", api: "MME", via: 1 });
  assert.deepEqual(trocado.vinculos, [{ pessoa: "ana", dispositivo: "Headset", api: "MME", via: 1 }]);
  assert.deepEqual(removerVinculoComputador(definido.vinculos, "ana"), { vinculos: [] });
  assert.equal(removerVinculoComputador(definido.vinculos, "bia"), undefined);
});

test("faixas de via e canal da mesa e listas repetidas são recusadas", () => {
  for (const mudanca of [{ via: 0 }, { via: 65 }, { via: 1.5 }, { canalMesa: 0 }, { canalMesa: 25 }, { dispositivo: "  " }, { api: "" }]) {
    assert.deepEqual(definirVinculoComputador([], { ...ana, ...mudanca }).recusa, { motivo: "alteracao_invalida" });
  }
  assert.equal(vinculosComputadorValidos([ana, { ...ana, via: 1 }]), false);
  assert.equal(vinculosComputadorValidos([ana, { ...ana, pessoa: "bia" }]), false);
  assert.equal(vinculosComputadorValidos([ana, { ...ana, pessoa: "bia", via: 1 }]), true);
});

test("situação distingue disponível, ausente, ambíguo, via indisponível e não verificado", () => {
  assert.equal(situacaoEntradaComputador(ana, [entrada()]), "disponivel");
  assert.equal(situacaoEntradaComputador(ana, [entrada({ canais: null })]), "disponivel");
  assert.equal(situacaoEntradaComputador(ana, []), "ausente");
  assert.equal(situacaoEntradaComputador(ana, [entrada({ api: "MME" })]), "ausente");
  assert.equal(situacaoEntradaComputador(ana, [entrada(), entrada()]), "ambiguo");
  assert.equal(situacaoEntradaComputador(ana, [entrada({ canais: 1 })]), "via_indisponivel");
  assert.equal(situacaoEntradaComputador(ana, null), "nao_verificado");
});
