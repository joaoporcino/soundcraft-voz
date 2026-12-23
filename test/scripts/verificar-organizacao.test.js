import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ESCRITA_MESA } from "../../scripts/regras-fronteiras.js";

const require = createRequire(import.meta.url);
const { compararComBase, verificarOrganizacao } = require("../../scripts/verificar-organizacao.cjs");
const raizProjeto = fileURLToPath(new URL("../../", import.meta.url));

const caso = (nome) => `src/aplicacao/casos-de-uso/mesa/${nome}.js`;
const documento = (nome) => `docs/especificacoes/aplicacao/casos/mesa/${nome}.md`;
const secoes = ["Objetivo", "Entrada", "Fluxo", "Autorização", "Resultado e falhas", "Casos de uso usados", "Critérios de aceite"];
const textoDocumento = (nome) => [
  `[código](../../../../../${caso(nome)})`,
  ...secoes.map((titulo) => `## ${titulo}`),
].join("\r\n");

function regrasDe(extras = {}) {
  return {
    MODULOS: { acesso: [], mesa: ["acesso"] },
    PROFUNDIDADE_MAXIMA: 3,
    SOLTOS: [],
    SEM_DOCUMENTO: [],
    ...extras,
  };
}

function projeto(t, arquivos) {
  const raiz = mkdtempSync(join(tmpdir(), "soundcraft organizacao "));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  escrever(raiz, arquivos);
  return raiz;
}

function escrever(raiz, arquivos) {
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(raiz, arquivo)), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
}

test("organização aceita módulo, operações, solto listado e caso de uso documentado", async (t) => {
  const raiz = projeto(t, {
    [caso("um")]: "export const um = 1;",
    [documento("um")]: textoDocumento("um"),
    "src/aplicacao/casos-de-uso/mesa/index.js": 'export * from "./um.js";',
    "src/aplicacao/casos-de-uso/mesa/apoio/util.js": "export const util = 1;",
    "src/aplicacao/operacoes/catalogo.js": "export const catalogo = {};",
    "src/aplicacao/antigo.js": "export const antigo = 1;",
    "src/composicao/cli.js": 'import { um } from "../aplicacao/casos-de-uso/mesa/index.js"; export const criarCli = () => ({ um });',
  });
  assert.deepEqual(await verificarOrganizacao({ raiz, regras: regrasDe({ SOLTOS: ["src/aplicacao/antigo.js"] }) }), []);
});

test("raiz congelada recusa arquivo novo solto, módulo não declarado e item obsoleto", async (t) => {
  const raiz = projeto(t, {
    "src/aplicacao/novo.js": "export const novo = 1;",
    "src/aplicacao/composicao-nova.js": "export const criar = () => ({});",
    "src/aplicacao/casos-de-uso/outro/x.js": "export const x = 1;",
    "docs/especificacoes/aplicacao/casos/outro/x.md": [
      "[código](../../../../../src/aplicacao/casos-de-uso/outro/x.js)", ...secoes.map((titulo) => `## ${titulo}`),
    ].join("\n"),
  });
  assert.deepEqual(await verificarOrganizacao({ raiz, regras: regrasDe({ SOLTOS: ["src/aplicacao/removido.js"] }) }), [
    "fora da estrutura: src/aplicacao/casos-de-uso/outro/x.js",
    "fora da estrutura: src/aplicacao/composicao-nova.js",
    "fora da estrutura: src/aplicacao/novo.js",
    "retire de SOLTOS: src/aplicacao/removido.js",
  ]);
});

test("arquivo novo solto falha mesmo sem a lista de base crescer", async (t) => {
  const raiz = projeto(t, {
    "src/aplicacao/antigo.js": "export const antigo = 1;",
    "src/aplicacao/novo.js": "export const novo = 1;",
    "src/aplicacao/casos-de-uso/solto.js": "export const solto = 1;",
  });
  const erros = await verificarOrganizacao({ raiz, regras: regrasDe({ SOLTOS: ["src/aplicacao/antigo.js"] }) });
  assert.deepEqual(erros.filter((erro) => erro.startsWith("fora da estrutura")), [
    "fora da estrutura: src/aplicacao/casos-de-uso/solto.js",
    "fora da estrutura: src/aplicacao/novo.js",
  ]);
});

