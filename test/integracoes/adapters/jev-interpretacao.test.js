import test from "node:test";
import assert from "node:assert/strict";
import { criarAdapterJevInterpretacao } from "../../../src/integracoes/adapters/jev-interpretacao.js";

const projecao = {
  pedido: "aumenta um pouco o violão",
  destinos: [{ id: "d1", rotulo: "meu retorno", proprio: true }, { id: "d2", rotulo: "retorno da cantora" }],
  canais: [{ id: "c1", rotulo: "violão" }, { id: "c2", rotulo: "voz guia" }],
  permitidos: [
    { destino: "d1", canais: ["c1", "c2"], operacoes: ["ajustar_nivel", "desfazer_ajuste"] },
    { destino: "d2", canais: ["c2"], operacoes: ["definir_mute"] },
  ],
  plano: [],
};
const catalogo = [
  { id: "ajustar_nivel", descricao: "Ajusta o nível." },
  { id: "definir_mute", descricao: "Silencia ou libera." },
];
const rodada = (operacao, plano = []) => ({ projecao, catalogo, plano, ...(operacao ? { operacao } : {}) });
const respostas = (escolhas, extras = {}) => ({
  answers: Object.fromEntries(Object.entries(escolhas)
    .map(([id, escolha]) => [id, { type: "choice", choice: escolha, ...extras }])),
});
const adapter = (opcoes = {}) => criarAdapterJevInterpretacao({ transportar: async () => respostas({}), ...opcoes });
const AJUSTE = { destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5" };
const traduzir = (operacao, escolhas, opcoes) => adapter(opcoes).traduzir(rodada(operacao), respostas(escolhas));

test("a escolha da operação leva o catálogo projetado, fim e duvida, com a projeção como state", () => {
  const { state, questions, expectativas } = adapter().montar(rodada());
  assert.deepEqual(state, projecao);
  assert.deepEqual(Object.keys(questions), ["operacao"]);
  assert.equal(questions.operacao.type, "choice");
  assert.deepEqual(Object.keys(questions.operacao.criteria), ["ajustar_nivel", "definir_mute", "fim", "duvida"]);
  assert.equal(questions.operacao.criteria.ajustar_nivel, "Ajusta o nível.");
  assert.deepEqual(expectativas, [{ id: "operacao", opcoes: ["ajustar_nivel", "definir_mute", "fim", "duvida"] }]);
});

test("ajustar_nivel pergunta destino, canal, direção e quantidade, com operação e posição no state", () => {
  const plano = [{ posicao: 1, operacao_id: "definir_mute", parametros: { destino: "d2", canal: "c2", mute: true } }];
  const { state, questions } = adapter().montar(rodada("ajustar_nivel", plano));
  assert.deepEqual(state, { ...projecao, plano, operacao: "ajustar_nivel", posicao: 2 });
  assert.deepEqual(Object.keys(questions), ["destino", "canal", "direcao", "quantidade"]);
  assert.ok(Object.values(questions).every(({ type }) => type === "choice"));
  assert.deepEqual(Object.keys(questions.destino.criteria), ["d1", "d2", "indefinido"]);
  assert.equal(questions.destino.criteria.d1, "meu retorno");
  assert.deepEqual(Object.keys(questions.canal.criteria), ["c1", "c2", "indefinido"]);
  assert.deepEqual(Object.keys(questions.direcao.criteria), ["aumentar", "diminuir", "definir", "indefinido"]);
  const quantidades = Object.keys(questions.quantidade.criteria);
  assert.equal(quantidades.length, 104);
  assert.deepEqual([quantidades[0], quantidades[100]], ["0", "100"]);
  assert.deepEqual(quantidades.slice(101), ["nao_informada", "incerta", "fora_do_dominio"]);
});

test("definir_mute pergunta destino, canal e estado", () => {
  const { questions } = adapter().montar(rodada("definir_mute"));
  assert.deepEqual(Object.keys(questions), ["destino", "canal", "estado"]);
  assert.deepEqual(Object.keys(questions.estado.criteria), ["silenciar", "liberar", "indefinido"]);
});

test("lista acima de 255 opções recusa sem truncar e operação sem perguntas não é montada", () => {
  const canais = Array.from({ length: 255 }, (_, indice) => ({ id: `c${indice}`, rotulo: `canal ${indice}` }));
  assert.deepEqual(adapter().montar({ ...rodada("definir_mute"), projecao: { ...projecao, canais } }), { erro: "limite" });
  assert.deepEqual(adapter().montar(rodada("equalizar")), { erro: "interpretacao_invalida" });
});

test("fim, duvida e operação são traduzidos da escolha", () => {
  assert.deepEqual(traduzir(undefined, { operacao: "fim" }), { estado: "fim" });
  assert.deepEqual(traduzir(undefined, { operacao: "duvida" }), { estado: "duvida", motivo: "acao_indefinida" });
  assert.deepEqual(traduzir(undefined, { operacao: "definir_mute" }), { estado: "operacao", id: "definir_mute" });
});

test("direção e quantidade viram variação ou valor", () => {
  const caso = (extra, opcoes) => traduzir("ajustar_nivel", { ...AJUSTE, ...extra }, opcoes).parametros;
  assert.deepEqual(caso({}), { destino: "d1", canal: "c1", variacao: 5 });
  assert.deepEqual(caso({ direcao: "diminuir" }), { destino: "d1", canal: "c1", variacao: -5 });
  assert.deepEqual(caso({ direcao: "definir", quantidade: "0" }), { destino: "d1", canal: "c1", valor: 0 });
  assert.deepEqual(caso({ quantidade: "nao_informada" }, { passo: 7 }), { destino: "d1", canal: "c1", variacao: 7 });
  assert.deepEqual(caso({ direcao: "diminuir", quantidade: "nao_informada" }, { passo: 7 }),
    { destino: "d1", canal: "c1", variacao: -7 });
  assert.deepEqual(traduzir("definir_mute", { destino: "d2", canal: "c2", estado: "silenciar" }),
    { estado: "argumentos", parametros: { destino: "d2", canal: "c2", mute: true } });
  assert.deepEqual(traduzir("definir_mute", { destino: "d2", canal: "c2", estado: "liberar" }).parametros,
    { destino: "d2", canal: "c2", mute: false });
});

test("DUVIDA-MOTIVO: incerteza, falta de número e par não permitido viram duvida com o motivo", () => {
  const casos = [
    ["ajustar_nivel", { ...AJUSTE, destino: "indefinido" }, "alvo_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, canal: "indefinido" }, "alvo_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, direcao: "indefinido" }, "acao_indefinida"],
    ["ajustar_nivel", { ...AJUSTE, quantidade: "incerta" }, "valor_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, quantidade: "fora_do_dominio" }, "valor_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, quantidade: "0" }, "valor_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, quantidade: "nao_informada" }, "valor_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, direcao: "definir", quantidade: "nao_informada" }, "valor_indefinido"],
    ["ajustar_nivel", { ...AJUSTE, destino: "d2" }, "alvo_indefinido"],
    ["definir_mute", { destino: "d1", canal: "c1", estado: "silenciar" }, "alvo_indefinido"],
    ["definir_mute", { destino: "d2", canal: "c1", estado: "silenciar" }, "alvo_indefinido"],
    ["definir_mute", { destino: "d2", canal: "c2", estado: "indefinido" }, "acao_indefinida"],
  ];
  for (const [operacao, escolhas, motivo] of casos) {
    assert.deepEqual(traduzir(operacao, escolhas), { estado: "duvida", motivo }, JSON.stringify(escolhas));
  }
});

