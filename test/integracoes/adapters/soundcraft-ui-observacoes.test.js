import test from "node:test";
import assert from "node:assert/strict";
import { criarProjecaoObservacoesMesa } from "../../../src/integracoes/projecao-observacoes-mesa.js";
import { criarFonteObservacoesCanalSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-observacoes.js";

function criarStream(aoAssinar) {
  const assinantes = [];
  return {
    assinantes,
    subscribe(observer) {
      const assinatura = { ativo: true, cancelamentos: 0 };
      const assinante = {
        observer,
        assinatura,
        next: (valor) => observer.next?.(valor),
        error: (erro) => observer.error?.(erro),
        complete: () => observer.complete?.(),
      };
      assinantes.push(assinante);
      aoAssinar?.(assinante);
      const handle = {
        get closed() { return !assinatura.ativo; },
        unsubscribe() {
          if (!assinatura.ativo) return;
          assinatura.ativo = false;
          assinatura.cancelamentos += 1;
        },
      };
      assinante.handle = handle;
      return handle;
    },
    next(valor) {
      for (const assinante of [...assinantes]) {
        if (assinante.assinatura.ativo) assinante.next(valor);
      }
    },
  };
}

function criarCenario({ mapa = { 0: { mesa: "mesa-A", canal: "canal-1" }, 17: { mesa: "mesa-A", canal: "canal-17" } }, gerar } = {}) {
  let sequencia = 0;
  const gerarGeracao = gerar ?? (() => `g${++sequencia}`);
  const status$ = criarStream();
  const inbound$ = criarStream();
  const projecao = criarProjecaoObservacoesMesa();
  const tempos = [1000, 1010, 1020, 1030];
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn: { status$, inbound$ },
    projecao,
    alvosPorIndice: mapa,
    gerarGeracao,
    agora: () => tempos.shift() ?? 1040,
  });
  return { fonte, status$, inbound$, projecao };
}

test("traduz apenas inbound de mute e mix para alvos mapeados", () => {
  const { fonte, status$, inbound$, projecao } = criarCenario();
  assert.equal(fonte.iniciar(), true);
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^i.17.mute^1");
  inbound$.next("SETD^i.0.mix^0.375");

  assert.deepEqual(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute"), {
    alvo: { mesa: "mesa-A", canal: "canal-17" }, campo: "mute", situacao: "observado",
    valor: true, geracao: "g1", recebidoEm: 1000,
  });
  assert.deepEqual(projecao.consultar({ mesa: "mesa-A", canal: "canal-1" }, "fader"), {
    alvo: { mesa: "mesa-A", canal: "canal-1" }, campo: "fader", situacao: "observado",
    valor: 0.375, unidade: "soundcraft_linear", geracao: "g1", recebidoEm: 1010,
  });
  fonte.parar();
});

test("ignora escrita outbound, campos não suportados, índices sem mapa e mensagens inválidas", () => {
  const { fonte, status$, inbound$, projecao } = criarCenario();
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  const antes = projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute");
  for (const mensagem of [
    "SETD^i.17.mix^0.4^extra",
    "SETD^i.17.mute^",
    "SETD^i.17.mute^ 1",
    "SETD^i.17.mute^1e999",
    "SETD^i.17.mute^2",
    "SETD^i.17.mix^-0.1",
    "SETD^i.17.mix^1.01",
    "SETD^i.17.mix^NaN",
    "SETD^i.17.mix^Infinity",
    "SETD^i.17.mix^0x1",
    "SETD^i.017.mix^0.4",
    "SETD^i.24.mix^0.4",
    "SETS^i.17.name^Nome",
    "SETD^i.99.mute^1",
    "3:::SETD^i.17.mute^1",
  ]) inbound$.next(mensagem);
  assert.deepEqual(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute"), antes);
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "fader").situacao, "desconhecido");
  fonte.parar();
});

test("não abre geração antes de OPEN e invalida ao receber qualquer outro estado", () => {
  const { fonte, status$, inbound$, projecao } = criarCenario();
  fonte.iniciar();
  inbound$.next("SETD^i.17.mute^1");
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desconhecido");

  status$.next({ type: "OPEN" });
  inbound$.next("SETD^i.17.mute^1");
  for (const type of ["OPENING", "RECONNECTING", "ERROR", "CLOSING", "CLOSE"]) {
    status$.next({ type });
    assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
    inbound$.next("SETD^i.17.mute^0");
  }
  assert.equal(fonte.parar(), true);
});

