import test from "node:test";
import assert from "node:assert/strict";
import { criarFonteTopologiaSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-topologia.js";
import { resolverEscopoEnvioSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-escopo-envio.js";

function stream() {
  const listeners = new Set();
  const historico = [];
  return {
    subscribe(observer) {
      const item = { observer, ativo: true };
      historico.push(item);
      listeners.add(item);
      return { unsubscribe() { item.ativo = false; listeners.delete(item); } };
    },
    next(valor) { for (const item of [...listeners]) if (item.ativo) item.observer.next?.(valor); },
    error(erro = new Error("falha")) { for (const item of [...listeners]) if (item.ativo) item.observer.error?.(erro); },
    complete() { for (const item of [...listeners]) if (item.ativo) item.observer.complete?.(); },
    get assinantes() { return listeners.size; },
    historico,
  };
}

function criar() {
  const status$ = stream();
  const inbound$ = stream();
  let proxima = 10;
  const fonte = criarFonteTopologiaSoundcraft({
    status$, inbound$, limites: { maxCanal: 24, maxAux: 10 },
    gerarGeracao: () => `g${proxima++}`,
  });
  return { status$, inbound$, fonte };
}

test("observa campos parciais, expõe AUX somente completo e copia snapshot", () => {
  const { status$, inbound$, fonte } = criar();
  assert.equal(fonte.iniciar(), true);
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^i.1.stereoIndex^0");
  inbound$.next("SETD^a.1.stereoIndex^0");
  let snapshot = fonte.snapshot();
  assert.deepEqual(snapshot, {
    geracaoAtiva: "g10",
    observacoes: { canais: [{ indice: 2, geracao: "g10", stereoIndex: 0 }], auxs: [] },
  });
  inbound$.next("SETD^a.1.matrix^1");
  snapshot = fonte.snapshot();
  assert.equal(snapshot.observacoes.auxs[0].matrix, 1);
  snapshot.observacoes.canais[0].stereoIndex = -1;
  assert.equal(fonte.snapshot().observacoes.canais[0].stereoIndex, 0);
  inbound$.next("SETD^i.16.stereoIndex^0");
  inbound$.next("SETD^a.2.stereoIndex^1");
  inbound$.next("SETD^a.2.matrix^0");
  assert.deepEqual(fonte.snapshot().observacoes.canais.find(item => item.indice === 17), {
    indice: 17, geracao: "g10", stereoIndex: 0,
  });
  assert.deepEqual(fonte.snapshot().observacoes.auxs.find(item => item.indice === 3), {
    indice: 3, geracao: "g10", stereoIndex: 1, matrix: 0,
  });
});

test("invalida chave reconhecível, rejeita limites e limpa em status não OPEN", () => {
  const { status$, inbound$, fonte } = criar();
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^a.1.stereoIndex^0");
  inbound$.next("SETD^a.1.matrix^0");
  inbound$.next("SETD^a.1.matrix^nao-numero");
  assert.deepEqual(fonte.snapshot().observacoes.auxs, []);
  inbound$.next("SETD^i.99.stereoIndex^0");
  assert.equal(fonte.snapshot().observacoes.canais.length, 0);
  status$.next({ type: "CLOSE" });
  assert.equal(fonte.snapshot(), null);
  assert.equal(inbound$.assinantes, 0);
});

test("reconexão abre geração nova e ignora callback antigo", () => {
  const { status$, inbound$, fonte } = criar();
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  const callbackAntigo = inbound$.historico[0].observer.next;
  inbound$.next("SETD^i.0.stereoIndex^0");
  status$.next({ type: "RECONNECTING" });
  status$.next({ type: "OPEN" });
  callbackAntigo("SETD^i.3.stereoIndex^0");
  inbound$.next("SETD^i.2.stereoIndex^-1");
  assert.deepEqual(fonte.snapshot(), {
    geracaoAtiva: "g11",
    observacoes: { canais: [{ indice: 3, geracao: "g11", stereoIndex: -1 }], auxs: [] },
  });
});

test("não instala geração obsoleta durante gerarGeracao reentrante", () => {
  const status$ = stream();
  const inbound$ = stream();
  let chamada = 0;
  const fonte = criarFonteTopologiaSoundcraft({
    status$, inbound$, limites: { maxCanal: 4, maxAux: 4 },
    gerarGeracao: () => {
      chamada += 1;
      if (chamada === 1) {
        status$.next({ type: "CLOSE" });
        status$.next({ type: "OPEN" });
      }
      return `g${chamada}`;
    },
  });
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^i.0.stereoIndex^0");
  assert.equal(fonte.snapshot().geracaoAtiva, "g2");
  assert.equal(fonte.snapshot().observacoes.canais[0].indice, 1);
});

test("snapshot completo alimenta o resolvedor sem supor vínculos", () => {
  const { status$, inbound$, fonte } = criar();
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  for (const mensagem of [
    "SETD^i.0.stereoIndex^0", "SETD^i.1.stereoIndex^1",
    "SETD^a.0.stereoIndex^0", "SETD^a.1.stereoIndex^1",
    "SETD^a.0.matrix^0", "SETD^a.1.matrix^0",
  ]) inbound$.next(mensagem);
  const atual = fonte.snapshot();
  const resultado = resolverEscopoEnvioSoundcraft({
    geracaoAtiva: atual.geracaoAtiva,
    numeroCanal: 1,
    numeroAux: 1,
    limites: { maxCanal: 24, maxAux: 10 },
    observacoes: atual.observacoes,
  });
  assert.deepEqual(resultado.pares, [
    { canal: 1, aux: 1 }, { canal: 1, aux: 2 },
    { canal: 2, aux: 1 }, { canal: 2, aux: 2 },
  ]);
});

test("valor ausente em chave reconhecível invalida observação anterior", () => {
  const { status$, inbound$, fonte } = criar();
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^a.1.matrix^0");
  inbound$.next("SETD^a.1.matrix");
  assert.deepEqual(fonte.snapshot().observacoes.auxs, []);
});

test("erro, conclusão e parada cancelam assinaturas e são idempotentes", () => {
  const primeiro = criar();
  primeiro.fonte.iniciar();
  primeiro.status$.next({ type: "OPEN" });
  primeiro.inbound$.error();
  assert.equal(primeiro.fonte.snapshot(), null);
  assert.equal(primeiro.fonte.parar(), false);

  const segundo = criar();
  segundo.fonte.iniciar();
  segundo.status$.next({ type: "OPEN" });
  segundo.inbound$.complete();
  assert.equal(segundo.fonte.snapshot(), null);

  const terceiro = criar();
  terceiro.fonte.iniciar();
  terceiro.status$.next({ type: "OPEN" });
  assert.equal(terceiro.fonte.parar(), true);
  assert.equal(terceiro.fonte.parar(), false);
  assert.equal(terceiro.status$.assinantes, 0);
  assert.equal(terceiro.inbound$.assinantes, 0);
});

test("não reutiliza geração fornecida e não cria conexão", () => {
  const status$ = stream();
  const inbound$ = stream();
  let chamadas = 0;
  const fonte = criarFonteTopologiaSoundcraft({
    status$, inbound$, limites: { maxCanal: 2, maxAux: 2 },
    gerarGeracao: () => { chamadas++; return "g7"; },
  });
  fonte.iniciar();
  status$.next({ type: "OPEN" });
  status$.next({ type: "CLOSE" });
  status$.next({ type: "OPEN" });
  assert.equal(chamadas, 2);
  assert.equal(fonte.snapshot(), null);
});

test("topologia sequencial rejeita regressão e aceita geração além do inteiro seguro", () => {
  const status$ = stream();
  const inbound$ = stream();
  const geracoes = ["9007199254740992", "9007199254740991", "9007199254740992", "9007199254740993"];
  const fonte = criarFonteTopologiaSoundcraft({
    status$, inbound$, limites: { maxCanal: 2, maxAux: 2 },
    gerarGeracao: () => geracoes.shift(),
    prefixoGeracoes: "",
  });
  fonte.iniciar();
  for (const esperada of ["9007199254740992", null, null, "9007199254740993"]) {
    status$.next({ type: "OPEN" });
    assert.equal(fonte.snapshot()?.geracaoAtiva ?? null, esperada);
    status$.next({ type: "CLOSE" });
  }
});
