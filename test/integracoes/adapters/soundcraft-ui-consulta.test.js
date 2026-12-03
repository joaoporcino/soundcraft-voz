import test from "node:test";
import assert from "node:assert/strict";
import { consultarSoundcraftLimitada } from "../../../src/integracoes/adapters/soundcraft-ui-consulta.js";

class WebSocketFalso {
  static sockets = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.framesEnviados = [];
    WebSocketFalso.sockets.push(this);
  }

  send(frame) { this.framesEnviados.push(frame); }

  close(code = 1000, reason = "") {
    if (this.readyState >= 2) return;
    this.readyState = 2;
    queueMicrotask(() => {
      this.readyState = 3;
      this.onclose?.({ wasClean: true, code, reason });
    });
  }
}

function criarSubject() {
  const observers = new Set();
  return {
    subscribe(observer) { observers.add(observer); return { unsubscribe() { observers.delete(observer); } }; },
    next(value) { for (const observer of observers) observer.next?.(value); },
    get assinantes() { return observers.size; },
  };
}

class SoundcraftFake {
  static conexoes = [];

  constructor(opcoes) {
    this.opcoes = opcoes;
    this.socket = new opcoes.webSocketCtor(`ws://${opcoes.targetIP}`);
    this.status$ = criarSubject();
    this.inbound$ = criarSubject();
    this.conn = {
      status$: this.status$,
      inbound$: this.inbound$,
      connect: () => {
        this.socket.readyState = 1;
        this.socket.onopen?.({});
        this.status$.next({ type: "OPEN" });
        this.inbound$.next("SETD^i.16.mute^1");
        this.inbound$.next("SETD^i.16.mix^0.375");
        this.inbound$.next("SETD^i.16.aux.2.value^0.63");
        this.inbound$.next("SETD^i.16.aux.2.mute^0");
        return Promise.resolve();
      },
      disconnect: () => {
        this.status$.next({ type: "CLOSE" });
        this.socket.close();
        return Promise.resolve();
      },
    };
    SoundcraftFake.conexoes.push(this);
  }
}

test("consulta inbound somente canal e envio com construtor injetado", { timeout: 5000 }, async () => {
  WebSocketFalso.sockets = [];
  SoundcraftFake.conexoes = [];
  const resultado = await consultarSoundcraftLimitada({
    endereco: "127.0.0.1:FAKE", mesa: "mesa-teste", indiceCanal: 16, indiceAux: 2,
    prazoObservacaoMs: 30, prazoDesconexaoMs: 100,
    webSocketCtor: WebSocketFalso,
    SoundcraftUIConstructor: SoundcraftFake,
    gerarGeracao: () => "geracao-teste",
    agora: () => 123,
  });

  assert.equal(resultado.conexao, "OPEN");
  assert.equal(resultado.encerramento, "confirmado");
  assert.equal(resultado.observacoes.mute.valor, true);
  assert.equal(resultado.observacoes.fader.valor, 0.375);
  assert.equal(resultado.observacoes.nivelEnvio.valor, 0.63);
  assert.equal(resultado.observacoes.muteEnvio.valor, false);
  assert.equal(SoundcraftFake.conexoes.length, 1);
  assert.equal(SoundcraftFake.conexoes[0].opcoes.targetIP, "127.0.0.1:FAKE");
  assert.equal(SoundcraftFake.conexoes[0].socket.url, "ws://127.0.0.1:FAKE");
  assert.equal(SoundcraftFake.conexoes[0].socket.framesEnviados.some((frame) => /^3:::SETD\^/.test(frame)), false);
});

