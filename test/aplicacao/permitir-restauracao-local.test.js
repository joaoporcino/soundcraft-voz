import test from "node:test";
import assert from "node:assert/strict";
import { criarIdentidadeTerminal, permitirRestauracaoLocal } from "../../src/aplicacao/casos-de-uso/acesso/index.js";

test("restauração local nega sem terminal ou evento e quando o evento atual muda", () => {
  const terminal = criarIdentidadeTerminal();
  assert.equal(permitirRestauracaoLocal({ terminal }), undefined);
  assert.equal(permitirRestauracaoLocal({ terminal: { ator: "terminal-local" }, eventoAtual: () => "ensaio" }), undefined);
  assert.equal(permitirRestauracaoLocal({ terminal, eventoAtual: () => { throw new Error("ilegivel"); } }), undefined);

  const semEvento = permitirRestauracaoLocal({ terminal, eventoAtual: () => undefined });
  assert.equal(semEvento.recusa, "sem_evento_atual");
  assert.equal(semEvento({})(), false);

  let evento = "ensaio";
  const autorizar = permitirRestauracaoLocal({ terminal, eventoAtual: () => evento });
  const permite = autorizar({});
  assert.equal(permite(), true);
  evento = "culto";
  assert.equal(autorizar({})(), false);
  assert.equal(permite(), false);
});
