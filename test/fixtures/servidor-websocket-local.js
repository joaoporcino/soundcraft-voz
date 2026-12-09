import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";

const MAX_FRAME_BYTES = 65_535;

function serverFrame(opcode, payload = Buffer.alloc(0)) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  assert.ok(data.length <= MAX_FRAME_BYTES, "frame de servidor excedeu limite");
  const header = data.length < 126
    ? Buffer.from([0x80 | opcode, data.length])
    : Buffer.from([0x80 | opcode, 126, data.length >> 8, data.length & 0xff]);
  return Buffer.concat([header, data]);
}

export function criarServidorWebSocketLocal({ aoConectar, aoReceber, aoDesconectar } = {}) {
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

    const peer = {
      numero: upgradeCount,
      enviar(linhas) {
        if (!socket.destroyed && !closeReceived) socket.write(serverFrame(0x1, `3:::${linhas.join("\n")}`));
      },
      derrubar: () => socket.destroy(),
    };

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
        else if (opcode === 0x1) {
          const mensagem = payload.toString("utf8");
          mensagensCliente.push(mensagem);
          aoReceber?.(mensagem, peer);
        }
        else if (opcode !== 0x0 && opcode !== 0x0a) throw new Error(`opcode cliente não suportado: ${opcode}`);
      }
    }

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      try { parseFrames(); } catch (error) { socket.destroy(error); }
    });
    socket.on("error", () => {});

    socket.once("close", () => aoDesconectar?.(peer));
    aoConectar?.(peer);
  });

  return {
    server,
    sockets,
    mensagensCliente,
    get upgradeCount() { return upgradeCount; },
    async listen({ porta = 0, host = "127.0.0.1" } = {}) {
      server.listen(porta, host);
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
