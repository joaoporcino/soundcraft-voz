import test from "node:test";
import assert from "node:assert/strict";
import { consultarMesaLimitada } from "../../src/aplicacao/casos-de-uso/mesa/consulta-limitada-mesa.js";

function criarSubject() {
  const observers = new Set();
  return {
    subscribe(observer) {
      observers.add(observer);
      return { unsubscribe() { observers.delete(observer); } };
    },
    next(value) { for (const observer of observers) observer.next?.(value); },
    error(error = new Error("stream_error")) { for (const observer of observers) observer.error?.(error); },
    complete() { for (const observer of observers) observer.complete?.(); },
    get assinantes() { return observers.size; },
  };
}

function harness({ statusInicial, connect, disconnect, observacoes } = {}) {
  const status$ = criarSubject();
  const chamadas = [];
  let parado = false;
  const conn = {
    status$,
    connect() { chamadas.push("connect"); return connect ? connect(status$) : undefined; },
    disconnect() { chamadas.push("disconnect"); return disconnect?.(status$); },
  };
  const composicao = {
    iniciar() { chamadas.push("iniciar"); return true; },
    parar() { parado = true; chamadas.push("parar"); },
    consultarMute: () => ({ situacao: "observado", valor: false }),
    consultarFader: () => ({ situacao: "desconhecido" }),
    consultarMuteEnvio: () => ({ situacao: "observado", valor: false }),
    consultarNivelEnvio: () => ({ situacao: "observado", valor: 0.4 }),
  };
  if (statusInicial) queueMicrotask(() => status$.next({ type: statusInicial }));
  return { conn, composicao, chamadas, status$, get parado() { return parado; }, observacoes };
}

const CONSULTAS = { mute: "consultarMute", fader: "consultarFader", muteEnvio: "consultarMuteEnvio", nivelEnvio: "consultarNivelEnvio" };

/** Porta de sessão de leitura sobre o transporte e a leitura simulados do harness. */
function sessaoDe(conn, composicao, campos = Object.keys(CONSULTAS)) {
  return {
    campos,
    acompanharEstado({ aoEstado, aoFalhar, aoEncerrar }) {
      const assinatura = conn.status$.subscribe({ next: (evento) => aoEstado(evento?.type), error: aoFalhar, complete: aoEncerrar });
      return () => assinatura.unsubscribe();
    },
    iniciarLeitura: () => composicao.iniciar(),
    conectar: () => conn.connect(),
    desconectar: () => conn.disconnect(),
    consultar: (campo) => composicao[CONSULTAS[campo]](),
    pararLeitura: () => composicao.parar(),
  };
}

const chamada = (h, extras = {}) => consultarMesaLimitada({
  sessao: sessaoDe(h.conn, h.composicao), prazoObservacaoMs: 5, prazoDesconexaoMs: 5, ...extras,
});

test("inicia projeção antes de connect, coleta cópias e confirma encerramento apenas com CLOSE", async () => {
  const h = harness({
    connect(status$) {
      status$.next({ type: "OPEN" });
      return Promise.resolve();
    },
    disconnect(status$) { status$.next({ type: "CLOSE" }); return Promise.resolve(); },
  });
  const result = await chamada(h);
  assert.deepEqual(h.chamadas.slice(0, 3), ["iniciar", "connect", "disconnect"]);
  assert.equal(result.conexao, "OPEN");
  assert.equal(result.encerramento, "confirmado");
  assert.equal(result.observacoes.nivelEnvio.valor, 0.4);
  assert.deepEqual(h.chamadas.slice(-1), ["parar"]);
  assert.equal(h.status$.assinantes, 0);
  assert.equal(h.parado, true);
});

test("aguarda CLOSE após o estado intermediário CLOSING", async () => {
  const h = harness({
    connect(status$) { status$.next({ type: "OPEN" }); return Promise.resolve(); },
    disconnect(status$) {
      status$.next({ type: "CLOSING" });
      queueMicrotask(() => status$.next({ type: "CLOSE" }));
      return Promise.resolve();
    },
  });
  const result = await chamada(h, { prazoDesconexaoMs: 100 });
  assert.equal(result.encerramento, "confirmado");
  assert.equal(result.motivo, null);
});

test("CLOSING sem CLOSE até o prazo não confirma encerramento", async () => {
  const h = harness({
    connect(status$) { status$.next({ type: "OPEN" }); return Promise.resolve(); },
    disconnect(status$) { status$.next({ type: "CLOSING" }); return Promise.resolve(); },
  });
  const result = await chamada(h, { prazoDesconexaoMs: 20 });
  assert.equal(result.encerramento, "incerto");
  assert.notEqual(result.motivo, null);
});

