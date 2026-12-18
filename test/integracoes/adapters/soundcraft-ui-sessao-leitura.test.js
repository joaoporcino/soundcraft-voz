import test from "node:test";
import assert from "node:assert/strict";
import { consultarLeituraSoundcraft } from "../../../src/aplicacao/composicao-consulta-leitura.js";
import { iniciarObservacaoContinuaSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-observacao-continua.js";
import { criarSessaoLeituraSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-sessao-leitura.js";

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
    capturar() { return [...observers]; },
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
  const resultado = await consultarLeituraSoundcraft({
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
  const resultado = await consultarLeituraSoundcraft({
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

test("sessão do Soundcraft cancela a abertura no fork e lê só a nova conexão", { timeout: 5000 }, async () => {
  class WebSocketCancelavel extends WebSocketFalso {
    OPEN = 1;
    CLOSED = 3;
  }
  WebSocketFalso.sockets = [];
  const sessao = criarSessaoLeituraSoundcraft({
    endereco: "127.0.0.1:FAKE", mesa: "mesa-fork", indiceCanal: 16,
    webSocketCtor: WebSocketCancelavel,
  });
  const estados = [];
  const pararEstado = sessao.acompanharEstado({ aoEstado: (estado) => estados.push(estado) });
  assert.equal(sessao.iniciarLeitura(), true);

  try {
    const primeira = sessao.conectar();
    const resultadoCancelado = Promise.allSettled([primeira]);
    const [antigo] = WebSocketFalso.sockets;
    const abrirTarde = antigo.onopen;
    const mensagemTardia = antigo.onmessage;
    const encerrada = sessao.desconectar();
    assert.equal(antigo.readyState, 2, "o fechamento deve começar durante o handshake");
    const segunda = sessao.conectar();
    void segunda.catch(() => {});
    assert.equal(WebSocketFalso.sockets.length, 1, "a nova abertura aguarda a anterior fechar");

    await encerrada;
    const [cancelado] = await resultadoCancelado;
    assert.equal(cancelado.status, "rejected");
    assert.equal(cancelado.reason.name, "AbortError");
    assert.deepEqual(estados, ["OPENING", "CLOSING", "CLOSE", "OPENING"]);
    assert.equal(WebSocketFalso.sockets.length, 2);

    abrirTarde?.({});
    assert.equal(estados.at(-1), "OPENING");
    const ultima = WebSocketFalso.sockets[1];
    ultima.readyState = ultima.OPEN;
    ultima.onopen?.({});
    await segunda;
    ultima.onmessage?.({ data: "3:::SETD^i.16.mix^0.375" });
    mensagemTardia?.({ data: "3:::SETD^i.16.mix^0.9" });
    assert.equal(sessao.consultar("fader").valor, 0.375);
    assert.equal(WebSocketFalso.sockets.flatMap(({ framesEnviados }) => framesEnviados)
      .some((frame) => /^3:::SETD\^/.test(frame)), false);

    await sessao.desconectar();
    assert.equal(estados.at(-1), "CLOSE");
  } finally {
    sessao.pararLeitura();
    pararEstado();
    for (const socket of WebSocketFalso.sockets) socket.close();
  }
});

test("sessão contínua aguarda o fechamento mesmo durante a abertura", async () => {
  class WebSocketComFechamentoControlado extends WebSocketFalso {
    close() { this.readyState = 2; }

    confirmarFechamento() {
      this.readyState = 3;
      this.onclose?.({ wasClean: true });
    }
  }
  WebSocketFalso.sockets = [];
  const eventos = [];
  const parar = iniciarObservacaoContinuaSoundcraft({
    mesa: "mesa-ficticia", endereco: "127.0.0.1:FAKE", webSocketCtor: WebSocketComFechamentoControlado,
    publicar: (evento) => eventos.push(evento),
  });
  const [socket] = WebSocketFalso.sockets;
  const abrirTarde = socket.onopen;
  let concluido = false;
  const encerramento = parar().then(() => { concluido = true; });
  try {
    await new Promise(setImmediate);
    assert.equal(socket.readyState, 2, "a sessão deve fechar o socket ainda em handshake");
    assert.equal(concluido, false);
    abrirTarde?.({});
    assert.deepEqual(eventos, []);
  } finally {
    socket.confirmarFechamento();
    await encerramento;
  }
});

test("sessão contínua encerra sem reabrir após uma queda", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  WebSocketFalso.sockets = [];
  const eventos = [];
  const parar = iniciarObservacaoContinuaSoundcraft({
    mesa: "mesa-ficticia", endereco: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso,
    publicar: (evento) => eventos.push(evento),
  });
  const [socket] = WebSocketFalso.sockets;
  socket.readyState = 3;
  socket.onclose?.({ wasClean: false });

  await parar();
  t.mock.timers.tick(2500);
  assert.equal(WebSocketFalso.sockets.length, 1, "a sessão deve cancelar a reconexão do fork");
  assert.deepEqual(eventos, []);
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
    await assert.rejects(consultarLeituraSoundcraft({ ...base, ...invalido }), { name: "TypeError" });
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
  const resultado = await consultarLeituraSoundcraft({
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

test("sessão traduz os estados do transporte e só expõe as operações de leitura da porta", () => {
  const status$ = criarSubject();
  class SoundcraftPorta {
    constructor() {
      this.conn = { status$, inbound$: criarSubject(), connect: () => "aberta", disconnect: () => "fechada" };
    }
  }
  const sessao = criarSessaoLeituraSoundcraft({
    endereco: "mesa.local", mesa: "mesa-teste", indiceCanal: 16, SoundcraftUIConstructor: SoundcraftPorta,
  });
  assert.deepEqual(Object.keys(sessao).sort(), ["acompanharEstado", "campos", "conectar", "consultar", "desconectar", "iniciarLeitura", "pararLeitura"]);
  assert.deepEqual(sessao.campos, ["mute", "fader"]);
  assert.throws(() => sessao.consultar("nivelEnvio"), /campo_nao_configurado/);

  const estados = [];
  const parar = sessao.acompanharEstado({ aoEstado: (estado) => estados.push(estado), aoFalhar() {}, aoEncerrar() {} });
  status$.next({ type: "OPEN" });
  status$.next({});
  parar();
  status$.next({ type: "CLOSE" });
  assert.deepEqual(estados, ["OPEN", "STATUS_INVALIDO"]);
  assert.equal(status$.assinantes, 0);
  assert.equal(sessao.conectar(), "aberta");
  assert.equal(sessao.desconectar(), "fechada");
  assert.equal(sessao.consultar("mute").situacao, "desconhecido");
});

test("sessão recusa acompanhamento sem assinatura cancelável", () => {
  class SoundcraftSemAssinatura {
    constructor() { this.conn = { status$: { subscribe: () => null }, inbound$: criarSubject() }; }
  }
  const sessao = criarSessaoLeituraSoundcraft({
    endereco: "mesa.local", mesa: "mesa-teste", indiceCanal: 0, indiceAux: 0, SoundcraftUIConstructor: SoundcraftSemAssinatura,
  });
  assert.throws(() => sessao.acompanharEstado({ aoEstado() {}, aoFalhar() {}, aoEncerrar() {} }), /status_indisponivel/);
});

test("sessão mantém observações coerentes após milhares de reconexões simuladas", () => {
  const status$ = criarSubject();
  const inbound$ = criarSubject();
  class TransporteSimulado { conn = { status$, inbound$ }; }
  const sessao = criarSessaoLeituraSoundcraft({
    endereco: "127.0.0.1:1", mesa: "fixture", indiceCanal: 16, indiceAux: 2,
    SoundcraftUIConstructor: TransporteSimulado, agora: () => 42,
  });
  assert.equal(sessao.iniciarLeitura(), true);
  try {
    status$.next({ type: "OPEN" });
    inbound$.next("SETD^i.16.mute^1");
    inbound$.next("SETD^i.16.aux.2.value^0.25");
    const primeira = sessao.consultar("mute").geracao;
    const callbacksAntigos = inbound$.capturar();
    for (let i = 0; i < 3_000; i++) {
      status$.next({ type: "CLOSE" });
      status$.next({ type: "OPEN" });
    }
    assert.equal(sessao.consultar("mute").situacao, "desatualizado");
    assert.equal(sessao.consultar("nivelEnvio").situacao, "desatualizado");
    inbound$.next("SETD^i.16.mute^0");
    inbound$.next("SETD^i.16.aux.2.value^0.75");
    for (const callback of callbacksAntigos) {
      callback.next("SETD^i.16.mute^1");
      callback.next("SETD^i.16.aux.2.value^0.25");
    }
    const mute = sessao.consultar("mute");
    const envio = sessao.consultar("nivelEnvio");
    assert.notEqual(mute.geracao, primeira);
    assert.equal(mute.geracao, envio.geracao);
    assert.equal(mute.valor, false);
    assert.equal(envio.valor, 0.75);
    assert.equal(inbound$.assinantes, 2);
  } finally {
    sessao.pararLeitura();
  }
  assert.equal(inbound$.assinantes, 0);
  assert.equal(status$.assinantes, 0);
});
