import test from "node:test";
import assert from "node:assert/strict";
import { criarPortaOperacoesMesaSoundcraft } from "../../src/integracoes/adapters/soundcraft-ui-operacoes-mesa.js";
import { criarPortasDaEscuta } from "../../src/composicao/portas-mesa.js";
import { criarConexoesSomenteLeitura } from "../../src/integracoes/adapters/soundcraft-ui-conexoes.js";
import { criarPortaProcessamentoCanalSoundcraft } from "../../src/integracoes/adapters/soundcraft-ui-processamento-escrita.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";

test("MESA-SOMENTE-LEITURA: observa destino simulado e nega setters sem quadro", async (t) => {
  const simulador = criarMesaUiSimulada({ sobrescritas: { "i.0.aux.0.value": 0.5, "i.0.aux.0.mute": 0 } });
  const porta = await simulador.listen();
  const mesa = criarPortaOperacoesMesaSoundcraft({ endereco: `127.0.0.1:${porta}`, somenteLeitura: true });
  t.after(async () => { await mesa.encerrar(); await simulador.close(); });
  const alvo = { mesa: "mesa-1", canal: "canal-1", saida: "aux-1" };
  const retrato = await mesa.observar(alvo);
  assert.equal(retrato.suportado, true);
  assert.equal(retrato.escrita, "capacidade_nao_confirmada");
  assert.equal(await mesa.aplicarNivel({ alvo, nivel: { valor: 40, unidade: "pontos" }, revisao: retrato.revisao }), "conflito");
  assert.equal(await mesa.aplicarMute({ alvo, mute: true, revisao: retrato.revisao }), "conflito");
  assert.deepEqual(simulador.comandos, []);
});

test("LEITURA-MESA-REAL: a conexão da escuta não deixa sair ajuste de processamento nem de controle", async (t) => {
  const simulador = criarMesaUiSimulada();
  const endereco = `127.0.0.1:${await simulador.listen()}`;
  const mesa = criarPortaProcessamentoCanalSoundcraft({ endereco, conexoes: criarConexoesSomenteLeitura(), prazoConfirmacaoMs: 200 });
  t.after(async () => { await mesa.encerrar(); await simulador.close(); });
  const alvo = { mesa: "mesa-1", canal: "canal-1" };
  const { estado, canais, revisoes, processamentos } = await mesa.observar(alvo);
  assert.equal(estado, "observado");
  const bypass = !processamentos["canal-1"].compressor.bypass;
  // Os dois desfechos só ocorrem depois da tentativa de emitir.
  assert.equal((await mesa.aplicar({
    alvo, canais, processamento: "compressor", valores: { bypass }, revisao: revisoes.compressor,
  })).estado, "resultado_desconhecido");
  const item = { nome: "solo", controle: "solo_canal", alvo };
  const { revisao, itens } = await mesa.observarControles({ itens: [item] });
  const [[campo, { lidos }]] = Object.entries(itens.solo.campos);
  assert.deepEqual(await mesa.aplicarControle({ item, valores: { [campo]: !lidos[0] }, revisao }),
    { estado: "recusado", motivo: "emissao_nao_confirmada" });
  assert.deepEqual(simulador.comandos, []);
});

test("LEITURA-MESA-REAL: as duas conexões da escuta descartam comandos e o laço não recebe a porta de processamentos", async (t) => {
  const simulador = criarMesaUiSimulada();
  const local = `ws://127.0.0.1:${await simulador.listen()}`;
  const sockets = [];
  const Socket = globalThis.WebSocket;
  t.mock.method(globalThis, "WebSocket", class extends Socket {
    constructor() { super(local); sockets.push(this); }
  });
  const portas = criarPortasDaEscuta({ mesa: "mesa-1", endereco: "mesa.invalid", conferirConexao: () => true });
  t.after(async () => { await portas.encerrar(); await simulador.close(); });
  assert.equal(portas.processamentos, undefined);
  assert.deepEqual(Object.keys(portas.leituraProcessamentos), ["observar", "observarControles"]);
  assert.equal((await portas.leituraProcessamentos.observar({ mesa: "mesa-1", canal: "canal-1" })).estado, "observado");
  assert.equal(sockets.length, 2);
  const enviados = sockets.map((socket) => t.mock.method(Object.getPrototypeOf(Object.getPrototypeOf(socket)), "send"));
  for (const socket of sockets) {
    socket.send("3:::SETD^i.0.mute^1");
    socket.send("3:::LOADSHOW^x");
  }
  assert.deepEqual(enviados.map(({ mock }) => mock.callCount()), [0, 0]);
  sockets[0].send("3:::ALIVE");
  assert.equal(enviados.some(({ mock }) => mock.callCount() === 1), true);
  assert.deepEqual(simulador.comandos, []);
});
