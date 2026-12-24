import assert from "node:assert/strict";
import test from "node:test";
import { analisarPedidoControle, conferirPlanoControle, revelarNomes } from "../../src/harness/valores-controle.js";

const canais = [{ id: "canal-1", rotulo: "violão", numero: 1 }, { id: "canal-3", rotulo: "voz guia", numero: 3 }];
const analisar = (frase) => analisarPedidoControle(frase, { canais, proprio: 10 });

/** A frase tem uma única intenção, com este controle, estes alvos e estes campos. */
function aceita(frase, controle, alvo, campos) {
  const { incerto, intencoes, restante } = analisar(frase);
  assert.deepEqual([incerto, restante], [false, ""], frase);
  assert.deepEqual(intencoes.map(({ trecho: _trecho, unica: _unica, ...resto }) => resto),
    [{ controle, campos, ...alvo }], frase);
}

/** Sem leitura nem escrita: a frase é incerta ou não é de controle. */
function recusa(...frases) {
  for (const frase of frases) {
    const { incerto, temControle, intencoes } = analisar(frase);
    assert.ok(incerto || (!temControle && !intencoes.length), frase);
  }
}

const CANAL = { canal: "canal-3" };

test("automix do canal e da mesa nos dois sentidos", () => {
  aceita("coloca o canal 3 no grupo A do automix", "automix_canal", CANAL, { "grupo-automix": "a" });
  aceita("bota a voz guia no automix B", "automix_canal", CANAL, { "grupo-automix": "b" });
  aceita("tira o canal 3 do automix", "automix_canal", CANAL, { "grupo-automix": "nenhum" });
  aceita("coloca o peso do canal 3 no automix em mais 3 dB", "automix_canal", CANAL, { "peso-db": 3 });
  aceita("aumenta o peso do automix do canal 3 para menos 3 dB", "automix_canal", CANAL, { "peso-db": -3 });
  aceita("liga o automix do grupo A", "automix_mesa", {}, { "grupo-a-ligado": true });
  aceita("desliga o grupo B do automix", "automix_mesa", {}, { "grupo-b-ligado": false });
  aceita("coloca o tempo de resposta do automix em quinhentos milissegundos", "automix_mesa", {},
    { "tempo-resposta-ms": 500 });
  recusa("não liga o automix do grupo A", "liga o automix", "coloca o canal 3 no automix",
    "aumenta o peso do canal 3 no automix em 3 dB", "coloca o tempo do automix em 500",
    "liga o automix do grupo A?");
});

test("dim nos dois sentidos", () => {
  for (const frase of ["liga o dim", "ativa o dim da principal", "deixa o dim ligado"]) {
    aceita(frase, "dim", {}, { ligado: true });
  }
  for (const frase of ["desliga o dim", "tira o dim da master", "deixa o dim desligado"]) {
    aceita(frase, "dim", {}, { ligado: false });
  }
  recusa("não desliga o dim", "dim", "o dim está ligado", "se eu pedir o dim");
});

test("EQ gráfico só com a frequência de uma banda e o valor final", () => {
  const meu = { destino: "aux-10" };
  aceita("sobe 1 kHz do gráfico do meu retorno para mais 3 dB", "eq_grafico", meu, { "banda18-ganho-db": 3 });
  aceita("coloca mil hertz do gráfico do retorno 9 em zero dB", "eq_grafico", { destino: "aux-9" },
    { "banda18-ganho-db": 0 });
  aceita("coloca 31,5 hertz no eq gráfico da master em menos 6 dB", "eq_grafico", { destino: "principal" },
    { "banda3-ganho-db": -6 });
  aceita("coloca a banda de 20 kHz do gráfico da principal em menos 2 dB", "eq_grafico", { destino: "principal" },
    { "banda31-ganho-db": -2 });
  aceita("liga o bypass do gráfico do meu retorno", "eq_grafico", meu, { bypass: true });
  aceita("desliga o bypass do equalizador gráfico da master", "eq_grafico", { destino: "principal" },
    { bypass: false });
  recusa("sobe 1 kHz do gráfico do meu retorno em 3 dB", "coloca 1,1 kHz do gráfico do meu retorno em 3 dB",
    "coloca 1000 do gráfico do meu retorno em 3 dB", "coloca 1 kHz do gráfico em 3 dB",
    "coloca 1 kHz do gráfico do meu retorno em 3", "não coloca 1 kHz do gráfico do meu retorno em 3 dB",
    "liga o gráfico do meu retorno");
});

