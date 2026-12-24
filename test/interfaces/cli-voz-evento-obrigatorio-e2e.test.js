import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { converterParametroProcessamento } from "../../src/integracoes/adapters/soundcraft-ui-processamentos.js";
import { criarLacoVozMesa } from "../../src/composicao/voz-mesa.js";
import { acao, FIM, LIMITES, operacao, preparar } from "../fixtures/voz-laco-cli.js";

// c1 é o violão (canal 1), c2 a voz guia (canal 3); d1 é o retorno da pessoa (AUX 10).
const SOBRESCRITAS = {
  "hw.2.gain": 6 / 63, "i.2.deesser.freq": 0.7733099818,
  mgmask: 0, "settings.playMode": 0, "var.currentState": 0, "var.isRecording": 0, "var.recBusy": 0, "var.mtk.currentState": 0,
  "a.2.matrix": 0, "i.0.stereoIndex": -1, "a.9.stereoIndex": -1, "m.eq.linked": 1,
};
/** Um ajuste de cada operação que o evento padrão não aceita além dos comandos sem volta. */
const COM_EVENTO = [
  ["coloca o ganho do canal 3 em 20 dB", "ganho_canal_mesa", { canal: "c2", "ganho-db": "k1" }],
  ["liga o grupo de mute 2", "grupo_mute_mesa", { grupo: "2", mute: "k1" }],
  ["sobe 1 kHz do gráfico do meu retorno para mais 3 dB", "eq_grafico_mesa", { destino: "d1", "banda18-ganho-db": "k1" }],
  ["abre o gate do canal 3 com limiar de menos 40 dB", "gate_canal_mesa", { canal: "c2", "limiar-db": "v1" }],
  ["desliga o compressor do violão", "compressor_canal_mesa", { canal: "c1", bypass: "v1" }],
  ["liga o de-esser da voz guia em 6 quilohertz", "deesser_canal_mesa",
    { canal: "c2", "frequencia-hz": "v1", ativo: "v2" }],
  ["no canal 3, corta 3 dB em 400 hertz na banda 2", "eq_canal_mesa",
    { canal: "c2", "banda2-frequencia-hz": "v2", "banda2-ganho-db": "v1" }],
];
const normalizar = (campo, valor) => converterParametroProcessamento({ variante: "i", campo, valor }).valorNormalizado;
const ESCRITAS = {
  ganho_canal_mesa: { "hw.2.gain": 26 / 63 },
  grupo_mute_mesa: { mgmask: 2 },
  eq_grafico_mesa: { "a.9.eq.peak.17": 0.6 },
  gate_canal_mesa: { "i.2.gate.thresh": normalizar("gate.thresh", -40) },
  compressor_canal_mesa: { "i.0.dyn.bypass": 1 },
  deesser_canal_mesa: { "i.2.deesser.freq": normalizar("deesser.freq", 6000), "i.2.deesser.enabled": 1 },
  eq_canal_mesa: { "i.2.eq.b2.freq": normalizar("eq.b2.freq", 400), "i.2.eq.b2.gain": normalizar("eq.b2.gain", -3) },
};
const setd = (chave, valor) => `3:::SETD^${chave}^${valor}`;
const FORA_DO_PADRAO = new RegExp(COM_EVENTO.map(([, ferramenta]) => ferramenta).join("|"));
const roteiro = (ferramenta, campos) => [...acao(ferramenta, campos), ...FIM];
const preparado = (t, opcoes) => preparar(t, { sobrescritas: SOBRESCRITAS, ...opcoes });

async function pedir(c, frase, respostas, opcoes) {
  const antes = (await c.escritas()).length;
  const dito = await c.falar(frase, respostas, opcoes);
  return { ...dito, novos: (await c.escritas()).slice(antes) };
}

test("no evento padrão ganho, grupo de mute, EQ gráfico e os quatro processamentos são recusados sem chamar o provedor nem escrever", async (t) => {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-recusa-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const registro = join(pasta, "mesa.jsonl");
  const c = await preparado(t, { semEvento: true, simulacao: { registro } });
  const frases = [
    ...COM_EVENTO.map(([frase]) => frase),
    "desliga o grupo de mute 2", "liga o bypass do equalizador gráfico do meu retorno",
    // Citar o processamento basta, mesmo com a forma não reconhecida.
    "o compressor do violão está desligado?", "não abre o gate do canal 3",
    // Pedido misto é recusado inteiro.
    "liga o solo do canal 3 e coloca o ganho do canal 3 em 20 dB",
    "aumenta cinco no violão no meu retorno e abre o gate do canal 3 com limiar de menos 40 dB",
  ];
  for (const pessoa of ["operador", "musico"]) {
    for (const frase of frases) {
      const { resultado, novos, corpos } = await pedir(c, frase, [], { pessoa });
      assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "evento_nao_definido"], `${pessoa}: ${frase}`);
      assert.deepEqual([novos, corpos], [[], []], `${pessoa}: ${frase}`);
      assert.equal(existsSync(registro), false, `${pessoa}: ${frase}`);
    }
  }
});

