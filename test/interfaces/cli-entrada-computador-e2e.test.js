import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDescobertaEntradas, criarOperacoesComuns } from "../../src/aplicacao/composicao-terminal.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";
import { TERMINAL } from "../fixtures/terminal.js";

const soundcraft = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const opcoes = { timeout: LIMITE_TRAVAMENTO_MS };
const ENTRADA = { identificador: "3|Windows WASAPI|Interface Fictícia", nome: "Interface Fictícia", api: "Windows WASAPI", canais: 2, taxas: null };

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-entrada-computador-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["ana", "bia", "carlos"]) banco.pessoas.cadastrarPessoa({ id, nome: `${id} fictícia` });
  banco.pessoas.inativarPessoa("carlos");

  // Cada chamada é um processo novo do executável público, sem Python: nenhum dispositivo é enumerado.
  function cli(argumentos, ambienteExtra = {}) {
    const ambiente = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_REGISTRO: "",
      SOUNDCRAFT_PYTHON_CAPTURA: "", SOUNDCRAFT_PYTHON: "", ...ambienteExtra };
    return new Promise((resolver) => {
      execFile(process.execPath, [soundcraft, "audio", "entrada-computador", ...argumentos, "--json"],
        { encoding: "utf8", env: ambiente, signal: t.signal }, (erro, stdout, stderr) => {
          resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr });
        });
    });
  }
  const definir = (pessoa, revisao, via, extras = []) => cli(["definir", "--pessoa", pessoa,
    "--dispositivo", "Interface Fictícia", "--api", "WASAPI", "--via", String(via), ...extras, "--revisao", String(revisao)]);
  return { banco, cli, definir, ler: () => readFileSync(arquivo, "utf8") };
}

/** CLI em processo, com a descoberta injetada. */
async function comDescoberta(banco, entradasComputador, ...argumentos) {
  let stdout = "";
  const codigo = await executarCli(["audio", "entrada-computador", ...argumentos, "--json"], {
    cadastros: banco, terminal: TERMINAL, ambiente: {}, entradasComputador,
    stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: () => {} },
  });
  return { codigo, resultado: JSON.parse(stdout) };
}
const descoberta = (resposta) => ({ listar: async () => resposta });

test("CLI define, consulta em novo processo sem Python e remove o vínculo da entrada do computador", opcoes, async (t) => {
  const c = preparar(t);
  const antes = c.ler();
  let r = await c.cli(["consultar"]);
  assert.deepEqual(r.resultado, { estado: "lido", revisao: 0, vinculos: [] });
  assert.equal(c.ler(), antes, "consultar não altera o documento anterior ao contrato");
  assert.equal(antes.includes("vinculosEntradaComputador"), false);

  r = await c.definir("ana", 0, 2, ["--canal-mesa", "7"]);
  const vinculo = { pessoa: "ana", dispositivo: "Interface Fictícia", api: "WASAPI", via: 2, canalMesa: 7 };
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: "vinculo_salvo", revisao: 1, vinculo }]);
  r = await c.cli(["consultar"]);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(r.resultado.vinculos, [{ ...vinculo, pessoaAtiva: true, situacao: "nao_verificado" }]);
  assert.equal(r.resultado.descoberta.motivo, "python_nao_configurado");
  r = await c.definir("ana", 1, 2, ["--canal-mesa", "7"]);
  assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.revisao], [0, "inalterado", 1]);
  r = await c.cli(["remover", "--pessoa", "ana", "--revisao", "1"]);
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: "vinculo_removido", revisao: 2 }]);
  r = await c.cli(["remover", "--pessoa", "ana", "--revisao", "2"]);
  assert.deepEqual([r.codigo, r.resultado.estado], [1, "nao_encontrado"]);
});

test("CLI recusa pessoa inválida, via ocupada, faixa e revisão vencida sem alterar o documento", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("ana", 0, 1);
  const antes = c.ler();
  // Em sequência: processos simultâneos disputariam a trava do documento.
  for (const [pedido, motivo] of [
    [() => c.definir("bia", 0, 2), "conflito_revisao"],
    [() => c.cli(["remover", "--pessoa", "ana", "--revisao", "0"]), "conflito_revisao"],
    [() => c.definir("bia", 1, 1), "via_ocupada"],
    [() => c.definir("carlos", 1, 2), "pessoa_nao_encontrada_ou_inativa"],
    [() => c.definir("ninguem", 1, 2), "pessoa_nao_encontrada_ou_inativa"],
  ]) {
    const r = await pedido();
    assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.motivo], [1, "recusado", motivo]);
    if (motivo === "via_ocupada") assert.equal(r.resultado.pessoa, "ana");
  }
  for (const [via, extras] of [[0, []], [65, []], [2, ["--canal-mesa", "25"]]]) {
    assert.equal((await c.definir("bia", 1, via, extras)).codigo, 2);
  }
  assert.equal(c.ler(), antes);
});

