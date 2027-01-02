import assert from "node:assert/strict";
import test from "node:test";
import { lerExcecoes, limiteDaSaida, limiteFerido, temposDoPedido } from "../../../src/dominio/voz/limites-do-pedido.js";
import { alterarServicoVoz, servicoVozValido, servicoVozVazio } from "../../../src/dominio/voz/configuracao-servico-voz.js";

const LIMITES = { nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10, excecoesAuxiliares: "3=80/15, 5=60" };

test("LIMITES-VOZ: a master, os auxiliares e a exceção têm cada um o seu limite", () => {
  assert.deepEqual(limiteDaSaida(LIMITES, "principal"), { maximo: 75, passo: 5 });
  assert.deepEqual(limiteDaSaida(LIMITES, "aux-1"), { maximo: 70, passo: 10 });
  assert.deepEqual(limiteDaSaida(LIMITES, "aux-3"), { maximo: 80, passo: 15 });
  assert.deepEqual(limiteDaSaida(LIMITES, "aux-5"), { maximo: 60, passo: 10 });
  assert.deepEqual(limiteDaSaida({}, "aux-5"), { maximo: undefined, passo: undefined });
  for (const texto of ["", "3", "3=", "0=50", "3=0", "3=101", "3=80/0", "3=80, 3=70", "aux-3=80", "3=80,"]) {
    assert.equal(lerExcecoes(texto), null, texto);
  }
});

test("LIMITES-VOZ: subir além do máximo recusa, abaixar nunca fere o máximo e o passo pede confirmação", () => {
  const limite = { maximo: 70, passo: 10 };
  const ferido = (anterior, valor) => limiteFerido(limite, { anterior, valor });
  assert.deepEqual([ferido(65, 70), ferido(65, 71), ferido(90, 85), ferido(90, 95), ferido(90, 60)],
    [null, "maximo", null, "maximo", "passo"]);
  assert.deepEqual([ferido(50, 60), ferido(50, 61), ferido(50, 39), ferido(undefined, 50), ferido(undefined, 71)],
    [null, "passo", "passo", "passo", "maximo"]);
  assert.equal(limiteFerido({}, { anterior: 0, valor: 100 }), null);
});

test("LIMITES-VOZ: o registro valida, guarda e limpa os limites, e o tempo ausente usa o padrão", () => {
  const vazio = servicoVozVazio();
  assert.equal("limites" in vazio, false);
  const salvo = { ...alterarServicoVoz(vazio, { revisao: 0, ...LIMITES, atrasoMaximoS: 30 }), revisao: 1 };
  assert.deepEqual(salvo.limites, { ...LIMITES, atrasoMaximoS: 30 });
  assert.ok(servicoVozValido(salvo));
  assert.equal(alterarServicoVoz(salvo, { revisao: 1, nivelMaster: 75 }), salvo);
  const semExcecao = alterarServicoVoz(salvo, { revisao: 1, limpar: ["excecoesAuxiliares"] });
  assert.equal("excecoesAuxiliares" in semExcecao.limites, false);
  for (const valores of [{ nivelMaster: 0 }, { passoAuxiliares: 101 }, { nivelAuxiliares: 50.5 }, { excecoesAuxiliares: "x" },
    { atrasoMaximoS: 2 }, { duracaoMaximaS: 9 }, { silencioMaximoS: 301 }]) {
    assert.throws(() => alterarServicoVoz(vazio, { revisao: 0, ...valores }), /configuracao_voz_invalida/);
  }
  assert.equal(servicoVozValido({ ...salvo, limites: { passo: 3 } }), false);
  assert.deepEqual(temposDoPedido(salvo.limites), { atrasoMaximoMs: 30_000, duracaoMaximaMs: 120_000, silencioMaximoMs: 20_000 });
});