test("confiança mínima só é avaliada quando informada", () => {
  const traduzirCom = (opcoes, extras) => adapter(opcoes).traduzir(rodada(), respostas({ operacao: "fim" }, extras));
  assert.deepEqual(traduzirCom({}, { confidence: 0.1 }), { estado: "fim" });
  assert.deepEqual(traduzirCom({ confiancaMinima: 0.5 }, { confidence: 0.5 }), { estado: "fim" });
  assert.deepEqual(traduzirCom({ confiancaMinima: 0.5 }, { confidence: 0.4 }), { estado: "duvida", motivo: "confianca_baixa" });
  assert.deepEqual(traduzirCom({ confiancaMinima: 0.5 }, {}), { estado: "duvida", motivo: "confianca_baixa" });
});

test("valida a resposta contra as opções enviadas e mede só o que o provedor informa", async () => {
  const resposta = { ...respostas({ operacao: "fim" }), model: "jev-x", usage: { input_tokens: 3, output_tokens: 1 } };
  const chamadas = [];
  const jev = criarAdapterJevInterpretacao({
    transportar: async (envio, opcoes) => { chamadas.push([envio, opcoes]); return resposta; },
  });
  const envio = jev.montar(rodada());
  assert.equal(jev.validar(envio, resposta), true);
  assert.equal(jev.validar(envio, respostas({ operacao: "apagar_tudo" })), false);
  assert.equal(jev.validar(envio, respostas({ outra: "fim" })), false);
  const signal = new AbortController().signal;
  assert.deepEqual(await jev.consultar(envio, { signal }),
    { resposta, medicao: { modelo: "jev-x", tokens_entrada: 3, tokens_saida: 1 } });
  assert.deepEqual(chamadas, [[envio, { signal }]]);
});

test("configuração inválida é recusada", () => {
  for (const configuracao of [{}, { transportar: () => {}, passo: 0 }, { transportar: () => {}, passo: 101 },
    { transportar: () => {}, confiancaMinima: 2 }]) {
    assert.throws(() => criarAdapterJevInterpretacao(configuracao), TypeError);
  }
});
