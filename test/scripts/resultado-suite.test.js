import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { verificar } from "../../scripts/verificar-aderencia.js";
import { ambienteDosTestes, arquivosDaParte, assinaturaDaArvore, lerResultadoDaSuite, listarArquivosDeTeste } from "../../scripts/resultado-suite.js";

const executor = fileURLToPath(new URL("../../scripts/executar-suite.js", import.meta.url));
const CENARIO = "soma [dois + dois]";
const TESTE = `import test from "node:test";\nimport assert from "node:assert/strict";\nimport { soma } from "../src/soma.js";\n
test(${JSON.stringify(CENARIO)}, () => assert.equal(soma(2, 2), 4));\n`;
const OUTRO = 'import test from "node:test";\ntest("sem vínculo", () => {});\n';

function fixture(t, { testes = {}, cenarios = [CENARIO] } = {}) {
  const pasta = mkdtempSync(join(tmpdir(), "suite-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const raiz = join(pasta, "projeto");
  const escrever = (arquivo, conteudo) => {
    mkdirSync(dirname(join(raiz, arquivo)), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  };
  escrever("package.json", '{"type":"module"}');
  escrever("docs/contrato.md", "# Contrato\n\n## Soma\nSoma dois números.\n");
  escrever("src/soma.js", "export const soma = (a, b) => a + b;\n");
  for (const [arquivo, conteudo] of Object.entries({ "test/soma.test.js": TESTE, "test/outro.test.js": OUTRO, ...testes })) {
    escrever(arquivo, conteudo);
  }
  escrever("docs/estado/estado.json", JSON.stringify({ entregas: [{
    id: "SOMA", spec: ["docs/contrato.md"], codigo: ["src/soma.js"], testes: ["test/soma.test.js"],
    rastreabilidade: [{ id: "CR-1", secao: "docs/contrato.md#soma", codigo: ["src/soma.js"],
      testes: cenarios.map((cenario) => ({ arquivo: "test/soma.test.js", cenario })) }],
  }] }));
  const git = (...args) => execFileSync("git", args, { cwd: raiz, stdio: "pipe" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "user.name", "Fixture");
  git("add", ".");
  git("commit", "-qm", "base");
  const saida = join(pasta, "resultado", "suite.json");
  const suite = (args = ["--saida", saida], env = {}) => spawnSync(process.execPath, [executor, ...args],
    { cwd: raiz, encoding: "utf8", env: { ...process.env, ...env } });
  return { pasta, raiz, escrever, git, saida, suite, aderencia: (opcoes) => verificar({ raiz, todos: true, resultadoSuite: saida, ...opcoes }) };
}

test("aderência aproveita a aprovação da suíte da mesma árvore sem abrir processo", async (t) => {
  const f = fixture(t);
  const r = f.suite();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const relatorio = await f.aderencia();
  assert.equal(relatorio.estado, "ok");
  assert.deepEqual([relatorio.medicao.modo, relatorio.medicao.da_suite, relatorio.medicao.processos_iniciados], ["suite", 1, 0]);
  assert.deepEqual(relatorio.criterios[0].testes, [{ arquivo: "test/soma.test.js", cenario: CENARIO, estado: "passou", origem: "suite" }]);
});

test("mudança depois da suíte invalida o resultado, e o cenário isolado acusa a falha", async (t) => {
  const f = fixture(t);
  assert.equal(f.suite().status, 0);
  for (const mudar of [
    () => f.escrever("src/soma.js", "export const soma = (a, b) => a - b;\n"),
    () => f.git("commit", "-qam", "quebra"),
  ]) {
    mudar();
    const relatorio = await f.aderencia();
    assert.deepEqual([relatorio.estado, relatorio.medicao.modo, relatorio.medicao.da_suite, relatorio.medicao.processos_iniciados],
      ["pendencias", "isolado", 0, 1]);
    assert.match(relatorio.medicao.suite_recusada, /outra árvore/);
  }
  f.escrever("src/soma.js", "export const soma = (a, b) => a + b;\n");
  f.escrever("novo.txt", "arquivo novo");
  assert.match(lerResultadoDaSuite(f.raiz, f.saida).motivo, /outra árvore/);
  // O arquivo ainda não rastreado também conta pelo conteúdo.
  assert.equal(f.suite().status, 0);
  assert.equal(lerResultadoDaSuite(f.raiz, f.saida).motivo, undefined);
  f.escrever("novo.txt", "conteúdo trocado");
  assert.match(lerResultadoDaSuite(f.raiz, f.saida).motivo, /outra árvore/);
  const { platform, arch, version } = process;
  const assinaturas = [{}, { platform: "outro" }, { arch: "outra" }, { version: "v0.0.0" }]
    .map((troca) => assinaturaDaArvore(f.raiz, { platform, arch, version, ...troca }));
  assert.equal(new Set(assinaturas).size, 4);
});

test("a suíte executa todos os arquivos de teste do projeto, em qualquer pasta", () => {
  const raiz = fileURLToPath(new URL("../..", import.meta.url));
  const esperados = globSync("test/**/*.test.js", { cwd: raiz }).map((arquivo) => arquivo.replaceAll("\\", "/")).sort();
  assert.ok(esperados.length > 200);
  assert.deepEqual(listarArquivosDeTeste(raiz), esperados);
});

test("nome repetido, de subteste, pulado, pendente ou inexistente não vale como aprovação da suíte", async (t) => {
  const corpo = `${TESTE}test("repetido", () => {});\ntest("repetido", () => {});\ntest("pulado", { skip: true }, () => {});
test("pendente", { todo: true }, () => { throw new Error("ainda não"); });
test("pai", async (t) => { await t.test("filho", () => {}); });\n`;
  const f = fixture(t, { testes: { "test/soma.test.js": corpo }, cenarios: [CENARIO, "repetido", "pulado", "pendente", "filho", "inexistente"] });
  assert.equal(f.suite().status, 0);
  const relatorio = await f.aderencia();
  assert.equal(relatorio.estado, "pendencias");
  assert.deepEqual(relatorio.criterios[0].testes.map(({ estado, origem }) => [estado, origem]),
    [["passou", "suite"], ["falhou", undefined], ["ausente", undefined], ["ausente", undefined], ["ausente", undefined], ["ausente", undefined]]);
});

test("suíte com falha, erro fora do teste ou árvore alterada não deixa resultado, nem o anterior", (t) => {
  for (const [conteudo, status] of [
    ['import test from "node:test";\ntest("falha", () => { throw new Error("x"); });\n', 1],
    ['import test from "node:test";\ntest("ok", () => {});\nprocess.exitCode = 3;\n', 1],
    ["throw new Error('antes dos testes');\n", 1],
    ['import test from "node:test";\nimport { writeFileSync } from "node:fs";\ntest("escreve", () => writeFileSync("sobra.txt", "x"));\n', 0],
  ]) {
    const f = fixture(t, { testes: { "test/outro.test.js": conteudo } });
    mkdirSync(dirname(f.saida));
    writeFileSync(f.saida, "{}");
    const r = f.suite();
    assert.equal(r.status, status, r.stdout + r.stderr);
    assert.equal(existsSync(f.saida), false, conteudo);
    assert.match(lerResultadoDaSuite(f.raiz, f.saida).motivo, /ausente/);
  }
});

test("as partes somam a suíte inteira, e a falta ou repetição de uma delas recusa o resultado", (t) => {
  const f = fixture(t, { testes: { "test/a/terceiro.test.js": OUTRO } });
  const pasta = dirname(f.saida);
  const destino = (parte) => join(pasta, `parte-${parte}.json`);
  const gerar = (parte) => assert.equal(f.suite(["--parte", `${parte}/2`, "--saida", destino(parte)]).status, 0);
  gerar(1);
  assert.match(lerResultadoDaSuite(f.raiz, pasta).motivo, /partes/);
  gerar(2);
  const { aprovados, motivo } = lerResultadoDaSuite(f.raiz, pasta);
  assert.equal(motivo, undefined);
  assert.equal(aprovados.size, 3);
  const segunda = JSON.parse(readFileSync(destino(2), "utf8"));
  for (const [alteracao, esperado] of [
    [{ parte: 1 }, /partes/], [{ total: 3 }, /partes/], [{ falhas: 1 }, /com falha/], [{ formato: "outro" }, /inválido/],
    [{ arquivos: segunda.arquivos.slice(1) }, /fora da suíte/], [{ assinatura: "0" }, /outra árvore/],
  ]) {
    writeFileSync(destino(2), JSON.stringify({ ...segunda, ...alteracao }));
    assert.match(lerResultadoDaSuite(f.raiz, pasta).motivo, esperado);
  }
  const todos = listarArquivosDeTeste(f.raiz);
  for (const total of [1, 2, 3, 5]) {
    const partes = Array.from({ length: total }, (_, i) => arquivosDaParte(f.raiz, todos, { parte: i + 1, total }));
    assert.deepEqual(partes.flat().sort(), todos);
  }
});

test("no CI o resultado recusado é erro, e as combinações sem sentido são recusadas", async (t) => {
  const f = fixture(t);
  await assert.rejects(f.aderencia({ ambienteCI: {} }), /ausente ou ilegível/);
  for (const opcoes of [{ impacto: true, todos: false }, { reutilizar: true }, { porta: 1234 }]) {
    await assert.rejects(f.aderencia(opcoes), /--resultado-suite não pode/);
  }
  for (const args of [["--parte", "3/2"], ["--parte", "0/2"], ["--saida"], ["--outra", "x"]]) assert.equal(f.suite(args).status, 2, args.join(" "));
});

test("os testes não recebem credencial nem variável do verificador", (t) => {
  assert.deepEqual(ambienteDosTestes({ PATH: "p", TypeSafe_Api_Key: "x", NODE_TEST_CONTEXT: "child", SOUNDCRAFT_RESUMO_ADERENCIA: "r" }), { PATH: "p" });
  const f = fixture(t, { testes: { "test/outro.test.js":
    'import test from "node:test";\nimport assert from "node:assert/strict";\ntest("ambiente", () => assert.equal(process.env.TYPESAFE_API_KEY, undefined));\n' } });
  const r = f.suite(undefined, { TYPESAFE_API_KEY: "ficticia" });
  assert.equal(r.status, 0, r.stdout);
});
