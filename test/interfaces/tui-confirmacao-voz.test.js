import test from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { setTimeout as esperar } from "node:timers/promises";
import { ContextoOperacoes } from "../../src/interfaces/tui/contexto.js";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { PainelEscuta } from "../../src/interfaces/tui/painel-escuta.js";

const evento = { via: 2, posicao: 1, operacao: "acl_revogar", parametros: { id: "ana" } };

async function preparar(t, dimensoes = { colunas: 100, linhas: 40 }) {
  const flush = Promise.withResolvers();
  let apresentar;
  const porta = {
    listar: () => [],
    observarVoz(observar) { observar({ estado: "escutando", linhas: [] }); return () => {}; },
    apresentarConfirmacaoVoz(fn) { apresentar = fn; return () => { apresentar = undefined; }; },
    aguardarRenderVoz: () => flush.promise,
  };
  const app = render(h(ContextoOperacoes.Provider, { value: porta },
    h(ContextoTela.Provider, { value: { caminho: [], ...dimensoes } },
      h(PainelEscuta, { ativo: true, voltar() {} }))));
  Object.defineProperty(app.stdout, "columns", { value: dimensoes.colunas, configurable: true });
  app.stdout.emit("resize");
  t.after(() => app.unmount());
  for (let i = 0; i < 100 && !apresentar; i++) await esperar(10);
  assert.equal(typeof apresentar, "function");
  return { app, flush, apresentar: (...args) => apresentar(...args) };
}

test("TUI-CONFIRMACAO: aceita apresentação apenas após renderizar desafio integral e concluir flush", async (t) => {
  const c = await preparar(t);
  let concluida = false;
  const resposta = c.apresentar(evento, {}).then((valor) => { concluida = true; return valor; });
  for (let i = 0; i < 100 && !c.app.lastFrame()?.includes("acl_revogar"); i++) await esperar(10);
  assert.match(c.app.lastFrame(), /acl_revogar/);
  assert.match(c.app.lastFrame(), /ana/);
  assert.match(c.app.lastFrame(), /Via 2/);
  assert.match(c.app.lastFrame(), /ação 1/);
  assert.match(c.app.lastFrame().replace(/[│\s]/gu, ""), /"id":"ana"/);
  assert.equal(concluida, false);
  c.flush.resolve(true);
  const exibida = await resposta;
  assert.equal(exibida.exibido, true);
  assert.equal(exibida.vigente(), true);
  c.app.unmount();
  assert.equal(exibida.vigente(), false);
});

test("TUI-CONFIRMACAO: tela pequena, cancelamento ou saída não autorizam", async (t) => {
  const pequeno = await preparar(t, { colunas: 40, linhas: 15 });
  assert.equal(await pequeno.apresentar(evento, {}), false);
  const c = await preparar(t);
  const controle = new AbortController();
  const resposta = c.apresentar(evento, { sinal: controle.signal });
  controle.abort();
  assert.equal(await resposta, false);
  const outra = c.apresentar(evento, {});
  c.app.unmount();
  assert.equal(await outra, false);
});

test("TUI-CONFIRMACAO: ajustes não ocupam a área do desafio em terminal estreito", async (t) => {
  const c = await preparar(t, { colunas: 60, linhas: 18 });
  const longo = { ...evento, parametros: { id: "a".repeat(200) } };
  assert.equal(await c.apresentar(longo, {}), false);
  const resposta = c.apresentar(evento, {});
  for (let i = 0; i < 100 && !c.app.lastFrame()?.includes("acl_revogar"); i++) await esperar(10);
  const quadro = c.app.lastFrame();
  assert.match(quadro.replace(/[│\s]/gu, ""), /"id":"ana"/);
  assert.doesNotMatch(quadro, /Limiar:/);
  assert.ok(quadro.split("\n").length <= 18);
  c.flush.resolve(true);
  assert.equal((await resposta).exibido, true);
});

test("TUI-CONFIRMACAO: desafio no limite cabe na largura real de 60 colunas", async (t) => {
  const c = await preparar(t, { colunas: 60, linhas: 18 });
  const base = `Via 2 · ação 1 · acl_revogar · parâmetros ${JSON.stringify({ id: "" })}`;
  const id = "a".repeat(160 - base.length);
  const resposta = c.apresentar({ ...evento, parametros: { id } }, {});
  for (let i = 0; i < 100 && !c.app.lastFrame()?.includes("acl_revogar"); i++) await esperar(10);
  const quadro = c.app.lastFrame();
  assert.match(quadro.replace(/[│\s]/gu, ""), new RegExp(`"id":"${id}"`));
  assert.ok(quadro.split("\n").length <= 18, quadro);
  c.flush.resolve(true);
  assert.equal((await resposta).exibido, true);
});
