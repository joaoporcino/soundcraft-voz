import test from "node:test";
import assert from "node:assert/strict";
import { campoInvalidoCadastroInstalacao } from "../../../src/dominio/instalacao/cadastro-instalacao.js";
import {
  definirVinculo, portaVinculavel, proximaRevisaoVinculos, removerVinculo, situacaoVinculo,
} from "../../../src/dominio/instalacao/vinculo-entrada.js";

function documento(fontesNoMixer, extras = {}) {
  return {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: { id: "mesa", tipo: "mesa_digital", marca: "Fictícia", modelo: "Base", portas: [], saidasLogicas: [] },
    equipamentos: ["mic", "violao"].map((id) => ({ id, tipo: "microfone", nome: id, portas: [{ id: "xlr" }, { id: "p10" }] })),
    conexoesPortas: [], fontesNoMixer, retornosDeOuvido: [], ...extras,
  };
}
const mic = { equipamento: "mic", porta: "xlr" };

test("documento aceita entrada de 1 a 20 e canais de 1 a 24, com canais opcionais quando há entrada", () => {
  assert.equal(campoInvalidoCadastroInstalacao(documento([
    { ...mic, entradaFisica: 1 }, { equipamento: "violao", porta: "xlr", entradaFisica: 20, canaisMesaInformados: [1, 24] },
    { equipamento: "violao", porta: "p10", canaisMesaInformados: [7] },
  ], { revisaoVinculos: 3 })), null);
  // Itens do levantamento sem porta nem entrada continuam válidos.
  assert.equal(campoInvalidoCadastroInstalacao(documento([{ equipamento: "mic", canaisMesaInformados: [32] }])), null);
});

test("documento recusa entrada fora da faixa, porta inexistente, duplicidade e canais inválidos", () => {
  const recusa = (fontes, campo, extras) => assert.equal(campoInvalidoCadastroInstalacao(documento(fontes, extras)), campo);
  for (const entradaFisica of [0, 21, 1.5, "5", null]) recusa([{ ...mic, entradaFisica }], "fontesNoMixer[0].entradaFisica");
  recusa([{ equipamento: "mic", porta: "ausente", entradaFisica: 1 }], "fontesNoMixer[0].porta");
  recusa([{ ...mic, entradaFisica: 1 }, { ...mic, entradaFisica: 2 }], "fontesNoMixer[1].porta");
  recusa([{ ...mic, entradaFisica: 1 }, { equipamento: "violao", porta: "xlr", entradaFisica: 1 }], "fontesNoMixer[1].entradaFisica");
  for (const canaisMesaInformados of [[], [25], [2, 2], [0]]) recusa([{ ...mic, canaisMesaInformados }], "fontesNoMixer[0].canaisMesaInformados");
  recusa([mic], "fontesNoMixer[0].canaisMesaInformados");
  recusa([], "revisaoVinculos", { revisaoVinculos: -1 });
});

test("porta vinculável é a do equipamento que entrega sinal", () => {
  const equipamento = { portas: [{ id: "a" }, { id: "b", funcaoAudio: "saida" }, { id: "c", funcaoAudio: "ambas" },
    { id: "d", funcaoAudio: "entrada" }] };
  assert.deepEqual(["a", "b", "c", "d", "z"].map((porta) => portaVinculavel(equipamento, porta)), [true, true, true, false, false]);
});

test("definir substitui entrada e canal, sem alterar a lista recebida nem repetir valores iguais", () => {
  const fontes = [{ ...mic, entradaFisica: 5, canaisMesaInformados: [5], origemDoPatch: null }];
  const troca = definirVinculo(fontes, { ...mic, entrada: 6 });
  assert.deepEqual(troca.fontes, [{ ...mic, entradaFisica: 6, origemDoPatch: null }]);
  assert.equal(fontes[0].entradaFisica, 5);
  assert.deepEqual(definirVinculo(fontes, { ...mic, canal: 8 }).vinculo, { ...mic, canaisMesaInformados: [8] });
  assert.equal(definirVinculo(fontes, { ...mic, entrada: 5, canal: 5 }).inalterado, true);
});