test("no evento padrão o provedor não recebe essas operações, e a forma não reconhecida não escreve", async (t) => {
  const c = await preparado(t, { semEvento: true });
  for (const frase of [
    "aumenta o ganho do canal 3", "sobe 1 kHz do gráfico do meu retorno em 3 dB", "grupo de mute 2",
  ]) {
    const { resultado, novos, corpos } = await pedir(c, frase, [operacao("duvida")]);
    assert.equal(resultado.estado, "duvida", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual(novos, [], frase);
    assert.equal(corpos.length, 1, frase);
    assert.doesNotMatch(JSON.stringify(corpos), FORA_DO_PADRAO, frase);
  }
  // Resposta forçada com a operação que não foi oferecida, ou que troca o ganho pelo nível.
  for (const [frase, ferramenta, campos] of [
    ["aumenta o ganho do canal 3", "ganho_canal_mesa", { canal: "c2", "ganho-db": "k1" }],
    ["aumenta o ganho do canal 3", "ajustar_nivel", { destino: "d1", canal: "c2", direcao: "aumentar", quantidade: "5" }],
    ["grupo de mute 2", "grupo_mute_mesa", { grupo: "2", mute: "indefinido" }],
  ]) {
    const { resultado, novos } = await pedir(c, frase, roteiro(ferramenta, campos));
    assert.notEqual(resultado.estado, "aplicado_simulado", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual(novos, [], frase);
  }
});

test("no evento padrão nível, mute, solo, pan, inversão, delay, efeitos, automix, dim, player e gravação continuam valendo", async (t) => {
  const c = await preparado(t, { semEvento: true });
  for (const [frase, ferramenta, campos] of [
    ["aumenta cinco no violão no meu retorno", "ajustar_nivel",
      { destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5" }],
    ["muta o violão no meu retorno", "definir_mute", { destino: "d1", canal: "c1", estado: "silenciar" }],
    ["liga o solo do canal 3", "solo_canal_mesa", { canal: "c2", solo: "k1" }],
    ["joga o pan do violão 30 para a esquerda", "pan_canal_mesa", { canal: "c1", posicao: "k1" }],
    ["inverte a polaridade do canal 3", "inversao_canal_mesa", { canal: "c2", invertido: "k1" }],
    ["coloca o atraso do canal 3 em 10 milissegundos", "delay_canal_mesa", { canal: "c2", "atraso-ms": "k1" }],
    ["manda o canal 3 no efeito um em menos 6 dB", "nivel_envio_fx_mesa", { canal: "c2", efeito: "fx-1", "nivel-db": "k1" }],
    ["coloca o canal 3 no grupo B do automix", "automix_canal_mesa", { canal: "c2", "grupo-automix": "k1" }],
    ["liga o dim", "dim_mesa", { ligado: "k1" }],
    ["toca o player", "player_mesa", { estado: "k1" }],
    ["grava em duas pistas", "gravacao_estereo_mesa", { gravando: "k1" }],
  ]) {
    const { codigo, resultado, novos, corpos } = await pedir(c, frase, roteiro(ferramenta, campos));
    assert.deepEqual([codigo, resultado.estado], [0, "aplicado_simulado"], `${frase}: ${JSON.stringify(resultado)}`);
    assert.equal(novos.length, 1, frase);
    assert.doesNotMatch(JSON.stringify(corpos), FORA_DO_PADRAO, frase);
  }
});

test("com evento definido cada uma dessas operações chega à mesa", async (t) => {
  const c = await preparado(t);
  for (const [frase, ferramenta, campos] of COM_EVENTO) {
    const { codigo, resultado, novos } = await pedir(c, frase, roteiro(ferramenta, campos));
    assert.deepEqual([codigo, resultado.estado], [0, "aplicado_simulado"], `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual(novos, Object.entries(ESCRITAS[ferramenta]).map(([chave, valor]) => setd(chave, valor)), frase);
  }
});

test("evento encerrado entre a interpretação e o efeito não escreve ganho, grupo de mute, EQ gráfico nem processamento", async (t) => {
  for (const [frase, ferramenta, campos] of COM_EVENTO) {
    const c = await preparado(t);
    const [escolha, argumentos, fim] = roteiro(ferramenta, campos);
    const { resultado, novos } = await pedir(c, frase, [escolha, argumentos, () => {
      c.banco.calendario.encerrar({});
      return fim;
    }]);
    assert.notEqual(resultado.estado, "aplicado_simulado", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual(novos, [], frase);
  }
});

test("desfaz no evento padrão não reverte ganho, grupo de mute, EQ gráfico nem processamento feito com evento", async (t) => {
  for (const [frase, ferramenta, campos] of COM_EVENTO) {
    const c = await preparado(t);
    const { laco, config, falha, encerrar } = await criarLacoVozMesa({ arquivo: c.config, banco: c.banco, ambiente: LIMITES });
    assert.equal(falha, undefined);
    t.after(encerrar);
    let pedidos = 0;
    const dizer = async (texto, respostas) => {
      const antes = (await c.escritas()).length;
      let chamada = 0;
      const escolha = await laco.interpretar(
        { config, pessoa: "operador", texto, autorizarJev: true, prazoMs: 5000, pedidoId: `pedido-${++pedidos}` },
        { fetchImpl: async () => Response.json(respostas[chamada++]), obterCredencial: () => "credencial-de-teste" },
      );
      const resultado = escolha.comando ? await laco.executar(escolha.comando) : escolha;
      return { resultado, novos: (await c.escritas()).slice(antes) };
    };
    const desfaz = [operacao("desfazer_ajuste"), ...FIM];
    const ajuste = roteiro(ferramenta, campos);
    const anteriores = Object.keys(ESCRITAS[ferramenta]).map((chave) => setd(chave, c.simulador.ler(chave)));
    assert.ok((await dizer(frase, ajuste)).novos.length > 0, frase);
    assert.deepEqual((await dizer("desfaz", desfaz)).novos, anteriores, frase);
    assert.ok((await dizer(frase, ajuste)).novos.length > 0, frase);
    c.banco.calendario.encerrar({});
    const { resultado, novos } = await dizer("desfaz", desfaz);
    assert.equal(resultado.estado, "negado", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual(novos, [], frase);
  }
});
