import assert from "node:assert/strict";
import test from "node:test";
import { PassThrough } from "node:stream";
import { setTimeout as esperar } from "node:timers/promises";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { criarRespostaPeloTeclado } from "../../src/interfaces/cli-voz-residente.js";
import { focar } from "../fixtures/menu-tui.js";
import { PainelEscuta } from "../../src/interfaces/tui/painel-escuta.js";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { ContextoOperacoes } from "../../src/interfaces/tui/contexto.js";

const EVENTO = { tipo: "canal_perguntado", pessoa: "bia", via: 1, dito: "Voz",
  opcoes: [{ numero: 1, rotulo: "Voz guia" }, { numero: 2, rotulo: "Voz apoio" }] };
const sinal = () => new AbortController().signal;

test("VOZ-RESPONDE-DUVIDA: o teclado da CLI responde só à pergunta aberta e uma vez", async (t) => {
  const entrada = new PassThrough();
  const mostrados = [];
  const teclado = criarRespostaPeloTeclado(entrada, (evento) => mostrados.push(evento));
  t.after(() => teclado.encerrar());
  entrada.write("1\n");
  await esperar(20);
  const resposta = teclado.perguntar(EVENTO, { sinal: sinal() });
  assert.deepEqual(mostrados, [EVENTO]);
  entrada.write("2\n1\n");
  assert.equal(await resposta, 2);
  await esperar(20);
  const invalida = teclado.perguntar(EVENTO, { sinal: sinal() });
  entrada.write("voz guia\n");
  assert.equal(await invalida, undefined);
  const controle = new AbortController();
  const cancelada = teclado.perguntar(EVENTO, { sinal: controle.signal });
  controle.abort();
  assert.equal(await cancelada, undefined);
  const fechada = teclado.perguntar(EVENTO, { sinal: sinal() });
  teclado.encerrar();
  assert.equal(await fechada, undefined);
  assert.equal(await teclado.perguntar(EVENTO, { sinal: sinal() }), undefined);
});

async function preparar(t, dimensoes = { colunas: 100, linhas: 40 }) {
  let apresentar;
  const paradas = [];
  const porta = {
    listar: () => [],
    observarVoz(observar) { observar({ estado: "escutando", linhas: [] }); return () => {}; },
    pararVoz: async () => { paradas.push(true); },
    apresentarPerguntaVoz(fn) { apresentar = fn; return () => { apresentar = undefined; }; },
  };
  const app = render(h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTela.Provider, { value: { caminho: [], ...dimensoes } }, h(PainelEscuta, { ativo: true, voltar() {} }))));
  t.after(() => app.unmount());
  const ate = async (condicao) => { for (let i = 0; i < 100 && !condicao(); i += 1) await esperar(10); assert.ok(condicao()); };
  await ate(() => apresentar);
  return { app, ate, paradas, perguntar: (s = sinal(), evento = EVENTO) => apresentar(evento, { sinal: s }) };
}

test("VOZ-RESPONDE-DUVIDA: o painel mostra as opções e devolve o número teclado", async (t) => {
  const { app, ate, perguntar } = await preparar(t);
  for (const [tecla, esperado] of [["2", 2], ["7", 7]]) {
    const resposta = perguntar();
    await ate(() => app.lastFrame().includes("2 Voz apoio"));
    assert.match(app.lastFrame(), /Qual Voz\? Pedido de bia, via 1/);
    assert.match(app.lastFrame(), /1 Voz guia/);
    app.stdin.write(tecla);
    assert.equal(await resposta, esperado);
    await ate(() => !app.lastFrame().includes("Voz apoio"));
  }
});

test("VOZ-RESPONDE-DUVIDA: na pergunta o menu some, e o Enter depois do número não para a escuta", async (t) => {
  const { app, ate, perguntar, paradas } = await preparar(t);
  await focar({ stdin: app.stdin, tela: () => app.lastFrame() }, "Parar escuta");
  const resposta = perguntar();
  await ate(() => app.lastFrame().includes("2 Voz apoio"));
  assert.doesNotMatch(app.lastFrame(), /Parar escuta/);
  app.stdin.write("\r");
  await esperar(20);
  app.stdin.write("2");
  assert.equal(await resposta, 2);
  await ate(() => app.lastFrame().includes("Parar escuta"));
  app.stdin.write("\r");
  await esperar(50);
  assert.equal(paradas.length, 0);
  await focar({ stdin: app.stdin, tela: () => app.lastFrame() }, "Parar escuta");
  app.stdin.write("\r");
  await ate(() => paradas.length === 1);
});

test("VOZ-RESPONDE-DUVIDA: pergunta encerrada, tela pequena ou painel fechado não respondem", async (t) => {
  const { app, ate, perguntar } = await preparar(t);
  const controle = new AbortController();
  const encerrada = perguntar(controle.signal);
  await ate(() => app.lastFrame().includes("Voz apoio"));
  controle.abort();
  assert.equal(await encerrada, undefined);
  await ate(() => !app.lastFrame().includes("Voz apoio"));
  const aberta = perguntar();
  app.unmount();
  assert.equal(await aberta, undefined);
  const pequena = await preparar(t, { colunas: 100, linhas: 15 });
  assert.equal(await pequena.perguntar(), undefined);
  // Cortados, os dois nomes ficariam iguais na tela.
  const estreita = await preparar(t, { colunas: 62, linhas: 40 });
  const nome = "Computador do operador ao lado da mesa principal";
  const opcoes = [21, 22].map((canal, indice) => ({ numero: indice + 1, rotulo: `${nome} (canal ${canal})` }));
  assert.equal(await estreita.perguntar(sinal(), { ...EVENTO, opcoes }), undefined);
});
