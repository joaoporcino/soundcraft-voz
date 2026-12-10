import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-connection";
import { codigoSaidaDiagnostico } from "../../../scripts/observar-mesa-soundcraft.js";
import { observarMesaSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-diagnostico-leitura.js";

function stream() {
  const observers = [];
  return {
    observers,
    subscribe(observer) {
      observers.push(observer);
      let ativo = true;
      return { unsubscribe() { ativo = false; },
        next(value) { if (ativo) observer.next?.(value); } };
    },
    next(value) { for (const observer of observers) observer.next?.(value); },
  };
}

function cenario() {
  return { conn: { status$: stream(), inbound$: stream() } };
}

test("CLI reserva código zero somente para prazo encerrado", () => {
  assert.equal(codigoSaidaDiagnostico("prazo_encerrado"), 0);
  for (const resultado of ["falha_conexao", "conexao_nao_aberta", "transporte_com_erro", "transporte_desconectado", "fechamento_incerto", undefined]) {
    assert.equal(codigoSaidaDiagnostico(resultado), 1);
  }
});

test("uma observação lê vários canais sem misturar valores ou inventar campos ausentes", async () => {
  const { conn } = cenario();
  const resultado = await observarMesaSoundcraft({
    endereco: "192.0.2.50", indices: [18, 19], prazoMs: 250, conn, agora: () => 42,
    abrir() {
      conn.status$.next({ type: "OPEN" });
      conn.inbound$.next("SETD^i.18.mute^1");
      conn.inbound$.next("SETD^i.19.mute^0");
      conn.inbound$.next("SETD^i.19.mix^0.25");
      conn.inbound$.next("SETD^i.17.mix^0.5");
    },
    fechar() {},
  });
  assert.deepEqual(resultado.observacoes.map(({ indice, campo, ultimaObservacao }) =>
    [indice, campo, ultimaObservacao?.valor]), [
    [18, "mute", true], [18, "fader", undefined], [19, "mute", false], [19, "fader", 0.25],
  ]);
});

test("diagnóstico só observa índice escolhido e encerra no prazo", async () => {
  const { conn } = cenario();
  let fechou = 0;
  let enderecoRecebido;
  const resultado = await observarMesaSoundcraft({
    endereco: "192.0.2.50",
    indice: "16",
    prazoMs: 250,
    conn,
    abrir(endereco) {
      enderecoRecebido = endereco;
      conn.status$.next({ type: "OPEN" });
      conn.inbound$.next("SETD^i.16.mute^1");
      conn.inbound$.next("SETD^i.16.mix^0.375");
      conn.inbound$.next("SETD^i.17.mute^0");
    },
    fechar() { fechou += 1; },
    agora: () => 1234,
  });
  assert.equal(enderecoRecebido, "192.0.2.50");
  assert.equal(fechou, 1);
  assert.deepEqual(resultado, {
    resultado: "prazo_encerrado",
    transporte: "aberto",
    fechamento: "fechado",
    observacoes: [
      { indice: 16, campo: "mute", situacao: "desatualizado", ultimaObservacao: { valor: true, recebidoEm: 1234 } },
      { indice: 16, campo: "fader", situacao: "desatualizado", ultimaObservacao: { valor: 0.375, unidade: "soundcraft_linear", recebidoEm: 1234 } },
    ],
  });
});

test("conexão que nunca abre retorna estado explícito e limpa subscriptions", async () => {
  const { conn } = cenario();
  const resultado = await observarMesaSoundcraft({
    endereco: "192.0.2.10", indice: 0, prazoMs: 250, conn,
    abrir() { return new Promise(() => {}); }, fechar() {},
  });
  assert.equal(resultado.resultado, "conexao_nao_aberta");
  assert.equal(resultado.transporte, "nao_aberto");
  assert.deepEqual(resultado.observacoes.map(({ situacao }) => situacao), ["desconhecido", "desconhecido"]);
  assert.equal(conn.status$.observers.length, 2);
  conn.status$.next({ type: "OPEN" });
  conn.inbound$.next("SETD^i.0.mute^1");
  assert.deepEqual(resultado.observacoes.map(({ situacao }) => situacao), ["desconhecido", "desconhecido"]);
});

test("CLOSE reporta desconexão e preserva última leitura como desatualizada", async () => {
  const { conn } = cenario();
  const resultado = await observarMesaSoundcraft({
    endereco: "192.0.2.11", indice: 7, prazoMs: 250, conn,
    abrir() {
      conn.status$.next({ type: "OPEN" });
      conn.inbound$.next("SETD^i.7.mute^0");
      conn.status$.next({ type: "CLOSE" });
    },
    fechar() {},
    agora: () => 10,
  });
  assert.equal(resultado.resultado, "transporte_desconectado");
  assert.equal(resultado.transporte, "desconectado");
  assert.deepEqual(resultado.observacoes[0].ultimaObservacao, { valor: false, recebidoEm: 10 });
  assert.equal(resultado.observacoes[0].situacao, "desatualizado");
  assert.equal("valor" in resultado.observacoes[0], false);
});

test("rejeita endereço, índice e prazo não explícitos ou fora dos limites", async () => {
  const { conn } = cenario();
  const comuns = { conn, abrir() {}, fechar() {} };
  for (const alteracao of [
    { endereco: "", indice: 1, prazoMs: 250 },
    { endereco: "http://192.0.2.1", indice: 1, prazoMs: 250 },
    { endereco: "192.0.2.1", indice: "01", prazoMs: 250 },
    { endereco: "192.0.2.1", indice: 24, prazoMs: 250 },
    { endereco: "192.0.2.1", indice: 1, prazoMs: 0 },
    { endereco: "192.0.2.1", indice: 1, prazoMs: 60_001 },
  ]) {
    await assert.rejects(observarMesaSoundcraft({ ...comuns, ...alteracao }), TypeError);
  }
});

test("falha de conexão não expõe erro bruto na saída", async () => {
  const { conn } = cenario();
  const resultado = await observarMesaSoundcraft({
    endereco: "192.0.2.12", indice: 3, prazoMs: 250, conn,
    abrir() { throw new Error("segredo pessoa@example.invalid"); }, fechar() {},
  });
  assert.equal(resultado.resultado, "falha_conexao");
  assert.equal(JSON.stringify(resultado).includes("pessoa@example.invalid"), false);
});

test("erro do transporte é distinto de timeout e da desconexão normal", async () => {
  const { conn } = cenario();
  const resultado = await observarMesaSoundcraft({
    endereco: "192.0.2.13", indice: 3, prazoMs: 250, conn,
    abrir() {
      conn.status$.next({ type: "OPEN" });
      conn.inbound$.next("SETD^i.3.mix^0.6");
      conn.status$.next({ type: "ERROR" });
    },
    fechar() {}, agora: () => 42,
  });
  assert.equal(resultado.resultado, "transporte_com_erro");
  assert.equal(resultado.transporte, "erro");
  assert.deepEqual(resultado.observacoes[1].ultimaObservacao, {
    valor: 0.6, unidade: "soundcraft_linear", recebidoEm: 42,
  });
  assert.equal(resultado.observacoes[1].situacao, "desatualizado");
});

test("fechamento rejeitado ou pendente é explicitamente incerto", async () => {
  for (const fechar of [
    () => Promise.reject(new Error("private detail")),
    () => new Promise(() => {}),
  ]) {
    const { conn } = cenario();
    const resultado = await observarMesaSoundcraft({
      endereco: "192.0.2.14", indice: 2, prazoMs: 250, conn,
      abrir() { conn.status$.next({ type: "OPEN" }); }, fechar,
    });
    assert.equal(resultado.resultado, "fechamento_incerto");
    assert.equal(resultado.fechamento, "incerto");
    assert.equal(JSON.stringify(resultado).includes("private detail"), false);
  }
});

test("timeout durante connect fecha transporte e não cria socket tardio", { timeout: 7000 }, async () => {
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

  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  const resultado = await observarMesaSoundcraft({
    endereco: "127.0.0.1:FAKE",
    indice: 17,
    prazoMs: 250,
    conn: ui.conn,
    abrir: () => ui.conn.connect(),
    fechar() {
      const fechamento = ui.conn.disconnect();
      for (const socket of WebSocketFalso.sockets) socket.close();
      return fechamento;
    },
  });
  assert.equal(resultado.resultado, "conexao_nao_aberta");
  assert.equal(resultado.fechamento, "fechado");
  assert.equal(WebSocketFalso.sockets.length, 1);
  assert.equal(WebSocketFalso.sockets[0].readyState, 3);
  await new Promise(resolve => setTimeout(resolve, 2200));
  assert.equal(WebSocketFalso.sockets.length, 1);
  WebSocketFalso.sockets = [];
});
