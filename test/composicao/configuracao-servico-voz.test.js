import assert from "node:assert/strict";
import test from "node:test";
import { configuracaoEfetivaServicoVoz } from "../../src/composicao/configuracao-servico-voz.js";
import { servicoVozVazio } from "../../src/dominio/voz/configuracao-servico-voz.js";

test("o ambiente prevalece por campo e a presença do Jev não lê a chave", () => {
  const servico = {
    transcricao: { python: "python-salvo", modelo: "modelo-salvo" },
    interpretacao: { confiancaMinima: 0.5, maximoAcoes: 4, limiarSim: 0.9, limiarNao: 0.4, passo: 3 },
  };
  const ambiente = {
    SOUNDCRAFT_PYTHON: "python-local", SOUNDCRAFT_PARAKEET_MODELO: "modelo-local",
    SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "2",
    SOUNDCRAFT_VOZ_NOUL_SIM: "0.8", SOUNDCRAFT_VOZ_NOUL_NAO: "0.1",
    get TYPESAFE_API_KEY() { throw new Error("leitura da chave"); },
  };
  assert.deepEqual(configuracaoEfetivaServicoVoz({ servico, ambiente }), {
    python: "python-local", modelo: "modelo-local", confiancaMinima: 0, maximoAcoes: 2,
    limiaresNoul: { sim: 0.8, nao: 0.1 }, passo: 3, credencialJev: "presente",
  });
  assert.deepEqual(configuracaoEfetivaServicoVoz({ servico, ambiente: { SOUNDCRAFT_PYTHON: "" } }), {
    python: undefined, modelo: "modelo-salvo", confiancaMinima: 0.5, maximoAcoes: 4,
    limiaresNoul: { sim: 0.9, nao: 0.4 }, passo: 3, credencialJev: "ausente",
  });
  assert.equal(configuracaoEfetivaServicoVoz({ servico: servicoVozVazio(), ambiente: {} }).passo, undefined);
});
