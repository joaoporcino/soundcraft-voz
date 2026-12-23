import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

const soundcraft = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const mesa = "mesa-topologia";

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-vinculo-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const [id, funcaoAudio] of [["mic", "saida"], ["violao", "ambas"], ["caixa", "entrada"], ["velho", "saida"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "equipamento", nome: id, portas: [{ codigo: "xlr", nome: "xlr", funcaoAudio }] });
  }
  banco.equipamentos.inativarEquipamento("velho");

  // Cada chamada é um processo novo do executável público.
  function cli(argumentos, operador = "operador-teste") {
    const ambiente = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: operador, SOUNDCRAFT_REGISTRO: "" };
    return new Promise((resolver) => {
      execFile(process.execPath, [soundcraft, "instalacao", "vinculo", ...argumentos, "--json"],
        { encoding: "utf8", env: ambiente, signal: t.signal }, (erro, stdout, stderr) => {
          resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr });
        });
    });
  }
  const par = (equipamento, porta = "xlr", alvo = mesa) => ["--mesa", alvo, "--equipamento", equipamento, "--porta", porta];
  const definir = (equipamento, revisao, ...valores) => cli(["definir", ...par(equipamento), ...valores, "--revisao", String(revisao)]);
  return { arquivo, cli, par, definir, ler: () => readFileSync(arquivo, "utf8") };
}
const opcoes = { timeout: LIMITE_TRAVAMENTO_MS };

test("CLI define, consulta em novo processo e remove o vínculo", opcoes, async (t) => {
  const c = preparar(t);
  let r = await c.definir("mic", 0, "--entrada", "5", "--canal", "7");
  assert.equal(r.codigo, 0);
  assert.deepEqual(r.resultado, { estado: "vinculo_salvo", revisao: 1, vinculo: { equipamento: "mic", porta: "xlr",
    entradaFisica: 5, canaisMesaInformados: [7], canaisPatch: null, situacao: "sem_patch" } });
  r = await c.cli(["consultar", "--mesa", mesa]);
  assert.equal(r.resultado.estado, "lido");
  assert.equal(r.resultado.revisao, 1);
  assert.equal(r.resultado.vinculos[0].entradaFisica, 5);
  r = await c.definir("mic", 1, "--entrada", "5", "--canal", "7");
  assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.revisao], [0, "inalterado", 1]);
  r = await c.cli(["remover", ...c.par("mic"), "--revisao", "1"]);
  assert.deepEqual(r.resultado, { estado: "vinculo_removido", revisao: 2 });
  r = await c.cli(["remover", ...c.par("mic"), "--revisao", "2"]);
  assert.deepEqual([r.codigo, r.resultado.estado], [1, "nao_encontrado"]);
  assert.deepEqual((await c.cli(["consultar", "--mesa", mesa])).resultado.vinculos, []);
});

test("CLI sem operador local nega consultar, definir e remover sem gravar nada", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("mic", 0, "--entrada", "5");
  const antes = c.ler();
  for (const argumentos of [["consultar", "--mesa", mesa],
    ["definir", ...c.par("violao"), "--entrada", "6", "--revisao", "1"], ["remover", ...c.par("mic"), "--revisao", "1"]]) {
    const r = await c.cli(argumentos, "");
    assert.equal(r.codigo, 1);
    assert.match(r.stderr, /Operação negada/);
    assert.equal(r.resultado, null);
  }
  assert.equal(c.ler(), antes);
});

test("CLI recusa revisão vencida, entrada ocupada, porta, equipamento e mesa inválidos sem alterar o documento", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("mic", 0, "--entrada", "5");
  const antes = c.ler();
  // Em sequência: processos simultâneos disputariam a trava do documento.
  const recusas = [
    [() => c.definir("violao", 0, "--entrada", "6"), "conflito_revisao"],
    [() => c.cli(["remover", ...c.par("mic"), "--revisao", "0"]), "conflito_revisao"],
    [() => c.definir("violao", 1, "--entrada", "5"), "entrada_ocupada"],
    [() => c.cli(["definir", ...c.par("violao", "p10"), "--entrada", "6", "--revisao", "1"]), "porta_invalida"],
    [() => c.definir("caixa", 1, "--entrada", "6"), "porta_invalida"],
    [() => c.definir("velho", 1, "--entrada", "6"), "equipamento_invalido"],
    [() => c.definir(mesa, 1, "--entrada", "6"), "equipamento_invalido"],
    [() => c.definir("violao", 1), "alteracao_invalida"],
    [() => c.cli(["consultar", "--mesa", "outra"]), "mesa_nao_encontrada_ou_inativa"],
  ];
  for (const [pedido, motivo] of recusas) {
    const r = await pedido();
    assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.motivo], [1, "recusado", motivo]);
    if (motivo === "entrada_ocupada") assert.equal(r.resultado.equipamento, "mic");
  }
  for (const valores of [["--entrada", "0"], ["--entrada", "21"], ["--canal", "25"]]) {
    assert.equal((await c.definir("violao", 1, ...valores)).codigo, 2);
  }
  assert.equal(c.ler(), antes);
});

test("CLI mostra as situações do patch observado e preserva o documento anterior ao contrato", opcoes, async (t) => {
  const c = preparar(t);
  const documento = JSON.parse(c.ler());
  const violao = { equipamento: "violao", canaisMesaInformados: [30], origemDoPatch: null };
  documento.fontesNoMixer = [violao, { equipamento: "mic", canaisMesaInformados: [3] }];
  writeFileSync(c.arquivo, JSON.stringify(documento));
  const consultar = async () => (await c.cli(["consultar", "--mesa", mesa])).resultado;
  let r = await consultar();
  assert.equal(r.revisao, 0);
  assert.deepEqual(r.vinculos.map(({ situacao }) => situacao), ["sem_patch", "sem_patch"]);

  const banco = abrirBancoJsonTeste(c.arquivo);
  banco.conexaoMesa.salvar({ mesa, endereco: "127.0.0.1", adapter: "fork-fixado", revisao: 0 });
  banco.patchMesa.salvar({ mesa, revisao: 0, revisaoConexao: 1, rotas: [{ tipo: "entrada", destino: 3, origem: 5 }] });
  assert.deepEqual((await consultar()).vinculos.map(({ situacao }) => situacao), ["sem_entrada", "sem_entrada"]);
  const situacao = async (revisao, ...valores) => (await c.definir("mic", revisao, ...valores)).resultado.vinculo;
  // Completa o item sem porta: os canais informados permanecem.
  assert.deepEqual(await situacao(0, "--entrada", "5"), { equipamento: "mic", porta: "xlr", entradaFisica: 5,
    canaisMesaInformados: [3], canaisPatch: [3], situacao: "confere" });
  assert.equal((await situacao(1, "--entrada", "5", "--canal", "4")).situacao, "divergente");
  assert.equal((await situacao(2, "--entrada", "6")).situacao, "entrada_sem_rota");
  const final = JSON.parse(c.ler());
  assert.deepEqual(final.fontesNoMixer, [violao, { equipamento: "mic", porta: "xlr", entradaFisica: 6 }]);
  assert.equal(final.revisaoVinculos, 3);
  assert.deepEqual([final.mesa, final.equipamentos], [documento.mesa, documento.equipamentos]);
});
