import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { verificar } from "../../scripts/verificar-aderencia.js";
import { compararRodadas } from "../../scripts/comparar-rodadas-aderencia.js";

const comando = fileURLToPath(new URL("../../scripts/comparar-rodadas-aderencia.js", import.meta.url));
const arquivo = "test/prova.test.mjs";
const cenario = "prova repetida";
const secao = "docs/contrato.md#critério";

function fixture(t, corpo, quantidade = 2) {
  const raiz = mkdtempSync(join(tmpdir(), "soundcraft-s7-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const escrever = (nome, conteudo) => {
    const destino = join(raiz, nome);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, conteudo);
  };
  const git = (...args) => execFileSync("git", [
    "-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture",
    "-c", "core.hooksPath=.git/hooks-inativos", ...args,
  ], { cwd: raiz, stdio: "pipe" });
  git("init", "-q");
  escrever("src/prova.js", "export const prova = true;\n");
  escrever("docs/contrato.md", "# Critério\nEnsaio local.\n");
  escrever(arquivo, [
    'import test from "node:test";',
    'import assert from "node:assert/strict";',
    'import { appendFileSync, readFileSync } from "node:fs";',
    `test(${JSON.stringify(cenario)}, () => {`,
    '  appendFileSync(".git/execucoes", "x");',
    '  const vezes = readFileSync(".git/execucoes", "utf8").length;',
    corpo,
    '});',
  ].join("\n"));
  escrever("docs/estado/estado.json", JSON.stringify({ entregas: [{
    id: "PROVA", spec: ["docs/contrato.md"], codigo: ["src/prova.js"], testes: [arquivo],
    rastreabilidade: Array.from({ length: quantidade }, (_, i) => ({
      id: "CR-" + (i + 1), secao, codigo: ["src/prova.js"], testes: [{ arquivo, cenario }],
    })),
  }] }));
  git("add", ".");
  git("commit", "-qm", "registra prova");
  const rodar = (reutilizar = false, concorrencia = 4) =>
    verificar({ raiz, todos: true, medirArvore: true, reutilizar, concorrencia });
  return { raiz, escrever, rodar };
}

test("reúso reduz processos entre critérios e mantém provas, ordem e resultado", async (t) => {
  const f = fixture(t, "assert.ok(vezes > 0);");
  const isolada = await f.rodar();
  f.escrever(".git/execucoes", "");
  const reutilizada = await f.rodar(true);
  const resultado = compararRodadas(isolada, reutilizada);
  assert.equal(resultado.estado, "equivalente");
  assert.equal(isolada.medicao.referencias, 2);
  assert.equal(isolada.medicao.pares_unicos, 1);
  assert.equal(isolada.medicao.processos_iniciados, 2);
  assert.equal(reutilizada.medicao.processos_iniciados, 1);
  assert.equal(reutilizada.medicao.reutilizados, 1);
  assert.deepEqual(reutilizada.criterios.map(({ id }) => id), ["CR-1", "CR-2"]);
  assert.equal(reutilizada.criterios[1].testes[0].reutilizado, true);

  f.escrever(".git/isolada.json", JSON.stringify(isolada));
  f.escrever(".git/reutilizada.json", JSON.stringify(reutilizada));
  const cli = (...args) => spawnSync(process.execPath, [comando, ...args], { cwd: f.raiz, encoding: "utf8" });
  assert.equal(cli(".git/isolada.json", ".git/reutilizada.json").status, 0);
  reutilizada.medicao.arvore = "0".repeat(64);
  f.escrever(".git/reutilizada.json", JSON.stringify(reutilizada));
  assert.equal(cli(".git/isolada.json", ".git/reutilizada.json").status, 1);
  assert.equal(cli(".git/isolada.json").status, 2);
});

test("comparação recusa reúso que mascararia a segunda execução instável", async (t) => {
  const f = fixture(t, "assert.notEqual(vezes, 2);");
  const isolada = await f.rodar();
  f.escrever(".git/execucoes", "");
  const reutilizada = await f.rodar(true);
  const resultado = compararRodadas(isolada, reutilizada);
  assert.equal(reutilizada.estado, "ok");
  assert.equal(resultado.estado, "recusada");
  assert.ok(resultado.motivos.includes("resultado_alterado"));
  assert.ok(resultado.motivos.includes("instabilidade_na_rodada_isolada"));
  assert.deepEqual(resultado.instabilidades, [{ arquivo, cenario }]);
});

test("par que falhou permanece isolado mesmo depois de uma aprovação", async (t) => {
  const f = fixture(t, "assert.notEqual(vezes, 1);", 3);
  const relatorio = await f.rodar(true);
  assert.equal(relatorio.estado, "pendencias");
  assert.equal(relatorio.medicao.processos_iniciados, 3);
  assert.equal(relatorio.medicao.reutilizados, 0);
  assert.deepEqual(relatorio.criterios.map((c) => c.testes[0].estado), ["falhou", "passou", "passou"]);
});

test("comparação aceita duas rodadas isoladas com concorrências diferentes", async (t) => {
  const f = fixture(t, "assert.ok(vezes > 0);");
  const serie = await f.rodar(false, 1);
  const paralela = await f.rodar(false, 4);
  const resultado = compararRodadas(serie, paralela);
  assert.equal(resultado.estado, "equivalente", JSON.stringify(resultado.motivos));
  assert.equal(resultado.isolada.concorrencia, 1);
  assert.equal(resultado.outra_isolada.concorrencia, 4);
  assert.equal(resultado.reutilizada, undefined);
  assert.equal(resultado.outra_isolada.processos_iniciados, 2);

  paralela.medicao.processos_iniciados = 1;
  assert.deepEqual(compararRodadas(serie, paralela).motivos, ["entrada_incompativel"]);
  assert.throws(() => compararRodadas({ ...serie, medicao: { ...serie.medicao, modo: "reutilizado" } }, paralela),
    /Relatório de rodada inválido/);
});

test("comparação de rodadas isoladas acusa a instabilidade vista só na segunda", async (t) => {
  const f = fixture(t, "assert.notEqual(vezes, 4);");
  const primeira = await f.rodar(false, 1);
  const segunda = await f.rodar(false, 4);
  const resultado = compararRodadas(primeira, segunda);
  assert.equal(primeira.estado, "ok");
  assert.equal(resultado.estado, "recusada");
  assert.deepEqual(resultado.motivos, [
    "resultado_alterado", "instabilidade_na_rodada_isolada", "checagem_com_pendencias",
  ]);
  assert.deepEqual(resultado.instabilidades, [{ arquivo, cenario }]);
});