test("fork fixado observa os quatro campos pelo WebSocket falso sem emitir SETD", { timeout: 5000 }, async () => {
  class WebSocketForkFalso extends WebSocketFalso {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;

    constructor(url) {
      super(url);
      queueMicrotask(() => {
        this.readyState = WebSocketForkFalso.OPEN;
        this.onopen?.({});
        setTimeout(() => this.onmessage?.({ data: [
          "3:::SETD^i.16.mute^1",
          "SETD^i.16.mix^0.375",
          "SETD^i.16.aux.2.value^0.63",
          "SETD^i.16.aux.2.mute^0",
        ].join("\n") }), 300);
      });
    }

    close(code = 1000, reason = "") {
      if (this.readyState >= WebSocketForkFalso.CLOSING) return;
      this.readyState = WebSocketForkFalso.CLOSED;
      this.onclose?.({ wasClean: true, code, reason });
    }
  }

  WebSocketFalso.sockets = [];
  const resultado = await consultarSoundcraftLimitada({
    endereco: "127.0.0.1:FAKE", mesa: "mesa-fork", indiceCanal: 16, indiceAux: 2,
    prazoObservacaoMs: 700, prazoDesconexaoMs: 500,
    webSocketCtor: WebSocketForkFalso,
    gerarGeracao: () => "geracao-fork-teste",
    agora: () => 456,
  });

  assert.equal(resultado.conexao, "OPEN");
  assert.equal(resultado.encerramento, "confirmado");
  assert.equal(resultado.observacoes.mute.valor, true);
  assert.equal(resultado.observacoes.fader.valor, 0.375);
  assert.equal(resultado.observacoes.nivelEnvio.valor, 0.63);
  assert.equal(resultado.observacoes.muteEnvio.valor, false);
  assert.equal(WebSocketFalso.sockets.length, 1);
  const socket = WebSocketFalso.sockets[0];
  assert.equal(socket.url, "ws://127.0.0.1:FAKE");
  assert.equal(socket.framesEnviados.some((frame) => /^3:::SETD\^/.test(frame)), false);
});

test("valida endereço, índices e prazos antes de instanciar a biblioteca", async () => {
  let instancias = 0;
  const base = {
    endereco: "127.0.0.1:FAKE", mesa: "mesa-teste", indiceCanal: 16, indiceAux: 2,
    prazoObservacaoMs: 10, prazoDesconexaoMs: 10,
    SoundcraftUIConstructor: class { constructor() { instancias += 1; } },
  };

  for (const invalido of [
    { endereco: "ws://127.0.0.1" }, { endereco: "user:pass@host" }, { indiceCanal: 24 },
    { indiceAux: -1 }, { prazoObservacaoMs: -1 }, { prazoDesconexaoMs: 2_147_483_648 },
  ]) {
    await assert.rejects(consultarSoundcraftLimitada({ ...base, ...invalido }), { name: "TypeError" });
  }
  assert.equal(instancias, 0);
});

test("timeout em OPENING não chama disconnect e retorna sem aguardar connect pendente", { timeout: 1000 }, async () => {
  const observers = new Set();
  let disconnects = 0;
  class SoundcraftFake {
    constructor() {
      this.conn = {
        inbound$: { subscribe() { return { unsubscribe() {} }; } },
        status$: {
          subscribe(observer) {
            observers.add(observer);
            queueMicrotask(() => observer.next({ type: "OPENING" }));
            return { unsubscribe() { observers.delete(observer); } };
          },
        },
        connect() { return new Promise(() => {}); },
        disconnect() { disconnects += 1; return Promise.resolve(); },
      };
    }
  }

  const inicio = Date.now();
  const resultado = await consultarSoundcraftLimitada({
    endereco: "mesa.local", mesa: "mesa-teste", indiceCanal: 16, indiceAux: 2,
    prazoObservacaoMs: 20, prazoDesconexaoMs: 20,
    SoundcraftUIConstructor: SoundcraftFake,
  });
  assert.ok(Date.now() - inicio < 500);
  assert.equal(resultado.conexao, "OPENING");
  assert.equal(resultado.encerramento, "incerto");
  assert.equal(resultado.motivo, "prazo_sem_open");
  assert.equal(disconnects, 0);
  assert.equal(observers.size, 0);
});