test("connect resolvida sem status OPEN não equivale a OPEN nem chama disconnect", async () => {
  const h = harness({ connect: () => Promise.resolve() });
  const result = await chamada(h);
  assert.equal(result.conexao, null);
  assert.equal(result.encerramento, "incerto");
  assert.equal(result.motivo, "connect_resolvida_sem_status");
  assert.notEqual(result.observacoes.mute.situacao, "observado");
  assert.notEqual(result.observacoes.nivelEnvio.situacao, "observado");
  assert.equal(h.chamadas.includes("disconnect"), false);
});

test("prazo com status não OPEN deixa encerramento incerto e não chama disconnect", async () => {
  const h = harness({ statusInicial: "OPENING", connect: () => new Promise(() => {}) });
  const result = await chamada(h);
  assert.equal(result.conexao, "OPENING");
  assert.equal(result.motivo, "prazo_sem_open");
  assert.equal(result.encerramento, "incerto");
  assert.equal(h.chamadas.includes("disconnect"), false);
});

test("connect pendente não recebe disconnect enquanto status não for OPEN", async () => {
  const h = harness({ connect: () => new Promise(() => {}) });
  const result = await chamada(h);
  assert.equal(result.motivo, "prazo_sem_open");
  assert.equal(h.chamadas.includes("disconnect"), false);
});

test("OPEN seguido de connect pendente pede disconnect, mas não declara encerramento certo", async () => {
  const h = harness({
    connect(status$) { status$.next({ type: "OPEN" }); return new Promise(() => {}); },
    disconnect(status$) { status$.next({ type: "CLOSE" }); return Promise.resolve(); },
  });
  const result = await chamada(h);
  assert.equal(result.motivo, "connect_pendente");
  assert.equal(result.encerramento, "incerto");
});

test("disconnect resolvida sem evento CLOSE não comprova fechamento", async () => {
  const h = harness({
    connect(status$) {
      status$.next({ type: "OPEN" });
      return Promise.resolve();
    },
    disconnect: () => Promise.resolve(),
  });
  const result = await chamada(h);
  assert.equal(result.motivo, "prazo_desconexao");
  assert.equal(result.encerramento, "incerto");
});

test("erro ou término de status é explícito e sempre remove assinaturas locais", async () => {
  for (const fim of ["error", "complete"]) {
    const h = harness({
      connect(status$) { status$.next({ type: "OPEN" }); queueMicrotask(() => status$[fim]()); return Promise.resolve(); },
      disconnect: () => Promise.resolve(),
    });
    const result = await chamada(h);
    assert.equal(result.encerramento, "incerto");
    assert.equal(result.motivo, "status_stream_encerrado");
    assert.equal(h.status$.assinantes, 0);
  }
});

test("status muda para CLOSE sem pedido de desconexão: encerra de modo incerto", async () => {
  const h = harness({
    connect(status$) {
      status$.next({ type: "OPEN" });
      status$.next({ type: "CLOSE" });
      return Promise.resolve();
    },
  });
  const result = await chamada(h);
  assert.equal(result.conexao, "CLOSE");
  assert.equal(result.encerramento, "incerto");
  assert.equal(result.motivo, "status_alterado");
  assert.equal(h.chamadas.includes("disconnect"), false);
});

test("CLOSE reentrante durante coleta invalida observações anteriores e não desconecta", async () => {
  const h = harness({
    connect(status$) { status$.next({ type: "OPEN" }); return Promise.resolve(); },
  });
  const consultarFader = h.composicao.consultarFader;
  h.composicao.consultarFader = () => {
    const leitura = consultarFader();
    h.status$.next({ type: "CLOSE" });
    return leitura;
  };
  const result = await chamada(h);
  assert.equal(result.conexao, "CLOSE");
  assert.equal(result.encerramento, "incerto");
  for (const observacao of Object.values(result.observacoes)) {
    assert.notEqual(observacao.situacao, "observado");
  }
  assert.equal(h.chamadas.includes("disconnect"), false);
});

test("campo fora da sessão fica desconhecido por AUX não configurado", async () => {
  const h = harness({
    connect(status$) { status$.next({ type: "OPEN" }); return Promise.resolve(); },
    disconnect(status$) { status$.next({ type: "CLOSE" }); return Promise.resolve(); },
  });
  const result = await chamada(h, { sessao: sessaoDe(h.conn, h.composicao, ["mute", "fader"]) });
  assert.equal(result.observacoes.mute.situacao, "observado");
  assert.deepEqual(result.observacoes.nivelEnvio, { situacao: "desconhecido", motivo: "aux_nao_configurado" });
});

test("recusa sessão incompleta e acompanhamento indisponível sem conectar", async () => {
  const h = harness();
  const sessao = sessaoDe(h.conn, h.composicao);
  for (const invalida of [null, { ...sessao, conectar: undefined }, { ...sessao, campos: ["mute"] }]) {
    await assert.rejects(chamada(h, { sessao: invalida }), { name: "TypeError" });
  }
  const result = await chamada(h, { sessao: { ...sessao, acompanharEstado() { throw new Error("sem_status"); } } });
  assert.equal(result.motivo, "status_indisponivel");
  assert.deepEqual(h.chamadas, ["parar"]);
});