test("matriz pede a matriz do AUX e a fonte", () => {
  const principal = { saida: "aux-3", fonte: "principal" };
  aceita("manda o principal na matriz do aux 3 em menos 6 dB", "envio_matriz", principal, { "nivel-db": -6 });
  aceita("silencia o aux 1 na matriz do aux 3", "envio_matriz", { saida: "aux-3", fonte: "aux-1" }, { mute: true });
  aceita("libera o master na matriz do aux 3", "envio_matriz", principal, { mute: false });
  aceita("coloca o subgrupo 2 na matriz do aux 3 em pós-processamento", "envio_matriz",
    { saida: "aux-3", fonte: "sub-2" }, { "pos-processamento": true });
  aceita("coloca o principal na matriz do aux 3 em pré-processamento", "envio_matriz", principal,
    { "pos-processamento": false });
  aceita("joga o pan do principal na matriz do aux 3 30 para a esquerda", "pan_matriz", principal, { posicao: -30 });
  recusa("manda o principal na matriz 3 em menos 6 dB", "manda o principal na matriz em menos 6 dB",
    "manda o canal 3 na matriz do aux 3 em menos 6 dB", "não silencia o aux 1 na matriz do aux 3",
    "silencia a matriz do aux 3");
});

test("DigiTech, ordem aleatória, modo do player e seleção do multipista", () => {
  const digitech = { canal: "canal-1" };
  aceita("liga o digitech do canal 1", "digitech_canal", digitech, { ligado: true });
  aceita("desliga o digitech do violão", "digitech_canal", digitech, { ligado: false });
  aceita("coloca os graves do digitech do canal um em menos 20", "digitech_canal", digitech, { graves: -20 });
  aceita("coloca o ganho do digitech do canal 1 em 0,5", "digitech_canal", digitech, { ganho: 0.5 });
  aceita("liga a ordem aleatória", "aleatorio_player", {}, { ligado: true });
  aceita("coloca o player em modo aleatório", "aleatorio_player", {}, { ligado: true });
  aceita("desliga o aleatório do player", "aleatorio_player", {}, { ligado: false });
  aceita("coloca o player em modo automático", "modo_player", {}, { modo: "automatico" });
  aceita("muda o modo do player para manual", "modo_player", {}, { modo: "manual" });
  aceita("inclui o canal 3 na gravação multipista", "selecao_multipista", CANAL, { selecionado: true });
  aceita("tira o canal 3 do multipista", "selecao_multipista", CANAL, { selecionado: false });
  recusa("não liga o digitech do canal 1", "aumenta os graves do digitech do canal 1 em 10",
    "não liga a ordem aleatória", "coloca o player em modo", "canal 3 no multipista", "liga o digitech");
});

test("o nome novo do canal é o trecho literal da fala e é o único pedido da frase", () => {
  for (const [frase, nome, canal] of [
    ["muda o nome do canal 3 para Violão do Zé.", "Violão do Zé", "canal-3"],
    ["por favor, coloca o nome do canal três como Baixo Ação", "Baixo Ação", "canal-3"],
    ["renomeia o violão para Viola 2, por favor", "Viola 2", "canal-1"],
  ]) aceita(frase, "nome_canal", { canal }, { nome });
  recusa("não muda o nome do canal 3 para Viola", "muda o nome do canal 3 para Viola e liga o solo do canal 3",
    "muda o nome do canal 3 para Viola, liga o dim", "muda o nome do canal 3 para Viola^2",
    "muda o nome para Viola", "muda o nome do canal 3 e do canal 1 para Viola", "muda o nome do canal 3",
    "muda o nome do canal 3 para Viola?", "liga o dim e muda o nome do canal 3 para Viola",
    "muda o nome do canal 3 para Viola e silencia o canal 1", "muda o nome do canal 3 para Viola e depois sobe o canal 1");
});

test("o provedor só vê um rótulo no lugar do nome, que volta depois da conferência", () => {
  const analise = analisar("muda o nome do canal 3 para Violão do Zé");
  assert.deepEqual(analise.ditos, [{ id: "k1", controle: "nome_canal", campo: "nome", valor: "Violão do Zé", opaco: true }]);
  const mapa = { canais: { c1: "canal-3" }, destinos: {} };
  const acao = (nome) => [{ operacao_id: "nome_canal_mesa", parametros: { mesa: "m", canal: "c1", nome } }];
  assert.equal(conferirPlanoControle({ analise, acoes: acao("k1"), mapa }), true);
  assert.equal(conferirPlanoControle({ analise, acoes: acao("Outro"), mapa }), false);
  assert.equal(revelarNomes(analise, acao("k1"))[0].parametros.nome, "Violão do Zé");
});
