import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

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
