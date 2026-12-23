import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarComposicaoTerminal, criarRegistroDoAmbiente } from "../../src/aplicacao/composicao-terminal.js";
import { ehTerminalLocal } from "../../src/aplicacao/casos-de-uso/acesso/index.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

test("o ambiente escolhe o armazenamento somente pela composição", async () => {
  const pasta = await mkdtemp(join(tmpdir(), "composicao-terminal-"));
  try {
    const arquivo = join(pasta, "instalacao.json");
    criarBancoJsonTeste(arquivo);
    const composta = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: "operador" } });
    assert.equal(composta.cadastros, composta.instalacao.banco);
    assert.equal(composta.contexto.cadastros, composta.cadastros);
    // A variável antiga não é lida: a identidade é a do terminal, sem pessoa.
    assert.equal(ehTerminalLocal(composta.terminal), true);
    assert.equal(composta.contexto.terminal, composta.terminal);
    assert.equal(composta.operacoesMesa.terminal, composta.terminal);
    assert.equal("operador" in composta.operacoesMesa, false);
    assert.equal("operador" in composta.contexto, false);
    composta.cadastros.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana" });
    assert.match(await readFile(arquivo, "utf8"), /"ana"/);

    const semVariavel = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo } });
    assert.equal(ehTerminalLocal(semVariavel.terminal), true);

    assert.equal(criarRegistroDoAmbiente({ ambiente: { SOUNDCRAFT_REGISTRO: "" } }), undefined);
    assert.equal(typeof criarRegistroDoAmbiente({ ambiente: { SOUNDCRAFT_REGISTRO: join(pasta, "r.jsonl") } }).consultar, "function");
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});

test("o terminal leva o registro ao despacho somente quando o ambiente o habilita", () => {
  const sem = criarComposicaoTerminal({ ambiente: {} });
  assert.equal("registro" in sem.contexto, false);
  const com = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_REGISTRO: join(tmpdir(), "nao-criado.jsonl") } });
  assert.equal(typeof com.contexto.registro.registrarTrocas, "function");
});
