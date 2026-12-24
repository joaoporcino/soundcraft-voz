import test from "node:test";
import assert from "node:assert/strict";
import { campoInvalidoCadastroInstalacao } from "../../../src/dominio/instalacao/cadastro-instalacao.js";
import {
  definirVinculoRetorno, equipamentoRecebeAudio, removerVinculoRetorno,
} from "../../../src/dominio/instalacao/vinculo-retorno.js";

function documento(retornosNoMixer) {
  return {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: "mesa", tipo: "mesa_digital", marca: "Fictícia", modelo: "Base", portas: [], saidasLogicas: [] },
    equipamentos: ["fone", "caixa"].map((id) => ({ id, tipo: "fone", nome: id, portas: [{ id: "p10" }] })),
    conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [],
    ...(retornosNoMixer === undefined ? {} : { retornosNoMixer }),
  };
}

test("RETORNO-VINCULO: documento aceita a coleção ausente, um AUX ou dois e o mesmo AUX em dois equipamentos", () => {
  assert.equal(campoInvalidoCadastroInstalacao(documento()), null);
  assert.equal(campoInvalidoCadastroInstalacao(documento([
    { equipamento: "fone", auxiliares: [1, 10] }, { equipamento: "caixa", auxiliares: [1] },
  ])), null);
});

test("RETORNO-VINCULO: documento recusa AUX fora da faixa ou da ordem, equipamento ausente e repetido", () => {
  const recusa = (itens, campo) => assert.equal(campoInvalidoCadastroInstalacao(documento(itens)), campo);
  for (const auxiliares of [undefined, [], [0], [11], [1.5], ["1"], [2, 2], [4, 3], [1, 2, 3]]) {
    recusa([{ equipamento: "fone", auxiliares }], "retornosNoMixer[0].auxiliares");
  }
  recusa([{ equipamento: "ausente", auxiliares: [1] }], "retornosNoMixer[0]");
  recusa([{ equipamento: "fone", auxiliares: [1] }, { equipamento: "fone", auxiliares: [2] }], "retornosNoMixer[1]");
  recusa({}, "retornosNoMixer");
});

test("RETORNO-VINCULO: definir ordena, substitui e reconhece o mesmo valor; remover ausente não devolve lista", () => {
  const itens = [{ equipamento: "fone", auxiliares: [1] }];
  assert.deepEqual(definirVinculoRetorno(itens, { equipamento: "fone", auxiliares: [6, 5] }).retornos,
    [{ equipamento: "fone", auxiliares: [5, 6] }]);
  assert.deepEqual(itens, [{ equipamento: "fone", auxiliares: [1] }]);
  assert.equal(definirVinculoRetorno(itens, { equipamento: "fone", auxiliares: [1] }).inalterado, true);
  assert.equal(definirVinculoRetorno(itens, { equipamento: "caixa", auxiliares: [1] }).retornos.length, 2);
  for (const auxiliares of [[3, 3], [0], [11], []]) {
    assert.deepEqual(definirVinculoRetorno(itens, { equipamento: "fone", auxiliares }).recusa,
      { motivo: "alteracao_invalida" });
  }
  assert.deepEqual(removerVinculoRetorno(itens, { equipamento: "fone" }), { retornos: [] });
  assert.equal(removerVinculoRetorno(itens, { equipamento: "caixa" }), undefined);
});

test("RETORNO-VINCULO: recebe áudio quem tem porta de entrada, ambas ou sem função", () => {
  const com = (...funcoes) => equipamentoRecebeAudio({ portas: funcoes.map((funcaoAudio) => ({ funcaoAudio })) });
  assert.deepEqual([com("entrada"), com("ambas"), com(undefined), com("saida"), com("saida", "entrada"), com()],
    [true, true, true, false, true, false]);
});
