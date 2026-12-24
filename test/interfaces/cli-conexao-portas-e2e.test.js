import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

const soundcraft = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const opcoes = { timeout: LIMITE_TRAVAMENTO_MS };

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-portas-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["mic", "cabo", "velho"]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "equipamento", nome: id,
      portas: [{ codigo: "xlr", nome: "xlr", funcaoAudio: "ambas" }] });
  }
  banco.equipamentos.inativarEquipamento("velho");

  // Cada chamada é um processo novo do executável público.
  function cli(...argumentos) {
    const ambiente = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_REGISTRO: "" };
    return new Promise((resolver) => {
      execFile(process.execPath, [soundcraft, "instalacao", "portas", ...argumentos, "--json"],
        { encoding: "utf8", env: ambiente, signal: t.signal }, (erro, stdout, stderr) => {
          resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr });
        });
    });
  }
  const par = (a, pa, b, pb) => ["--equipamento-a", a, "--porta-a", pa, "--equipamento-b", b, "--porta-b", pb];
  return { banco, cli, par, ler: () => readFileSync(arquivo, "utf8") };
}

test("CLI conecta, consulta em novo processo e desconecta, mantendo a extremidade inativa na consulta", opcoes, async (t) => {
  const c = preparar(t);
  let r = await c.cli("conectar", ...c.par("mic", "xlr", "cabo", "xlr"));
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(r.resultado, { estado: "portas_conectadas", conexao: {
    extremidadeA: { equipamento: "mic", porta: "xlr" }, extremidadeB: { equipamento: "cabo", porta: "xlr" },
    sentidoSinal: "desconhecido" } });
  c.banco.equipamentos.inativarEquipamento("mic");
  r = await c.cli("consultar", "--equipamento", "cabo");
  assert.equal(r.resultado.estado, "lido");
  assert.deepEqual([r.resultado.conexoes[0].extremidadeA.equipamento, r.resultado.conexoes[0].extremidadeA.ativo],
    ["mic", false]);
  r = await c.cli("desconectar", ...c.par("cabo", "xlr", "mic", "xlr"));
  assert.deepEqual([r.codigo, r.resultado.estado], [0, "portas_desconectadas"]);
  assert.deepEqual((await c.cli("consultar")).resultado, { estado: "lido", conexoes: [] });
  r = await c.cli("consultar", "--equipamento", "fantasma");
  assert.deepEqual([r.codigo, r.resultado.estado], [1, "nao_encontrado"]);
});

test("CLI recusa porta ocupada, par repetido, porta, equipamento e sentido inválidos sem alterar o arquivo", opcoes, async (t) => {
  const c = preparar(t);
  await c.cli("conectar", ...c.par("mic", "xlr", "cabo", "xlr"), "--sentido", "A_para_B");
  const antes = c.ler();
  assert.equal(JSON.parse(antes).conexoesPortas[0].sentidoSinal, "A_para_B");
  const recusas = [
    [["conectar", ...c.par("cabo", "xlr", "mic", "xlr")], "conexao_ja_existe"],
    [["conectar", ...c.par("mic", "xlr", "mesa-topologia", "entrada-1")], "porta_ja_conectada"],
    [["conectar", ...c.par("mic", "xlr", "mic", "xlr")], "extremidades_iguais"],
    [["conectar", ...c.par("mesa-topologia", "p9", "cabo", "xlr")], "porta_inexistente"],
    [["conectar", ...c.par("velho", "xlr", "mesa-topologia", "entrada-1")], "equipamento_inativo"],
    [["conectar", ...c.par("fantasma", "xlr", "mesa-topologia", "entrada-1")], "equipamento_inexistente"],
    [["desconectar", ...c.par("mic", "xlr", "mesa-topologia", "entrada-1")], "conexao_inexistente"],
  ];
  // Em sequência: processos simultâneos disputariam a trava do documento.
  for (const [argumentos, motivo] of recusas) {
    const r = await c.cli(...argumentos);
    assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.motivo], [1, "recusado", motivo]);
    assert.equal(c.ler(), antes);
  }
  const ocupada = await c.cli("conectar", ...c.par("mesa-topologia", "entrada-1", "cabo", "xlr"));
  assert.deepEqual(ocupada.resultado.conectadaA, { equipamento: "mic", porta: "xlr" });
  const invalido = await c.cli("conectar", ...c.par("mic", "xlr", "cabo", "xlr"), "--sentido", "ida");
  assert.equal(invalido.codigo, 2);
  assert.equal(c.ler(), antes);
});
