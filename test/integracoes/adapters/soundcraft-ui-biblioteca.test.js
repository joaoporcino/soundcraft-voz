import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-connection";
import { criarProjecaoObservacoesMesa } from "../../../src/integracoes/projecao-observacoes-mesa.js";
import { criarFonteObservacoesCanalSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-observacoes.js";

class WebSocketFalso {
  static sockets = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.framesEnviados = [];
    WebSocketFalso.sockets.push(this);
  }

  send(frame) {
    this.framesEnviados.push(frame);
  }

  abrir() {
    this.readyState = 1;
    this.onopen?.({});
  }

  receber(frame) {
    this.onmessage?.({ data: frame });
  }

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

async function aguardar(condicao, descricao, timeoutMs = 7000) {
  const limite = Date.now() + timeoutMs;
  while (Date.now() < limite) {
    if (condicao()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail(`tempo esgotado aguardando ${descricao}`);
}

async function encerrar(ui, ponte, assinaturaEstados, desconexaoJaIniciada = false) {
  try {
    if (!desconexaoJaIniciada) {
      await Promise.race([
        ui.conn.disconnect(),
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);
    }
  } finally {
    ponte.parar();
    assinaturaEstados.unsubscribe();
    for (const socket of WebSocketFalso.sockets) socket.close();
    WebSocketFalso.sockets = [];
  }
}

test("Soundcraft 7.0.3 alimenta observações somente por inbound e troca geração ao reconectar", { timeout: 12000 }, async () => {
  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({
    targetIP: "127.0.0.1:FAKE",
    webSocketCtor: WebSocketFalso,
  });
  const projecao = criarProjecaoObservacoesMesa();
  const alvo = { mesa: "mesa-fake", canal: "canal-17" };
  let sequenciaGeracao = 0;
  let horario = 50_000;
  const ponte = criarFonteObservacoesCanalSoundcraft({
    conn: ui.conn,
    projecao,
    alvosPorIndice: { 17: alvo },
    gerarGeracao: () => `biblioteca-${++sequenciaGeracao}`,
    agora: () => horario++,
  });
  const estados = [];
  const assinaturaEstados = ui.status$.subscribe(({ type }) => estados.push(type));

  try {
    assert.equal(ui.status$, ui.conn.status$);
    assert.equal(ponte.iniciar(), true);
    const conexaoInicial = ui.conn.connect();
    const primeiroSocket = WebSocketFalso.sockets[0];
    assert.equal(primeiroSocket.url, "ws://127.0.0.1:FAKE");
    primeiroSocket.abrir();
    await conexaoInicial;
    assert.ok(estados.includes("OPENING"));
    assert.ok(estados.includes("OPEN"));

    ui.conn.sendMessage("SETD^i.17.mute^0");
    assert.ok(primeiroSocket.framesEnviados.includes("3:::SETD^i.17.mute^0"));
    assert.equal(projecao.consultar(alvo, "mute").situacao, "desconhecido");

    primeiroSocket.receber("3:::SETD^i.17.mute^1\nSETD^i.17.mix^0.25");
    assert.deepEqual(projecao.consultar(alvo, "mute"), {
      alvo, campo: "mute", situacao: "observado", valor: true,
      geracao: "biblioteca-1", recebidoEm: 50_000,
    });
    assert.deepEqual(projecao.consultar(alvo, "fader"), {
      alvo, campo: "fader", situacao: "observado", valor: 0.25,
      unidade: "soundcraft_linear", geracao: "biblioteca-1", recebidoEm: 50_001,
    });

    primeiroSocket.interromper();
    assert.equal(projecao.consultar(alvo, "mute").situacao, "desatualizado");
    await aguardar(() => WebSocketFalso.sockets.length === 2, "socket da reconexão da biblioteca");
    assert.ok(estados.includes("ERROR"));
    assert.ok(estados.includes("RECONNECTING"));
    const segundoSocket = WebSocketFalso.sockets[1];
    segundoSocket.abrir();
    assert.equal(estados.filter((estado) => estado === "OPEN").length, 2);

    segundoSocket.receber("3:::SETD^i.17.mix^0.5");
    assert.deepEqual(projecao.consultar(alvo, "fader"), {
      alvo, campo: "fader", situacao: "observado", valor: 0.5,
      unidade: "soundcraft_linear", geracao: "biblioteca-2", recebidoEm: 50_002,
    });
    assert.equal(projecao.consultar(alvo, "mute").situacao, "desatualizado");
  } finally {
    await encerrar(ui, ponte, assinaturaEstados);
  }
});

test("disconnect cancela retry pendente sem criar socket tardio", { timeout: 9000 }, async () => {
  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  const status = [];
  const assinaturaStatus = ui.status$.subscribe(({ type }) => status.push(type));
  const projecao = criarProjecaoObservacoesMesa();
  let geracao = 0;
  const ponte = criarFonteObservacoesCanalSoundcraft({
    conn: ui.conn,
    projecao,
    alvosPorIndice: { 17: { mesa: "mesa-fake", canal: "canal-17" } },
    gerarGeracao: () => `retry-${++geracao}`,
    agora: () => 60_000,
  });
  ponte.iniciar();
  let desconexaoJaIniciada = false;

  try {
    const conexao = ui.conn.connect();
    WebSocketFalso.sockets[0].abrir();
    await conexao;
    WebSocketFalso.sockets[0].interromper();
    await aguardar(() => status.includes("ERROR"), "erro de transporte");
    await new Promise((resolve) => setTimeout(resolve, 40));

    // A biblioteca só deixa a janela de retry cancelável depois de ERROR;
    // disconnect publica forceClose$ para cancelar o timer de 2 segundos.
    let promessaEncerramentoTerminou = false;
    const encerramento = ui.conn.disconnect().then(
      () => { promessaEncerramentoTerminou = true; },
      () => { promessaEncerramentoTerminou = true; },
    );
    desconexaoJaIniciada = true;
    await new Promise((resolve) => setTimeout(resolve, 2200));
    assert.equal(WebSocketFalso.sockets.length, 1);
    assert.equal(status.includes("RECONNECTING"), false);
    assert.equal(promessaEncerramentoTerminou, false);
    assert.equal(projecao.consultar({ mesa: "mesa-fake", canal: "canal-17" }, "mute").situacao, "desconhecido");
    void encerramento;
  } finally {
    await encerrar(ui, ponte, assinaturaStatus, desconexaoJaIniciada);
  }
});
