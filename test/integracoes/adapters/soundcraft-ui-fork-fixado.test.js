import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { enviarNivelAbsolutoCanalSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-fader-canal.js";
import { enviarNivelAbsolutoEnvioSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-fader-envio.js";
import {
  configurarPrePosFaderEnvioSoundcraft,
  configurarPrePosProcessamentoEnvioSoundcraft,
} from "../../../src/integracoes/adapters/soundcraft-ui-pontos-envio.js";

const arquivoPacote = new URL("../../../vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-4eef44e.tgz", import.meta.url);

test("tarball local do fork tem SHA-256 fixado e a biblioteca declara 7.1.0", async () => {
  const dados = await readFile(arquivoPacote);
  const hash = createHash("sha256").update(dados).digest("hex");
  assert.equal(hash, "f592daa2427f3a59f7f2b6858bd267bbe182940cdebae483ad37fc916f19fa7e");

  const require = createRequire(import.meta.url);
  const manifesto = require("soundcraft-ui-fork/package.json");
  assert.equal(manifesto.version, "7.1.0");
  assert.equal(manifesto.license, "MIT");
  assert.deepEqual(manifesto.peerDependencies, { rxjs: "~7.8.0" });
});

test("fork transmite mapeamentos de fader e pontos de envio pelo WebSocket falso", { timeout: 8000 }, async () => {
  class WebSocketFalso {
    static sockets = [];

    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.framesEnviados = [];
      WebSocketFalso.sockets.push(this);
    }

    send(frame) { this.framesEnviados.push(frame); }

    abrir() {
      this.readyState = 1;
      this.onopen?.({});
    }

    close(code = 1000, reason = "") {
      if (this.readyState >= 2) return;
      this.readyState = 2;
      queueMicrotask(() => {
        this.readyState = 3;
        this.onclose?.({ wasClean: true, code, reason });
      });
    }
  }

  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  try {
    const abertura = ui.conn.connect();
    const socket = WebSocketFalso.sockets[0];
    assert.ok(socket, "a biblioteca deve criar o socket injetado");
    assert.equal(socket.url, "ws://127.0.0.1:FAKE");
    socket.abrir();
    await abertura;

    const alvoCanal = { tipo: "modelo.canal", mesa: "mesa-A", canal: "canal-17" };
    const alvoEnvio = { tipo: "modelo.envio", mesa: "mesa-A", canal: "canal-17", saida: "aux-03" };
    const comum = { mixer: ui, conexaoPronta: () => true };
    const respostas = [
      enviarNivelAbsolutoCanalSoundcraft({ solicitacaoId: "r1", tentativaId: "t1", alvo: alvoCanal, valor: 0.4 }, {
        ...comum, resolverCanal: () => 17, nivelCanalSuportado: () => true,
      }),
      enviarNivelAbsolutoEnvioSoundcraft({ solicitacaoId: "r2", tentativaId: "t2", alvo: alvoEnvio, valor: 0.02 }, {
        ...comum, resolverCanal: () => 17, resolverAux: () => 3, nivelEnvioSuportado: () => true,
        escopoCompleto: () => true,
      }),
      configurarPrePosFaderEnvioSoundcraft({ solicitacaoId: "r3", tentativaId: "t3", alvo: alvoEnvio, modo: "POST" }, {
        ...comum, resolverCanal: () => 17, resolverAux: () => 3,
        escopoCompleto: () => true, prePosFaderSuportado: () => true,
      }),
      configurarPrePosProcessamentoEnvioSoundcraft({ solicitacaoId: "r4", tentativaId: "t4", alvo: alvoEnvio, modo: "PREPROC" }, {
        ...comum, resolverCanal: () => 17, resolverAux: () => 3,
        escopoCompleto: () => true, prePosProcessamentoSuportado: () => true,
      }),
    ];

    assert.deepEqual(respostas.map(({ estado }) => estado), Array(4).fill("resultado_desconhecido"));
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.mix^0.4"));
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.aux.2.value^0.02"));
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.aux.2.post^1"));
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.aux.2.postproc^0"));
  } finally {
    const encerramento = ui.conn.disconnect();
    WebSocketFalso.sockets[0]?.close();
    await Promise.race([encerramento, new Promise(resolve => setTimeout(resolve, 1000))]);
    WebSocketFalso.sockets = [];
  }
});
