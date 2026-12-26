import { cruise } from "dependency-cruiser";
import { isDeepStrictEqual } from "node:util";
import { ARQUIVO_ESTADO } from "./inventario-rastreabilidade.js";

const CRITICOS = [
  "HARNESS-FILA/FILA-REVALIDA-ACL-E-REVISAO",
  "VOZ-LOOP-HARNESS/E4-PORTA-PELA-ACL",
  "VOZ-LOOP-HARNESS/E5-VOZ-PELO-LACO",
  "VOZ-LOOP-HARNESS/LACO-CONTROLES",
  "VOZ-LOOP-HARNESS/VOZ-CANDIDATOS-DO-CADASTRO",
  "VOZ-PALAVRA-DE-AVISO/PALAVRA-CONTINUACAO",
  "SOUNDCRAFT-PORTA-OPERACOES/QUEDA-SEM-REENVIO-NAS-DUAS-PORTAS",
];

// Portas injetadas e chamadas por subprocesso escapam ao grafo de imports.
const RISCO = /^src\/(?:composicao\/|harness\/|integracoes\/|aplicacao\/operacoes\/|.*(?:voz|acesso|acl|mesa|executor|concessao|perfil))/;
const JS = /^(?:src|test)\/.*\.[cm]?js$/;
const INSTRUCAO_LOCAL = /^(?:CLAUDE\.md|\.claude\/skills\/[^/]+\/SKILL\.md)$/;

function perdeuVinculo({ antes, depois }) {
  if (!antes) return false;
  return !depois || antes.secao !== depois.secao
    || antes.codigo.some((arquivo) => !depois.codigo.includes(arquivo))
    || antes.testes.some((teste) => !depois.testes.some((atual) => isDeepStrictEqual(teste, atual)));
}

async function consumidores(raiz, arquivos) {
  const { output } = await cruise(["src", "test"], {
    baseDir: raiz, doNotFollow: { path: "node_modules" }, outputType: "json",
  });
  const { modules } = JSON.parse(output);
  const fontes = new Set(modules.map(({ source }) => source));
  if ([...arquivos].some((arquivo) => JS.test(arquivo) && !fontes.has(arquivo))) return false;
  const inverso = new Map();
  for (const { source, dependencies } of modules) {
    for (const { resolved, module, couldNotResolve } of dependencies) {
      if (couldNotResolve && module.startsWith(".")) return false;
      if (!inverso.has(resolved)) inverso.set(resolved, []);
      inverso.get(resolved).push(source);
    }
  }
  // A iteração do Set visita os consumidores acrescentados, inclusive os transitivos.
  for (const arquivo of arquivos) {
    for (const consumidor of inverso.get(arquivo) ?? []) arquivos.add(consumidor);
  }
  return true;
}

export async function selecionarImpacto(raiz, entregas, alterados, inventario) {
  const criterios = new Map(entregas.flatMap(({ id, rastreabilidade = [] }) =>
    rastreabilidade.map((criterio) => [id + "/" + criterio.id, criterio])));
  const todos = (motivo) => ({ selecionados: new Set(criterios.keys()), motivo });
  const { arquivos, criterios: mudancas } = inventario.mudancas;
  if (arquivos.some(({ tipo }) => tipo === "removido") || mudancas.some(perdeuVinculo)) {
    return todos("remoção");
  }
  const vistas = new Set(inventario.arquivos.filter(({ classe }) => classe === "vista").map(({ arquivo }) => arquivo));
  const vinculados = new Set(entregas.flatMap(({ spec = [], codigo = [], testes = [] }) => [...spec, ...codigo, ...testes]));
  const diretos = [...alterados].filter((arquivo) => arquivo !== ARQUIVO_ESTADO && !vistas.has(arquivo)
    && (!INSTRUCAO_LOCAL.test(arquivo) || vinculados.has(arquivo)));
  if (diretos.some((arquivo) => (!JS.test(arquivo) && !arquivo.startsWith("docs/"))
    || arquivo.startsWith("test/fixtures/"))) return todos("infraestrutura ou arquivo desconhecido");

  const afetados = new Set(diretos);
  if (diretos.some((arquivo) => arquivo.startsWith("src/"))) {
    try {
      if (!await consumidores(raiz, afetados)) return todos("grafo incompleto");
    } catch {
      return todos("grafo indisponível");
    }
  }
  const selecionados = new Set(mudancas.map(({ entrega, id }) => entrega + "/" + id));
  const cobertos = new Set();
  for (const [chave, { secao, codigo, testes }] of criterios) {
    const caminhos = [secao.split("#")[0], ...codigo, ...testes.map(({ arquivo }) => arquivo)];
    for (const arquivo of caminhos) {
      if (!afetados.has(arquivo)) continue;
      cobertos.add(arquivo);
      selecionados.add(chave);
    }
  }
  if (diretos.some((arquivo) => !cobertos.has(arquivo))) return todos("arquivo sem cobertura");
  if ([...afetados].some((arquivo) => RISCO.test(arquivo))) {
    if (CRITICOS.some((chave) => !criterios.has(chave))) return todos("prova crítica ausente");
    for (const chave of CRITICOS) selecionados.add(chave);
  }
  return { selecionados };
}
