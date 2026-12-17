import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { principal, verificarSegredos } from "../../scripts/verificar-segredos.js";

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

test("varre conteúdo até 1 MiB e restringe o marcador fictício à própria linha", async (t) => {
  const linha = AMOSTRAS.github + "\n";
  const exato = " ".repeat(1024 * 1024 - Buffer.byteLength(linha)) + linha;
  const raiz = await repositorio(t, {
    "exato.txt": exato,
    "acima.txt": exato + " ",
    "marcador.txt": `${AMOSTRAS.aws} ${"segredo"}-ficticio\n${AMOSTRAS.github}\n`,
  });
  assert.deepEqual(verificarSegredos(raiz), [
    { arquivo: "exato.txt", linha: 1, regra: "github" },
    { arquivo: "marcador.txt", linha: 2, regra: "github" },
  ]);
});

test("omite desaparecimento na árvore e trata acesso negado como erro operacional", async (t) => {
  const raiz = await repositorio(t, { ".env": "X=1\n", "outro.txt": "texto" });
  execFileSync("git", ["add", "--", ".env"], { cwd: raiz });
  await rm(path.join(raiz, ".env"));
  assert.deepEqual(verificarSegredos(raiz), []);

  const erro = Object.assign(new Error(AMOSTRAS.github), { code: "ENOENT" });
  const ler = () => { throw erro; };
  assert.deepEqual(verificarSegredos(raiz, { ler }), []);

  erro.code = "EACCES";
  const stderr = t.mock.method(console, "error", () => {});
  assert.equal(principal(raiz, { ler }), 2);
  assert.deepEqual(stderr.mock.calls.map(({ arguments: args }) => args), [
    ["Erro na varredura de segredos: Não foi possível ler outro.txt."],
  ]);
});

test("oculta valores sensíveis no caminho e nos achados da CLI", async (t) => {
  const raiz = await repositorio(t, { [`.env.${AMOSTRAS.github}`]: AMOSTRAS.github });
  const stderr = t.mock.method(console, "error", () => {});
  assert.equal(principal(raiz), 1);
  assert.deepEqual(stderr.mock.calls.map(({ arguments: args }) => args), [
    ["Possível segredo (arquivo_env) em [caminho com padrão de segredo ocultado]"],
    ["Possível segredo (github) em [caminho com padrão de segredo ocultado]:1"],
  ]);
});
