import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
    'if (args.includes(process.env.FIXTURE_COMANDO_COM_FALHA)) process.exitCode = 19;',
  ].join("\n"));
  const resultado = spawnSync(process.execPath, [script, ...args], {
    cwd: raiz, encoding: "utf8",
    env: { ...process.env, npm_execpath: npm, FIXTURE_TRILHA: trilha, FIXTURE_COMANDO_COM_FALHA: falha },
  });
  return {
    ...resultado, comandos: readFileSync(trilha, "utf8").trim().split("\n").map(linha => JSON.parse(linha)),
  };
}

/** A pasta do resultado é temporária: confere que a suíte e a aderência usam a mesma e a troca por um nome fixo. */
function semCaminho(comandos) {
  const saida = comandos.find(([nome]) => nome === "test")?.at(-1);
  assert.equal(existsSync(saida), false);
  return comandos.map((comando) => comando.map((parte) => parte === saida ? "SUITE" : parte));
}

test("qualidade encaminha o modo CI somente à execução única e completa da aderência", (t) => {
  const manifesto = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  assert.equal(manifesto.scripts.qualidade, "node scripts/qualidade.js");
  for (const args of [[], ["--ci"]]) {
    const r = executar(t, args);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(semCaminho(r.comandos), [
      ["run", "qualidade:rapida"], ["run", "lint"], ["run", "organizacao:check"],
      ["test", "--", "--saida", "SUITE"], ["run", "aderencia:check", "--", "--todos", ...args, "--resultado-suite", "SUITE"],
    ]);
  }
  const emPartes = executar(t, ["--ci", "--resultado-suite", "partes"]);
  assert.deepEqual(emPartes.comandos, [
    ["run", "qualidade:rapida"], ["run", "lint"], ["run", "organizacao:check"],
    ["run", "aderencia:check", "--", "--todos", "--ci", "--resultado-suite", "partes"],
  ]);
  // Fora do CI, pular a suíte deixaria passar os testes sem vínculo.
  assert.equal(spawnSync(process.execPath, [script, "--resultado-suite", "partes"], { env: process.env }).status, 2);
});

test("qualidade interrompe a sequência e propaga o código de falha de aderência", (t) => {
  const r = executar(t, ["--ci"], "aderencia:check");
  assert.equal(r.status, 19, r.stderr);
  assert.deepEqual(semCaminho(r.comandos), [
    ["run", "qualidade:rapida"], ["run", "lint"], ["run", "organizacao:check"],
    ["test", "--", "--saida", "SUITE"], ["run", "aderencia:check", "--", "--todos", "--ci", "--resultado-suite", "SUITE"],
  ]);
  const suite = executar(t, ["--ci"], "test");
  assert.equal(suite.status, 19, suite.stderr);
  assert.deepEqual(semCaminho(suite.comandos), [
    ["run", "qualidade:rapida"], ["run", "lint"], ["run", "organizacao:check"], ["test", "--", "--saida", "SUITE"],
  ]);
});

