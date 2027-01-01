import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { recortarEntrega } from "../../scripts/estado.js";

const script = (nome) => fileURLToPath(new URL(`../../scripts/${nome}`, import.meta.url));
function pasta(t) {
  const raiz = mkdtempSync(path.join(os.tmpdir(), "harness-agentes-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true, maxRetries: 5 }));
  return raiz;
}
const rodar = (raiz, nome, ...args) => spawnSync(process.execPath, [script(nome), ...args], { cwd: raiz, encoding: "utf8" });

test("ponto de retomada resume branch, commit e entregas em andamento dentro do limite", (t) => {
  const raiz = pasta(t);
  const git = (...args) => execFileSync("git", ["-c", "user.name=Teste", "-c", "user.email=teste@example.invalid", ...args], { cwd: raiz });
  git("init", "-q", "-b", "trabalho");
  mkdirSync(path.join(raiz, "docs/estado"), { recursive: true });
  writeFileSync(path.join(raiz, "docs/estado/estado.json"), JSON.stringify({ entregas: [
    { id: "ATIVA", andamento: "em_andamento", proximo_passo: "Testar a recusa" }, { id: "PARADA", andamento: "pausado" },
  ] }));
  git("add", "-A");
  git("commit", "-qm", "Etapa 1\n\nFeito: leitura\nFalta: escrita");
  writeFileSync(path.join(raiz, "novo.txt"), "x");
  const { status, stdout } = rodar(raiz, "retomada-hook.mjs");
  assert.equal(status, 0);
  for (const trecho of ["Branch: trabalho. Arquivos sem commit: 1.", "Falta: escrita", "- ATIVA: Testar a recusa"]) assert.ok(stdout.includes(trecho), trecho);
  assert.doesNotMatch(stdout, /PARADA/);

  git("add", "-A");
  git("commit", "-qm", "x".repeat(5000));
  assert.ok(rodar(raiz, "retomada-hook.mjs").stdout.length <= 2401);
});

test("ponto de retomada fora de um repositório termina sem erro nem saída", (t) => {
  const raiz = pasta(t);
  const resultado = spawnSync(process.execPath, [script("retomada-hook.mjs")], {
    cwd: raiz, encoding: "utf8", env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(raiz) },
  });
  assert.deepEqual([resultado.status, resultado.stdout], [0, ""]);
});

test("sincronização refaz a cópia das skills e preserva a que não tem fonte", (t) => {
  const raiz = pasta(t);
  for (const [arquivo, texto] of [[".agents/skills/a/SKILL.md", "novo"], [".claude/skills/a/SKILL.md", "velho"],
    [".claude/skills/a/sobra.md", "velho"], [".claude/skills/pessoal/SKILL.md", "minha"]]) {
    mkdirSync(path.dirname(path.join(raiz, arquivo)), { recursive: true });
    writeFileSync(path.join(raiz, arquivo), texto);
  }
  const { status, stdout } = rodar(raiz, "sincronizar-skills.js");
  assert.equal(status, 0);
  assert.equal(readFileSync(path.join(raiz, ".claude/skills/a/SKILL.md"), "utf8"), "novo");
  assert.ok(!existsSync(path.join(raiz, ".claude/skills/a/sobra.md")));
  assert.ok(existsSync(path.join(raiz, ".claude/skills/pessoal/SKILL.md")));
  assert.match(stdout, /Sem fonte.*pessoal/);
});

test("recorte da entrega resume provas, inclui pendências abertas e recusa ID desconhecido com sugestão", () => {
  const estado = {
    marcos: [{ id: "M1", entregas: ["A"] }, { id: "M2", entregas: [] }],
    pendencias: [{ id: "PU-1", estado: "aberta" }, { id: "PU-2", estado: "resolvida" }],
    entregas: [{ id: "A", titulo: "Entrega", pendencias_usuario: ["PU-1", "PU-2"],
      rastreabilidade: [{ id: "C", secao: "a.md#b", codigo: [], testes: [{}, {}] }], evidencias: [{ data: "2026-12-01" }, { data: "2026-12-02" }] }],
  };
  const recorte = recortarEntrega(estado, "A");
  assert.deepEqual(recorte.marcos, ["M1"]);
  assert.deepEqual(recorte.pendencias_abertas.map(({ id }) => id), ["PU-1"]);
  assert.deepEqual(recorte.rastreabilidade, [{ id: "C", secao: "a.md#b", cenarios: 2 }]);
  assert.deepEqual(recorte.evidencias, { total: 2, ultima: "2026-12-02" });
  assert.equal(recortarEntrega(estado, "A", { completo: true }).evidencias.length, 2);
  assert.equal(recortarEntrega(estado, "B"), null);

  const projeto = fileURLToPath(new URL("../..", import.meta.url));
  const ausente = rodar(projeto, "estado.js", "--entrega", "seguranca");
  assert.equal(ausente.status, 1);
  assert.match(ausente.stderr, /INFRA-SEGURANCA/);
});