test("consulta mostra dispositivo disponível, ausente, ambíguo e pessoa inativada depois do vínculo", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("ana", 0, 2);
  c.banco.pessoas.inativarPessoa("ana");
  const antes = c.ler();
  for (const [entradas, situacao] of [
    [[ENTRADA], "disponivel"], [[], "ausente"], [[ENTRADA, { ...ENTRADA, identificador: "9|x|y" }], "ambiguo"],
    [[{ ...ENTRADA, canais: 1 }], "via_indisponivel"],
  ]) {
    const r = await comDescoberta(c.banco, descoberta({ estado: "ok", entradas }), "consultar");
    assert.deepEqual([r.codigo, r.resultado.vinculos[0].situacao, r.resultado.vinculos[0].pessoaAtiva], [0, situacao, false]);
  }
  assert.equal(c.ler(), antes);
});

test("listar omite o índice, marca repetidos e orienta quando o backend está indisponível", opcoes, async (t) => {
  const c = preparar(t);
  let r = await comDescoberta(c.banco, descoberta({ estado: "ok", entradas: [ENTRADA, ENTRADA] }), "listar");
  const item = { nome: "Interface Fictícia", api: "Windows WASAPI", canais: 2, ambigua: true };
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: "lido", entradas: [item, item] }]);

  r = await comDescoberta(c.banco, descoberta({ estado: "falha", motivo: "backend_indisponivel" }), "listar");
  assert.deepEqual([r.codigo, r.resultado.motivo], [1, "backend_indisponivel"]);
  assert.match(r.resultado.orientacao, /requirements-captura\.txt/);

  // Interpretador inexistente pelo executável: o adapter real não chega a enumerar dispositivo.
  r = await c.cli(["listar"], { SOUNDCRAFT_PYTHON_CAPTURA: path.join(os.tmpdir(), "python-inexistente") });
  assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.motivo], [1, "falha", "backend_indisponivel"]);
});

test("a composição prefere o Python da captura, habilita ASIO e não abre fluxo", async () => {
  const pedidos = [];
  const criarBackend = (opcoesBackend) => {
    pedidos.push(opcoesBackend);
    return { listar: async () => [ENTRADA], abrir: () => assert.fail("a listagem não abre fluxo") };
  };
  for (const ambiente of [{ SOUNDCRAFT_PYTHON_CAPTURA: "captura", SOUNDCRAFT_PYTHON: "geral" }, { SOUNDCRAFT_PYTHON: "geral" }]) {
    assert.equal((await criarDescobertaEntradas({ ambiente, criarBackend }).listar()).estado, "ok");
  }
  assert.deepEqual(pedidos, [{ python: "captura", asio: true }, { python: "geral", asio: true }]);
  assert.deepEqual(await criarDescobertaEntradas({ ambiente: {}, criarBackend }).listar(),
    { estado: "falha", motivo: "python_nao_configurado" });
  assert.equal(pedidos.length, 2);
});

test("somente o terminal local executa as operações, fora da voz e do harness", opcoes, async (t) => {
  const c = preparar(t);
  const antes = c.ler();
  const operacoes = criarOperacoesComuns().filter(({ id }) => id.startsWith("entrada_computador_"));
  assert.deepEqual(operacoes.map(({ exposicao }) => Object.keys(exposicao)), Array(4).fill(["cli"]));
  const fachada = criarFachadaOperacoes(operacoes);
  const contexto = { cadastros: c.banco, publicar: () => assert.fail("sem autorização não há resultado") };
  for (const terminal of [undefined, { ...TERMINAL }]) {
    for (const { id } of operacoes) {
      const resposta = await fachada.despachar("cli", { operacao: id, ator: { modo: "local" },
        parametros: id.endsWith("definir") ? { pessoa: "ana", dispositivo: "d", api: "MME", via: 1, revisao: 0 }
          : id.endsWith("remover") ? { pessoa: "ana", revisao: 0 } : {} }, { ...contexto, terminal });
      assert.deepEqual(resposta, { estado: "negado" });
    }
  }
  assert.equal(c.ler(), antes);
});