test("definir completa o único item sem porta preservando os canais e os demais campos", () => {
  const legado = { equipamento: "mic", canaisMesaInformados: [3, 4], nota: "palco" };
  assert.deepEqual(definirVinculo([legado], { ...mic, entrada: 2 }).fontes,
    [{ ...legado, porta: "xlr", entradaFisica: 2 }]);
  assert.deepEqual(definirVinculo([legado], { ...mic, canal: 9 }).vinculo.canaisMesaInformados, [9]);
});

test("definir recusa entrada ocupada, item ambíguo, faixa inválida e pedido sem entrada nem canal", () => {
  const legado = { equipamento: "mic", canaisMesaInformados: [1] };
  const fontes = [{ equipamento: "violao", porta: "xlr", entradaFisica: 5 }];
  assert.deepEqual(definirVinculo(fontes, { ...mic, entrada: 5 }).recusa, { motivo: "entrada_ocupada", equipamento: "violao" });
  assert.deepEqual(definirVinculo([legado, legado], { ...mic, entrada: 1 }).recusa, { motivo: "fonte_ambigua" });
  for (const pedido of [{}, { entrada: 0 }, { entrada: 21 }, { canal: 25 }, { entrada: 1, canal: 0 }]) {
    assert.deepEqual(definirVinculo(fontes, { ...mic, ...pedido }).recusa, { motivo: "alteracao_invalida" });
  }
});

test("remover retira só o par pedido e recusa o último item de uma escolha de retorno", () => {
  const fontes = [{ ...mic, entradaFisica: 1 }, { equipamento: "mic", porta: "p10", entradaFisica: 2 }];
  assert.deepEqual(removerVinculo(fontes, mic).fontes, [fontes[1]]);
  assert.equal(removerVinculo(fontes, { equipamento: "violao", porta: "xlr" }), undefined);
  assert.deepEqual(removerVinculo(fontes, mic, [{ equipamento: "mic" }]).fontes, [fontes[1]]);
  assert.deepEqual(removerVinculo([fontes[0]], mic, [{ equipamento: "mic" }]).recusa, { motivo: "vinculo_em_uso" });
});

test("situação compara o vínculo com as rotas de entrada do patch", () => {
  const rotas = [{ tipo: "entrada", destino: 9, origem: 5 }, { tipo: "entrada", destino: 7, origem: 5 },
    { tipo: "aux", destino: 1, origem: 6 }, { tipo: "entrada", destino: 2, origem: null }];
  const situacao = (dados, patch = rotas) => situacaoVinculo(dados, patch);
  assert.deepEqual(situacao({ entradaFisica: 5 }, null), { canaisPatch: null, situacao: "sem_patch" });
  assert.deepEqual(situacao({ canaisMesaInformados: [7] }), { canaisPatch: [], situacao: "sem_entrada" });
  assert.deepEqual(situacao({ entradaFisica: 6 }), { canaisPatch: [], situacao: "entrada_sem_rota" });
  assert.deepEqual(situacao({ entradaFisica: 5 }), { canaisPatch: [7, 9], situacao: "confere" });
  assert.deepEqual(situacao({ entradaFisica: 5, canaisMesaInformados: [9] }), { canaisPatch: [7, 9], situacao: "confere" });
  assert.deepEqual(situacao({ entradaFisica: 5, canaisMesaInformados: [7, 8] }), { canaisPatch: [7, 9], situacao: "divergente" });
});

test("revisão dos vínculos parte de zero e não estoura o inteiro seguro", () => {
  assert.equal(proximaRevisaoVinculos(), 1);
  assert.throws(() => proximaRevisaoVinculos(Number.MAX_SAFE_INTEGER), /limite_revisao/);
});