test("composição recusa reexportação nas duas localizações", async (t) => {
  const raiz = projeto(t, {
    "src/composicao/tui.js": [
      'import { adaptador } from "../integracoes/x.js";',
      'import * as tudo from "../integracoes/y.js";',
      'export * from "../integracoes/x.js";',
      'export { outro } from "../integracoes/x.js";',
      "export { adaptador };",
      "export const apelido = tudo.leitor;",
      "export default adaptador;",
      "export const criar = () => adaptador();",
    ].join("\n"),
    "src/aplicacao/composicao-antiga.js": 'export { x } from "../integracoes/x.js";',
  });
  const erros = await verificarOrganizacao({ raiz, regras: regrasDe({ SOLTOS: ["src/aplicacao/composicao-antiga.js"] }) });
  assert.deepEqual(erros, [3, 4, 5, 6, 7].map((linha) => `composição reexporta import: src/composicao/tui.js:${linha}`)
    .concat("composição reexporta import: src/aplicacao/composicao-antiga.js:1"));
});

test("cadeia de três casos de uso passa e a de quatro é erro, sem contar index e apoio", async (t) => {
  const arquivos = {
    [caso("a")]: 'import "./b.js";',
    [caso("b")]: 'import "./apoio/meio.js";',
    "src/aplicacao/casos-de-uso/mesa/apoio/meio.js": 'export const abrir = () => import("../c.js");',
    [caso("c")]: 'import "../acesso/index.js";',
    "src/aplicacao/casos-de-uso/acesso/index.js": "export const nada = 1;",
  };
  const raiz = projeto(t, arquivos);
  const regras = () => regrasDe({ SEM_DOCUMENTO: readdirSync(join(raiz, "src/aplicacao/casos-de-uso/mesa"))
    .filter((nome) => nome.endsWith(".js")).map((nome) => caso(nome.slice(0, -3))) });
  assert.deepEqual(await verificarOrganizacao({ raiz, regras: regras() }), []);
  escrever(raiz, { [caso("c")]: 'export * from "./d.js";', [caso("d")]: "export const d = 1;" });
  assert.deepEqual(await verificarOrganizacao({ raiz, regras: regras() }), [
    `cadeia com 4 casos de uso (máximo 3): ${["a", "b", "c", "d"].map(caso).join(" -> ")}`,
  ]);
});

test("cada caso de uso exige documento completo, ligado ao código, e documento sem código é erro", async (t) => {
  const raiz = projeto(t, {
    [caso("faltando")]: "export const a = 1;",
    [caso("incompleto")]: "export const b = 1;",
    [documento("incompleto")]: "## Objetivo\n## Entrada\n## Fluxo\n## Autorização\n## Resultado e falhas\n## Casos de uso usados\n",
    [caso("listado")]: "export const c = 1;",
    [documento("listado")]: textoDocumento("listado"),
    [documento("orfao")]: textoDocumento("orfao"),
    "docs/especificacoes/aplicacao/casos/MODELO.md": "# Modelo",
  });
  assert.deepEqual(await verificarOrganizacao({ raiz, regras: regrasDe({ SEM_DOCUMENTO: [caso("listado")] }) }), [
    `sem documento: ${caso("faltando")} (esperado ${documento("faltando")})`,
    `${documento("incompleto")}: falta a seção "Critérios de aceite"`,
    `${documento("incompleto")}: falta o link para ${caso("incompleto")}`,
    `retire de SEM_DOCUMENTO: ${caso("listado")}`,
    `documento sem código: ${documento("orfao")}`,
  ]);
});

const violacao = (from) => ({ type: "dependency", from, to: "src/b.js", rule: { name: "regra", severity: "error" } });

test("violação conhecida que deixou de existir precisa sair da linha de base", async (t) => {
  const raiz = projeto(t, { ".dependency-cruiser-known-violations.json": JSON.stringify([violacao("src/a.js"), violacao("src/c.js")]) });
  assert.deepEqual(await verificarOrganizacao({ raiz, regras: regrasDe(), atuais: [violacao("src/a.js")] }), [
    "violação já corrigida, rode npm run organizacao:base: regra: src/c.js -> src/b.js",
  ]);
});

const modulos = (soltos, semDocumento) => `const SOLTOS = ${JSON.stringify(soltos)};
const SEM_DOCUMENTO = ${JSON.stringify(semDocumento)};
throw new Error("a base não é executada");
`;

