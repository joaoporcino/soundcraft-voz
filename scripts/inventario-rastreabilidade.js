import { isDeepStrictEqual } from "node:util";
import { git, listarArquivos } from "./comparar-revisoes-aderencia.js";
import { MAPA_GERADO } from "./documentacao.js";
import { ARQUIVOS_GERADOS, caminhoRelativo, validarRastreabilidade } from "./estado.js";

export const ARQUIVO_ESTADO = "docs/estado/estado.json";
const CAMPOS = ["spec", "codigo", "testes"];
const FONTES = /\.(?:[cm]?js|py)$/;
const OPERACIONAIS = /^(?:package(?:-lock)?\.json|requirements-[^/]+\.txt|eslint\.config\.js|\.gitattributes)$/;
const VISTAS = new Set([
  ...ARQUIVOS_GERADOS.map(({ arquivo }) => arquivo),
  "docs/README.md",
  MAPA_GERADO,
]);
const COBERTURA = new Set(["fonte", "script", "operacional", "referenciado"]);
const ordenarTexto = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function classificar(arquivo, referenciado) {
  if (VISTAS.has(arquivo)) return "vista";
  if (arquivo.startsWith("test/fixtures/")) return "fixture";
  if (arquivo.startsWith("test/")) return "teste";
  if (arquivo.startsWith("vendor/")) return "artefato";
  if (arquivo.startsWith("src/") && FONTES.test(arquivo)) return "fonte";
  if (arquivo.startsWith("scripts/") && FONTES.test(arquivo)) return "script";
  if ([".github/workflows/", ".githooks/", ".codex/", ".agents/", ".claude/"].some((dir) => arquivo.startsWith(dir))
    || arquivo === ".github/dependabot.yml"
    || OPERACIONAIS.test(arquivo)) return "operacional";
  return referenciado ? "referenciado" : null;
}

export function lerEntregas(json, origem) {
  let estado;
  try { estado = JSON.parse(json); } catch { throw new Error(`JSON inválido no estado ${origem}`); }
  if (!Array.isArray(estado?.entregas)) throw new Error(`Lista de entregas ausente ou inválida no estado ${origem}`);

  const ids = new Set();
  for (const entrega of estado.entregas) {
    if (typeof entrega?.id !== "string" || !/^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$/.test(entrega.id) || ids.has(entrega.id)) {
      throw new Error(`ID de entrega inválido ou duplicado no estado ${origem}`);
    }
    ids.add(entrega.id);
    for (const campo of CAMPOS) {
      const lista = entrega[campo];
      if (lista !== undefined && (!Array.isArray(lista)
        || lista.some((arquivo) => typeof arquivo !== "string" || !caminhoRelativo(arquivo)))) {
        throw new Error(`Caminhos inválidos em ${entrega.id}.${campo} no estado ${origem}`);
      }
    }
    const erros = validarRastreabilidade(entrega);
    if (erros.length) throw new Error(`Vínculos inválidos na entrega ${entrega.id} do estado ${origem}. ${erros.join(". ")}`);
  }
  return estado.entregas;
}

function montarInventario(caminhos, entregas, existe = () => true) {
  const arquivos = new Map();
  const criterios = new Map();
  const lacunas = [];
  const donos = new Map();
  const referencias = new Set();
  const comCriterios = new Set();
  for (const { id: entrega, spec = [], codigo = [], testes = [], rastreabilidade = [] } of entregas) {
    if (rastreabilidade.length) comCriterios.add(entrega);
    const criteriosPorArquivo = new Map(codigo.map((arquivo) => [arquivo, []]));
    for (const { id, secao, codigo: vinculado, testes: cenarios } of rastreabilidade) {
      referencias.add(secao.split("#")[0]);
      criterios.set(`${entrega}/${id}`, {
        secao, codigo: [...vinculado].sort(),
        testes: [...cenarios].sort((a, b) => ordenarTexto(a.arquivo, b.arquivo) || ordenarTexto(a.cenario, b.cenario)),
      });
      for (const arquivo of vinculado) criteriosPorArquivo.get(arquivo).push(id);
    }
    for (const [arquivo, ids] of criteriosPorArquivo) {
      if (!donos.has(arquivo)) donos.set(arquivo, []);
      donos.get(arquivo).push({ entrega, criterios: ids.sort() });
    }
    for (const [campo, lista] of Object.entries({ spec, codigo, testes })) {
      for (const arquivo of lista) {
        if (!caminhos.has(arquivo) || !existe(arquivo)) lacunas.push({ tipo: "referencia_orfa", arquivo, entrega, campo });
      }
    }
  }

  for (const arquivo of [...caminhos].sort()) {
    const vinculos = (donos.get(arquivo) ?? []).sort((a, b) => ordenarTexto(a.entrega, b.entrega));
    const classe = classificar(arquivo, vinculos.length || referencias.has(arquivo));
    if (!classe) continue;
    arquivos.set(arquivo, { arquivo, classe, vinculos });
    if (!COBERTURA.has(classe)) continue;
    if (!vinculos.length && classe !== "referenciado") lacunas.push({ tipo: "sem_entrega", arquivo });
    for (const { entrega, criterios: ids } of vinculos) {
      if (ids.length) continue;
      lacunas.push({ tipo: comCriterios.has(entrega) ? "sem_criterio" : "entrega_sem_criterios", arquivo, entrega });
    }
  }
  return { arquivos, criterios, lacunas };
}

function comparar(anteriores, atuais, identificar, tocados = new Set()) {
  const chaves = [...new Set([...anteriores.keys(), ...atuais.keys()])].sort();
  return chaves.flatMap((chave) => {
    const antes = anteriores.get(chave) ?? null;
    const depois = atuais.get(chave) ?? null;
    if (!tocados.has(chave) && isDeepStrictEqual(antes, depois)) return [];
    return [{ ...identificar(chave), tipo: antes === null ? "introduzido" : depois === null ? "removido" : "alterado", antes, depois }];
  });
}

export function inventariarRastreabilidade({ raiz, comparacao, entregas, alterados, existe }) {
  const caminhosBase = listarArquivos(raiz, comparacao.base);
  const entregasBase = caminhosBase.has(ARQUIVO_ESTADO)
    ? lerEntregas(git(["cat-file", "blob", `${comparacao.base}:${ARQUIVO_ESTADO}`], raiz), "da base")
    : [];
  const base = montarInventario(caminhosBase, entregasBase);
  const atual = montarInventario(listarArquivos(raiz, comparacao.testada), entregas, existe);

  return {
    arquivos: [...atual.arquivos.values()],
    lacunas: atual.lacunas,
    mudancas: {
      arquivos: comparar(base.arquivos, atual.arquivos, (arquivo) => ({ arquivo }), alterados),
      criterios: comparar(base.criterios, atual.criterios, (chave) => {
        const [entrega, id] = chave.split("/");
        return { entrega, id };
      }),
    },
  };
}
