import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { criarComposicaoLeituraMesa } from "../../../src/integracoes/adapters/soundcraft-ui-leitura-mesa.js";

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

  receber(frame) { this.onmessage?.({ data: frame }); }

  interromper() {
    this.readyState = 3;
    this.onclose?.({ wasClean: false, code: 1006 });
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

async function aguardar(condicao) {
  const limite = Date.now() + 4000;
  while (Date.now() < limite) {
    if (condicao()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail("tempo esgotado aguardando reconexão simulada");
}

test("composição observa inbound na geração ativa e invalida em reconexão sem enviar controles", { timeout: 9000 }, async () => {
  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  let sequenciaGeracao = 0;
  let horario = 100;
  const leitura = criarComposicaoLeituraMesa({
    conn: ui.conn,
    mesa: "mesa-local",
    indiceCanal: 17,
    gerarGeracao: () => `geracao-${++sequenciaGeracao}`,
    agora: () => horario++,
  });

  try {
    assert.deepEqual(leitura.consultarMute(), {
      alvo: { mesa: "mesa-local", canal: "indice-17" }, campo: "mute", situacao: "desconhecido",
    });
    assert.equal(leitura.iniciar(), true);
    const abertura = ui.conn.connect();
    const primeiro = WebSocketFalso.sockets[0];
    assert.ok(primeiro);
    primeiro.abrir();
    await abertura;
    primeiro.receber("3:::SETD^i.17.mute^1\nSETD^i.17.mix^0.375");
    assert.deepEqual(leitura.consultarMute(), {
      alvo: { mesa: "mesa-local", canal: "indice-17" }, campo: "mute", situacao: "observado",
      valor: true, geracao: "geracao-1", recebidoEm: 100,
    });
    assert.deepEqual(leitura.consultarFader(), {
      alvo: { mesa: "mesa-local", canal: "indice-17" }, campo: "fader", situacao: "observado",
      valor: 0.375, unidade: "soundcraft_linear", geracao: "geracao-1", recebidoEm: 101,
    });

    primeiro.interromper();
    assert.equal(leitura.consultarMute().situacao, "desatualizado");
    await aguardar(() => WebSocketFalso.sockets.length === 2);
    const segundo = WebSocketFalso.sockets[1];
    segundo.abrir();
    await aguardar(() => leitura.consultarMute().situacao === "desatualizado");
    assert.equal(leitura.consultarMute().geracao, "geracao-1");
    segundo.receber("3:::SETD^i.17.mute^0");
    assert.deepEqual(leitura.consultarMute(), {
      alvo: { mesa: "mesa-local", canal: "indice-17" }, campo: "mute", situacao: "observado",
      valor: false, geracao: "geracao-2", recebidoEm: 102,
    });

    const setters = /SETD\^i\.17\.(?:mute|mix)\^/;
    assert.equal([...primeiro.framesEnviados, ...segundo.framesEnviados].some((frame) => setters.test(frame)), false);
  } finally {
    leitura.parar();
    for (const socket of WebSocketFalso.sockets) socket.close();
    WebSocketFalso.sockets = [];
  }
});

test("leitura AUX usa somente inbound, separa canal e envio e revalida na reconexão", { timeout: 9000 }, async () => {
  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  ui.conn.reconnectTime = 20;
  let sequenciaGeracao = 0;
  let horario = 200;
  const leitura = criarComposicaoLeituraMesa({
    conn: ui.conn, mesa: "mesa-local", indiceCanal: 16, indiceAux: 2,
    gerarGeracao: () => `aux-geracao-${++sequenciaGeracao}`,
    agora: () => horario++,
  });

  try {
    assert.deepEqual(leitura.consultarNivelEnvio(), {
      alvo: { mesa: "mesa-local", canal: "indice-16", saida: "indice-2" },
      campo: "nivel", situacao: "desconhecido",
    });
    assert.equal(leitura.iniciar(), true);
    const abertura = ui.conn.connect();
    const primeiro = WebSocketFalso.sockets[0];
    primeiro.abrir();
    await abertura;
    primeiro.receber([
      "3:::SETD^i.16.aux.1.value^0.8",
      "SETD^i.16.aux.1.mute^0",
      "SETD^i.16.mix^0.11",
      "SETD^i.16.aux.2.value^0.63",
      "SETD^i.16.aux.2.mute^1",
    ].join("\n"));

    assert.deepEqual(leitura.consultarNivelEnvio(), {
      alvo: { mesa: "mesa-local", canal: "indice-16", saida: "indice-2" },
      campo: "nivel", situacao: "observado", valor: 0.63,
      geracao: "aux-geracao-1", recebidoEm: 201,
    });
    assert.deepEqual(leitura.consultarMuteEnvio(), {
      alvo: { mesa: "mesa-local", canal: "indice-16", saida: "indice-2" },
      campo: "mute", situacao: "observado", valor: true,
      geracao: "aux-geracao-1", recebidoEm: 202,
    });
    assert.equal(leitura.consultarFader().situacao, "observado");

    primeiro.receber("3:::SETD^i.16.aux.2.mute^2");
    assert.equal(leitura.consultarMuteEnvio().situacao, "desatualizado");
    primeiro.receber("3:::SETD^i.16.aux.2.mute^1");
    assert.equal(leitura.consultarMuteEnvio().situacao, "observado");

    primeiro.receber("3:::SETD^i.16.aux.2.value^1.01");
    assert.equal(leitura.consultarNivelEnvio().situacao, "desatualizado");
    primeiro.receber("3:::SETD^i.16.aux.2.value^0.63");
    assert.equal(leitura.consultarNivelEnvio().situacao, "observado");

    const copia = leitura.consultarNivelEnvio();
    copia.alvo.saida = "alterado";
    copia.valor = 0;
    assert.equal(leitura.consultarNivelEnvio().valor, 0.63);
    assert.equal(leitura.consultarNivelEnvio().alvo.saida, "indice-2");

    // Outbound é capturado pelo transporte, mas não passa pela assinatura inbound.
    ui.conn.sendMessage("SETD^i.16.aux.2.value^0.9");
    assert.ok(primeiro.framesEnviados.includes("3:::SETD^i.16.aux.2.value^0.9"));
    assert.equal(leitura.consultarNivelEnvio().valor, 0.63);

    primeiro.interromper();
    assert.equal(leitura.consultarNivelEnvio().situacao, "desatualizado");
    assert.equal(leitura.consultarMuteEnvio().situacao, "desatualizado");
    await aguardar(() => WebSocketFalso.sockets.length === 2);
    const segundo = WebSocketFalso.sockets[1];
    segundo.abrir();
    await aguardar(() => leitura.consultarNivelEnvio().situacao === "desconhecido"
      || leitura.consultarNivelEnvio().situacao === "desatualizado");
    assert.equal(leitura.consultarNivelEnvio().geracao, "aux-geracao-1");
    segundo.receber("3:::SETD^i.16.aux.2.value^0.42");
    assert.deepEqual(leitura.consultarNivelEnvio(), {
      alvo: { mesa: "mesa-local", canal: "indice-16", saida: "indice-2" },
      campo: "nivel", situacao: "observado", valor: 0.42,
      geracao: "aux-geracao-2", recebidoEm: 205,
    });
    primeiro.receber("3:::SETD^i.16.aux.2.value^0.77");
    assert.equal(leitura.consultarNivelEnvio().valor, 0.42);

    const controles = /SETD\^i\.16\.aux\.2\.(?:value|mute)\^/;
    assert.equal([...primeiro.framesEnviados, ...segundo.framesEnviados].some(frame => controles.test(frame)), true);
    assert.equal(leitura.parar(), true);
    assert.equal(leitura.consultarNivelEnvio().situacao, "desatualizado");
  } finally {
    leitura.parar();
    for (const socket of WebSocketFalso.sockets) socket.close();
    WebSocketFalso.sockets = [];
  }
});

test("parar é idempotente, invalida estado observado e remove assinaturas", () => {
  const listeners = { status: null, inbound: null };
  const conn = {
    status$: { subscribe(observer) { listeners.status = observer; return { unsubscribe() { listeners.status = null; } }; } },
    inbound$: { subscribe(observer) { listeners.inbound = observer; return { unsubscribe() { listeners.inbound = null; } }; } },
  };
  const leitura = criarComposicaoLeituraMesa({
    conn, mesa: "mesa-local", indiceCanal: 2,
    gerarGeracao: () => "unica", agora: () => 1,
  });
  leitura.iniciar();
  listeners.status.next({ type: "OPEN" });
  listeners.inbound.next("SETD^i.2.mute^1");
  assert.equal(leitura.consultarMute().situacao, "observado");
  assert.equal(leitura.parar(), true);
  assert.equal(leitura.consultarMute().situacao, "desatualizado");
  assert.equal(leitura.parar(), false);
  assert.equal(listeners.status, null);
  assert.equal(listeners.inbound, null);
});

test("geração repetida não revalida observações antigas", () => {
  const listeners = { status: null, inbound: null };
  const conn = {
    status$: { subscribe(observer) { listeners.status = observer; return { unsubscribe() { listeners.status = null; } }; } },
    inbound$: { subscribe(observer) { listeners.inbound = observer; return { unsubscribe() { listeners.inbound = null; } }; } },
  };
  const leitura = criarComposicaoLeituraMesa({
    conn, mesa: "mesa-local", indiceCanal: 2,
    gerarGeracao: () => "mesma-geracao", agora: () => 1,
  });
  leitura.iniciar();
  listeners.status.next({ type: "OPEN" });
  listeners.inbound.next("SETD^i.2.mute^1");
  listeners.status.next({ type: "CLOSE" });
  assert.equal(leitura.consultarMute().situacao, "desatualizado");
  listeners.status.next({ type: "OPEN" });
  listeners.inbound?.next("SETD^i.2.mute^0");
  assert.equal(leitura.consultarMute().situacao, "desatualizado");
  leitura.parar();
});
