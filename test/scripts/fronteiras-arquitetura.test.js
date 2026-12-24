import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, mkdtemp, readdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import { ESLint } from "eslint";
import { ESCRITA_MESA, EXCECOES, listarDependenciasProcessoAusentes, NAO_CLASSIFICADOS, PROCESSOS_EXTERNOS } from "../../scripts/regras-fronteiras.js";
import { analisarFonteJS, lerArvoreJS } from "../../scripts/analisar-fronteiras.js";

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
const composicao = "src/composicao/fixture-montagem.js";
const interfaceCli = "src/interfaces/fixture.js";

test("lint aplica a direção das dependências ao harness, às integrações e à aplicação", async () => {
  assert.deepEqual(await erros(harness, 'export * from "../aplicacao/casos-de-uso/mesa/sessao-retorno.js"'), [regra]);
  assert.deepEqual(await erros(harness, 'export * from "../integracoes/adapters/jev-transporte.js"'), [regra]);
  assert.deepEqual(await erros(harness, 'export * from "rxjs"'), [regra]);
  assert.deepEqual(await erros(integracao, 'export * from "../aplicacao/casos-de-uso/mesa/sessao-retorno.js"'), [regra]);
  assert.deepEqual(await erros(integracao, 'export * from "../harness/retorno-texto.js"'), [regra]);
  assert.deepEqual(await erros(integracao, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
  assert.deepEqual(await erros(aplicacao, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
  assert.deepEqual(await erros(interfaceCli, 'export * from "../../scripts/estado.js"'), [regra]);
  assert.deepEqual(await erros(integracao, "export const abrir = (caminho) => import(caminho)"), [regra]);
});

test("lint aceita as dependências previstas fora do domínio e dos casos de uso", async () => {
  assert.deepEqual(await erros(harness, 'import { randomUUID } from "node:crypto"; export * from "./retorno-texto.js"; export * from "../dominio/mesa/envio.js"; export { randomUUID }'), []);
  assert.deepEqual(await erros(integracao, 'export * from "rxjs"; export * from "../dominio/mesa/envio.js"; export * from "./adapters/jev-transporte.js"'), []);
  assert.deepEqual(await erros(aplicacao, 'import { randomUUID } from "node:crypto"; export * from "../harness/retorno-texto.js"; export * from "./casos-de-uso/mesa/definir-mute-contribuicao.js"; export { randomUUID }'), []);
  assert.deepEqual(await erros(composicao, 'export * from "../integracoes/configuracao-piloto.js"; export * from "rxjs"'), []);
  assert.deepEqual(await erros(interfaceCli, 'export * from "../aplicacao/casos-de-uso/mesa/sessao-retorno.js"'), []);
});

test("lint trata src/composicao como composição que só a interface importa", async () => {
  const montagem = "src/composicao/fixture.js";
  const importaComposicao = 'export * from "../composicao/configuracao-piloto.js"';
  assert.deepEqual(await erros(montagem, 'export * from "../dominio/mesa/envio.js"; export * from "../aplicacao/operacoes/retorno-texto-acl.js"; export * from "../harness/retorno-texto.js"; export * from "../integracoes/adapters/soundcraft-ui-mute.js"; export * from "rxjs"'), []);
  assert.deepEqual(await erros(montagem, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
  assert.deepEqual(await erros(interfaceCli, importaComposicao), []);
  for (const origem of [aplicacao, "src/aplicacao/composicao-fixture.js", integracao, harness, "src/fixture.js"]) {
    const fonte = origem === "src/fixture.js" ? 'export * from "./composicao/configuracao-piloto.js"' : importaComposicao;
    assert.deepEqual(await erros(origem, fonte), [regra], origem);
  }
});

test("lint impede a interface de escolher adapter ou armazenamento", async () => {
  assert.deepEqual(await erros(interfaceCli, 'export * from "../integracoes/banco-local-json.js"'), [regra]);
  assert.deepEqual(await erros(interfaceCli, 'export const abrir = () => import("../integracoes/repositorio-instalacao-json.js")'), [regra]);
  for (const fonte of [
    "export const banco = () => process.env.SOUNDCRAFT_BANCO",
    'export const registro = (ambiente) => ambiente["SOUNDCRAFT_REGISTRO"]',
    "export const sessao = ({ SOUNDCRAFT_SESSAO_RETORNO }) => SOUNDCRAFT_SESSAO_RETORNO",
  ]) {
    assert.deepEqual(await erros(interfaceCli, fonte), ["no-restricted-syntax"], fonte);
    assert.deepEqual(await erros(composicao, fonte), [], fonte);
  }
  assert.deepEqual(await erros(interfaceCli, "export const operador = () => process.env.SOUNDCRAFT_OPERADOR"), []);
});

test("cada exceção de fronteira libera só o import nomeado e ainda ocorre no código", async () => {
  for (const { arquivo, importa, motivo } of EXCECOES) {
    assert.ok(motivo.trim(), `exceção sem motivo: ${arquivo}`);
    const fonte = await readFile(new URL(`../../src/${arquivo}`, import.meta.url), "utf8");
    assert.ok(analisarFonteJS(fonte, { arquivo }).referencias.includes(importa),
      `exceção obsoleta: ${arquivo} já não importa ${importa}; retire-a de EXCECOES`);
    assert.deepEqual(await erros(`src/${arquivo}`, `export * from "${importa}"`), []);
    assert.deepEqual(await erros(`src/${arquivo}`, 'export * from "../../interfaces/cli-leitura.js"'), [regra]);
  }
});

test("aplicação fora da composição e da lista de não classificados não importa integrações nem pacotes", async () => {
  assert.deepEqual(await erros(aplicacao, 'export * from "../integracoes/configuracao-piloto.js"'), [regra]);
  assert.deepEqual(await erros(aplicacao, 'export * from "../integracoes/adapters/jev-transporte.js"'), [regra]);
  assert.deepEqual(await erros(aplicacao, 'export * from "rxjs"'), [regra]);
  assert.deepEqual(await erros(composicao, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
});

test("cada módulo não classificado ainda existe e ainda importa integrações", async () => {
  for (const arquivo of NAO_CLASSIFICADOS) {
    assert.ok(arquivo.startsWith("aplicacao/") && !arquivo.startsWith("aplicacao/composicao-"), `fora da aplicação ou já composição: ${arquivo}`);
    const fonte = await readFile(new URL(`../../src/${arquivo}`, import.meta.url), "utf8");
    assert.ok(analisarFonteJS(fonte, { arquivo }).referencias.some((ref) => /^(?:\.\.\/)+integracoes\//.test(ref)),
      `${arquivo} já não importa integrações; retire-o de NAO_CLASSIFICADOS`);
    assert.deepEqual(await erros(`src/${arquivo}`, 'export * from "../integracoes/configuracao-piloto.js"'), []);
    assert.deepEqual(await erros(`src/${arquivo}`, 'export * from "../interfaces/cli-leitura.js"'), [regra]);
  }
});

test("adapter de escrita na mesa só é importado por outro adapter de escrita ou pela composição", async () => {
  const mute = "../integracoes/adapters/soundcraft-ui-mute.js";
  assert.deepEqual(await erros(composicao, `export * from "${mute}"`), []);
  assert.deepEqual(await erros("src/integracoes/adapters/soundcraft-ui-controle-retorno.js", 'export * from "./soundcraft-ui-fader-envio.js"'), []);
  assert.deepEqual(await erros(interfaceCli, `export * from "${mute}"`), [regra]);
  assert.deepEqual(await erros(interfaceCli, `export { enviarMuteCanalSoundcraft as outroNome } from "${mute}"`), [regra]);
  assert.deepEqual(await erros(aplicacao, `export * from "${mute}"`), [regra]);
  assert.deepEqual(await erros("src/aplicacao/casos-de-uso/mesa/fixture.js", 'export * from "../../../integracoes/adapters/soundcraft-ui-mute.js"'), [regra]);
  assert.deepEqual(await erros("src/integracoes/adapters/soundcraft-ui-topologia.js", 'export * from "./soundcraft-ui-mute.js"'), [regra]);
});

test("análise reconhece setters diretos, chaves literais e aliases locais de escrita", () => {
  const fonte = [
    "mesa.setMute(true);",
    'mesa["setFaderLevel"](0.2);',
    'const chave = "setSolo";',
    "mesa[chave](true);",
    "const setter = mesa.setGain.bind(mesa);",
    "function outro(setter) { setter(); }",
    "setter(0.1);",
    "const { setPan: ajustar } = mesa;",
    "ajustar.call(mesa, 0.3);",
  ].join("\n");
  const efeitos = analisarFonteJS(fonte);
  assert.deepEqual(efeitos.escritas, [
    { linha: 1, motivo: "setMute" }, { linha: 2, motivo: "setFaderLevel" }, { linha: 4, motivo: "setSolo" },
    { linha: 7, motivo: "setGain" }, { linha: 9, motivo: "setPan" },
  ]);
  assert.deepEqual(efeitos.dinamicos, []);
});

test("análise distingue localizador de escrita, quadro de protocolo e comentários", () => {
  const fonte = [
    "function localizarMetodo(mesa, chave) { return { valor: mesa[chave] }; }",
    'const obterSetter = (envio) => localizarMetodo(envio, "setPost");',
    "const quadro = `3:::SETD^i.${canal}^${valor}`;",
    'const quadroLiteral = "3:::SETS^i.0.src^S00";',
    "// mesa.setMute(true); socket.send(\"3:::SETS^i.0.src^S00\");",
    "const regex = /^3:::(?:SETD|SETS)\\^/;",
    "typeof mesa.setMute;",
    'function outro(localizarMetodo) { localizarMetodo(mesa, "setPostProc"); }',
  ].join("\n");
  assert.deepEqual(analisarFonteJS(fonte, { contextoSoundcraft: true }).escritas, [
    { linha: 2, motivo: "setPost" }, { linha: 3, motivo: "3:::SETD" }, { linha: 4, motivo: "3:::SETS" },
  ]);
});

test("análise diagnostica acesso dinâmico em contexto Soundcraft e preserva reexportações", () => {
  const chamadas = [
    "function localizarMetodo(mesa, chave) { return { valor: mesa[chave] }; }",
    "const setter = mesa[chave];",
    "setter.call(mesa, true);",
    "localizarMetodo(mesa, parametro);",
  ];
  assert.deepEqual(analisarFonteJS(chamadas.join("\n")).dinamicos, []);

  const fonte = [
    'export * from "./soundcraft-ui-mute.js";',
    'export { criar as outroNome } from "./porta.js";',
    '// import { x } from "./comentario.js";',
    ...chamadas,
  ].join("\n");
  const efeitos = analisarFonteJS(fonte);
  assert.deepEqual(efeitos.referencias, ["./soundcraft-ui-mute.js", "./porta.js"]);
  assert.deepEqual(efeitos.escritas, []);
  assert.deepEqual(efeitos.dinamicos, [
    { linha: 6, motivo: "chave_dinamica" }, { linha: 7, motivo: "localizador_dinamico" },
  ]);
});

test("análise de JavaScript recusa sintaxe inválida sem executar fonte", () => {
  assert.equal(lerArvoreJS('throw new Error("não executar")', "base.js").type, "Program");
  assert.throws(() => lerArvoreJS("export const lista = [", "base.js"), /base\.js: JavaScript inválido/);
});

test("a lista de adapters de escrita corresponde às chamadas de escrita em src", async () => {
  const raiz = new URL("../../src/", import.meta.url);
  const comEscrita = [];
  for (const entrada of await readdir(raiz, { recursive: true, withFileTypes: true })) {
    if (!entrada.isFile() || !entrada.name.endsWith(".js")) continue;
    const caminho = `${entrada.parentPath ?? entrada.path}/${entrada.name}`.replaceAll("\\", "/");
    const relativo = caminho.slice(caminho.lastIndexOf("/src/") + 5);
    if (analisarFonteJS(await readFile(caminho, "utf8"), { arquivo: relativo }).escritas.length) comEscrita.push(relativo);
  }
  assert.deepEqual(comEscrita.sort(), [...ESCRITA_MESA].sort());
});

test("inventário do processo USB exige o adapter e o script Python como arquivos", async (t) => {
  assert.deepEqual(listarDependenciasProcessoAusentes(fileURLToPath(new URL("../../", import.meta.url))), []);

  const raiz = await mkdtemp(join(tmpdir(), "soundcraft-fronteiras-"));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const adapter = "src/integracoes/adapters/captura-usb-trecho.js";
  const script = "scripts/diagnostico-usb.py";
  const usb = PROCESSOS_EXTERNOS.filter((processo) => processo.script === script);
  await mkdir(dirname(join(raiz, adapter)), { recursive: true });
  await writeFile(join(raiz, adapter), "");
  assert.deepEqual(listarDependenciasProcessoAusentes(raiz, usb), [script]);

  await mkdir(join(raiz, script), { recursive: true });
  assert.deepEqual(listarDependenciasProcessoAusentes(raiz, usb), [script]);

  await rmdir(join(raiz, script));
  await writeFile(join(raiz, script), "");
  assert.deepEqual(listarDependenciasProcessoAusentes(raiz, usb), []);
});
