import assert from "node:assert/strict";
import test from "node:test";
import { alvosAmbiguos, comApelido } from "../../src/harness/alvo-ambiguo.js";

const canais = [
  { id: "canal-3", numero: 3, rotulo: "Violão ou Caio" }, { id: "canal-5", numero: 5, rotulo: "Voz guia ou Ana" },
  { id: "canal-6", numero: 6, rotulo: "Voz apoio" }, { id: "canal-7", numero: 7, rotulo: "Baixo" },
  { id: "canal-9", numero: 9, rotulo: "Microfone 1" }, { id: "canal-10", numero: 10, rotulo: "Microfone 2" },
  { id: "canal-21", numero: 21, rotulo: "Computador (canal 21)" }, { id: "canal-22", numero: 22, rotulo: "Computador (canal 22)" },
];
const destinos = [
  { id: "aux-1", rotulo: "meu retorno" }, { id: "aux-2", rotulo: "Ana ou Fone verde" }, { id: "principal", rotulo: "master" },
];
const tabela = (prefixo, itens) => Object.fromEntries(itens.map(({ id }, indice) => [`${prefixo}${indice + 1}`, id]));

/** Contexto da ACL com `concedidos` no próprio retorno; sem ele, todos os canais em todos os destinos. */
function achar(texto, { motivo = "alvo_indefinido", semPasso, concedidos, operacoes = ["ajustar_nivel", "definir_mute"] } = {}) {
  const visiveis = concedidos ? canais.filter(({ id }) => concedidos.includes(id)) : canais;
  const mapa = { canais: tabela("c", visiveis), destinos: tabela("d", destinos) };
  const projecao = { permitidos: Object.keys(mapa.destinos).map((destino) =>
    ({ destino, canais: Object.keys(mapa.canais), operacoes })) };
  return alvosAmbiguos({ texto, motivo, contexto: { mapa, projecao }, canais, destinos, proprio: "aux-1", passo: semPasso ? undefined : 5 });
}
const ids = (achado) => achado?.opcoes.map(({ id }) => id);

test("VOZ-RESPONDE-DUVIDA: só o canal ambíguo vira pergunta, com os nomes do cadastro", () => {
  assert.deepEqual(achar("aumenta a voz"), { trecho: "voz", dito: "Voz",
    opcoes: [{ id: "canal-5", rotulo: "Voz guia ou Ana" }, { id: "canal-6", rotulo: "Voz apoio" }] });
  for (const [texto, esperado] of [
    ["silencia a voz no retorno da Ana", ["canal-5", "canal-6"]],
    ["o violão está alto, abaixa a voz", ["canal-5", "canal-6"]],
    ["aumenta o computador em 10", ["canal-21", "canal-22"]],
    ["aumenta o microfone", ["canal-9", "canal-10"]],
  ]) assert.deepEqual(ids(achar(texto)), esperado, texto);
  for (const motivo of ["acao_indefinida", "confianca_baixa"]) assert.ok(achar("aumenta a voz", { motivo }), motivo);
});

test("VOZ-RESPONDE-DUVIDA: qualquer outra dúvida na frase impede a pergunta", () => {
  for (const texto of [
    "não aumenta a voz", "aumenta a voz?", "se a voz estiver baixa, aumenta", "mexe na voz", "aumenta a voz em 3 db",
    "aumenta a voz do João", "aumenta a voz e silencia o violão", "coloca a voz e o baixo em 40",
    "silencia tudo menos a voz", "aumenta a voz e liga o compressor", "aumenta a voz e coloca 400 hertz no baixo",
    "aumenta a voz guia", "aumenta o microfone 5",
  ]) assert.equal(achar(texto), undefined, texto);
  assert.equal(achar("aumenta a voz", { semPasso: true }), undefined);
  for (const motivo of ["pedido_ambiguo", "valor_indefinido", "rotulo_ambiguo"]) {
    assert.equal(achar("aumenta a voz", { motivo }), undefined, motivo);
  }
});

test("VOZ-RESPONDE-DUVIDA: as opções são só os canais concedidos para aquela operação", () => {
  assert.equal(achar("aumenta a voz", { concedidos: ["canal-5", "canal-7"] }), undefined);
  assert.equal(achar("aumenta a voz", { operacoes: ["definir_mute"] }), undefined);
  assert.deepEqual(ids(achar("silencia a voz", { operacoes: ["definir_mute"] })), ["canal-5", "canal-6"]);
});

test("VOZ-RESPONDE-DUVIDA: o trecho dito passa a nomear só o canal escolhido", () => {
  const locais = comApelido(canais, { id: "canal-22", trecho: "computador" });
  assert.equal(locais.find(({ id }) => id === "canal-22").rotulo, "Computador (canal 22) ou computador");
  assert.equal(locais.some(({ id }) => id === "canal-21"), false);
  assert.equal(locais.find(({ id }) => id === "canal-5").rotulo, "Voz guia ou Ana");
});
