import assert from "node:assert/strict";
import test from "node:test";
import { analisarPerguntaMesa } from "../../src/harness/perguntas-mesa.js";

const CANAIS = [
  { id: "canal-4", numero: 4, rotulo: "Violão ou Caio Souza" },
  { id: "canal-5", numero: 5, rotulo: "Voz (canal 5)" },
  { id: "canal-6", numero: 6, rotulo: "Voz (canal 6)" },
];
const analisar = (frase, contexto) => analisarPerguntaMesa(frase, { canais: CANAIS, proprio: 10, ...contexto });
const consulta = (dados) => ({ tipo: "consulta", ...dados });
const nivel = (dados, campos = ["nivel", "mute"]) => consulta({ operacao: "consultar_nivel", campos, destino: "principal", ...dados });
const canal = (secao, dados) => consulta({ operacao: "controles_canal_mesa", secao, canal: "canal-5", ...dados });
const processamento = (secao) => consulta({ operacao: "processamentos_canal_mesa", secao, canal: "canal-5" });
const VIOLAO = { canal: "canal-4", nome: "Violão" };

test("LEITURA-MESA-FORMAS: cada forma fixa a consulta e o alvo exatos", () => {
  for (const [frase, esperado] of [
    ["Como está o canal 5?", nivel({ canal: "canal-5" })],
    ["como está o canal cinco na principal", nivel({ canal: "canal-5" })],
    ["Por favor, como está o violão?", nivel(VIOLAO)],
    ["me diz como tá o violão do Caio Souza", nivel(VIOLAO)],
    ["como está o violão no meu retorno", nivel({ ...VIOLAO, destino: "aux-10", proprio: true })],
    ["como está o violão no auxiliar três", nivel({ ...VIOLAO, destino: "aux-3" })],
    ["qual é o nível do canal 5 no meu retorno?", nivel({ canal: "canal-5", destino: "aux-10", proprio: true }, ["nivel"])],
    ["quanto está o volume do violão", nivel(VIOLAO, ["nivel"])],
    ["o canal 5 está mutado", nivel({ canal: "canal-5" }, ["mute"])],
    ["o violão está mutado no aux 3?", nivel({ ...VIOLAO, destino: "aux-3" }, ["mute"])],
    ["como está o canal 23", nivel({ canal: "canal-23" })],
    ["como está o compressor do canal 5", processamento("compressor")],
    ["o gate do canal 5 está ligado?", processamento("gate")],
    ["como está o de-esser do canal 5", processamento("deesser")],
    ["como está o equalizador do canal 5", processamento("eq")],
    ["qual é o ganho do canal 5", canal("ganho_canal")],
    ["como está o pan do canal 5", canal("pan_canal")],
    ["qual o atraso do canal 5", canal("delay_canal")],
    ["o phantom do canal 5 está ligado?", canal("phantom_canal")],
    ["o solo do canal 5 está ligado", canal("solo_canal")],
    ["a polaridade do canal 5 está invertida?", canal("inversao_canal")],
    ["Quais grupos de mute estão ligados?", consulta({ operacao: "controles_grupo_mute_mesa" })],
  ]) {
    const { proprio, ...lido } = analisar(frase);
    const { proprio: esperadoProprio, ...resto } = esperado;
    assert.deepEqual([lido, proprio], [resto, esperadoProprio], frase);
  }
});

test("LEITURA-MESA-SEM-AJUSTE: mais de um alvo é dúvida e pergunta fora das formas continua sendo pergunta", () => {
  for (const frase of ["como está a voz", "como está o canal 5 e o canal 6", "como está o violão no aux 1 e no aux 2"]) {
    assert.deepEqual(analisar(frase), { tipo: "duvida", motivo: "alvo_indefinido" }, frase);
  }
  for (const frase of ["como está o canal 5 e aumenta ele", "como está o som", "qual é o papel do Caio Souza",
    "onde está o canal 5", "me diz qual canal aumenta o violão", "quanto falta para o canal 5"]) {
    assert.deepEqual(analisar(frase), { tipo: "nao_reconhecida" }, frase);
  }
  assert.deepEqual(analisar("como está o violão no meu retorno", { proprio: undefined }),
    { tipo: "recusado", motivo: "retorno_nao_vinculado" });
});

test("LEITURA-MESA-PEDIDO-COM-INTERROGACAO: pedido de ajuste não vira pergunta", () => {
  for (const frase of ["aumenta o meu retorno?", "silencia o canal 5?", "o violão está alto demais, abaixa", "liga o phantom do canal 5",
    "aumenta como está no canal 5"]) assert.deepEqual(analisar(frase), { tipo: "nenhuma" }, frase);
});

test("LEITURA-MESA-SEM-AJUSTE: descrição do estado sem pedido também não vira ajuste", () => {
  for (const frase of ["será que o canal 5 está mutado?", "o canal 5 tá com quanto?", "tem som no canal 5?", "o violaum está mutado",
    "o canal 5 está com mute?", "o violão está alto demais", "a voz está muito baixa", "por que o violão está mudo",
    "quem está no canal 5", "o canal 5 foi mutado?", "o canal 5 mutado?", "por que aumenta o violão sozinho?"]) assert.deepEqual(analisar(frase), { tipo: "nao_reconhecida" }, frase);
  for (const frase of ["quero o violão mais alto", "o violão está baixo, quero mais", "a voz está baixa, aumenta cinco",
    "o phantom do canal 5 está ligado, desliga", "tira o mute do violão", "mais violão", "desfaz", "toca o player",
    "troca para o louvor", "liga o solo do canal 5", "desce o violão, está alto",
    "pula essa faixa que está tocando", "para a música que está tocando", "cancela, ficou alto"]) assert.deepEqual(analisar(frase), { tipo: "nenhuma" }, frase);
});
