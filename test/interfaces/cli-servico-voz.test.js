import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { executarCli, criarFachadaPiloto } from "../../src/interfaces/cli-leitura.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

test("a CLI consulta a instalação, define e limpa o serviço de voz e recusa quem não administra", async (t) => {
  const pasta = mkdtempSync("cli-servico-");
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const arquivo = join(pasta, "cadastro.json");
  const banco = criarBancoJsonTeste(arquivo);
  const ambiente = { get TYPESAFE_API_KEY() { throw new Error("leitura da chave"); } };
  async function rodar(args, terminal = TERMINAL, cadastros = banco) {
    let saida = "";
    const escrever = { write: (parte) => { saida += parte; } };
    const codigo = await executarCli(["instalacao", ...args, "--json"], {
      ambiente, cadastros, terminal, stdout: escrever, stderr: { write() {} },
    });
    return { codigo, resposta: saida && JSON.parse(saida) };
  }
  const definir = ["servico-voz", "definir", "--revisao", "0", "--python", "python-ficticio",
    "--confianca-minima", "0.3", "--maximo-acoes", "4", "--passo", "1"];
  const consultar = ["servico-voz", "consultar"];
  const conjunto = ["configuracoes", "consultar"];
  const antes = readFileSync(arquivo, "utf8");
  for (const args of [definir, consultar, conjunto]) {
    assert.equal((await rodar(args, {})).codigo, 1);
    assert.equal(readFileSync(arquivo, "utf8"), antes);
  }
  const sqlite = criarBancoLocalSQLite(join(pasta, "experimental.sqlite"), { criar: true });
  try {
    for (const args of [definir, consultar, conjunto]) {
      const { codigo, resposta } = await rodar(args, TERMINAL, sqlite);
      assert.equal(codigo, 1);
      assert.equal(resposta.motivo, "armazenamento_sem_suporte");
    }
  } finally {
    sqlite.fechar();
  }
  for (const args of [["--passo", "101"], ["--limiar-sim", "0.4", "--limiar-nao", "0.4"], ["--limpar", "adapter"]]) {
    assert.notEqual((await rodar(["servico-voz", "definir", "--revisao", "0", ...args])).codigo, 0);
    assert.equal(readFileSync(arquivo, "utf8"), antes);
  }
  assert.equal((await rodar(definir)).codigo, 0);
  const { servico } = (await rodar(consultar)).resposta;
  assert.deepEqual(servico.faltam, { escutar: ["modelo"], cadastrar: ["modelo", "limiarSim", "limiarNao"] });
  assert.equal(servico.credencialJev, "presente");
  assert.equal((await rodar(definir)).resposta.motivo, "conflito_revisao");
  const { configuracoes } = (await rodar(conjunto)).resposta;
  assert.deepEqual(configuracoes.servico, servico);
  assert.equal(configuracoes.aviso.palavra, "mesa de som");
  assert.equal(configuracoes.limite.revisao, 0);
  assert.equal(configuracoes.conexoes[0].mesa, "mesa-topologia");
  const limpar = ["servico-voz", "definir", "--revisao", "1", "--limpar", "python,confianca-minima"];
  assert.equal((await rodar(limpar)).codigo, 0);
  assert.deepEqual(banco.servicoVoz.consultar().interpretacao, { adapter: "jev", maximoAcoes: 4, passo: 1 });
  assert.equal(banco.servicoVoz.consultar().transcricao.python, undefined);
  assert.doesNotMatch(readFileSync(arquivo, "utf8"), /credencialJev|TYPESAFE_API_KEY/);
  assert.equal(criarFachadaPiloto().listar("harness").some(({ id }) => id.startsWith("instalacao_servico_voz")), false);
});
