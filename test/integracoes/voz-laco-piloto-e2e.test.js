import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { comissionarVozPiloto, criarLacoVozPiloto, testarVozPiloto } from "../../src/aplicacao/composicao-teste-voz-piloto.js";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarPortaMesaPontos } from "../fixtures/porta-mesa-pontos.js";
import { TERMINAL } from "../fixtures/terminal.js";

const ENDERECO = "mesa.invalid";
const NIVEL = "i.3.aux.9.value";
const MUTE = "i.3.aux.9.mute";
const CONFIG = {
  mesa: { endereco: ENDERECO, biblioteca: "fork-fixado" },
  pessoas: [
    { id: "bia", nome: "Bia Fictícia", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
    { id: "caio", nome: "Caio Fictício", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
  ],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};

const resposta = (escolhas) => ({
  model: "jev-fixture", usage: { input_tokens: 10, output_tokens: 2 },
  answers: Object.fromEntries(Object.entries(escolhas).map(([id, choice]) => [id, { type: "choice", choice }])),
});
const operacao = (id) => resposta({ operacao: id });
const ajuste = (extra) => resposta({ destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5", ...extra });
const AUMENTAR = [operacao("ajustar_nivel"), ajuste()];
const MUTAR = [operacao("definir_mute"), resposta({ destino: "d1", canal: "c1", estado: "silenciar" })];
const FIM = [operacao("fim")];

async function preparar(t, { envolverMesa = (porta) => porta } = {}) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-voz-laco-"));
  const banco = criarBancoLocalSQLite(path.join(pasta, "banco.sqlite"), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ }
  });
  const arquivo = path.join(pasta, "piloto.json");

  banco.pessoas.cadastrarPapel({ id: "musico-bia", codigo: "musico-bia", nome: "musico-bia" });
  for (const { id, nome } of CONFIG.pessoas) banco.pessoas.cadastrarPessoa({ id, nome });
  const envios = [{ mesa: ENDERECO, canal: "canal-4", saida: "aux-10" }];
  semearPerfisIniciais({
    banco, contexto: "ev", envios, canais: [{ mesa: ENDERECO, canal: "canal-4" }],
    retornosDosMusicos: [{ papel: "musico-bia", alvos: envios }],
  });
  banco.eventos.criarEvento({
    id: "ev", participantes: [{ id: "p-bia", evento: "ev", pessoa: "bia", papeis: ["musico-bia"] }],
  });
  banco.eventos.registrarUltimoEvento("ev");

  const simulador = criarMesaUiSimulada({ sobrescritas: { [NIVEL]: 0.5, [MUTE]: 0 } });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  const ui = new SoundcraftUI({ targetIP: `127.0.0.1:${porta}` });
  await ui.connect();
  t.after(() => ui.disconnect());
  const chamadas = [];
  const mesa = envolverMesa(criarPortaMesaPontos({ simulador, ui, chamadas }));
  const usos = [];
  const laco = criarLacoVozPiloto({
    banco, mesa, registrarUso: (uso) => { usos.push(uso); }, limiteBytes: 65536, maximoAcoes: 3,
  });

  /** `roteiro` é a resposta de cada chamada ao Jev; uma função permite intervir durante a chamada. */
  async function falar(roteiro, {
    pessoa = "bia", autorizarJev = true, frase = "aumenta cinco no violão", configuracao = CONFIG,
  } = {}) {
    writeFileSync(arquivo, JSON.stringify(configuracao));
    const corpos = [];
    const resultado = await testarVozPiloto({
      arquivo, pessoa, dispositivo: "Driver USB", api: "ASIO", duracao: 1000, taxa: 48000, prazoMs: 5000,
      python: "python-modelo", pythonCaptura: "python-captura", modelo: "modelo-local",
      autorizarLocal: true, autorizarJev,
    }, {
      laco,
      obterCredencial: () => "credencial-falsa",
      criarSessao: () => ({
        iniciar: async () => ({ estado: "pronto" }),
        motor: async () => ({ estado: "transcrito", texto: frase }),
        encerrar: async () => {},
      }),
      capturarAudio: async ({ canal }) => {
        const wav = Buffer.alloc(44 + 96000);
        wav.write("RIFF", 0);
        wav.writeUInt32LE(36 + 96000, 4);
        wav.write("WAVEfmt ", 8);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(48000, 24);
        wav.writeUInt32LE(96000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(96000, 40);
        return {
          resultado: "ok", dispositivo: { indice: 2, nome: "Driver USB", api: "ASIO" },
          canal, taxa_hz: 48000, quadros: 48000, captura_ms: 1000, wav_base64: wav.toString("base64"),
        };
      },
      async fetchImpl(_url, { body }) {
        corpos.push(JSON.parse(body));
        const proxima = roteiro[corpos.length - 1];
        if (proxima === undefined) throw new Error("chamada além do roteiro");
        return new Response(JSON.stringify(typeof proxima === "function" ? proxima() : proxima));
      },
    });
    // Um comando ainda em trânsito apareceria aqui antes da conferência.
    await esperar(50);
    return { resultado, corpos };
  }
  return { banco, simulador, chamadas, usos, falar, arquivo, laco };
}

const escritas = (c) => c.chamadas.filter(([nome]) => nome !== "observar");

test("o pedido da via vinculada ajusta e desfaz no próprio AUX, sem dados locais no envio", async (t) => {
  const c = await preparar(t);
  const { resultado, corpos } = await c.falar([...AUMENTAR, ...FIM]);
  assert.deepEqual(resultado, {
    estado: "aplicado_simulado", acoes: [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "aplicado_simulado" }],
    origem: { canal_microfone: 20, canal_usb: 30, aux_retorno: 10 },
  });
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`]);
  assert.deepEqual(escritas(c), [["aplicarNivel",
    { mesa: ENDERECO, canal: "canal-4", saida: "aux-10" }, { valor: 55, unidade: "pontos" }]]);
  assert.deepEqual(corpos[0].state, {
    pedido: "aumenta cinco no violão",
    destinos: [{ id: "d1", rotulo: "meu retorno", proprio: true }],
    canais: [{ id: "c1", rotulo: "violão" }],
    permitidos: [{ destino: "d1", canais: ["c1"], operacoes: ["ajustar_nivel", "definir_mute", "desfazer_ajuste"] }],
    plano: [],
  });
  for (const corpo of corpos) {
    assert.doesNotMatch(JSON.stringify(corpo), /bia|Bia|mesa\.invalid|canal-4|aux-10|principal|master|credencial/);
  }
  assert.equal(c.usos.length, 3);

  const desfeito = await c.falar([operacao("desfazer_ajuste"), ...FIM], { frase: "desfaz" });
  assert.equal(desfeito.resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`, `3:::SETD^${NIVEL}^0.5`]);
  const repetido = await c.falar([operacao("desfazer_ajuste"), ...FIM], { frase: "desfaz" });
  assert.equal(repetido.resultado.estado, "sem_ajuste_para_desfazer");
  assert.equal(c.simulador.comandos.length, 2);
});

