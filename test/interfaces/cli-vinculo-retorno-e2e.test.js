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
const mesa = "mesa-topologia";

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-retorno-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const [id, funcaoAudio] of [["fone", "entrada"], ["mic", "saida"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "equipamento", nome: id, portas: [{ codigo: "p10", nome: "p10", funcaoAudio }] });
  }
  // Cada chamada é um processo novo do executável público.
  const cli = (argumentos) => new Promise((resolver) => {
    execFile(process.execPath, [soundcraft, "instalacao", "retorno", ...argumentos, "--json"],
      { encoding: "utf8", env: { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_REGISTRO: "" }, signal: t.signal },
      (erro, stdout, stderr) => resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr }));
  });
  const definir = (equipamento, revisao, ...valores) =>
    cli(["definir", "--mesa", mesa, "--equipamento", equipamento, ...valores, "--revisao", String(revisao)]);
  return { cli, definir, ler: () => readFileSync(arquivo, "utf8") };
}

test("RETORNO-VINCULO: CLI define estéreo, consulta, remove e recusa sem alterar o documento",
  { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
    const c = preparar(t);
    let r = await c.definir("fone", 0, "--auxiliar", "4", "--auxiliar-direito", "3");
    assert.deepEqual([r.codigo, r.resultado], [0,
      { estado: "vinculo_salvo", revisao: 1, vinculo: { equipamento: "fone", auxiliares: [3, 4] } }], r.stderr);
    r = await c.cli(["consultar", "--mesa", mesa]);
    assert.deepEqual(r.resultado,
      { estado: "consultado", mesa, revisao: 1, vinculos: [{ equipamento: "fone", auxiliares: [3, 4] }] });
    const antes = c.ler();
    for (const [pedido, motivo] of [
      [() => c.definir("fone", 0, "--auxiliar", "5"), "conflito_revisao"],
      [() => c.definir("mic", 1, "--auxiliar", "5"), "equipamento_invalido"],
      [() => c.definir("fone", 1, "--auxiliar", "5", "--auxiliar-direito", "5"), "alteracao_invalida"],
    ]) {
      const recusa = await pedido();
      assert.deepEqual([recusa.codigo, recusa.resultado.estado, recusa.resultado.motivo], [1, "recusado", motivo]);
    }
    assert.equal((await c.definir("fone", 1, "--auxiliar", "11")).codigo, 2);
    assert.equal(c.ler(), antes);
    r = await c.cli(["remover", "--mesa", mesa, "--equipamento", "fone", "--revisao", "1"]);
    assert.deepEqual([r.codigo, r.resultado], [0, { estado: "vinculo_removido", revisao: 2 }]);
    r = await c.cli(["remover", "--mesa", mesa, "--equipamento", "fone", "--revisao", "2"]);
    assert.deepEqual([r.codigo, r.resultado.estado], [1, "nao_encontrado"]);
  });