test("reconexão usa novo token e callback de assinatura anterior não sobrescreve", () => {
  const { fonte, status$, inbound$, projecao } = criarCenario();
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  const assinaturaAntiga = inbound$.assinantes[0];
  assinaturaAntiga.next("SETD^i.17.mute^1");
  status$.next({ type: "CLOSE" });
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^i.17.mute^0");
  assinaturaAntiga.next("SETD^i.17.mute^1");

  assert.deepEqual(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute"), {
    alvo: { mesa: "mesa-A", canal: "canal-17" }, campo: "mute", situacao: "observado",
    valor: false, geracao: "g2", recebidoEm: 1010,
  });
  assert.equal(assinaturaAntiga.assinatura.cancelamentos, 1);
  fonte.parar();
});

test("erro ou conclusão tardios da geração anterior não encerram a atual", () => {
  for (const terminal of ["error", "complete"]) {
    const { fonte, status$, inbound$, projecao } = criarCenario();
    fonte.iniciar();
    status$.next({ type: "OPEN" });
    const antiga = inbound$.assinantes[0];
    status$.next({ type: "CLOSE" });
    status$.next({ type: "OPEN" });
    antiga[terminal](new Error("tardia"));
    inbound$.next("SETD^i.17.mute^1");
    assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "observado");
    assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").geracao, "g2");
    fonte.parar();
  }
});

test("parada é idempotente e remove assinaturas sem religar após eventos", () => {
  const { fonte, status$, inbound$ } = criarCenario();
  assert.equal(fonte.iniciar(), true);
  status$.next({ type: "OPEN" });
  const statusAssinatura = status$.assinantes[0];
  const inboundAssinatura = inbound$.assinantes[0];
  assert.equal(fonte.parar(), true);
  assert.equal(fonte.parar(), false);
  assert.equal(statusAssinatura.assinatura.cancelamentos, 1);
  assert.equal(inboundAssinatura.assinatura.cancelamentos, 1);
  statusAssinatura.next({ type: "OPEN" });
  assert.equal(inbound$.assinantes.length, 1);
  assert.equal(fonte.iniciar(), false);
});

test("status antigo após erro ou parada não reabre geração", () => {
  for (const terminal of ["erro", "parada"]) {
    const cenario = criarCenario();
    cenario.fonte.iniciar();
    const assinaturaStatusAntiga = cenario.status$.assinantes[0];
    cenario.status$.next({ type: "OPEN" });
    cenario.inbound$.next("SETD^i.17.mute^1");
    if (terminal === "erro") assinaturaStatusAntiga.error(new Error("falha fake"));
    else cenario.fonte.parar();
    assinaturaStatusAntiga.next({ type: "OPEN" });
    cenario.inbound$.next("SETD^i.17.mute^0");
    assert.equal(cenario.inbound$.assinantes.length, 1);
    assert.equal(cenario.projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
  }
});

test("falha ao remover assinatura ainda invalida a geração e bloqueia callbacks tardios", () => {
  const cenario = criarCenario();
  cenario.fonte.iniciar();
  cenario.status$.next({ type: "OPEN" });
  const inboundAntigo = cenario.inbound$.assinantes[0];
  cenario.inbound$.next("SETD^i.17.mute^1");
  inboundAntigo.handle.unsubscribe = () => { throw new Error("falha de cleanup simulada"); };
  cenario.status$.next({ type: "CLOSE" });
  inboundAntigo.next("SETD^i.17.mute^0");
  assert.equal(cenario.projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
  cenario.status$.assinantes[0].next({ type: "OPEN" });
  assert.equal(cenario.inbound$.assinantes.length, 1);
  cenario.fonte.parar();
});

test("geração repetida ou falha ao abrir deixa fonte inativa após invalidar a anterior", () => {
  let chamadas = 0;
  const cenario = criarCenario({ gerar: () => (++chamadas === 1 ? "reuso" : "reuso") });
  cenario.fonte.iniciar();
  cenario.status$.next({ type: "OPEN" });
  cenario.inbound$.next("SETD^i.17.mute^1");
  cenario.status$.next({ type: "CLOSE" });
  cenario.status$.next({ type: "OPEN" });
  cenario.inbound$.next("SETD^i.17.mute^0");
  assert.equal(cenario.projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
  assert.equal(cenario.inbound$.assinantes.length, 1);
  cenario.fonte.parar();
});

test("erro ou conclusão de qualquer stream invalida e encerra a fonte sem retomada", () => {
  for (const finalizador of ["error", "complete"]) {
    for (const nome of ["inbound$", "status$"]) {
      const cenario = criarCenario();
      cenario.fonte.iniciar();
      cenario.status$.next({ type: "OPEN" });
      cenario.inbound$.next("SETD^i.17.mute^1");
      const stream = cenario[nome];
      const assinante = stream.assinantes.at(-1);
      assinante[finalizador](new Error("falha fake"));
      cenario.status$.next({ type: "OPEN" });
      cenario.inbound$.next("SETD^i.17.mute^0");
      assert.equal(cenario.projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
      assert.equal(cenario.fonte.iniciar(), false);
    }
  }
});

test("OPEN síncrono e término síncrono durante subscribe não deixam assinaturas ativas", () => {
  let entrada;
  const status$ = criarStream((assinante) => assinante.next({ type: "OPEN" }));
  const inbound$ = criarStream((assinante) => {
    entrada = assinante;
    assinante.complete();
  });
  const projecao = criarProjecaoObservacoesMesa();
  let sequencia = 0;
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn: { status$, inbound$ },
    projecao,
    alvosPorIndice: { 0: { mesa: "mesa-A", canal: "canal-1" } },
    gerarGeracao: () => `sync-${++sequencia}`,
    agora: () => 0,
  });
  fonte.iniciar();
  assert.equal(status$.assinantes[0].assinatura.cancelamentos, 1);
  assert.equal(inbound$.assinantes[0].assinatura.cancelamentos, 1);
  entrada.next("SETD^i.0.mute^1");
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-1" }, "mute").situacao, "desconhecido");
  assert.equal(fonte.iniciar(), false);
});

test("OPEN reentrante durante desconexão invalida a transição externa sem vazar assinatura", () => {
  const status$ = criarStream();
  const inbound$ = criarStream();
  const base = criarProjecaoObservacoesMesa();
  let emitirOpenReentrante = false;
  const projecao = {
    abrirGeracao: (geracao) => base.abrirGeracao(geracao),
    receberMute: (entrada) => base.receberMute(entrada),
    receberFader: (entrada) => base.receberFader(entrada),
    desconectar(geracao) {
      const resultado = base.desconectar(geracao);
      if (emitirOpenReentrante) {
        emitirOpenReentrante = false;
        status$.next({ type: "OPEN" });
      }
      return resultado;
    },
    consultar: (...args) => base.consultar(...args),
  };
  let sequencia = 0;
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn: { status$, inbound$ }, projecao,
    alvosPorIndice: { 17: { mesa: "mesa-A", canal: "canal-17" } },
    gerarGeracao: () => `g${++sequencia}`,
    agora: () => 100,
  });
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  emitirOpenReentrante = true;
  status$.next({ type: "OPEN" });

  assert.equal(inbound$.assinantes.length, 2);
  assert.equal(inbound$.assinantes.filter(({ assinatura }) => assinatura.ativo).length, 1);
  assert.equal(inbound$.assinantes[0].assinatura.cancelamentos, 1);
  inbound$.next("SETD^i.17.mute^1");
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").geracao, "g2");
  fonte.parar();
});

