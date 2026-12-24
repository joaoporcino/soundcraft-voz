import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { LIMITE_AUDIO_PARAKEET } from "./parakeet-local.js";

const executar = promisify(execFile);
const capturador = fileURLToPath(new URL("../../../scripts/diagnostico-usb.py", import.meta.url));
const motivosCaptura = new Set([
  "dispositivo_nao_encontrado", "dispositivo_ambiguo", "dispositivo_sem_entrada",
  "api_incompativel_com_indice", "canal_fora_da_faixa", "falha_dispositivo_audio",
  "captura_interrompida", "descontinuidade_de_captura", "bloco_de_captura_incompleto",
  "formato_de_captura_invalido",
]);
const falha = (motivo) => ({ estado: "falha", motivo });

/** Índice do identificador `indice|api|nome` da descoberta, válido só com a mesma habilitação de ASIO. */
export const indiceDaDescoberta = (identificador) => /^(\d+)\|/.exec(identificador)?.[1];

async function capturar(
  { pythonCaptura, dispositivo, api, canal, taxa, duracao, habilitarAsio }, avisarInicio, sinal, executarProcesso,
) {
  const args = [
    capturador, "--wav-para-transcricao", "--dispositivo", dispositivo, "--api", api,
    "--canal", String(canal), "--amostragem", String(taxa), "--duracao-ms", String(duracao),
  ];
  try {
    const execucao = executarProcesso(pythonCaptura, args, {
      encoding: "utf8", shell: false, windowsHide: true, signal: sinal, timeout: duracao + 15_000,
      maxBuffer: Math.ceil(LIMITE_AUDIO_PARAKEET / 3) * 4 + 16_384,
      env: { ...process.env, ...(habilitarAsio || api.toUpperCase() === "ASIO" ? { SD_ENABLE_ASIO: "1" } : {}) },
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
    if (sinal?.aborted) return { estado: "cancelado" };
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

/** Captura a via pedida e entrega apenas um trecho PCM íntegro, com origem e duração verificadas. */
export function parametrosCapturaUsbValidos({ pythonCaptura, dispositivo, api, canal, taxa, duracao }) {
  return [pythonCaptura, dispositivo, api].every((valor) => typeof valor === "string" && valor.trim())
    && Number.isSafeInteger(canal) && canal >= 1 && canal <= 64
    && [16000, 48000].includes(taxa)
    && Number.isSafeInteger(duracao) && duracao >= 250 && duracao <= 30_000;
}

export async function capturarTrechoUsb(opcoes, {
  executarProcesso = executar,
  capturarAudio = (pedido, inicio, cancelamento) => capturar(pedido, inicio, cancelamento, executarProcesso),
  avisarInicio = () => {}, sinal,
} = {}) {
  if (!parametrosCapturaUsbValidos(opcoes)) return falha("parametros_captura_invalidos");
  if (sinal?.aborted) return { estado: "cancelado" };
  const dados = await capturarAudio(opcoes, avisarInicio, sinal);
  if (sinal?.aborted || dados?.estado === "cancelado") return { estado: "cancelado" };
  if (dados?.estado === "falha") return falha(dados.motivo);
  const trecho = lerCaptura(dados, opcoes);
  if (!trecho) return falha("formato_ou_origem_de_captura_invalida");
  return {
    estado: "capturado", ...trecho, taxa: dados.taxa_hz, quadros: dados.quadros, capturaMs: dados.captura_ms,
  };
}
