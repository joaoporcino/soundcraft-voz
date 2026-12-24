import assert from "node:assert/strict";
import test from "node:test";
import { analisarPedidoControle, conferirPlanoControle } from "../../src/harness/valores-controle.js";
import { criarCatalogoOperacoesMesa } from "../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js";
import { AJUSTES_CONTROLE } from "../../src/dominio/mesa/controle-mesa.js";

const canais = [{ id: "canal-1", rotulo: "violão", numero: 1 }, { id: "canal-3", rotulo: "voz guia", numero: 3 }];
const analisar = (frase) => analisarPedidoControle(frase, { canais, proprio: 10 });
const intencoes = (frase) => analisar(frase).intencoes.map(({ trecho: _trecho, unica: _unica, ...resto }) => resto);

const CANAL = { canal: "canal-3" };
const ENVIO = { canal: "canal-3", efeito: "fx-1" };
const RETORNO = { efeito: "fx-1" };
// [controle, alvo, campo, frases do sentido verdadeiro, frases do sentido falso]
const CHAVES = [
  ["phantom_canal", CANAL, "ligado", ["liga o phantom do canal 3", "ativa o phantom 48 volts na voz guia"],
    ["tira o phantom do canal 3", "desliga o phantom do canal 3", "deixa o phantom do canal 3 desligado"]],
  ["solo_canal", CANAL, "solo", ["liga o solo do canal 3", "coloca o canal 3 em solo", "deixa o solo do canal 3 ligado"],
    ["desliga o solo do canal 3", "tira o canal 3 do solo", "deixa o solo do canal 3 desligado"]],
  ["inversao_canal", CANAL, "invertido", ["inverte a polaridade do canal 3", "liga a inversão do canal 3"],
    ["desinverte a fase do canal 3", "restaura a polaridade do canal 3", "desliga a inversão do canal 3"]],
  ["mute_envio_fx", ENVIO, "mute", ["muta o canal 3 no efeito 1"], ["desmuta o canal 3 no efeito 1"]],
  ["mute_retorno_fx", RETORNO, "mute", ["silencia o retorno do efeito 1"], ["libera o retorno do efeito um"]],
  ["grupo_mute", { grupo: "2" }, "mute", ["liga o grupo de mute 2"], ["desliga o grupo de mute dois"]],
  ["grupo_mute", { grupo: "todos" }, "mute", ["liga o mute all"], ["desliga o grupo de mute todos"]],
  ["grupo_mute", { grupo: "efeitos" }, "mute", ["liga o grupo de mute dos efeitos"], ["libera o mute fx"]],
];

test("cada chave tem um verbo para cada sentido", () => {
  for (const [controle, alvo, campo, sim, nao] of CHAVES) {
    for (const [frases, valor] of [[sim, true], [nao, false]]) {
      for (const frase of frases) {
        assert.deepEqual(intencoes(frase), [{ controle, campos: { [campo]: valor }, ...alvo }], frase);
      }
    }
  }
  assert.deepEqual(intencoes("coloca o envio do canal 3 para o efeito 1 em pré-fader")[0].campos, { pos: false });
  assert.deepEqual(intencoes("coloca o envio do canal 3 no aux 2 em pós-fader")[0],
    { controle: "prepos_envio", campos: { pos: true }, canal: "canal-3", saida: "aux-2" });
});

test("valores ditos com unidade ou direção", () => {
  for (const [frase, campos] of [
    ["coloca o pan do canal 3 no centro", { posicao: 0 }],
    ["centraliza o pan do canal 3", { posicao: 0 }],
    ["joga o pan do canal 3 30 para a esquerda", { posicao: -30 }],
    ["coloca o pan do canal 3 tudo para a direita", { posicao: 100 }],
    ["coloca o ganho do canal 3 em 20 dB", { "ganho-db": 20 }],
    ["aumenta o ganho do canal 3 para 30 dB", { "ganho-db": 30 }],
    ["coloca o atraso do canal 3 em 10 milissegundos", { "atraso-ms": 10 }],
    ["manda o canal 3 no efeito um em menos 6 dB", { "nivel-db": -6 }],
    ["coloca o bpm do efeito 2 em 120", { bpm: 120 }],
    ["coloca o parâmetro 1 do reverb no efeito 1 em zero vírgula três", { algoritmo: "reverb", parametro1: 0.3 }],
  ]) assert.deepEqual(intencoes(frase).map((intencao) => intencao.campos), [campos], frase);
});