test("linhas de base que cresceram desde o ancestral comum são recusadas e as que diminuem passam", async (t) => {
  const raiz = projeto(t, { "leia.txt": "inicial" });
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args],
    { cwd: raiz, stdio: "pipe" });
  const commit = () => { git("add", "-A"); git("commit", "-qm", "c"); };
  git("init", "-q", "-b", "main");
  commit();
  const anterior = execFileSync("git", ["rev-parse", "HEAD"], { cwd: raiz, encoding: "utf8" }).trim();
  escrever(raiz, {
    "scripts/modulos-aplicacao.cjs": modulos(["um", "dois"], ["tres"]),
    ".dependency-cruiser-known-violations.json": JSON.stringify([violacao("src/a.js"), violacao("src/c.js")]),
  });
  commit();

  const menor = { SOLTOS: ["dois"], SEM_DOCUMENTO: [] };
  assert.deepEqual(await compararComBase({ raiz, base: "main", regras: menor }), []);
  assert.deepEqual(await compararComBase({ raiz, base: anterior, regras: { SOLTOS: ["x"], SEM_DOCUMENTO: [] } }), []);

  escrever(raiz, { ".dependency-cruiser-known-violations.json": JSON.stringify([violacao("src/a.js"), violacao("src/d.js")]) });
  assert.deepEqual(await compararComBase({ raiz, base: "main", regras: { SOLTOS: ["um", "novo"], SEM_DOCUMENTO: ["quatro"] } }), [
    "SOLTOS só pode diminuir desde main: novo",
    "SEM_DOCUMENTO só pode diminuir desde main: quatro",
    ".dependency-cruiser-known-violations.json só pode diminuir desde main: regra: src/d.js -> src/b.js",
  ]);
  await assert.rejects(compararComBase({ raiz, base: "origin/main", regras: menor }), /Base de comparação indisponível/);
});

test("grafo do projeto recusa ciclo, acesso fora do index, módulo não declarado e escrita indireta", (t) => {
  const config = require("../../.dependency-cruiser.cjs");
  const raiz = projeto(t, {
    "src/aplicacao/casos-de-uso/mesa/index.js": 'export * from "./um.js";',
    "src/aplicacao/casos-de-uso/mesa/um.js": 'import "./dois.js"; import "../voz/index.js"; import "./index.js";',
    "src/aplicacao/casos-de-uso/mesa/dois.js": 'import "./um.js";',
    "src/aplicacao/casos-de-uso/voz/index.js": "export const voz = 1;",
    "src/aplicacao/casos-de-uso/voz/interno.js": "export const interno = 1;",
    "src/aplicacao/casos-de-uso/acesso/index.js": 'import "../voz/interno.js";',
    "src/aplicacao/servico.js": 'import "../composicao/cli.js";',
    "src/composicao/cli.js": 'import "../integracoes/adapters/soundcraft-ui-mute.js";',
    "src/integracoes/adapters/soundcraft-ui-mute.js": "export const mute = 1;",
  });
  const executavel = join(raizProjeto, "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs");
  writeFileSync(join(raiz, "config.cjs"), `module.exports = ${JSON.stringify(config)};`);
  const saida = execFileSync(process.execPath, [executavel, "src", "--config", "config.cjs", "--output-type", "baseline"],
    { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const nomes = new Set(JSON.parse(saida).map(({ rule }) => rule.name));
  assert.deepEqual([...nomes].sort(), [
    "aplicacao-nao-alcanca-escrita", "composicao-so-para-a-entrada", "modulo-acesso", "modulo-mesa",
    "sem-ciclos", "sem-proprio-index", "so-via-index-entre-modulos",
  ]);
});

test("a regra de escrita do grafo cobre os mesmos adapters de ESCRITA_MESA", () => {
  const { forbidden } = require("../../.dependency-cruiser.cjs");
  const escrita = new RegExp(forbidden.find(({ name }) => name === "aplicacao-nao-alcanca-escrita").to.path);
  const adapters = readdirSync(join(raizProjeto, "src/integracoes/adapters"))
    .map((nome) => `integracoes/adapters/${nome}`);
  assert.deepEqual(adapters.filter((arquivo) => escrita.test(`src/${arquivo}`)).sort(), [...ESCRITA_MESA].sort());
});
