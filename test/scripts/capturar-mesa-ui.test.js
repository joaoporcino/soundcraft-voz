import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { capturarMesaUi } from "../../scripts/capturar-mesa-ui.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";

async function preparar(t, opcoes) {
  const dir = await mkdtemp(join(tmpdir(), "captura-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const mesa = criarMesaUiSimulada({ sobrescritas: { "i.0.name": "Maria Silva", "i.3.aux.2.value": 0.5 }, ...opcoes });
  const porta = await mesa.listen();
  t.after(() => mesa.close());
  return { mesa, porta, saida: join(dir, "captura.jsonl") };
}

const lerLinhas = async (saida) => (await readFile(saida, "utf8")).trim().split("\n").map((l) => JSON.parse(l));

test("captura somente leitura grava o dump, mascara nomes e não escreve na mesa", async (t) => {
  const { mesa, porta, saida } = await preparar(t);
  const resumo = await capturarMesaUi({ endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 600, aliveMs: 100 });
  assert.ok(resumo.chaves > 6000);
  assert.equal(resumo.escrita, null);
  assert.deepEqual(mesa.comandos, []);
  const linhas = await lerLinhas(saida);
  const texto = linhas.map((l) => l.frame).join("\n");
  assert.match(texto, /SETS\^i\.0\.name\^nome-\d+/);
  assert.ok(!texto.includes("Maria Silva"));
  assert.ok(linhas.some((l) => l.direcao === "saida" && l.frame === "3:::ALIVE"));
});

test("modo bruto preserva os nomes", async (t) => {
  const { porta, saida } = await preparar(t);
  await capturarMesaUi({ endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 300, bruto: true });
  assert.ok((await readFile(saida, "utf8")).includes("Maria Silva"));
});

for (const eco of [false, true]) {
  test(`escrita reversível detecta eco ao emissor = ${eco} e restaura o valor`, async (t) => {
    const { mesa, porta, saida } = await preparar(t, { eco });
    const resumo = await capturarMesaUi({
      endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 300, janelaMs: 300,
      escrever: "SETD^i.3.aux.2.value^0.3",
    });
    assert.equal(resumo.escrita.ecoAoEmissor, eco);
    assert.equal(resumo.escrita.repasseAoObservador, true);
    assert.equal(resumo.escrita.restauracaoObservada, true);
    assert.equal(mesa.ler("i.3.aux.2.value"), 0.5);
    assert.deepEqual(mesa.comandos, ["3:::SETD^i.3.aux.2.value^0.3", "3:::SETD^i.3.aux.2.value^0.5"]);
  });
}

test("recusa escrita em caminho desconhecido sem enviar nada", async (t) => {
  const { mesa, porta, saida } = await preparar(t);
  await assert.rejects(capturarMesaUi({
    endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 300, escrever: "SETD^i.99.aux.99.value^0.3",
  }), /valor_inicial_desconhecido/);
  assert.deepEqual(mesa.comandos, []);
});

test("recusa frame de escrita malformado", async () => {
  await assert.rejects(capturarMesaUi({ endereco: "127.0.0.1:1", escrever: "GET^x" }), /escrita_invalida/);
});
