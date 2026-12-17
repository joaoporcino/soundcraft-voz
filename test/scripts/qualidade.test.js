import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/qualidade.js", import.meta.url));

function executar(t, args, falha = "") {
  const raiz = mkdtempSync(join(tmpdir(), "soundcraft qualidade "));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const npm = join(raiz, "npm simulado.cjs");
  const trilha = join(raiz, "comandos.jsonl");
  writeFileSync(npm, [
    'const args = process.argv.slice(2);',
    'require("node:fs").appendFileSync(process.env.FIXTURE_TRILHA, JSON.stringify(args) + "\\n");',
    'if (args[1] === process.env.FIXTURE_COMANDO_COM_FALHA) process.exitCode = 19;',
  ].join("\n"));
  const resultado = spawnSync(process.execPath, [script, ...args], {
    cwd: raiz, encoding: "utf8",
    env: { ...process.env, npm_execpath: npm, FIXTURE_TRILHA: trilha, FIXTURE_COMANDO_COM_FALHA: falha },
  });
  return {
    ...resultado, comandos: readFileSync(trilha, "utf8").trim().split("\n").map(linha => JSON.parse(linha)),
  };
}

test("qualidade encaminha o modo CI somente à execução única e completa da aderência", (t) => {
  const manifesto = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  assert.equal(manifesto.scripts.qualidade, "node scripts/qualidade.js");
  for (const args of [[], ["--ci"]]) {
    const r = executar(t, args);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.comandos, [
      ["run", "qualidade:rapida"], ["run", "lint"], ["run", "aderencia:check", "--", "--todos", ...args], ["test"],
    ]);
  }
});

test("qualidade interrompe a sequência e propaga o código de falha de aderência", (t) => {
  const r = executar(t, ["--ci"], "aderencia:check");
  assert.equal(r.status, 19, r.stderr);
  assert.deepEqual(r.comandos, [
    ["run", "qualidade:rapida"], ["run", "lint"], ["run", "aderencia:check", "--", "--todos", "--ci"],
  ]);
});

test("workflow executa aderência Node e Pytest em jobs da mesma revisão do evento", () => {
  const manifesto = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  assert.equal(manifesto.scripts["qualidade:python"], "python scripts/qualidade-python.py");
  const workflow = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const python = /^ {2}qualidade-python:\n([\s\S]*?)(?=^ {2}verificacoes:)/m.exec(workflow)?.[1];
  const node = /^ {2}verificacoes:\n([\s\S]*)/m.exec(workflow)?.[1];
  for (const job of [python, node]) {
    assert.match(job, /os: \[ubuntu-latest, windows-latest\]/);
    assert.match(job, /uses: actions\/checkout@/);
    assert.doesNotMatch(job, /^\s*ref:/m);
  }
  assert.match(python, /npm run qualidade:python -- --ci/);
  assert.match(node, /npm run qualidade -- --ci/);
});
