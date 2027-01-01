import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { principal, verificarEnvio, verificarSegredos } from "../../scripts/verificar-segredos.js";

// Os valores são montados em tempo de execução para que este arquivo não contenha os padrões procurados.
const repetir = (caractere, n) => caractere.repeat(n);
const AMOSTRAS = {
  chave_privada: `-----BEGIN RSA ${"PRIVATE"} KEY-----`,
  aws: `id = ${"AKIA"}${repetir("Q", 16)}`,
  github: `${"ghp"}_${repetir("a", 36)}`,
  llm: `${"sk"}-ant-${repetir("b", 24)}`,
  slack: `${"xoxb"}-${repetir("1", 12)}`,
  google: `${"AIza"}${repetir("c", 35)}`,
  npm: `${"npm"}_${repetir("d", 36)}`,
  jwt: `${"eyJ"}${repetir("a", 12)}.${"eyJ"}${repetir("b", 12)}.${repetir("c", 12)}`,
  bearer: `Authorization: ${"Bearer"} ${repetir("x", 20)}1`,
  url_com_senha: `postgres://usuario:${"segredo123"}@servidor/banco`,
  atribuicao_sem_aspas: `TYPESAFE_${"API_KEY"}=abc123def456ghi789`,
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

test("varre conteúdo até 16 MiB, cita o que pulou e restringe o marcador fictício à própria linha", async (t) => {
  const linha = AMOSTRAS.github + "\n";
  const exato = " ".repeat(16 * 1024 * 1024 - Buffer.byteLength(linha)) + linha;
  const raiz = await repositorio(t, {
    "exato.txt": exato,
    "acima.txt": exato + " ",
    "marcador.txt": `${AMOSTRAS.aws} ${"segredo"}-ficticio\n${AMOSTRAS.github}\n`,
  });
  const pulados = [];
  assert.deepEqual(verificarSegredos(raiz, { pulados }), [
    { arquivo: "exato.txt", linha: 1, regra: "github" },
    { arquivo: "marcador.txt", linha: 2, regra: "github" },
  ]);
  assert.deepEqual(pulados, ["acima.txt"]);
  const stderr = t.mock.method(console, "error", () => {});
  assert.equal(principal(raiz), 1);
  assert.ok(stderr.mock.calls.some(({ arguments: [linhaDeErro] }) => linhaDeErro === "Conteúdo não verificado, acima de 16 MiB: acima.txt"));
});

test("reconhece variações de nome e de chave, e aceita referência a variável", async (t) => {
  const valor = "abc123def456ghi789";
  const raiz = await repositorio(t, {
    "achar.txt": [
      `${"client_secret"}: "${valor}"`, `const ${"accessToken"} = "${valor}"`, `$env:OPENAI_${"API_KEY"} = "${valor}"`,
      `AWS_${"SECRET_ACCESS_KEY"}=${valor}`, `  ${"password"}: ${valor}`, `${"ASIA"}${repetir("Q", 16)}`,
      `${"hf"}_${repetir("a", 34)}`, `${"gsk"}_${repetir("b", 48)}`,
      `Server=x;${"Password"}=${valor};`,
    ].join("\n"),
    "aceitar.txt": [
      "const token = process.env.TYPESAFE_API_KEY_2;", "API_KEY=$CHAVE_DO_AMBIENTE_1", "https://servidor:8080/caminho@versao",
      "postgres://usuario:${SENHA_DO_BANCO}@servidor", "token=curto1", "maxTokens: 1234567890123456789",
    ].join("\n"),
  });
  assert.deepEqual([...new Set(verificarSegredos(raiz).map(({ arquivo, linha }) => `${arquivo}:${linha}`))],
    Array.from({ length: 9 }, (_, indice) => `achar.txt:${indice + 1}`));
});

test("encontra segredo em texto UTF-16 com BOM", async (t) => {
  const le = Buffer.from(`\ufeffprimeira\r\n${AMOSTRAS.aws}\r\n`, "utf16le");
  const raiz = await repositorio(t, { "le.txt": le, "be.txt": Buffer.from(le).swap16() });
  assert.deepEqual(verificarSegredos(raiz), [
    { arquivo: "be.txt", linha: 2, regra: "aws" }, { arquivo: "le.txt", linha: 2, regra: "aws" },
  ]);
});

test("envio acusa segredo apagado em commit posterior e ignora o que o remoto já tem", async (t) => {
  const raiz = await repositorio(t, { "chave.txt": AMOSTRAS.github });
  const git = (...args) => execFileSync("git", ["-c", "user.name=Teste", "-c", "user.email=teste@example.invalid",
    "-c", "core.hooksPath=.git/hooks-inativos", ...args], { cwd: raiz, encoding: "utf8" }).trim();
  const registrar = () => { git("add", "-A"); git("commit", "-qm", "versao"); return git("rev-parse", "HEAD"); };
  const zero = repetir("0", 40);
  const comChave = registrar();
  await writeFile(path.join(raiz, "chave.txt"), "limpo\n");
  const limpo = registrar();
  assert.deepEqual(verificarSegredos(raiz), []);
  const esperado = [{ arquivo: "chave.txt", linha: 1, regra: "github" }];
  const pedido = (local, remoto) => `refs/heads/a ${local} refs/heads/a ${remoto}\n`;
  assert.deepEqual(verificarEnvio(raiz, pedido(limpo, zero), "origin"), esperado);
  assert.deepEqual(verificarEnvio(raiz, pedido(limpo, repetir("a", 40)), "origin"), esperado);
  assert.deepEqual(verificarEnvio(raiz, pedido(limpo, comChave), "origin"), []);
  assert.deepEqual(verificarEnvio(raiz, pedido(zero, limpo), "origin"), []);
  git("remote", "add", "origin", "https://example.invalid/origem.git");
  git("update-ref", "refs/remotes/origin/a", comChave);
  assert.deepEqual(verificarEnvio(raiz, pedido(limpo, zero), "origin"), []);
  assert.throws(() => verificarEnvio(raiz, "entrada inesperada\n", "origin"), /referências do envio inválida/);
  assert.throws(() => verificarEnvio(raiz, pedido(repetir("b", 40), zero), "origin"), /não aponta para um commit/);
});

test("envio lê merges em qualquer configuração, reconhece o remoto pela URL e recusa referência que não é commit", async (t) => {
  const raiz = await repositorio(t, { "base.txt": "base\n" });
  const git = (...args) => execFileSync("git", ["-c", "user.name=Teste", "-c", "user.email=teste@example.invalid",
    "-c", "core.hooksPath=.git/hooks-inativos", ...args], { cwd: raiz, encoding: "utf8", stdio: "pipe" }).trim();
  const pedido = (local) => `refs/heads/a ${local} refs/heads/a ${repetir("0", 40)}\n`;
  git("add", "-A"); git("commit", "-qm", "base"); git("branch", "-M", "a"); git("switch", "-qc", "b");
  await writeFile(path.join(raiz, "b.txt"), "b\n"); git("add", "-A"); git("commit", "-qm", "b");
  git("switch", "-q", "a");
  await writeFile(path.join(raiz, "a.txt"), "a\n"); git("add", "-A"); git("commit", "-qm", "a");
  git("merge", "-q", "--no-ff", "--no-commit", "b");
  await writeFile(path.join(raiz, "base.txt"), AMOSTRAS.github);
  git("add", "-A"); git("commit", "-qm", "merge");
  const merge = git("rev-parse", "HEAD");
  await writeFile(path.join(raiz, "base.txt"), "limpo\n"); git("add", "-A"); git("commit", "-qm", "limpo");
  const ponta = git("rev-parse", "HEAD");
  for (const modo of ["separate", "combined", "first-parent"]) {
    git("config", "log.diffMerges", modo);
    assert.deepEqual(verificarEnvio(raiz, pedido(ponta), "origin"), [{ arquivo: "base.txt", linha: 1, regra: "github" }], modo);
  }
  const url = "https://example.invalid/projeto.git";
  git("remote", "add", "publico", url);
  git("update-ref", "refs/remotes/publico/a", merge);
  assert.deepEqual(verificarEnvio(raiz, pedido(ponta), url), []);
  assert.equal(verificarEnvio(raiz, pedido(ponta), "https://example.invalid/outro.git").length, 1);
  assert.throws(() => verificarEnvio(raiz, pedido(git("rev-parse", "HEAD:base.txt")), "origin"), /não aponta para um commit/);
});

test("linha longa e repetitiva não trava a varredura", async (t) => {
  const raiz = await repositorio(t, {
    "token.txt": `${"token"}=`.repeat(30_000), "jwt.txt": `-${"eyJ"}aaaaaaaaaa`.repeat(15_000),
  });
  const inicio = performance.now();
  assert.deepEqual(verificarSegredos(raiz), []);
  assert.ok(performance.now() - inicio < 10_000);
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
