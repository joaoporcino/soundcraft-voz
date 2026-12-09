import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { verificarSegredos } from "../../scripts/verificar-segredos.js";

// Os valores são montados em tempo de execução para que este arquivo não contenha os padrões procurados.
const repetir = (caractere, n) => caractere.repeat(n);
const AMOSTRAS = {
  chave_privada: `-----BEGIN RSA ${"PRIVATE"} KEY-----`,
  aws: `id = ${"AKIA"}${repetir("Q", 16)}`,
  github: `${"ghp"}_${repetir("a", 36)}`,
  llm: `${"sk"}-ant-${repetir("b", 24)}`,
  slack: `${"xoxb"}-${repetir("1", 12)}`,
  google: `${"AIza"}${repetir("c", 35)}`,
  atribuicao: `const ${"api_key"} = "abc123def456ghi789";`,
};

async function repositorio(t, arquivos) {
  const raiz = await mkdtemp(path.join(os.tmpdir(), "segredos-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  execFileSync("git", ["init", "-q"], { cwd: raiz });
  for (const [nome, conteudo] of Object.entries(arquivos)) await writeFile(path.join(raiz, nome), conteudo);
  return raiz;
}

test("detecta cada regra com arquivo, linha e regra, sem repetir o valor", async (t) => {
  const arquivos = Object.fromEntries(Object.entries(AMOSTRAS).map(([regra, linha]) => [`${regra}.txt`, `primeira\n${linha}\n`]));
  const raiz = await repositorio(t, { ...arquivos, ".env": "X=1\n", ".env.example": "X=\n" });
  const achados = verificarSegredos(raiz);
  assert.deepEqual(achados, [
    { arquivo: ".env", linha: 0, regra: "arquivo_env" },
    ...Object.keys(AMOSTRAS).sort().map((regra) => ({ arquivo: `${regra}.txt`, linha: 2, regra })),
  ]);
  assert.ok(!JSON.stringify(achados).includes(AMOSTRAS.github));
});

test("ignora binário, arquivo ignorado pelo Git, linha marcada e texto comum", async (t) => {
  const raiz = await repositorio(t, {
    ".gitignore": "local.txt\n",
    "local.txt": AMOSTRAS.aws,
    "binario.dat": Buffer.concat([Buffer.from(AMOSTRAS.llm), Buffer.from([0])]),
    "teste.js": `${AMOSTRAS.atribuicao} // ${"segredo"}-ficticio\nconst token = "curto";\nconst senha = "texto sem digitos nem formato";\n`,
  });
  assert.deepEqual(verificarSegredos(raiz), []);
});
