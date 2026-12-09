import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { ESLint } from "eslint";
import { EXCECOES } from "../../scripts/regras-fronteiras.js";

const eslint = new ESLint({ cwd: fileURLToPath(new URL("../../", import.meta.url)) });
const dominio = "src/dominio/mesa/fixture.js";
const caso = "src/aplicacao/casos-de-uso/mesa/fixture.js";
const integracao = "src/integracoes/fixture.js";
const regra = "arquitetura/dependencias-entre-camadas";

async function erros(filePath, fonte) {
  const [resultado] = await eslint.lintText(fonte, { filePath });
  return resultado.messages.map(({ ruleId }) => ruleId);
}

test("lint bloqueia dependências concretas do domínio e dos casos de uso", async () => {
  assert.deepEqual(await erros(dominio, 'export * from "../../aplicacao/casos-de-uso/mesa/definir-mute-contribuicao.js"'), [regra]);
  assert.deepEqual(await erros(caso, 'export { executarCli } from "../../../interfaces/cli-leitura.js"'), [regra]);
  assert.deepEqual(await erros(caso, 'export const abrir = () => import("../../../integracoes/banco-local-sqlite.js")'), [regra]);
  assert.deepEqual(await erros(caso, 'import fs from "node:fs"; export { fs }'), [regra]);
  assert.deepEqual(await erros(caso, "export const abrir = (caminho) => import(caminho)"), [regra]);
  assert.deepEqual(await erros(caso, 'export const ambiente = () => process.env'), ["no-restricted-globals"]);
  assert.deepEqual(await erros(caso, 'export const ler = (url) => globalThis.fetch(url)'), ["no-restricted-globals"]);
});

test("lint aceita métodos de domínio, casos do mesmo nível e composição externa", async () => {
  assert.deepEqual(await erros(dominio, 'export * from "../pessoas/pessoa.js"'), []);
  assert.deepEqual(await erros(caso, 'export * from "../../../dominio/mesa/envio.js"'), []);
  assert.deepEqual(await erros(caso, 'export * from "./definir-mute-contribuicao.js"'), []);
  assert.deepEqual(await erros(integracao, 'export * from "node:fs"'), []);
});

const harness = "src/harness/fixture.js";
const aplicacao = "src/aplicacao/fixture.js";
const interfaceCli = "src/interfaces/fixture.js";

test("lint aplica a direção das dependências ao harness, às integrações e à aplicação", async () => {
  assert.deepEqual(await erros(harness, 'export * from "../aplicacao/sessao-retorno.js"'), [regra]);
  assert.deepEqual(await erros(harness, 'export * from "../integracoes/adapters/jev-transporte.js"'), [regra]);
  assert.deepEqual(await erros(harness, 'export * from "rxjs"'), [regra]);
  assert.deepEqual(await erros(integracao, 'export * from "../aplicacao/sessao-retorno.js"'), [regra]);
  assert.deepEqual(await erros(integracao, 'export * from "../harness/retorno-texto.js"'), [regra]);
  assert.deepEqual(await erros(integracao, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
  assert.deepEqual(await erros(aplicacao, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
  assert.deepEqual(await erros(interfaceCli, 'export * from "../../scripts/estado.js"'), [regra]);
  assert.deepEqual(await erros(integracao, "export const abrir = (caminho) => import(caminho)"), [regra]);
});

test("lint aceita as dependências previstas fora do domínio e dos casos de uso", async () => {
  assert.deepEqual(await erros(harness, 'import { randomUUID } from "node:crypto"; export * from "./retorno-texto.js"; export * from "../dominio/mesa/envio.js"; export { randomUUID }'), []);
  assert.deepEqual(await erros(integracao, 'export * from "rxjs"; export * from "../dominio/mesa/envio.js"; export * from "./adapters/jev-transporte.js"'), []);
  assert.deepEqual(await erros(aplicacao, 'export * from "../integracoes/configuracao-piloto.js"; export * from "../harness/retorno-texto.js"'), []);
  assert.deepEqual(await erros(interfaceCli, 'export * from "../aplicacao/sessao-retorno.js"; export * from "../integracoes/banco-local-sqlite.js"'), []);
});

test("cada exceção de fronteira libera só o import nomeado e ainda ocorre no código", async () => {
  for (const { arquivo, importa, motivo } of EXCECOES) {
    assert.ok(motivo.trim(), `exceção sem motivo: ${arquivo}`);
    const fonte = await readFile(new URL(`../../src/${arquivo}`, import.meta.url), "utf8");
    assert.ok(fonte.includes(`"${importa}"`) || fonte.includes(`'${importa}'`), `exceção obsoleta: ${arquivo} já não importa ${importa}; retire-a de EXCECOES`);
    assert.deepEqual(await erros(`src/${arquivo}`, `export * from "${importa}"`), []);
    assert.deepEqual(await erros(`src/${arquivo}`, 'export * from "../../interfaces/cli-leitura.js"'), [regra]);
  }
});
