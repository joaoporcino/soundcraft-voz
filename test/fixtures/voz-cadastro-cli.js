/** Cadastro por voz pela CLI com captura, transcrição e Jev falsos, sobre JSON temporário. */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { semearPerfisIniciais } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarBancoJsonTeste, descartarTrocasPreparo } from "./banco-local-json.js";
import { TERMINAL } from "./terminal.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
export const FRASE = "cadastra a Maria Souza, cadastra o microfone dela, um SM58, e põe na entrada 5";
export const LIMITES = {
  SOUNDCRAFT_VOZ_NOUL_SIM: "0.7", SOUNDCRAFT_VOZ_NOUL_NAO: "0.3",
  SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3",
};
export const CONFIG = {
  mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
  pessoas: [
    { id: "operador", nome: "Operador", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
    { id: "musico", nome: "Músico", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
  ],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};

/** Escolhas de cada rodada, como em cadastro-perguntas: a opção é apontada pelo texto oferecido. */
export const PESSOA = ["pessoa_cadastrar", { nome: "Maria Souza" }];
export const EQUIPAMENTO = ["equipamento_cadastrar", { nome: "SM58", tipo: "microfone" }];
export const VINCULO = ["vinculo_entrada_definir", { equipamento: { chave: "a2" }, entrada: "5" }];
export const ROTEIRO = [...PESSOA, ...EQUIPAMENTO, ...VINCULO, "fim"];

export function responder(corpo, rodada) {
  const answers = Object.fromEntries(Object.entries(corpo.questions).map(([id, pergunta]) => {
    if (pergunta.type === "noul") {
      return [id, { type: "noul", noul: rodada[id.split(":")[0]] === undefined ? 0.05 : 0.95 }];
    }
    if (typeof rodada === "string") return [id, { type: "choice", choice: rodada, confidence: 1 }];
    const dado = rodada[id];
    let choice = "nao_informado";
    if (dado?.chave) ({ chave: choice } = dado);
    else if (dado !== undefined) {
      const achada = Object.entries(pergunta.criteria).find(([, descricao]) => descricao === dado);
      assert.ok(achada, `opção ausente: ${dado}`);
      [choice] = achada;
    }
    return [id, { type: "choice", choice, confidence: 1 }];
  }));
  return { model: "jev-fixture", usage: { input_tokens: 10, output_tokens: 2 }, answers };
}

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

export async function preparar(t) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-voz-cadastro-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const config = join(pasta, "piloto.json");
  const documento = join(pasta, "cadastro.json");
  const historico = join(pasta, "historico.jsonl");
  await writeFile(config, JSON.stringify(CONFIG));
  const banco = criarBancoJsonTeste(documento);
  banco.pessoas.cadastrarPapel({ id: "tocador", codigo: "toc", nome: "Tocador" });
  banco.pessoas.cadastrarPessoa({ id: "operador", nome: "Operador Fictício" });
  banco.pessoas.cadastrarPessoa({ id: "musico", nome: "Músico Fictício" });
  semearPerfisIniciais({ banco, contexto: "ev-voz", envios: [], canais: [] });
  banco.eventos.criarEvento({ id: "ev-voz", nome: "Evento ev-voz", participantes: [
    { id: "p-operador", evento: "ev-voz", pessoa: "operador", papeis: ["administrador"] },
    { id: "p-musico", evento: "ev-voz", pessoa: "musico", papeis: ["tocador"] },
  ] });
  banco.eventos.registrarUltimoEvento("ev-voz");
  descartarTrocasPreparo(banco);

  const falar = async (roteiro = ROTEIRO, {
    frase = FRASE, pessoa = "operador", limites = LIMITES, cadastros = banco, ambiente = {}, vinculada = false,
  } = {}) => {
    const corpos = [];
    let capturas = 0;
    let saida = "";
    const args = {
      config, pessoa, ...(vinculada ? {} : { dispositivo: "Driver USB", api: "ASIO" }),
      "duracao-ms": 1000, "nivel-simulado": 50,
      "autorizar-local": true, "autorizar-jev": true, cadastro: true,
    };
    const codigo = await executarCli([
      "retorno", "testar-voz", ...Object.entries(args).flatMap(([k, v]) => ["--" + k, String(v)]), "--json",
    ], {
      cadastros, terminal: TERMINAL,
      entradasComputador: { listar: async () => ({ estado: "ok", entradas: [
        { identificador: "2|ASIO|Driver USB", nome: "Driver USB", api: "ASIO", canais: 32, taxas: null },
      ] }) },
      ambiente: { SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PARAKEET_MODELO: "modelo-local",
        TYPESAFE_API_KEY: "credencial-de-teste", SOUNDCRAFT_REGISTRO: historico, ...limites, ...ambiente },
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
        const rodada = roteiro[corpos.length - 1];
        assert.ok(rodada !== undefined, "chamada além do roteiro");
        return Response.json(responder(corpos.at(-1), rodada));
      },
    });
    return { codigo, resultado: JSON.parse(saida), corpos, capturas };
  };

  const cadastrado = () => readFile(documento, "utf8").then(JSON.parse)
    .then(({ cadastros, equipamentos, fontesNoMixer }) => ({
      pessoas: cadastros.pessoas, equipamentos, vinculos: fontesNoMixer,
    }));
  const linhas = () => readFile(historico, "utf8").then((texto) => texto.trim().split("\n").map(JSON.parse))
    .then((registros) => registros.filter(({ tipo }) => tipo === "cadastro_voz"));
  return { banco, config, documento, historico, falar, cadastrado, linhas };
}

/** Outro processo, com o mesmo arquivo de cadastro. */
export async function consultar(documento, argv, historico = "") {
  const { stdout } = await promisify(execFile)(process.execPath, [CLI, ...argv, "--json"], {
    env: { ...process.env, SOUNDCRAFT_BANCO: documento, SOUNDCRAFT_REGISTRO: historico },
  });
  return JSON.parse(stdout);
}
