import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { criarSessaoParakeet, LIMITE_AUDIO_PARAKEET } from "../src/integracoes/adapters/parakeet-local.js";
import { criarTranscritorLocal } from "../src/integracoes/transcricao-porta.js";

const executar = promisify(execFile);
const capturador = fileURLToPath(new URL("./diagnostico-usb.py", import.meta.url));
const motivosCaptura = new Set([
  "dispositivo_nao_encontrado", "dispositivo_ambiguo", "dispositivo_sem_entrada",
  "api_incompativel_com_indice", "canal_fora_da_faixa", "falha_dispositivo_audio",
  "captura_interrompida", "descontinuidade_de_captura", "bloco_de_captura_incompleto",
  "formato_de_captura_invalido",
]);
const falha = (motivo) => ({ estado: "falha", motivo });

async function capturar({ pythonCaptura, dispositivo, api, canal, taxa, duracao }, avisarInicio) {
  const args = [
    capturador, "--wav-para-transcricao", "--dispositivo", dispositivo, "--api", api,
    "--canal", String(canal), "--amostragem", String(taxa), "--duracao-ms", String(duracao),
  ];
  try {
    const execucao = executar(pythonCaptura, args, {
      encoding: "utf8", windowsHide: true, timeout: duracao + 15_000,
      maxBuffer: Math.ceil(LIMITE_AUDIO_PARAKEET / 3) * 4 + 16_384,
      env: { ...process.env, ...(api.toUpperCase() === "ASIO" ? { SD_ENABLE_ASIO: "1" } : {}) },
    });
    let fimDoDiagnostico = "";
    function confirmarAbertura(parte) {
      const trecho = fimDoDiagnostico + parte;
      if (/captura_t2_aberta\r?\n/.test(trecho)) {
        execucao.child.stderr.off("data", confirmarAbertura);
        avisarInicio();
      }
      fimDoDiagnostico = trecho.slice(-24);
    }
    execucao.child.stderr.setEncoding("utf8").on("data", confirmarAbertura);
    const { stdout } = await execucao;
    return JSON.parse(stdout);
  } catch (erro) {
    if (erro.killed) return falha("prazo_captura_excedido");
    try {
      const { motivo } = JSON.parse(erro.stdout);
      if (motivosCaptura.has(motivo)) return falha(motivo);
    } catch { /* erro do processo ou saída inválida */ }
    return falha("falha_captura");
  }
}

function lerCaptura(dados, { api, canal, taxa, duracao }) {
  const origem = dados?.dispositivo;
  const quadros = taxa * duracao / 1000;
  const bytes = quadros * 2;
  if (dados?.resultado !== "ok" || dados.canal !== canal || dados.taxa_hz !== taxa || dados.quadros !== quadros
    || !Number.isFinite(dados.captura_ms) || dados.captura_ms < 0
    || !Number.isSafeInteger(origem?.indice) || origem.indice < 0
    || typeof origem?.nome !== "string" || !origem.nome || origem.nome.length > 512
    || typeof origem?.api !== "string" || !origem.api.toLowerCase().includes(api.toLowerCase())
    || typeof dados.wav_base64 !== "string" || dados.wav_base64.length !== Math.ceil((bytes + 44) / 3) * 4) return null;
  const audio = Buffer.from(dados.wav_base64, "base64");
  if (audio.length !== bytes + 44 || audio.length > LIMITE_AUDIO_PARAKEET
    || audio.toString("ascii", 0, 4) !== "RIFF" || audio.readUInt32LE(4) !== audio.length - 8
    || audio.toString("ascii", 8, 16) !== "WAVEfmt " || audio.readUInt32LE(16) !== 16
    || audio.readUInt16LE(20) !== 1 || audio.readUInt16LE(22) !== 1
    || audio.readUInt32LE(24) !== taxa || audio.readUInt32LE(28) !== taxa * 2
    || audio.readUInt16LE(32) !== 2 || audio.readUInt16LE(34) !== 16
    || audio.toString("ascii", 36, 40) !== "data" || audio.readUInt32LE(40) !== bytes) return null;
  return { audio, origem: { indice: origem.indice, nome: origem.nome, api: origem.api, via_usb: canal } };
}

function entradaValida({ python, pythonCaptura, dispositivo, api, canal, taxa, duracao, modelo, entradaMesa }) {
  return [python, pythonCaptura, modelo, dispositivo, api].every((v) => typeof v === "string" && v.trim())
    && Number.isSafeInteger(canal) && canal >= 1 && canal <= 64
    && [16000, 48000].includes(taxa)
    && Number.isSafeInteger(duracao) && duracao >= 250 && duracao <= 30_000
    && (entradaMesa === undefined || Number.isSafeInteger(entradaMesa) && entradaMesa >= 1 && entradaMesa <= 24);
}

