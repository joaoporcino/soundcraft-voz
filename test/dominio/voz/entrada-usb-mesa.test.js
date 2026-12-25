import assert from "node:assert/strict";
import test from "node:test";
import { entradaUsbMesaValida, origensDoMomento, viaUsbMesa } from "../../../src/dominio/voz/entrada-usb-mesa.js";

const usb = { mesa: "ui", dispositivo: "Interface", api: "ASIO" };

test("USB-MESA-CADASTRO: exige mesa, dispositivo e API sem índice persistido", () => {
  assert.equal(entradaUsbMesaValida(usb), true);
  for (const item of [null, { ...usb, mesa: "" }, { ...usb, api: " " }, { ...usb, dispositivo: 1 }, { ...usb, indice: 2 }]) {
    assert.equal(entradaUsbMesaValida(item), false);
  }
});

test("USB-MESA-VIA: entrada física ou rota única confirmada, nunca o canal", () => {
  const retrato = {
    mesa: usb.mesa,
    equipamentos: [{ id: "ui", tipo: "mesa_digital", modelo: "Ui24R" }, { id: "mic", tipo: "microfone_sem_fio" }],
    fontesNoMixer: [{ equipamento: "mic", canaisMesaInformados: [4] }],
    cadastros: { entradaUsbMesa: usb, pessoasInativas: [], equipamentosInativos: [] },
  };
  const evento = { participantes: [], usosEquipamento: [] };
  const rota = { tipo: "entrada", destino: 4, origem: 19 };
  const resolver = (rotas, revisao = 1) => origensDoMomento(retrato, evento, { rotas, revisao })[0];
  const indefinida = { microfone: "mic", situacao: "entrada_fisica_nao_definida" };
  assert.deepEqual(resolver([rota]), { microfone: "mic", via: 29, entradaFisica: 19, canalMesa: 4, situacao: "sem_pessoa" });
  assert.deepEqual(resolver([rota], 0), indefinida);
  assert.deepEqual(resolver([]), indefinida);
  assert.deepEqual(resolver([{ ...rota, origem: null }]), indefinida);
  assert.deepEqual(resolver([rota, { ...rota, origem: 3 }]), indefinida);
  assert.deepEqual(resolver([{ ...rota, tipo: "aux" }]), indefinida);
  retrato.fontesNoMixer[0].entradaFisica = 20;
  assert.equal(resolver([rota]).via, 30);
  assert.equal(resolver([rota]).canalMesa, undefined);
  assert.equal(resolver([]).canalMesa, 4);
  retrato.equipamentos[0].modelo = "Desconhecida";
  assert.deepEqual(resolver([rota]), indefinida);
  assert.deepEqual([0, 1, 20, 21].map((n) => viaUsbMesa("Ui24R", n)), [undefined, 11, 30, undefined]);
});

test("ORIGEM-SEM-PESSOA: só uso individual de pessoa ativa e microfone ativo", () => {
  const retrato = {
    mesa: usb.mesa,
    equipamentos: [{ id: "ui", tipo: "mesa", modelo: "Ui24R" }, { id: "mic", tipo: "microfone" },
      { id: "inativo", tipo: "microfone" }, { id: "baixo", tipo: "instrumento" }],
    fontesNoMixer: [{ equipamento: "mic", entradaFisica: 1 }],
    cadastros: { entradaUsbMesa: usb, pessoasInativas: ["caio"], equipamentosInativos: ["inativo"] },
  };
  const participantes = ["ana", "bia", "caio"].map((pessoa) => ({ id: pessoa, pessoa }));
  const consultar = (...ids) => origensDoMomento(retrato, {
    participantes, usosEquipamento: ids.map((participante) => ({ equipamento: "mic", participante })),
  });
  for (const ids of [[], [undefined], ["caio"]]) {
    assert.deepEqual(consultar(...ids), [{ microfone: "mic", entradaFisica: 1, via: 11, situacao: "sem_pessoa" }]);
  }
  assert.equal(consultar("ana", "ana", "caio")[0].pessoa, "ana");
  assert.equal(consultar("ana", "bia")[0].situacao, "pessoa_ambigua");
});
