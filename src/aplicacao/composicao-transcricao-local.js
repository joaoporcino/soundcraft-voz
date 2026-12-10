import { open } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { criarMotorWhisper, LIMITE_AUDIO_WHISPER } from "../integracoes/adapters/whisper-local.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { transcreverArquivoLocal } from "./casos-de-uso/voz/transcrever-arquivo-local.js";

const PYTHON = fileURLToPath(new URL(
  process.platform === "win32" ? "../../.venv/Scripts/python.exe" : "../../.venv/bin/python",
  import.meta.url,
));
const MODELO = fileURLToPath(new URL("../../.venv/whisper-models/base", import.meta.url));

async function lerTrecho(caminho, signal) {
  const arquivo = await open(caminho, "r");
  try {
    const dados = await arquivo.stat();
    if (!dados.isFile() || dados.size === 0 || dados.size > LIMITE_AUDIO_WHISPER) return null;
    const chunks = [];
    for await (const chunk of arquivo.createReadStream({ end: LIMITE_AUDIO_WHISPER, autoClose: false, signal })) {
      chunks.push(chunk);
    }
    const audio = Buffer.concat(chunks);
    return audio.length > 0 && audio.length <= LIMITE_AUDIO_WHISPER ? audio : null;
  } finally {
    await arquivo.close();
  }
}

export async function transcreverAudioLocal({
  arquivo, modelo = MODELO, consentimento, prazoMs, signal,
}, { python = PYTHON, executar } = {}) {
  return transcreverArquivoLocal({ arquivo, consentimento, signal }, {
    gerarSolicitacao: randomUUID,
    lerAudio: lerTrecho,
    transcrever(pedido) {
      const motor = criarMotorWhisper({ python, modelo, prazoMs, executar });
      return criarTranscritorLocal({ motor }).transcrever(pedido);
    },
  });
}