test("subscription status sem unsubscribe falha fechado e invalida a geração aberta", () => {
  let statusAntigo;
  const status$ = { subscribe(observer) {
    statusAntigo = observer;
    observer.next({ type: "OPEN" });
    return undefined;
  } };
  const inbound$ = criarStream((assinante) => assinante.next("SETD^i.17.mute^1"));
  const projecao = criarProjecaoObservacoesMesa();
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn: { status$, inbound$ }, projecao,
    alvosPorIndice: { 17: { mesa: "mesa-A", canal: "canal-17" } },
    gerarGeracao: () => "g1", agora: () => 100,
  });
  assert.equal(fonte.iniciar(), false);
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
  statusAntigo.next({ type: "OPEN" });
  assert.equal(inbound$.assinantes.length, 1);
});

test("subscription inbound sem unsubscribe falha fechado após invalidar callback síncrono", () => {
  const status$ = criarStream();
  let inboundAntigo;
  const inbound$ = { subscribe(observer) {
    inboundAntigo = observer;
    observer.next("SETD^i.17.mute^1");
    return { unsubscribe: true };
  } };
  const projecao = criarProjecaoObservacoesMesa();
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn: { status$, inbound$ }, projecao,
    alvosPorIndice: { 17: { mesa: "mesa-A", canal: "canal-17" } },
    gerarGeracao: () => "g1", agora: () => 100,
  });
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
  inboundAntigo.next("SETD^i.17.mute^0");
  assert.equal(projecao.consultar({ mesa: "mesa-A", canal: "canal-17" }, "mute").situacao, "desatualizado");
  assert.equal(status$.assinantes[0].assinatura.cancelamentos, 1);
});

test("rejeita índices não canônicos e alvos sem referência explícita no mapa", () => {
  assert.throws(() => criarCenario({ mapa: { 24: { mesa: "mesa-A", canal: "canal-24" } } }), /mapeamento_invalido/);
  assert.throws(() => criarCenario({ mapa: { 1: { mesa: "mesa-A" } } }), /mapeamento_invalido/);
  assert.throws(() => criarCenario({ mapa: { "01": { mesa: "mesa-A", canal: "canal-1" } } }), /mapeamento_invalido/);
});