test("negação, forma sem verbo, valor ausente e alvo duplo são incertos", () => {
  for (const frase of [
    "não liga o phantom do canal 3", "não deixa o solo do canal 3 ligado", "phantom do canal 3", "o solo do canal 3",
    "tira o solo do canal 3 não", "nunca desliga o phantom do canal 3", "liga o solo do canal 3 e do canal 1",
    "liga o phantom", "liga o phantom do violão e da voz guia", "pan do canal 3", "coloca o pan do canal 3 em 30",
    "coloca o ganho do canal 3", "aumenta o ganho do canal 3", "aumenta o ganho do canal 3 em 3 dB",
    "coloca o ganho do canal 3 em 20", "coloca o atraso do canal 3 em 10", "silencia o grupo dos efeitos",
    "coloca o parâmetro 1 no efeito 1 em 0,3", "liga o solo do canal 3 agora não", "liga o phantom e o solo do canal 3", "liga o phantom do canal 3?",
  ]) assert.equal(analisar(frase).incerto, true, frase);
  // "todos" sem o nome do agrupamento não é controle: nenhuma ação de controle passa.
  assert.equal(analisar("silencia todos").temControle, false);
  assert.equal(conferirPlanoControle({
    analise: analisar("silencia todos"), mapa: { canais: {}, destinos: {} },
    acoes: [{ operacao_id: "grupo_mute_mesa", parametros: { grupo: "todos", mute: true } }],
  }), false);
});

test("o plano precisa repetir as intenções na ordem, e o phantom é o único efeito do pedido", () => {
  const mapa = { canais: { c1: "canal-1", c2: "canal-3" }, destinos: { d1: "aux-10" } };
  const solo = { operacao_id: "solo_canal_mesa", parametros: { mesa: "m", canal: "c2", solo: true } };
  const pan = { operacao_id: "pan_canal_mesa", parametros: { mesa: "m", canal: "c1", posicao: 0 } };
  const phantom = { operacao_id: "phantom_canal_mesa", parametros: { mesa: "m", canal: "c2", ligado: true } };
  const mute = { operacao_id: "definir_mute", parametros: { mesa: "m", canal: "c2", destino: "d1", mute: true } };
  const conferir = (frase, acoes) => conferirPlanoControle({ analise: analisar(frase), acoes, mapa });
  const DUAS = "liga o solo do canal 3 e coloca o pan do violão no centro";

  assert.equal(conferir(DUAS, [solo, pan]), true);
  for (const acoes of [[pan, solo], [solo], [solo, pan, pan], [solo, pan, mute]]) {
    assert.equal(conferir(DUAS, acoes), false);
  }
  assert.equal(conferir("liga o phantom do canal 3", [phantom]), true);
  assert.equal(conferir("liga o phantom do canal 3 e muta o violão", [phantom, mute]), false);
  // Condição ou ressalva sem ação própria não passa, mesmo que o provedor a ignore.
  assert.equal(conferir("se eu pedir, liga o phantom do canal 3", [phantom]), false);
  assert.equal(conferir("quando o culto acabar, liga o solo do canal 3", [solo]), false);
  assert.equal(conferir("por favor, liga o solo do canal 3", [solo]), true);
  assert.equal(conferir("liga o solo do canal 3 e muta a voz guia no meu retorno", [solo, mute]), true);
});

test("o catálogo só expõe à voz os controles que a análise da fala reconhece", () => {
  const porVoz = criarCatalogoOperacoesMesa()
    .filter(({ id, exposicao }) => AJUSTES_CONTROLE.includes(id) && exposicao.harness).map(({ id }) => id);
  // O que troca a mesa inteira ou o roteamento, os 48 V, o ganho, os grupos de mute e os filtros declaram que
  // não valem no evento padrão.
  assert.deepEqual(criarCatalogoOperacoesMesa().filter(({ exposicao }) => exposicao.harness?.exigeEvento)
    .map(({ id }) => id).toSorted(), [
    "carregar_cue_mesa", "carregar_snapshot_mesa", "compressor_canal_mesa", "deesser_canal_mesa", "eq_canal_mesa",
    "eq_grafico_mesa", "ganho_canal_mesa", "gate_canal_mesa", "grupo_mute_mesa", "modo_matriz_mesa",
    "phantom_canal_mesa", "soundcheck_mesa",
  ]);
  assert.deepEqual(porVoz.toSorted(), [
    "aleatorio_player_mesa", "automix_canal_mesa", "automix_mesa", "bpm_fx_mesa", "carregar_cue_mesa",
    "carregar_snapshot_mesa", "delay_canal_mesa", "digitech_canal_mesa", "dim_mesa", "envio_matriz_mesa",
    "eq_grafico_mesa", "faixa_player_mesa", "ganho_canal_mesa", "gravacao_estereo_mesa", "gravacao_multipista_mesa",
    "grupo_mute_mesa", "inversao_canal_mesa", "modo_matriz_mesa", "modo_player_mesa", "multipista_mesa",
    "mute_envio_fx_mesa", "mute_retorno_fx_mesa", "nivel_envio_fx_mesa", "nivel_retorno_fx_mesa", "nome_canal_mesa",
    "pan_canal_mesa", "pan_envio_mesa", "pan_matriz_mesa", "parametros_fx_mesa", "phantom_canal_mesa",
    "player_mesa", "playlist_player_mesa", "prepos_envio_fx_mesa", "prepos_envio_mesa", "selecao_multipista_mesa",
    "solo_canal_mesa", "soundcheck_mesa",
  ]);
});
