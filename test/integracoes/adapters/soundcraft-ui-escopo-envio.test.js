import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { resolverEscopoEnvioSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-escopo-envio.js";

function base({ canal = 17, aux = 3, canalIndex = -1, auxIndex = -1, generation = "g1", active = generation } = {}) {
  const canais = [{ indice: canal, geracao: generation, stereoIndex: canalIndex }];
  const auxs = [{ indice: aux, geracao: generation, stereoIndex: auxIndex, matrix: 0 }];
  if (canalIndex === 0) canais.push({ indice: canal + 1, geracao: generation, stereoIndex: 1 });
  if (canalIndex === 1) canais.push({ indice: canal - 1, geracao: generation, stereoIndex: 0 });
  if (auxIndex === 0) auxs.push({ indice: aux + 1, geracao: generation, stereoIndex: 1, matrix: 0 });
  if (auxIndex === 1) auxs.push({ indice: aux - 1, geracao: generation, stereoIndex: 0, matrix: 0 });
  return {
    geracaoAtiva: active, numeroCanal: canal, numeroAux: aux,
    limites: { maxCanal: 24, maxAux: 8 }, observacoes: { canais, auxs },
  };
}

test("calcula as quatro combinações de vínculos", () => {
  for (const [canalIndex, auxIndex, count] of [[-1, -1, 1], [0, -1, 2], [-1, 0, 2], [0, 0, 4]]) {
    const result = resolverEscopoEnvioSoundcraft(base({ canalIndex, auxIndex }));
    assert.equal(result.pares.length, count);
  }
});

test("retorna pares completos e não duplica", () => {
  assert.deepEqual(resolverEscopoEnvioSoundcraft(base({ canalIndex: 0, auxIndex: 0 })).pares, [
    { canal: 17, aux: 3 }, { canal: 17, aux: 4 },
    { canal: 18, aux: 3 }, { canal: 18, aux: 4 },
  ]);
});

test("aceita limites inclusivos e recusa índices fora deles", () => {
  assert.ok(resolverEscopoEnvioSoundcraft(base({ canal: 24, aux: 8 })));
  assert.equal(resolverEscopoEnvioSoundcraft({ ...base(), numeroCanal: 25 }), null);
  assert.equal(resolverEscopoEnvioSoundcraft({ ...base(), limites: { maxCanal: 16, maxAux: 8 } }), null);
});

test("recusa observações ausentes, inválidas, velhas, contraditórias ou duplicadas", () => {
  for (const mutate of [
    value => { value.observacoes.canais = []; },
    value => { value.observacoes.canais[0].stereoIndex = 2; },
    value => { value.observacoes.canais[0].geracao = "g0"; },
    value => { value.observacoes.canais.push({ ...value.observacoes.canais[0] }); },
    value => { value.observacoes.auxs[0].matrix = 1; },
  ]) {
    const value = base(); mutate(value);
    assert.equal(resolverEscopoEnvioSoundcraft(value), null);
  }
  const contraditorio = base({ canalIndex: 0 });
  contraditorio.observacoes.canais[1].stereoIndex = 0;
  assert.equal(resolverEscopoEnvioSoundcraft(contraditorio), null);
});

test("recusa geração velha e accessors", () => {
  assert.equal(resolverEscopoEnvioSoundcraft(base({ generation: "g0", active: "g1" })), null);
  const value = base();
  Object.defineProperty(value.observacoes.canais[0], "geracao", { get: () => "g1", enumerable: true });
  assert.equal(resolverEscopoEnvioSoundcraft(value), null);
  const arrayComGetter = base();
  let leituras = 0;
  Object.defineProperty(arrayComGetter.observacoes.canais, "0", { enumerable: true, get() { leituras++; return {}; } });
  assert.equal(resolverEscopoEnvioSoundcraft(arrayComGetter), null);
  assert.equal(leituras, 0);
});

test("recusa limites inseguros e arrays com lacunas", () => {
  const limite = base();
  limite.limites.maxCanal = Number.MAX_SAFE_INTEGER + 1;
  assert.equal(resolverEscopoEnvioSoundcraft(limite), null);
  const lacuna = base();
  delete lacuna.observacoes.canais[0];
  assert.equal(resolverEscopoEnvioSoundcraft(lacuna), null);
  const { proxy, revoke } = Proxy.revocable([], {});
  revoke();
  const observacoesRevogadas = base();
  observacoesRevogadas.observacoes.canais = proxy;
  assert.equal(resolverEscopoEnvioSoundcraft(observacoesRevogadas), null);
});

test("pares resolvidos coincidem com o fan-out efetivo do fork fixado", { timeout: 8000 }, async () => {
  class WebSocketFalso {
    static sockets = [];
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.framesEnviados = [];
      WebSocketFalso.sockets.push(this);
    }
    send(frame) { this.framesEnviados.push(frame); }
    abrir() { this.readyState = 1; this.onopen?.({}); }
    close() {
      if (this.readyState >= 2) return;
      this.readyState = 2;
      queueMicrotask(() => { this.readyState = 3; this.onclose?.({ wasClean: true, code: 1000, reason: "" }); });
    }
  }

  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  try {
    const abertura = ui.conn.connect();
    const socket = WebSocketFalso.sockets[0];
    assert.ok(socket);
    socket.abrir();
    await abertura;

    const escopo = resolverEscopoEnvioSoundcraft(base({ canalIndex: 0, auxIndex: 0 }));
    assert.deepEqual(escopo.pares, [
      { canal: 17, aux: 3 }, { canal: 17, aux: 4 },
      { canal: 18, aux: 3 }, { canal: 18, aux: 4 },
    ]);
    // Seed the fork's state through the simulated client transport. The command
    // fan-out is then compared with the resolver's complete set of pairs.
    ui.conn.sendMessage("SETD^i.16.stereoIndex^0");
    ui.conn.sendMessage("SETD^a.2.stereoIndex^0");
    socket.framesEnviados = [];
    ui.aux(3).input(17).setFaderLevel(0.4);
    const mensagens = socket.framesEnviados
      .filter(frame => frame.startsWith("3:::SETD^") && frame.endsWith(".value^0.4"))
      .map(frame => frame.slice(4).match(/^SETD\^i\.(\d+)\.aux\.(\d+)\.value\^0\.4$/))
      .filter(Boolean)
      .map(match => ({ canal: Number(match[1]) + 1, aux: Number(match[2]) + 1 }));
    const ordenar = pares => [...pares].sort((a, b) => a.canal - b.canal || a.aux - b.aux);
    assert.deepEqual(ordenar(mensagens), ordenar(escopo.pares));
  } finally {
    const encerramento = ui.conn.disconnect();
    WebSocketFalso.sockets[0]?.close();
    await Promise.race([encerramento, new Promise(resolve => setTimeout(resolve, 1000))]);
  }
});