export async function diagnosticarT2(opcoes, {
  capturarAudio = capturar, criarSessao = criarSessaoParakeet, avisarInicio = () => {},
} = {}) {
  const relatorio = {
    formato: "soundcraft.diagnostico_t2.v1", iniciado_em: new Date().toISOString(),
    alvo_informado: { dispositivo: opcoes.dispositivo, api: opcoes.api, via_usb: opcoes.canal, entrada_mesa: opcoes.entradaMesa },
    etapas_ms: {},
  };
  if (opcoes.consentimento !== true) return { ...relatorio, estado: "recusado", motivo: "consentimento_local_obrigatorio" };
  if (!entradaValida(opcoes)) return { ...relatorio, ...falha("parametros_t2_invalidos") };
  const sessao = criarSessao({ python: opcoes.python, modelo: opcoes.modelo });
  try {
    let inicio = performance.now();
    const carga = await sessao.iniciar();
    relatorio.etapas_ms.carga = performance.now() - inicio;
    if (carga.estado !== "pronto") return { ...relatorio, ...falha(carga.motivo ?? "motor_indisponivel") };

    inicio = performance.now();
    const dados = await capturarAudio(opcoes, avisarInicio);
    relatorio.etapas_ms.captura_e_entrega = performance.now() - inicio;
    if (dados?.estado === "falha") return { ...relatorio, ...falha(dados.motivo) };
    const trecho = lerCaptura(dados, opcoes);
    if (!trecho) return { ...relatorio, ...falha("formato_ou_origem_de_captura_invalida") };

    relatorio.origem_observada = trecho.origem;
    relatorio.formato_audio = { taxa_hz: dados.taxa_hz, canais: 1, bits: 16, quadros: dados.quadros };
    relatorio.etapas_ms.captura = dados.captura_ms;
    const porta = criarTranscritorLocal({ motor: sessao.motor });
    inicio = performance.now();
    const resultado = await porta.transcrever({ audio: trecho.audio, solicitacao: randomUUID(), consentimento: true });
    relatorio.etapas_ms.transcricao = performance.now() - inicio;
    return { ...relatorio, estado: resultado.estado, ...(resultado.motivo && { motivo: resultado.motivo }) };
  } finally {
    await sessao.encerrar();
  }
}

function lerArgumentos(argv) {
  const { values: a } = parseArgs({ args: argv, options: {
    python: { type: "string" }, "python-captura": { type: "string" }, modelo: { type: "string" },
    dispositivo: { type: "string" }, api: { type: "string" }, canal: { type: "string" },
    taxa: { type: "string", default: "48000" }, "duracao-ms": { type: "string", default: "5000" },
    "entrada-mesa": { type: "string" }, "autorizar-local": { type: "string" },
    salvar: { type: "string" }, ajuda: { type: "boolean", short: "h" },
  } });
  return {
    python: a.python, pythonCaptura: a["python-captura"] ?? a.python, modelo: a.modelo,
    dispositivo: a.dispositivo, api: a.api, canal: Number(a.canal), taxa: Number(a.taxa),
    duracao: Number(a["duracao-ms"]), entradaMesa: a["entrada-mesa"] === undefined ? undefined : Number(a["entrada-mesa"]),
    consentimento: a["autorizar-local"] === "true", salvar: a.salvar, ajuda: a.ajuda,
  };
}

async function principal() {
  const opcoes = lerArgumentos(process.argv.slice(2));
  if (opcoes.ajuda) {
    console.log("Uso: node scripts/diagnostico-t2.js --python EXECUTAVEL --modelo DIRETORIO --dispositivo NOME_OU_INDICE --api ASIO --canal VIA_USB --autorizar-local true [--entrada-mesa N] [--taxa 48000] [--duracao-ms 5000] [--python-captura EXECUTAVEL] [--salvar ARQUIVO.json]");
    return;
  }
  const relatorio = await diagnosticarT2(opcoes, {
    avisarInicio: () => console.error("Captura aberta. Fale durante a janela configurada."),
  });
  const saida = JSON.stringify(relatorio, null, 2) + "\n";
  if (opcoes.salvar) {
    const destino = resolve(opcoes.salvar);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, saida, { flag: "wx" });
  }
  process.stdout.write(saida);
  process.exitCode = ["transcrito", "sem_fala"].includes(relatorio.estado) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro) => {
    console.error(erro.code === "EEXIST" ? "relatorio_ja_existe" : "falha_diagnostico_t2");
    process.exitCode = 1;
  });
}
