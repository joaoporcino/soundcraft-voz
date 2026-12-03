import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../../src/interfaces/cli-leitura.js", import.meta.url));
const TIMEOUT_MS = 20_000;
const CHILD_TIMEOUT_MS = 15_000;
const MAX_FRAME_BYTES = 65_536;

function serverFrame(opcode, payload = Buffer.alloc(0)) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  assert.ok(data.length <= MAX_FRAME_BYTES, "frame de servidor excedeu limite");
  const header = data.length < 126
    ? Buffer.from([0x80 | opcode, data.length])
    : Buffer.from([0x80 | opcode, 126, data.length >> 8, data.length & 0xff]);
  return Buffer.concat([header, data]);
}

function criarServidorWebSocketLocal() {
  const server = createServer();
  const sockets = new Set();
  const mensagensCliente = [];
  let upgradeCount = 0;

  server.on("upgrade", (request, socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    const key = request.headers["sec-websocket-key"];
    if (request.url !== "/" || typeof key !== "string"
      || request.headers.upgrade?.toLowerCase() !== "websocket"
      || !String(request.headers.connection).toLowerCase().split(/\s*,\s*/).includes("upgrade")) {
      socket.destroy();
      return;
    }

    const accept = createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    upgradeCount += 1;
    let buffer = Buffer.alloc(0);
    let closeReceived = false;

    function parseFrames() {
      while (buffer.length >= 2) {
        const first = buffer[0];
        const second = buffer[1];
        const opcode = first & 0x0f;
        const masked = Boolean(second & 0x80);
        let length = second & 0x7f;
        let offset = 2;
        if (length === 126) {
          if (buffer.length < 4) return;
          length = buffer.readUInt16BE(2);
          offset = 4;
        } else if (length === 127) {
          if (buffer.length < 10) return;
          const wideLength = buffer.readBigUInt64BE(2);
          if (wideLength > BigInt(MAX_FRAME_BYTES)) throw new Error("frame cliente excedeu limite");
          length = Number(wideLength);
          offset = 10;
        }
        if (length > MAX_FRAME_BYTES) throw new Error("frame cliente excedeu limite");
        if (!masked) throw new Error("frame cliente sem máscara");
        if (buffer.length < offset + 4 + length) return;
        const mask = buffer.subarray(offset, offset + 4);
        offset += 4;
        const payload = Buffer.from(buffer.subarray(offset, offset + length));
        for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
        buffer = buffer.subarray(offset + length);

        if (opcode === 0x8) {
          if (!closeReceived) {
            closeReceived = true;
            socket.write(serverFrame(0x8, payload));
            socket.end();
          }
        } else if (opcode === 0x9) socket.write(serverFrame(0x0a, payload));
        else if (opcode === 0x1) mensagensCliente.push(payload.toString("utf8"));
        else if (opcode !== 0x0 && opcode !== 0x0a) throw new Error(`opcode cliente não suportado: ${opcode}`);
      }
    }

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      try { parseFrames(); } catch (error) { socket.destroy(error); }
    });
    socket.on("error", () => {});

    // Aguarda a inscrição inbound feita pelo adapter após o evento OPEN.
    setTimeout(() => {
      if (socket.destroyed || closeReceived) return;
      const payload = [
        "SETD^i.17.mute^1",
        "SETD^i.17.mix^0.375",
        "SETD^i.17.aux.2.mute^0",
        "SETD^i.17.aux.2.value^0.625",
      ].join("\n");
      socket.write(serverFrame(0x1, `3:::${payload}`));
    }, 40).unref();
  });

  return {
    server,
    sockets,
    mensagensCliente,
    get upgradeCount() { return upgradeCount; },
    async listen() {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      return server.address().port;
    },
    async close() {
      for (const socket of sockets) {
        if (socket.destroyed) continue;
        socket.destroy();
      }
      if (server.listening) {
        server.close();
        await once(server, "close");
      }
    },
  };
}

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
  const ws = criarServidorWebSocketLocal();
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
