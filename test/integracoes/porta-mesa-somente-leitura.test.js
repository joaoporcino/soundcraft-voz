import test from "node:test";
import assert from "node:assert/strict";
import { criarPortaOperacoesMesaSoundcraft } from "../../src/integracoes/adapters/soundcraft-ui-operacoes-mesa.js";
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
