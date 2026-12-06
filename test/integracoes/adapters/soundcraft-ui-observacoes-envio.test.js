import test from "node:test";
import assert from "node:assert/strict";
import { criarFonteObservacoesEnvioSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-observacoes-envio.js";

function criarStream(aoAssinar) {
  const assinantes = [];
  return {
    assinantes,
    subscribe(observer) {
      const assinante = { observer, ativo: true };
      assinantes.push(assinante);
      aoAssinar?.(assinante);
      return { unsubscribe() { assinante.ativo = false; } };
    },
    next(valor) { for (const item of [...assinantes]) if (item.ativo) item.observer.next?.(valor); },
  };
}

function criarFonte({ gerarGeracao = (() => { let n = 0; return () => `g${++n}`; })(), agora = () => 10, aoAssinarInbound } = {}) {
  const status$ = criarStream();
  const inbound$ = criarStream(aoAssinarInbound);
  const fonte = criarFonteObservacoesEnvioSoundcraft({
    conn: { status$, inbound$ },
    alvo: { mesa: "m", canal: "c16", saida: "a2" },
    indiceCanal: 16, indiceAux: 2, gerarGeracao, agora,
  });
  fonte.iniciar();
  return { fonte, status$, inbound$ };
}

test("CLOSE/OPEN reentrantes durante geração e subscribe instalam somente a geração mais nova", () => {
  let status$;
  let geracoes = 0;
  let reentrarGeracao = true;
  let reentrarSubscribe = true;
  const inbound = criarStream(() => {
    if (reentrarSubscribe) {
      reentrarSubscribe = false;
      status$.next({ type: "CLOSE" });
      status$.next({ type: "OPEN" });
    }
  });
  status$ = criarStream();
  const fonte = criarFonteObservacoesEnvioSoundcraft({
    conn: { status$, inbound$: inbound }, alvo: { mesa: "m", canal: "c16", saida: "a2" },
    indiceCanal: 16, indiceAux: 2,
    gerarGeracao() {
      geracoes += 1;
      if (reentrarGeracao) {
        reentrarGeracao = false;
        status$.next({ type: "CLOSE" });
        status$.next({ type: "OPEN" });
      }
      return `g${geracoes}`;
    },
    agora: () => 1,
  });
  fonte.iniciar();
  status$.next({ type: "OPEN" });

  assert.equal(inbound.assinantes.length, 2);
  assert.equal(inbound.assinantes.filter(({ ativo }) => ativo).length, 1);
  inbound.next("SETD^i.16.aux.2.value^0.4");
  assert.deepEqual(fonte.consultar("nivel"), {
    alvo: { mesa: "m", canal: "c16", saida: "a2" }, campo: "nivel", situacao: "observado",
    valor: 0.4, geracao: "g3", recebidoEm: 1,
  });
  fonte.parar();
});

test("callback tardio e erro da geração antiga não encerram a geração atual", () => {
  const { fonte, status$, inbound$ } = criarFonte();
  status$.next({ type: "OPEN" });
  const antiga = inbound$.assinantes[0].observer;
  status$.next({ type: "CLOSE" });
  status$.next({ type: "OPEN" });
  antiga.next("SETD^i.16.aux.2.value^0.9");
  antiga.error?.(new Error("tardia"));
  inbound$.next("SETD^i.16.aux.2.value^0.5");
  assert.deepEqual(fonte.consultar("nivel"), {
    alvo: { mesa: "m", canal: "c16", saida: "a2" }, campo: "nivel", situacao: "observado",
    valor: 0.5, geracao: "g2", recebidoEm: 10,
  });
  fonte.parar();
});

test("chave reconhecível truncada sem separador invalida observação anterior", () => {
  const { fonte, status$, inbound$ } = criarFonte();
  status$.next({ type: "OPEN" });
  inbound$.next("SETD^i.16.aux.2.value^0.5");
  assert.equal(fonte.consultar("nivel").situacao, "observado");
  inbound$.next("SETD^i.16.aux.2.value");
  assert.equal(fonte.consultar("nivel").situacao, "desatualizado");
  fonte.parar();
});

test("revisão muda com valor ou invalidação e sequência distingue repetição inbound", () => {
  const { fonte, status$, inbound$ } = criarFonte();
  const receber = (valor) => {
    inbound$.next(`SETD^i.16.aux.2.value^${valor}`);
    return fonte.consultarNivelComRevisao();
  };
  status$.next({ type: "OPEN" });
  const inicial = receber("0.5");
  assert.deepEqual(receber("0.5"), { ...inicial, sequencia: inicial.sequencia + 1 });
  const diferente = receber("0.6");
  assert.equal(diferente.revisao, inicial.revisao + 1);
  assert.equal(receber("NaN"), null);
  assert.equal(receber("0.6").revisao, diferente.revisao + 1);
  status$.next({ type: "CLOSE" });
  assert.equal(fonte.consultarNivelComRevisao(), null);
  fonte.parar();
});

test("mudança de geração reentrante no relógio descarta mensagem em curso", () => {
  let status$;
  let fonte;
  let agoraReentrante = false;
  let observacaoDuranteTransicao;
  const fonteEstreams = criarFonte({ agora() {
    if (agoraReentrante) {
      agoraReentrante = false;
      status$.next({ type: "CLOSE" });
      observacaoDuranteTransicao = fonte.consultar("nivel");
      status$.next({ type: "OPEN" });
    }
    return 20;
  } });
  fonte = fonteEstreams.fonte;
  status$ = fonteEstreams.status$;
  status$.next({ type: "OPEN" });
  fonteEstreams.inbound$.next("SETD^i.16.aux.2.value^0.5");
  agoraReentrante = true;
  fonteEstreams.inbound$.next("SETD^i.16.aux.2.value^0.7");
  assert.equal(observacaoDuranteTransicao.situacao, "desatualizado");
  assert.equal(fonteEstreams.fonte.consultar("nivel").situacao, "desatualizado");
  fonteEstreams.inbound$.next("SETD^i.16.aux.2.value^0.6");
  assert.equal(fonteEstreams.fonte.consultar("nivel").valor, 0.6);
  assert.equal(fonteEstreams.fonte.consultar("nivel").geracao, "g2");
  fonteEstreams.fonte.parar();
});
