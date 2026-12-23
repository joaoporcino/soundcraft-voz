import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as esperar } from "node:timers/promises";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { configurarProcessamentoSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-processamento-escrita.js";
import { criarMesaUiSimulada } from "../../fixtures/mesa-ui-simulada.js";

async function ate(condicao) {
  const limite = Date.now() + 3000;
  while (!condicao()) {
    assert.ok(Date.now() < limite, `tempo esgotado aguardando a mesa simulada: ${condicao.recebidos?.()}`);
    await esperar(5);
  }
}

async function comMesa(executar, sobrescritas = {}) {
  const mesa = criarMesaUiSimulada({ sobrescritas });
  const porta = await mesa.listen();
  const ui = new SoundcraftUI({ targetIP: `127.0.0.1:${porta}` });
  try {
    let dumpRecebido = false;
    ui.conn.inbound$.subscribe(mensagem => { dumpRecebido ||= mensagem === "SETD^teste.pronto^1"; });
    await ui.conn.connect();
    // A marca chega depois do estado inicial; só então os vínculos estéreo são conhecidos.
    mesa.alterar("teste.pronto", 1);
    await ate(() => dumpRecebido);
    await executar(mesa, ui);
  } finally {
    await ui.conn.disconnect();
    await mesa.close();
  }
}

const escritas = mesa => mesa.comandos.filter(comando => comando.startsWith("3:::SET"));

function solicitacao(variante, campo, valor) {
  const alvo = variante === "a" || variante === "m"
    ? { tipo: "modelo.saida", mesa: "mesa-A", saida: "saida-1" }
    : { tipo: "modelo.canal", mesa: "mesa-A", canal: "canal-1" };
  return { solicitacaoId: "r1", tentativaId: "t1", alvo, campo, valor };
}

function dependencias(ui, destino, extras = {}) {
  return {
    mixer: ui,
    resolverDestino: () => destino,
    escopoCompleto: () => true,
    processamentoSuportado: () => true,
    conexaoPronta: () => true,
    ...extras,
  };
}

/** Emite e devolve os comandos que a mesa simulada recebeu, até a quantidade esperada. */
async function emitir(mesa, ui, destino, campo, valor, quantidade = 1) {
  const antes = escritas(mesa).length;
  const resposta = configurarProcessamentoSoundcraft(solicitacao(destino.variante, campo, valor), dependencias(ui, destino));
  assert.equal(resposta.estado, "resultado_desconhecido", `${campo}: ${resposta.erro}`);
  assert.equal(resposta.erro, "sem_confirmacao_da_biblioteca");
  const chegou = () => escritas(mesa).length >= antes + quantidade;
  chegou.recebidos = () => escritas(mesa).slice(antes).join(" ");
  await ate(chegou);
  await esperar(10);
  return escritas(mesa).slice(antes);
}

const entrada = { variante: "i", numero: 1 };
const aux = { variante: "a", numero: 2 };
const masterE = { variante: "m", lado: "l" };
const masterD = { variante: "m", lado: "r" };
const master = { variante: "m" };

const CASOS = [
  [entrada, "gate.bypass", true, "i.0.gate.bypass^1"],
  [entrada, "gate.thresh", -42, "i.0.gate.thresh^0.5"],
  [entrada, "gate.attack", 400, "i.0.gate.attack^1"],
  [entrada, "gate.hold", 1, "i.0.gate.hold^0"],
  [entrada, "gate.release", 2000, "i.0.gate.release^1"],
  [entrada, "gate.depth", -30, "i.0.gate.depth^0.5"],
  [entrada, "dyn.bypass", false, "i.0.dyn.bypass^0"],
  [entrada, "dyn.softknee", true, "i.0.dyn.softknee^1"],
  [entrada, "dyn.threshold", -6, "i.0.dyn.threshold^0.875"],
  [entrada, "dyn.ratio", 4, "i.0.dyn.ratio^0.25"],
  [entrada, "dyn.attack", 1, "i.0.dyn.attack^0"],
  [entrada, "dyn.release", 10, "i.0.dyn.release^0"],
  [entrada, "dyn.outgain", 12, "i.0.dyn.outgain^0.5"],
  [{ variante: "p", numero: 1 }, "dyn.autogain", true, "p.0.dyn.autogain^1"],
  [entrada, "deesser.enabled", true, "i.0.deesser.enabled^1"],
  [entrada, "deesser.freq", 15000, "i.0.deesser.freq^1"],
  [entrada, "deesser.threshold", 6, "i.0.deesser.threshold^1"],
  [entrada, "deesser.ratio", 2, "i.0.deesser.ratio^0.5"],
  [entrada, "digitech.enabled", true, "i.0.digitech.enabled^1"],
  [entrada, "digitech.bass", -100, "i.0.digitech.bass^0"],
  [entrada, "digitech.mid", 0, "i.0.digitech.mid^0.5"],
  [entrada, "digitech.treble", 100, "i.0.digitech.treble^1"],
  [entrada, "invert", true, "i.0.invert^1"],
  [entrada, "eq.bypass", true, "i.0.eq.bypass^1"],
  [entrada, "eq.b2.freq", 22050, "i.0.eq.b2.freq^1"],
  [entrada, "eq.b2.q", 15, "i.0.eq.b2.q^1"],
  [entrada, "eq.b2.gain", 10, "i.0.eq.b2.gain^0.75"],
  [entrada, "eq.hpf.freq", 20, "i.0.eq.hpf.freq^0"],
  [entrada, "eq.hpf.slope", 24, "i.0.eq.hpf.slope^1"],
  [entrada, "eq.lpf.freq", 22050, "i.0.eq.lpf.freq^1"],
  [entrada, "eq.lpf.slope", 36, "i.0.eq.lpf.slope^2"],
  [{ variante: "l", numero: 1 }, "gate.thresh", 6, "l.0.gate.thresh^1"],
  [{ variante: "f", numero: 2 }, "dyn.ratio", 1, "f.1.dyn.ratio^1"],
  [{ variante: "s", numero: 3 }, "gate.depth", 0, "s.2.gate.depth^1"],
  [aux, "gate.thresh", -90, "a.1.gate.thresh^0"],
  [aux, "dyn.threshold", -90, "a.1.dyn.threshold^0"],
  [aux, "invert", false, "a.1.invert^0"],
  [aux, "eq.bypass", true, "a.1.eq.bypass^1"],
  [aux, "eq.peak.0", -15, "a.1.eq.peak.0^0"],
  [aux, "eq.peak.30", 7.5, "a.1.eq.peak.30^0.75"],
  [masterE, "eq.peak.17", -7.5, "m.eq.peak.l.17^0.25"],
  [masterD, "eq.peak.17", 15, "m.eq.peak.r.17^1"],
  [masterE, "dyn.threshold", 6, "m.dyn.l.threshold^1"],
  [masterD, "dyn.outgain", -24, "m.dyn.r.outgain^0"],
  [masterE, "invert", true, "m.l.invert^1"],
  [masterD, "invert", true, "m.r.invert^1"],
  [master, "eq.bypass", true, "m.eq.bypass^1"],
  [master, "dyn.bypass", true, "m.dyn.bypass^1"],
];

// Vínculos desligados para que cada pedido tenha um único destino.
const SEM_VINCULO = { "i.0.stereoIndex": -1, "l.0.stereoIndex": -1, "p.0.stereoIndex": -1, "f.1.stereoIndex": -1,
  "s.2.stereoIndex": -1, "a.1.stereoIndex": -1, "m.dyn.linked": 0, "m.eq.linked": 0 };

test("cada processamento emite somente o SETD esperado na mesa simulada", { timeout: 20000 }, async () => {
  await comMesa(async (mesa, ui) => {
    for (const [destino, campo, valor, esperado] of CASOS) {
      assert.deepEqual(await emitir(mesa, ui, destino, campo, valor), [`3:::SETD^${esperado}`], `${destino.variante}.${campo}`);
      const [chave, gravado] = esperado.split("^");
      assert.equal(mesa.ler(chave), Number(gravado));
    }
  }, SEM_VINCULO);
});

test("a escrita alcança o par vinculado, exceto na inversão de fase", { timeout: 10000 }, async () => {
  await comMesa(async (mesa, ui) => {
    assert.deepEqual(await emitir(mesa, ui, entrada, "gate.thresh", 6, 2),
      ["3:::SETD^i.0.gate.thresh^1", "3:::SETD^i.1.gate.thresh^1"]);
    assert.deepEqual(await emitir(mesa, ui, entrada, "invert", true), ["3:::SETD^i.0.invert^1"]);
    assert.deepEqual(await emitir(mesa, ui, masterE, "dyn.ratio", 2, 2),
      ["3:::SETD^m.dyn.l.ratio^0.5", "3:::SETD^m.dyn.r.ratio^0.5"]);
    assert.deepEqual(await emitir(mesa, ui, masterD, "eq.peak.0", 15, 2),
      ["3:::SETD^m.eq.peak.r.0^1", "3:::SETD^m.eq.peak.l.0^1"]);
  }, { "i.0.stereoIndex": 0, "i.1.stereoIndex": 1, "m.dyn.linked": 1, "m.eq.linked": 1 });
});

test("recusa sem chamada quando falta escopo, capacidade ou conexão, inclusive na reavaliação", () => {
  const sequencia = (...valores) => () => valores.shift();
  const casos = [
    [{ escopoCompleto: () => false }, "escopo_nao_confirmado"],
    [{ escopoCompleto: sequencia(true, false) }, "escopo_nao_confirmado"],
    [{ escopoCompleto: () => Promise.resolve(true) }, "escopo_nao_confirmado"],
    [{ processamentoSuportado: () => false }, "capacidade_nao_confirmada"],
    [{ processamentoSuportado: sequencia(true, false) }, "capacidade_nao_confirmada"],
    [{ conexaoPronta: () => false }, "conexao_nao_pronta"],
    [{ conexaoPronta: sequencia(true, true, false) }, "conexao_nao_pronta"],
  ];
  for (const [extras, erro] of casos) {
    const chamadas = [];
    const mixer = { master: { input: () => ({ gate: { setThreshold: valor => chamadas.push(valor) } }) } };
    const resposta = configurarProcessamentoSoundcraft(
      solicitacao("i", "gate.thresh", 0), dependencias(mixer, entrada, extras));
    assert.deepEqual([resposta.estado, resposta.erro], ["recusado_antes_emissao", erro]);
    assert.deepEqual(chamadas, []);
  }
});

test("recusa sem acessar a fachada destino, campo ou valor inválidos", () => {
  const casos = [
    [entrada, solicitacao("i", "gate.thresh", 6.01), "fora_da_faixa"],
    [entrada, solicitacao("i", "gate.thresh", "0"), "valor_invalido"],
    [entrada, solicitacao("i", "gate.enabled", true), "campo_sem_conversao"],
    [{ variante: "i", numero: 3 }, solicitacao("i", "digitech.enabled", true), "destino_nao_resolvido"],
    [{ variante: "i", numero: 0 }, solicitacao("i", "gate.thresh", 0), "destino_nao_resolvido"],
    [aux, solicitacao("i", "gate.thresh", 0), "destino_nao_resolvido"],
    [entrada, solicitacao("m", "dyn.threshold", 0), "destino_nao_resolvido"],
    [master, solicitacao("m", "dyn.threshold", 0), "destino_nao_resolvido"],
    [masterE, solicitacao("m", "dyn.bypass", true), "destino_nao_resolvido"],
    [{ variante: "v", numero: 1 }, solicitacao("i", "invert", true), "destino_nao_resolvido"],
    [entrada, { ...solicitacao("i", "invert", true), extra: 1 }, "solicitacao_invalida"],
  ];
  for (const [destino, pedido, erro] of casos) {
    const mixer = { get master() { throw new Error("a fachada não deve ser acessada"); } };
    const resposta = configurarProcessamentoSoundcraft(pedido, dependencias(mixer, destino));
    assert.deepEqual([resposta.estado, resposta.erro], ["recusado_antes_emissao", erro], pedido.campo);
  }
});

test("exceção do setter mantém o resultado desconhecido sem nova chamada", () => {
  let chamadas = 0;
  const mixer = { master: { input: () => ({ setInvert() { chamadas += 1; throw new Error("falha simulada"); } }) } };
  const resposta = configurarProcessamentoSoundcraft(solicitacao("i", "invert", true), dependencias(mixer, entrada));
  assert.deepEqual([resposta.estado, resposta.erro], ["resultado_desconhecido", "falha_apos_invocacao"]);
  assert.equal(chamadas, 1);
});
