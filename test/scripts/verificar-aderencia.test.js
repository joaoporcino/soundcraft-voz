import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { verificar } from "../../scripts/verificar-aderencia.js";

const CENARIO = "despacha pela fachada [CLI + Jev]";
const CONTRATO = "# Contrato\n\n## Critério da fachada\nA CLI e o harness compartilham o registro.\n";
const COMPARTILHADO = `export const cli = { id: "nivel_envio" };\nexport const harness = cli;\n`;
const DUPLICADO = `export const cli = { id: "nivel_envio" };\nexport const harness = { id: "nivel_envio" };\n`;
const script = fileURLToPath(new URL("../../scripts/verificar-aderencia.js", import.meta.url));

function fixture(t) {
  const raiz = mkdtempSync(join(tmpdir(), "aderencia-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const escrever = (arquivo, conteudo) => {
    const caminho = join(raiz, arquivo);
    mkdirSync(dirname(caminho), { recursive: true });
    writeFileSync(caminho, conteudo);
  };
  const git = (...args) => execFileSync("git", args, { cwd: raiz, stdio: "pipe" });
  git("init", "-q");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "user.name", "Fixture");
  escrever("package.json", '{"type":"module"}');
  escrever("docs/contrato.md", CONTRATO);
  escrever("src/fachada.js", COMPARTILHADO);
  escrever("src/outro.js", "export const outro = 1;\n");
  escrever("test/fachada.test.js", `
import { test } from "node:test";
import assert from "node:assert/strict";
import { cli, harness } from "../src/fachada.js";
test(${JSON.stringify(CENARIO)}, () => assert.equal(cli, harness));
`);
  const entrega = {
    id: "FACHADA", spec: ["docs/contrato.md"], codigo: ["src/fachada.js", "src/outro.js"], testes: ["test/fachada.test.js"],
    rastreabilidade: [{
      id: "CR-1", secao: "docs/contrato.md#critério-da-fachada", codigo: ["src/fachada.js"],
      testes: [{ arquivo: "test/fachada.test.js", cenario: CENARIO }],
    }],
  };
  escrever("docs/estado/estado.json", JSON.stringify({ entregas: [entrega] }));
  git("add", ".");
  git("commit", "-qm", "base");
  return { raiz, escrever, git, entrega };
}

async function servidor(t, parecer, evidencia = "trecho_1") {
  const pedidos = [];
  const server = createServer(async (req, res) => {
    const partes = [];
    for await (const parte of req) partes.push(parte);
    pedidos.push({ headers: req.headers, corpo: JSON.parse(Buffer.concat(partes).toString("utf8")) });
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ answers: {
      parecer: { type: "choice", choice: parecer },
      evidencia: { type: "choice", choice: evidencia },
    } }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { porta: server.address().port, pedidos };
}

test("três cenários da fachada levam evidência e diff ao parecer local", async (t) => {
  for (const [nome, fonte, parecer] of [
    ["catálogo próprio", DUPLICADO, "divergente"],
    ["registro compartilhado", COMPARTILHADO, "aderente"],
    ["sem cenário", COMPARTILHADO, "evidencia_insuficiente"],
  ]) await t.test(nome, async (sub) => {
    const f = fixture(sub);
    f.escrever("src/fachada.js", `${fonte}\n// Mudança em revisão\n`);
    if (nome === "sem cenário") {
      f.escrever("test/fachada.test.js", `import { test } from 'node:test'; test('outro cenário', () => {});`);
    } else if (nome === "catálogo próprio") {
      f.escrever("test/fachada.test.js", `
import { test } from "node:test";
import assert from "node:assert/strict";
import { cli, harness } from "../src/fachada.js";
test(${JSON.stringify(CENARIO)}, () => assert.equal(cli.id, harness.id));
`);
    }
    const s = await servidor(sub, parecer);
    const rel = await verificar({ raiz: f.raiz, porta: s.porta });
    const criterio = rel.criterios[0];
    assert.equal(criterio.revisao_jev, parecer);
    if (nome === "sem cenário") {
      assert.equal(criterio.testes[0].estado, "ausente");
      assert.equal(s.pedidos.length, 0);
      assert.equal(rel.estado, "pendencias");
    } else {
      assert.equal(criterio.testes[0].estado, "passou");
      assert.equal(rel.estado, "ok");
      assert.equal(s.pedidos.length, 1);
      assert.equal(s.pedidos[0].headers.authorization, undefined);
      assert.match(s.pedidos[0].corpo.state.secao, /compartilham/);
      assert.deepEqual(s.pedidos[0].corpo.state.referencia_criterio, {
        entrega: "FACHADA", id: "CR-1", secao: "docs/contrato.md#critério-da-fachada",
      });
      assert.match(s.pedidos[0].corpo.state.codigo[0].diff, /\+\/\/ Mudança em revisão/);
      assert.deepEqual(criterio.evidencia_jev, { arquivo: "src/fachada.js", tipo: "diff" });
    }
  });
});

test("cenário pulado e código sem vínculo geram pendências", async (t) => {
  const f = fixture(t);
  f.escrever("test/fachada.test.js", `import { test } from 'node:test'; test.skip(${JSON.stringify(CENARIO)}, () => {});`);
  f.escrever("src/outro.js", "export const outro = 2;\n");
  const rel = await verificar({ raiz: f.raiz });
  assert.equal(rel.criterios[0].testes[0].estado, "ausente");
  assert.deepEqual(rel.sem_rastro, [{ entrega: "FACHADA", arquivo: "src/outro.js" }]);
  assert.equal(rel.estado, "pendencias");
});

test("falha do simulador é consultiva e não altera o resultado local", async (t) => {
  const f = fixture(t);
  f.escrever("src/fachada.js", `${COMPARTILHADO}// ajuste interno\n`);
  const s = await servidor(t, "resposta-invalida");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(rel.estado, "ok");
  assert.equal(rel.criterios[0].revisao_jev, "indisponivel");
});

test("parecer conclusivo precisa apontar para um trecho fornecido ao simulador", async (t) => {
  const f = fixture(t);
  const s = await servidor(t, "divergente", "sem_evidencia");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta, todos: true });
  assert.equal(rel.estado, "ok");
  assert.equal(rel.criterios[0].revisao_jev, "indisponivel");
  assert.equal(rel.criterios[0].evidencia_jev, undefined);
});

