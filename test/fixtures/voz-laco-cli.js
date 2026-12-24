/**
 * Teste de voz pela CLI com `--laco`: captura, transcrição e Jev falsos, ACL persistida e mesa Ui simulada em
 * loopback. O roteiro é a resposta de cada chamada ao Jev.
 */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { semearPerfisIniciais } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarBancoJsonTeste, descartarTrocasPreparo } from "./banco-local-json.js";
import { criarMesaUiSimulada } from "./mesa-ui-simulada.js";
import { TERMINAL } from "./terminal.js";

export const LIMITES = { SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3" };
export const FONTES = [
  { canal: 1, nomes: ["violão"] }, { canal: 3, nomes: ["voz guia"] }, { canal: 5, nomes: ["bumbo"] },
];
const PESSOAS = [
  { id: "operador", nome: "Operador Fictício", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
  { id: "musico", nome: "Músico Fictício", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
];

const escolhas = (answers) => ({
  model: "jev-fixture", usage: { input_tokens: 10, output_tokens: 2 },
  answers: Object.fromEntries(Object.entries(answers)
    .map(([id, choice]) => [id, { type: "choice", choice, confidence: 1 }])),
});
export const operacao = (id) => escolhas({ operacao: id });
/** Uma ação do plano: a escolha da operação e a dos argumentos. */
export const acao = (id, argumentos) => [operacao(id), escolhas(argumentos)];
export const FIM = [operacao("fim")];

function wav() {
  const audio = Buffer.alloc(44 + 96000);
  audio.write("RIFF", 0);
  audio.writeUInt32LE(36 + 96000, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(48000, 24);
  audio.writeUInt32LE(96000, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(96000, 40);
  return audio;
}

export async function preparar(t, {
  sobrescritas = {}, simulacao = {}, endereco, fontes = FONTES, cadastrarMesa = true, papelOperador = "administrador",
  semEvento = false,
} = {}) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-voz-laco-cli-"));
  const simulador = criarMesaUiSimulada({
    sobrescritas: { "i.0.aux.9.value": 0.5, "i.0.aux.9.mute": 0, ...sobrescritas }, ...simulacao,
  });
  const porta = await simulador.listen();
  t.after(async () => {
    await simulador.close();
    await rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const banco = criarBancoJsonTeste(join(pasta, "cadastro.json"));
  banco.pessoas.cadastrarPapel({ id: "tocador", codigo: "toc", nome: "Tocador" });
  for (const { id, nome } of PESSOAS) banco.pessoas.cadastrarPessoa({ id, nome });
  const enderecoDaMesa = endereco ?? `127.0.0.1:${porta}`;
  const mesa = cadastrarMesa ? "mesa-1" : enderecoDaMesa;
  if (cadastrarMesa) {
    banco.equipamentos.cadastrarEquipamento({
      id: "mesa-1", nome: "Mesa", tipo: "mesa_digital",
      portas: [{ codigo: "AUX1", nome: "AUX1", funcaoAudio: "saida" }],
    });
    banco.conexaoMesa.salvar({ mesa: "mesa-1", endereco: enderecoDaMesa, adapter: "fork-fixado", revisao: 0 });
  }
  const canais = fontes.map(({ canal }) => ({ mesa, canal: `canal-${canal}` }));
  const envios = canais.flatMap((alvo) => ["aux-9", "aux-10"].map((saida) => ({ ...alvo, saida })));
  semearPerfisIniciais({
    banco, contexto: "ev-voz", canais, envios,
    retornosDosMusicos: [{ papel: "tocador", alvos: envios.filter(({ saida }) => saida === "aux-9") }],
  });
  // Quem tem o papel administrador no evento recebe o perfil em memória; um papel próprio, com as mesmas
  // concessões persistidas, permite retirar uma delas durante o pedido.
  if (papelOperador !== "administrador") {
    banco.pessoas.cadastrarPapel({ id: papelOperador, codigo: papelOperador, nome: papelOperador });
    banco.acesso.concederLote(banco.acesso.listarComRevisao({ papeis: ["administrador"], contexto: "ev-voz" }).regras
      .map((regra) => ({ ...regra, papel: papelOperador })));
  }
  banco.eventos.criarEvento({ id: "ev-voz", nome: "Evento de voz", participantes: [
    { id: "p-operador", evento: "ev-voz", pessoa: "operador", papeis: [papelOperador] },
    { id: "p-musico", evento: "ev-voz", pessoa: "musico", papeis: ["tocador"] },
  ] });
  if (!semEvento) banco.eventos.registrarUltimoEvento("ev-voz");
  descartarTrocasPreparo(banco);

  const config = join(pasta, "piloto.json");
  await writeFile(config, JSON.stringify({
    mesa: { endereco: enderecoDaMesa, biblioteca: "fork-fixado" }, pessoas: PESSOAS, fontes,
    travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  }));

  /** `roteiro` aceita respostas prontas ou funções, para intervir durante a chamada ao Jev. */
  async function falar(frase, roteiro, {
    pessoa = "operador", laco = true, limites = LIMITES, opcoes = {}, cadastros = banco,
  } = {}) {
    const corpos = [];
    let capturas = 0;
    let saida = "";
    const args = {
      config, pessoa, dispositivo: "Driver USB", api: "ASIO", "duracao-ms": 1000, "nivel-simulado": 50,
      "autorizar-local": true, "autorizar-jev": true, ...(laco ? { laco: true } : {}), ...opcoes,
    };
    const codigo = await executarCli([
      "retorno", "testar-voz", ...Object.entries(args).flatMap(([k, v]) => ["--" + k, String(v)]), "--json",
    ], {
      cadastros, terminal: TERMINAL,
      ambiente: { SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PARAKEET_MODELO: "modelo-local",
        TYPESAFE_API_KEY: "credencial-de-teste", ...limites },
      stdout: { write: (linha) => { saida += linha; } },
      stderr: { write() {} },
      vozPiloto: {
        criarSessao: () => ({
          iniciar: async () => ({ estado: "pronto" }),
          motor: async () => ({ estado: "transcrito", texto: frase }),
          encerrar: async () => {},
        }),
        async capturarAudio({ canal }) {
          capturas += 1;
          return {
            resultado: "ok", dispositivo: { indice: 2, nome: "Driver USB", api: "ASIO" },
            canal, taxa_hz: 48000, quadros: 48000, captura_ms: 1000, wav_base64: wav().toString("base64"),
          };
        },
      },
      async fetchJev(_url, { body }) {
        corpos.push(JSON.parse(body));
        const proxima = roteiro[corpos.length - 1];
        assert.ok(proxima !== undefined, "chamada além do roteiro");
        return Response.json(typeof proxima === "function" ? await proxima() : proxima);
      },
    });
    return { codigo, resultado: JSON.parse(saida), corpos, capturas };
  }

  // Um comando ainda em trânsito apareceria aqui antes da conferência.
  const escritas = async () => { await esperar(60); return [...simulador.comandos]; };
  return { banco, simulador, porta, config, mesa, falar, escritas };
}
