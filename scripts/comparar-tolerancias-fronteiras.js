import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lerArvoreJS } from "./analisar-fronteiras.js";
import { git } from "./comparar-revisoes-aderencia.js";

const ARQUIVO = "scripts/regras-fronteiras.js";
const LISTAS = ["NAO_CLASSIFICADOS", "EXCECOES"];
const CAMPOS_EXCECAO = ["arquivo", "importa", "motivo"];

function blobNaRevisao(raiz, revisao) {
  if (revisao === null || !git(["ls-tree", "--name-only", "-z", revisao, "--", ARQUIVO], raiz)) return null;
  return git(["cat-file", "blob", `${revisao}:${ARQUIVO}`], raiz);
}

function fonteLocal(raiz) {
  try { return readFileSync(join(raiz, ARQUIVO), "utf8"); } catch (erro) {
    if (erro.code === "ENOENT") return null;
    throw erro;
  }
}

function literalTexto(no) {
  return no?.type === "Literal" && typeof no.value === "string" && no.value.trim() ? no.value : null;
}

function lerExcecao(no) {
  if (no?.type !== "ObjectExpression") return null;
  const dados = new Map();
  for (const propriedade of no.properties) {
    if (propriedade.type !== "Property" || propriedade.kind !== "init" || propriedade.computed
      || propriedade.method || propriedade.shorthand) return null;
    const chave = propriedade.key.type === "Identifier" ? propriedade.key.name : literalTexto(propriedade.key);
    const valor = literalTexto(propriedade.value);
    if (!CAMPOS_EXCECAO.includes(chave) || !valor || dados.has(chave)) return null;
    dados.set(chave, valor);
  }
  if (dados.size !== CAMPOS_EXCECAO.length) return null;
  return { arquivo: dados.get("arquivo"), importa: dados.get("importa") };
}

function lerListas(fonte, origem) {
  const ast = lerArvoreJS(fonte, `${ARQUIVO} (${origem})`);
  const exportadas = ast.body.filter(({ type, declaration }) => type === "ExportNamedDeclaration"
    && declaration?.type === "VariableDeclaration" && declaration.kind === "const")
    .flatMap(({ declaration }) => declaration.declarations);
  const invalida = (nome) => new Error(`${ARQUIVO} (${origem}): lista literal inválida: ${nome}`);
  const mapas = LISTAS.map((nome) => {
    const declaracoes = exportadas.filter(({ id }) => id.type === "Identifier" && id.name === nome);
    if (declaracoes.length !== 1 || declaracoes[0].init?.type !== "ArrayExpression") throw invalida(nome);
    const entradas = new Map();
    for (const no of declaracoes[0].init.elements) {
      const entrada = nome === "NAO_CLASSIFICADOS" ? literalTexto(no) : lerExcecao(no);
      if (!entrada) throw invalida(nome);
      const chave = typeof entrada === "string" ? entrada : JSON.stringify([entrada.arquivo, entrada.importa]);
      if (entradas.has(chave)) throw invalida(nome);
      entradas.set(chave, entrada);
    }
    return entradas;
  });
  return { nao_classificados: mapas[0], excecoes: mapas[1] };
}

function diferenca(origem, destino) {
  const entradas = (campo) => [...destino[campo].keys()].sort()
    .filter((chave) => !origem[campo].has(chave)).map((chave) => destino[campo].get(chave));
  return { nao_classificados: entradas("nao_classificados"), excecoes: entradas("excecoes") };
}

export function compararToleranciasFronteiras(raiz, { base, testada }) {
  const original = blobNaRevisao(raiz, base);
  const candidata = testada ? blobNaRevisao(raiz, testada) : fonteLocal(raiz);
  if (original !== null && candidata === null) throw new Error(`${ARQUIVO} ausente na revisão candidata`);
  const depois = candidata === null ? null : lerListas(candidata, "candidata");
  if (original === null) {
    return {
      estado: "sem_base",
      introduzidas: { nao_classificados: [], excecoes: [] },
      removidas: { nao_classificados: [], excecoes: [] },
    };
  }
  const antes = lerListas(original, "base");
  return { estado: "comparado", introduzidas: diferenca(antes, depois), removidas: diferenca(depois, antes) };
}