test("duas ações do plano executam na ordem", async (t) => {
  const c = await preparar(t);
  const { resultado, corpos } = await c.falar([...AUMENTAR, ...MUTAR, ...FIM]);
  assert.equal(resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`, `3:::SETD^${MUTE}^1`]);
  assert.equal(corpos.length, 5);
});

test("via sem vínculo, falta de autorização e pessoa sem concessão não chamam o Jev nem a mesa", async (t) => {
  const c = await preparar(t);
  const semVia = structuredClone(CONFIG);
  delete semVia.pessoas[0].canal_usb;
  for (const [entrada, esperado] of [
    [{ configuracao: semVia }, { estado: "recusado", motivo: "vinculo_microfone_usb_ausente" }],
    [{ pessoa: "desconhecida" }, { estado: "recusado", motivo: "vinculo_microfone_usb_ausente" }],
    [{ autorizarJev: false }, { estado: "recusado", motivo: "provedor_nao_autorizado" }],
    [{ pessoa: "caio" }, { estado: "recusado", motivo: "nada_concedido" }],
  ]) {
    const { resultado, corpos } = await c.falar([...AUMENTAR, ...FIM], entrada);
    delete resultado.origem;
    assert.deepEqual(resultado, esperado);
    assert.equal(corpos.length, 0);
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);
});

test("dúvida, resposta inválida, comentário e revogação durante a interpretação não escrevem", async (t) => {
  const c = await preparar(t);
  for (const [roteiro, estado, rodadas] of [
    [[...AUMENTAR, operacao("duvida")], "duvida", 3],
    [[...AUMENTAR, operacao("definir_mute"), resposta({ destino: "indefinido", canal: "c1", estado: "silenciar" })], "duvida", 4],
    [[operacao("ajustar_nivel"), ajuste({ destino: "dm" })], "falha", 2],
    [FIM, "sem_comando", 1],
    [[...AUMENTAR, () => {
      c.banco.acesso.revogar({
        papel: "musico-bia", permissao: "nivel_envio_mesa", contexto: "ev",
        escopo: { mesa: ENDERECO, canal: "canal-4", saida: "aux-10" },
      });
      return operacao("fim");
    }], "contexto_obsoleto", 3],
  ]) {
    const { resultado, corpos } = await c.falar(roteiro);
    assert.equal(resultado.estado, estado);
    assert.equal(corpos.length, rodadas, estado);
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);
});

test("perda de confirmação interrompe o plano com uma única emissão", async (t) => {
  const c = await preparar(t, { envolverMesa: (porta) => ({
    ...porta,
    async aplicarNivel(pedido) { await porta.aplicarNivel(pedido); return "resultado_desconhecido"; },
  }) });
  const { resultado, corpos } = await c.falar([...AUMENTAR, ...MUTAR, ...FIM]);
  assert.equal(resultado.estado, "resultado_desconhecido");
  assert.deepEqual(resultado.acoes, [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "resultado_desconhecido" }]);
  assert.equal(corpos.length, 5);
  assert.deepEqual(escritas(c).map(([nome]) => nome), ["aplicarNivel"]);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`]);
});

