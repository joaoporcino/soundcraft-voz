import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { amplitudeDe, fala, wav } from "../fixtures/audio-sintetico.js";
import { criarBancoJsonTeste, descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { ajuste, operacao, resposta } from "../fixtures/fala-pelo-laco.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { TERMINAL } from "../fixtures/terminal.js";

const NIVEL_BIA = "i.3.aux.9.value";
const NIVEL_CAIO = "i.3.aux.8.value";
const FRASES = { 1000: "Mesa de som, aumenta meu retorno", 2000: "o violão do caio está alto demais" };

/** O residente exige confiança mínima: cada escolha falsa informa a sua. */
const comConfianca = (resposta) => resposta && {
  ...resposta, answers: Object.fromEntries(Object.entries(resposta.answers)
    .map(([id, escolha]) => [id, { ...escolha, confidence: 1 }])),
};

async function preparar(t, { endereco, papelBia = "musico", etapaRestrita = false } = {}) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-residente-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = (nome) => join(pasta, nome);
  const simulador = criarMesaUiSimulada({ sobrescritas: { [NIVEL_BIA]: 0.5, [NIVEL_CAIO]: 0.5 } });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  const mesa = endereco ?? `127.0.0.1:${porta}`;
  await writeFile(arquivo("piloto.json"), JSON.stringify({
    mesa: { endereco: mesa, biblioteca: "fork-fixado" },
    pessoas: [{ id: "bia", nome: "Bia Fictícia", aux_retorno: 10 }, { id: "caio", nome: "Caio Fictício", aux_retorno: 9 }],
    fontes: [{ canal: 4, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  }));
  await writeFile(arquivo("bia.wav"), wav(fala(1000)));
  await writeFile(arquivo("caio.wav"), wav(fala(2000)));

  const banco = criarBancoJsonTeste(arquivo("cadastro.json"));
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "musico", nome: "musico" });
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "Bia Fictícia" });
  banco.pessoas.cadastrarPessoa({ id: "caio", nome: "Caio Fictício" });
  const envio = (saida) => [{ mesa, canal: "canal-4", saida }];
  semearPerfisIniciais({
    banco, contexto: "ev", envios: [...envio("aux-10"), ...envio("aux-9")], canais: [{ mesa, canal: "canal-4" }],
    retornosDosMusicos: [{ papel: "musico", alvos: [...envio("aux-10"), ...envio("aux-9")] }],
  });
  banco.eventos.criarEvento({ id: "ev", nome: "Culto", participantes: ["bia", "caio"].map((pessoa) => (
    { id: `p-${pessoa}`, evento: "ev", pessoa, papeis: [pessoa === "bia" ? papelBia : "musico"] })) });
  banco.eventos.registrarUltimoEvento("ev");
  for (const [via, pessoa] of [[1, "bia"], [2, "caio"]]) {
    banco.entradasComputador.definir({ pessoa, dispositivo: "Interface Fictícia", api: "ASIO", via,
      revisao: banco.entradasComputador.consultar().revisao });
  }
  if (etapaRestrita) {
    const { encarnacao, contador: revisao } = banco.etapas.executar("listar", { evento: "ev" }, () => true).revisao;
    banco.etapas.executar("criar", { evento: "ev", id: "coral", nome: "Coral", acesso: "restrito", encarnacao, revisao }, () => true);
    assert.equal(banco.etapas.executar("trocar", { id: "coral" }, () => true).estado, "etapa_trocada");
  }
  descartarTrocasPreparo(banco);

  async function rodar({
    audios, extras = [], autorizarJev = "true", frases = FRASES, roteiro = [operacao("ajustar_nivel"), ajuste(), operacao("fim")],
  } = {}) {
    const corpos = [];
    const transcritos = [];
    const saida = { stdout: "", stderr: "" };
    const codigo = await executarCli(["voz", "residente", "simular", "--config", arquivo("piloto.json"),
      "--audios", audios ?? `bia=${arquivo("bia.wav")},caio=${arquivo("caio.wav")}`, "--prazo-ms", "5000",
      "--autorizar-local", "true", "--autorizar-jev", autorizarJev, ...extras, "--json"], {
      cadastros: banco, terminal: TERMINAL,
      stdout: { write: (parte) => { saida.stdout += parte; } },
      stderr: { write: (parte) => { saida.stderr += parte; } },
      ambiente: {
        SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PARAKEET_MODELO: "modelo-local",
        TYPESAFE_API_KEY: "credencial-falsa", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3",
        SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_REGISTRO: arquivo("historico.jsonl"),
      },
      async fetchJev(_url, { body }) {
        corpos.push(JSON.parse(body));
        const resposta = comConfianca(roteiro[corpos.length - 1]);
        if (!resposta) throw new Error("chamada além do roteiro");
        return new Response(JSON.stringify(resposta));
      },
      vozResidente: {
        intervaloMs: 1,
        criarSessao: () => ({
          iniciar: async () => ({ estado: "pronto" }),
          encerrar: async () => {},
          async motor({ audio }) {
            const texto = frases[amplitudeDe(audio.subarray(44))];
            transcritos.push(texto);
            return texto ? { estado: "transcrito", texto } : { estado: "sem_fala" };
          },
        }),
      },
    });
    // Um comando ainda em trânsito apareceria aqui antes da conferência.
    await esperar(50);
    const linhas = saida.stdout.trim().split("\n").filter(Boolean).map((linha) => JSON.parse(linha));
    return { codigo, corpos, transcritos, saida, linhas };
  }
  return { rodar, simulador, arquivo };
}