test("qualidade recusa concorrência inválida da aderência antes de iniciar as verificações", (t) => {
  const raiz = mkdtempSync(join(tmpdir(), "soundcraft-qualidade-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const npm = join(raiz, "npm.cjs");
  writeFileSync(npm, 'require("node:fs").writeFileSync("iniciado", "");');
  for (const valor of ["0", "9", "1.5", "quatro"]) {
    const r = spawnSync(process.execPath, [script], {
      cwd: raiz, encoding: "utf8", env: { ...process.env, npm_execpath: npm, SOUNDCRAFT_ADERENCIA_CONCORRENCIA: valor },
    });
    assert.equal(r.status, 2, valor);
    assert.match(r.stderr, /inteiro de 1 a 8/);
    assert.equal(existsSync(join(raiz, "iniciado")), false, valor);
  }
});

test("qualidade por impacto preserva as verificações rápidas e separa o modo CI", (t) => {
  const r = executar(t, ["--impacto", "--base", "main"]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.comandos, [
    ["run", "qualidade:rapida"], ["run", "lint"], ["run", "organizacao:check"],
    ["run", "aderencia:check", "--", "--impacto", "--base", "main"],
  ]);
  assert.equal(executar(t, ["--impacto"], "aderencia:check").status, 19);
  const recusa = spawnSync(process.execPath, [script, "--impacto", "--ci"], { env: process.env });
  assert.equal(recusa.status, 2);
});

test("CI limita pushes à main, separa PRs e fixa Actions sem persistir credenciais", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const updates = readFileSync(new URL("../../.github/dependabot.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.match(workflow, /^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:\n/m);
  assert.match(workflow, /^concurrency:\n {2}group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.run_id \}\}\n {2}cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/m);
  const actions = [...workflow.matchAll(/^\s*[- ]*uses: (\S+)/gm)].map(([, action]) => action);
  assert.equal(actions.length, 11);
  for (const action of actions) assert.match(action, /^actions\/(checkout|setup-node|setup-python|upload-artifact|download-artifact)@[0-9a-f]{40}$/);
  const checkouts = workflow.split(/uses: actions\/checkout@/).slice(1);
  assert.equal(checkouts.length, 4);
  for (const checkout of checkouts) assert.match(checkout, /^[^\n]+\n\s+with:\n\s+persist-credentials: false\n/);
  assert.match(updates, /package-ecosystem: github-actions\n {4}directory: \/\n {4}schedule:\n {6}interval: weekly/);
});

test("workflow executa aderência Node e Pytest em jobs da mesma revisão do evento", () => {
  const manifesto = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  assert.equal(manifesto.scripts["qualidade:python"], "python scripts/qualidade-python.py");
  const workflow = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const python = /^ {2}qualidade-python:\n([\s\S]*?)(?=^ {2}suite:)/m.exec(workflow)?.[1];
  const node = /^ {2}verificacoes:\n([\s\S]*)/m.exec(workflow)?.[1];
  assert.match(workflow, /^permissions:\n {2}contents: read\n\njobs:/m);
  for (const job of [python, node]) {
    assert.match(job, /os: \[ubuntu-latest, windows-latest\]/);
    assert.match(job, /uses: actions\/checkout@[0-9a-f]{40}/);
    assert.match(job, /uses: actions\/setup-node@[0-9a-f]{40}/);
    assert.match(job, /node-version: 22\n/);
    assert.doesNotMatch(job, /^\s*ref:/m);
  }
  assert.match(python, /name: Qualidade Python\n/);
  assert.match(node, /name: Testes, lint, documentação e estado\n/);
  assert.match(python, /uses: actions\/setup-python@[0-9a-f]{40}/);
  assert.match(node, /fetch-depth: 0\n/);
  assert.match(python, /python-version: "3\.12"\n/);
  assert.match(python, /npm run qualidade:python -- --ci/);
  assert.match(node, /run: npm ci\n[\s\S]*run: npm audit --audit-level=high\n[\s\S]*run: npm run qualidade -- --ci --resultado-suite "\$\{\{ runner\.temp \}\}\/suite"/);

  assert.match(python, /^ {4}timeout-minutes: 15$/m);
  assert.match(node, /^ {4}timeout-minutes: 45$/m);

  for (const [job, etapas] of [
    [python, ["checkout", "setup-python", "setup-node", "install", "quality"]],
    [node, ["checkout", "setup-node", "install", "suite", "audit", "quality"]],
  ]) {
    const resumo = job.split(/- name: Resumo do job (?:Python|Node)\n/)[1];
    assert.match(resumo, /if: always\(\)\n\s*shell: pwsh/);
    assert.match(resumo, /matrix\.os/);
    assert.match(resumo, /job\.status/);
    assert.match(resumo, /\$env:GITHUB_SHA/);
    assert.match(resumo, /Add-Content -LiteralPath \$env:GITHUB_STEP_SUMMARY/);
    for (const etapa of etapas) {
      assert.ok(job.includes(`- id: ${etapa}\n`));
      assert.ok(resumo.includes(`steps.${etapa}.outcome || 'não executado'`));
    }
  }
});

test("workflow agrega as duas matrizes mesmo quando uma dependência é recusada", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const agregado = /^ {2}qualidade-obrigatoria:\n([\s\S]*?)(?=^ {2}[\w-]+:\n)/m.exec(workflow)?.[1];
  assert.match(agregado, /^ {4}name: Qualidade obrigatória \(Node e Python\)$/m);
  assert.match(agregado, /^ {4}if: always\(\) && \(github\.event_name != 'push' \|\| !github\.event\.deleted\)$/m);
  assert.match(agregado, /^ {4}needs: \[qualidade-python, suite, verificacoes\]$/m);
  assert.match(agregado, /^ {4}permissions:\n {6}actions: read\n {6}contents: read$/m);
  assert.match(agregado, /gh api --paginate --slurp[\s\S]*\/\$GITHUB_RUN_ID\/attempts\/\$GITHUB_RUN_ATTEMPT\/jobs/);
  assert.match(agregado, /shell: bash\n[\s\S]*node scripts\/verificar-evidencia-ci\.js --matriz/);
});

test("workflow divide a suíte em três partes por sistema e só confere a aderência com todas", async () => {
  const ler = (nome) => readFileSync(new URL("../../.github/workflows/" + nome, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const workflow = ler("ci.yml");
  const suite = /^ {2}suite:\n([\s\S]*?)(?=^ {2}verificacoes:)/m.exec(workflow)?.[1];
  assert.match(suite, /os: \[ubuntu-latest, windows-latest\]\n {8}parte: \[1, 2, 3\]\n/);
  assert.match(suite, /npm test -- --parte \$\{\{ matrix\.parte \}\}\/3 --saida/);
  assert.match(suite, /if-no-files-found: error/);
  assert.doesNotMatch(suite, /continue-on-error|^\s*ref:/m);
  const node = /^ {2}verificacoes:\n([\s\S]*)/m.exec(workflow)?.[1];
  // Sem always(), a falha de uma parte pula este job, e o agregado recusa job pulado.
  assert.match(node, /^ {4}needs: \[suite\]\n {4}if: github\.event_name != 'push' \|\| !github\.event\.deleted$/m);
  assert.match(node, /pattern: suite-\$\{\{ matrix\.os \}\}-\*/);
  const isolados = ler("cenarios-isolados.yml");
  assert.match(isolados, /schedule:\n {4}- cron:/);
  assert.match(isolados, /os: \[ubuntu-latest, windows-latest\]/);
  assert.doesNotMatch(isolados, /continue-on-error|resultado-suite/);
  assert.match(isolados, /run: npm run aderencia:check -- --todos\n {8}env:\n(?: {10}#.*\n)? {10}SOUNDCRAFT_SEMENTE_TESTES: \$\{\{ github\.run_number \}\}/);
  for (const [, action] of isolados.matchAll(/uses: (\S+)/g)) assert.match(action, /@[0-9a-f]{40}$/);
});
