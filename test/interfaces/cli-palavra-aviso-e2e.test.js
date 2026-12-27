import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

test("a palavra de aviso é consultada e alterada pela CLI, com padrão sem reescrever o arquivo", async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-palavra-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = join(pasta, "cadastro.json");
  const banco = criarBancoJsonTeste(arquivo);
  banco.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana" });
  const antes = await readFile(arquivo, "utf8");
  const rodar = async (argumentos) => {
    let saida = "";
    const escrever = { write: (parte) => { saida += parte; } };
    const codigo = await executarCli([...argumentos, "--json"], {
      cadastros: banco, terminal: TERMINAL, stdout: escrever, stderr: escrever,
    });
    return { codigo, resposta: JSON.parse(saida.trim()) };
  };
  const consultar = () => rodar(["instalacao", "palavra-aviso", "consultar"]);
  const definir = (palavra, revisao) => rodar(
    ["instalacao", "palavra-aviso", "definir", "--palavra", palavra, "--revisao", String(revisao)]);

  assert.deepEqual((await consultar()).resposta, {
    estado: "lido", aviso: { palavra: "mesa de som", revisao: 0, origem: "padrao" },
  });
  assert.equal(await readFile(arquivo, "utf8"), antes);

  for (const [palavra, revisao, motivo] of [
    ["um dois três quatro cinco seis", 0, "palavra_invalida"], ["...", 0, "palavra_invalida"],
    ["ô técnica", 7, "conflito_revisao"],
  ]) {
    const { codigo, resposta } = await definir(palavra, revisao);
    assert.equal(codigo, 1);
    assert.deepEqual(resposta, { estado: "recusado", motivo });
  }
  assert.equal(await readFile(arquivo, "utf8"), antes);

  const aviso = { palavra: "ô técnica", revisao: 1, origem: "configurada" };
  assert.deepEqual((await definir("  ô   técnica ", 0)).resposta, { estado: "palavra_salva", aviso });
  assert.deepEqual((await definir("ô técnica", 1)).resposta, { estado: "inalterado", aviso });
  assert.deepEqual((await consultar()).resposta, { estado: "lido", aviso });
  assert.deepEqual(abrirBancoJsonTeste(arquivo).palavraDeAviso.consultar(), aviso);
  const fim = await rodar(["instalacao", "palavra-aviso", "definir", "--fim", "  pode   executar ", "--revisao", "1"]);
  assert.deepEqual(fim.resposta.aviso, { ...aviso, fim: "pode executar", revisao: 2 });
  assert.deepEqual((await definir("PÓDE executar!", 2)).resposta, { estado: "recusado", motivo: "palavra_invalida" });
  assert.deepEqual((await definir("mesa", 2)).resposta.aviso, { ...aviso, palavra: "mesa", fim: "pode executar", revisao: 3 });
});
