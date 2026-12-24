import assert from "node:assert/strict";
import test from "node:test";
import {
  alterarServicoVoz, descreverServicoVoz, servicoVozValido, servicoVozVazio,
} from "../../../src/dominio/voz/configuracao-servico-voz.js";

test("o serviço de voz valida os caminhos, adapters e limites da configuração parcial", () => {
  const vazio = servicoVozVazio();
  const parcial = alterarServicoVoz(vazio, { revisao: 0, limiarNao: 0.4, confiancaMinima: 0, passo: 100 });
  assert.deepEqual(descreverServicoVoz(parcial, "presente").faltam, {
    escutar: ["python", "modelo", "maximoAcoes"], cadastrar: ["python", "modelo", "maximoAcoes", "limiarSim"],
  });
  for (const valores of [
    { python: "a\nb" }, { modelo: "x".repeat(4097) }, { python: " " }, { confiancaMinima: 1.1 },
    { maximoAcoes: 0 }, { maximoAcoes: 1.5 }, { passo: 0 }, { passo: 101 }, { limiarNao: -1 },
    { limiarSim: 0.4 }, { limiarSim: 0.3 }, { limpar: ["adapter"] }, { limpar: ["passo"], passo: 2 },
  ]) {
    assert.throws(() => alterarServicoVoz(parcial, { revisao: parcial.revisao, ...valores }), /configuracao_voz_invalida/);
  }
  assert.equal(servicoVozValido({ ...parcial, transcricao: { adapter: "outro" } }), false);
  assert.equal(servicoVozValido({ ...parcial, interpretacao: { adapter: "outro" } }), false);
  assert.equal(servicoVozValido({ ...parcial, credencialJev: "presente" }), false);
});
