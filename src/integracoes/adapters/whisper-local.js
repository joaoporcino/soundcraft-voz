import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const LIMITE_AUDIO_WHISPER = 3 * 1024 * 1024;
const WORKER = fileURLToPath(new URL("./whisper-worker.py", import.meta.url));
const VARIAVEIS_PYTHON = new Set([
  "PATH", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "TEMP", "TMP", "TMPDIR",
  "USERPROFILE", "PROGRAMDATA", "LOCALAPPDATA",
]);
const falha = (motivo) => ({ estado: "falha", motivo });

function ambienteOffline() {
  const ambiente = Object.fromEntries(Object.entries(process.env).filter(([nome]) =>
    VARIAVEIS_PYTHON.has(nome.toUpperCase())));
  return { ...ambiente, HF_HUB_OFFLINE: "1", HF_HUB_DISABLE_TELEMETRY: "1" };
}

export function criarMotorWhisper({ python, modelo, prazoMs, executar = execFile }) {
  const pasta = resolve(modelo);
  return async function processar({ audio, signal }) {
    if (!(audio instanceof Uint8Array) || !audio.length || audio.length > LIMITE_AUDIO_WHISPER) {
      return falha("audio_invalido");
    }
    if (signal?.aborted) return falha("falha_execucao");
    const dados = Buffer.from(audio);
    return new Promise((concluir) => {
      const worker = executar(python, ["-I", WORKER, pasta], {
        env: ambienteOffline(), signal, timeout: prazoMs, killSignal: "SIGKILL",
        windowsHide: true, encoding: "utf8", maxBuffer: 16 * 1024,
      }, (erro, stdout) => {
        if (erro) {
          if (["ENOENT", "EACCES"].includes(erro.code)) return concluir(falha("motor_indisponivel"));
          return concluir(falha(erro.killed && !signal?.aborted ? "prazo_excedido" : "falha_execucao"));
        }
        try { concluir(JSON.parse(stdout)); }
        catch { concluir(falha("falha_execucao")); }
      });
      worker.stdin.on("error", () => {});
      worker.stdin.end(dados);
    });
  };
}