test("comissionar-voz ignora o laço e mantém o catálogo da pessoa", async (t) => {
  const c = await preparar(t);
  const arquivo = path.join(path.dirname(c.arquivo), "comissionar.json");
  writeFileSync(arquivo, JSON.stringify({
    ...CONFIG, fontes: [{ canal: 20, nomes: ["meu microfone"] }],
    travas: { ...CONFIG.travas, passo: 1, passo_maximo: 1, teto: 1 },
  }));
  const usoDoLaco = () => assert.fail("o laço não pode ser usado");
  const corpos = [];
  const resultado = await comissionarVozPiloto({
    arquivo, pessoa: "bia", dispositivo: "Driver USB", api: "ASIO", duracao: 1000, taxa: 48000, prazoMs: 5000,
    python: "p", modelo: "m", autorizarLocal: true, autorizarJev: true,
    alvo: { mesa: "m", revisao: 1, canal: 20, aux: 10, firmware: "3.4.8318-ui24", autorizarTeste: true, prazoMs: 1000 },
  }, {
    laco: { interpretar: usoDoLaco, executar: usoDoLaco },
    terminal: TERMINAL,
    cadastros: { conexaoMesa: { consultar: () => ({ mesa: "m", revisao: 1, adapter: "fork-fixado", endereco: "127.0.0.1:1" }) } },
    obterCredencial: () => "credencial-falsa",
    criarSessao: () => ({
      iniciar: async () => ({ estado: "falha", motivo: "motor_indisponivel" }),
      encerrar: async () => {},
    }),
    fetchImpl: async (...args) => { corpos.push(args); },
  });
  assert.deepEqual(resultado, { estado: "falha", motivo: "motor_indisponivel" });
  assert.equal(corpos.length, 0);
});
