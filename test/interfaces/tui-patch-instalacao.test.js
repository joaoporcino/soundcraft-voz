import test from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { render } from "ink-testing-library";
import { setTimeout as esperar } from "node:timers/promises";
import { ContextoTela } from "../../src/interfaces/tui/componentes.js";
import { RevisarPatch } from "../../src/interfaces/tui/assistente.js";

test("INSTALADOR-PATCH: exige percorrer as diferenças antes de permitir confirmação", async (t) => {
  let confirmou = 0;
  const proposta = { destinosIndisponiveis: 2, mudancas: Array.from({ length: 9 }, (_, i) => ({
    anterior: i === 0 ? { tipo: "entrada", destino: 1, origem: null } : null,
    nova: { tipo: "entrada", destino: i + 1, origem: i + 1 },
  })) };
  const app = render(h(ContextoTela.Provider, { value: { caminho: [], colunas: 100, linhas: 20 } },
    h(RevisarPatch, { proposta, cancelar() {}, concluir() { confirmou += 1; } })));
  t.after(() => app.unmount());
  await esperar(50);
  assert.match(app.lastFrame(), /Página 1\/2/);
  assert.match(app.lastFrame(), /entrada 1: desconectado → 1/);
  assert.match(app.lastFrame(), /entrada 2: sem cadastro → 2/);
  app.stdin.write("\r");
  await esperar(50);
  assert.equal(confirmou, 0);
  app.stdin.write("n");
  await esperar(50);
  assert.match(app.lastFrame(), /Página 2\/2/);
  assert.match(app.lastFrame(), /entrada 9/);
  app.stdin.write("\r");
  await esperar(50);
  assert.equal(confirmou, 1);
});