test("PALAVRA-SIMULACAO: o pedido com a palavra altera só o retorno da pessoa daquela via", async (t) => {
  const c = await preparar(t);
  const { codigo, corpos, transcritos, saida, linhas } = await c.rodar();
  assert.equal(codigo, 0, saida.stdout + saida.stderr);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.deepEqual(transcritos.sort(), Object.values(FRASES).sort());
  assert.equal(corpos.length, 3);
  for (const corpo of corpos) assert.equal(corpo.state.pedido, "aumenta meu retorno");

  assert.deepEqual(linhas.map(({ tipo, estado, pessoa }) => [tipo, estado, pessoa]), [
    ["escutando", undefined, undefined], ["pedido", "aplicado_simulado", "bia"], [undefined, "concluido", undefined],
  ]);
  assert.equal(linhas.at(-1).contadores.pedidos, 1);
  assert.equal(linhas.at(-1).contadores.sem_palavra, 1);

  const historico = await readFile(c.arquivo("historico.jsonl"), "utf8");
  assert.equal(historico.trim().split("\n").length, 1);
  assert.match(historico, /"bia"/);
  for (const onde of [saida.stdout, saida.stderr, historico, JSON.stringify(corpos)]) {
    assert.doesNotMatch(onde, /alto demais|do caio/);
  }
});

test("PALAVRA-SIMULACAO: os filtros e os controles do laço também valem, e a etapa restrita só aceita o operador", async (t) => {
  const pedidos = [
    ["liga o solo do canal 4", [operacao("solo_canal_mesa"), resposta({ canal: "c1", solo: "k1" }), operacao("fim")], "solo^1"],
    ["desliga o compressor do violão",
      [operacao("compressor_canal_mesa"), resposta({ canal: "c1", bypass: "v1" }), operacao("fim")], "dyn.bypass^1"],
  ];
  for (const [frase, roteiro, quadro] of pedidos) {
    const c = await preparar(t, { papelBia: "administrador", etapaRestrita: true });
    const { linhas } = await c.rodar({ frases: { ...FRASES, 1000: `Mesa de som, ${frase}` }, roteiro });
    assert.deepEqual([linhas[1].estado, c.simulador.comandos], ["aplicado_simulado", [`3:::SETD^i.3.${quadro}`]], frase);
  }
  const musico = await preparar(t, { etapaRestrita: true });
  const { corpos, linhas } = await musico.rodar();
  assert.deepEqual([linhas[1].estado, linhas[1].motivo], ["recusado", "etapa_restrita"]);
  assert.deepEqual([corpos, musico.simulador.comandos], [[], []]);
});

test("PALAVRA-SIMULACAO: mesa fora do loopback, áudio inválido e falta de autorização não produzem efeito", async (t) => {
  for (const [preparo, opcoes, esperado] of [
    [{}, { autorizarJev: "false" }, { estado: "recusado", motivo: "provedor_nao_autorizado" }],
    [{}, { audios: "ana=nada.wav" }, { estado: "recusado", motivo: "entrada_computador_nao_definida", pessoa: "ana" }],
    [{}, { audios: "bia=nada.wav" }, { estado: "recusado", motivo: "audio_simulado_ilegivel" }],
    [{}, { audios: "sem-igual" }, { estado: "recusado", motivo: "audios_invalidos" }],
  ]) {
    const c = await preparar(t, preparo);
    const { codigo, corpos, transcritos, linhas } = await c.rodar(opcoes);
    assert.equal(codigo, 1);
    assert.deepEqual(linhas, [esperado]);
    assert.deepEqual([corpos, transcritos, c.simulador.comandos], [[], [], []]);
    assert.equal(existsSync(c.arquivo("historico.jsonl")), false);
  }
  const fisica = await preparar(t, { endereco: "192.168.0.10" });
  const { corpos, transcritos, linhas } = await fisica.rodar();
  assert.deepEqual(linhas, [{ estado: "recusado", motivo: "mesa_fora_da_simulacao" }]);
  assert.deepEqual([corpos, transcritos, fisica.simulador.comandos], [[], [], []]);
});
