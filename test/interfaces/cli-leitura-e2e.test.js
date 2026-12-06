import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { criarServidorWebSocketLocal } from "../fixtures/servidor-websocket-local.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/cli-leitura.js", import.meta.url));
const TIMEOUT_MS = 20_000;
const CHILD_TIMEOUT_MS = 15_000;

function executarCli(port) {
  const child = spawn(process.execPath, [
    CLI, "observar", "--endereco", `127.0.0.1:${port}`,
    "--canal", "18", "--aux", "3", "--prazo-ms", "350",
  ], { cwd: process.cwd(), windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });

  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`CLI excedeu prazo de ${CHILD_TIMEOUT_MS}ms; stdout=${stdout}; stderr=${stderr}`));
    }, CHILD_TIMEOUT_MS);
    child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
    child.once("error", (error) => { clearTimeout(timer); reject(error); });
    child.once("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, stdout, stderr });
    });
  });
}

test("CLI lê canal e envio AUX via worker sobre WebSocket local e encerra sem emitir controles", { timeout: TIMEOUT_MS }, async () => {
  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      setTimeout(() => peer.enviar([
        "SETD^i.17.mute^1",
        "SETD^i.17.mix^0.375",
        "SETD^i.17.aux.2.mute^0",
        "SETD^i.17.aux.2.value^0.625",
      ]), 40).unref();
    },
  });
  try {
    const port = await ws.listen();
    const processo = await executarCli(port);
    assert.equal(processo.signal, null, processo.stderr);
    assert.equal(processo.code, 0, `stderr=${processo.stderr}; stdout=${processo.stdout}`);
    const linhas = processo.stdout.trim().split(/\r?\n/);
    assert.equal(linhas.length, 1, processo.stdout);
    const resposta = JSON.parse(linhas[0]);
    assert.deepEqual(resposta.alvo, {
      mesa: "cli-piloto", endereco: `127.0.0.1:${port}`, canal: 18, aux: 3,
    });
    assert.equal(resposta.status, "OPEN");
    assert.equal(resposta.encerramento, "confirmado");
    assert.deepEqual(Object.fromEntries(Object.entries(resposta.observacoes).map(([chave, valor]) => [
      chave, { alvo: valor.alvo, campo: valor.campo, situacao: valor.situacao, valor: valor.valor },
    ])), {
      mute: { alvo: { mesa: "cli-piloto", canal: "indice-17" }, campo: "mute", situacao: "observado", valor: true },
      fader: { alvo: { mesa: "cli-piloto", canal: "indice-17" }, campo: "fader", situacao: "observado", valor: 0.375 },
      muteEnvio: { alvo: { mesa: "cli-piloto", canal: "indice-17", saida: "indice-2" }, campo: "mute", situacao: "observado", valor: false },
      nivelEnvio: { alvo: { mesa: "cli-piloto", canal: "indice-17", saida: "indice-2" }, campo: "nivel", situacao: "observado", valor: 0.625 },
    });
    assert.equal(ws.upgradeCount, 1);
    assert.equal(ws.mensagensCliente.some((frame) => /^3:::(?:SETD|SETS)\^/.test(frame)), false,
      `CLI emitiu controle: ${ws.mensagensCliente.join(", ")}`);
  } finally {
    await ws.close();
  }
});