test("alteração de contrato usa o código atual e detecta falha no cenário nomeado", async (t) => {
  const f = fixture(t);
  f.escrever("docs/contrato.md", `\`\`\`md\n## Critério da fachada\nTítulo de exemplo.\n\`\`\`\n${CONTRATO}A operação passa pelo mesmo executor.\n`);
  const s = await servidor(t, "aderente");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(rel.criterios[0].revisao_jev, "aderente");
  assert.equal(s.pedidos[0].corpo.state.codigo[0].fonte, COMPARTILHADO);
  assert.match(s.pedidos[0].corpo.state.secao, /mesmo executor/);
  assert.doesNotMatch(s.pedidos[0].corpo.state.secao, /Título de exemplo/);

  f.escrever("src/fachada.js", DUPLICADO);
  const comFalha = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(comFalha.estado, "pendencias");
  assert.equal(comFalha.criterios[0].testes[0].estado, "falhou");
  assert.equal(comFalha.criterios[0].revisao_jev, "evidencia_insuficiente");
  assert.equal(s.pedidos.length, 1);
});

test("orçamento de contexto do simulador não muda a checagem local", async (t) => {
  const f = fixture(t);
  f.escrever("src/fachada.js", `${COMPARTILHADO}\n// ${"x".repeat(66_000)}\n`);
  const s = await servidor(t, "aderente");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(rel.estado, "ok");
  assert.equal(rel.criterios[0].revisao_jev, "indisponivel");
  assert.equal(s.pedidos.length, 0);
});

test("CLI inclui arquivos novos e retorna JSON e código de saída utilizáveis", (t) => {
  const f = fixture(t);
  f.escrever("src/outro.js", "export const outro = 2;\n");
  f.git("add", "src/outro.js");
  f.escrever("src/novo.js", "export const novo = 3;\n");
  f.entrega.codigo.push("src/novo.js");
  f.escrever("docs/estado/estado.json", JSON.stringify({ entregas: [f.entrega] }));
  const executar = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: f.raiz, encoding: "utf8" });
  const pendencias = executar("--json");
  assert.equal(pendencias.status, 1, pendencias.stderr);
  assert.deepEqual(JSON.parse(pendencias.stdout).sem_rastro, [
    { entrega: "FACHADA", arquivo: "src/outro.js" }, { entrega: "FACHADA", arquivo: "src/novo.js" },
  ]);
  assert.equal(executar("--jev-local", "65536").status, 2);
});

test("CLI com todos verifica critérios mesmo sem alterações no checkout", (t) => {
  const f = fixture(t);
  const resultado = spawnSync(process.execPath, [script, "--todos", "--json"], { cwd: f.raiz, encoding: "utf8" });
  assert.equal(resultado.status, 0, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.criterios.length, 1);
  assert.equal(rel.criterios[0].testes[0].estado, "passou");
});
