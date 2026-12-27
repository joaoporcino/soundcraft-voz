/**
 * Candidatos locais de um pedido de cadastro. Só entra o cadastro citado na frase, com um ID opaco por
 * pedido e um rótulo formado pelas palavras ditas: nem o ID local nem palavra não citada podem sair.
 * A autorização e a consulta dos cadastros são do chamador.
 */
import { gerarCandidatosTrechoPaginados } from "./candidatos-trecho.js";

const PALAVRA = /[\p{L}\p{N}](?:\S*[\p{L}\p{M}\p{N}])?/gu;
/** Palavras de ligação não bastam para citar um cadastro. */
const LIGACOES = new Set(["a", "as", "o", "os", "e", "de", "da", "do", "das", "dos"]);

const texto = (valor) => typeof valor === "string" && valor.trim() !== "";
const normalizar = (valor) => valor.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palavras = (valor) => valor.match(PALAVRA) ?? [];
const parametrosDe = (catalogo) => catalogo.flatMap(({ parametros }) => parametros);

function citar(rotulo, ditas) {
  const citadas = palavras(rotulo).map(normalizar).filter((palavra) => ditas.has(palavra));
  return {
    rotulo: citadas.map((palavra) => ditas.get(palavra)).join(" "),
    significativas: new Set(citadas.filter((palavra) => !LIGACOES.has(palavra))),
  };
}

/** Outro candidato que casa com todas as palavras ditas deste torna a escolha indistinguível. */
function ambiguo(item, itens) {
  return itens.some((outro) => outro !== item && [...item.significativas].every((p) => outro.significativas.has(p)));
}

/**
 * `cadastros` associa o tipo da referência a `{ id, rotulo, escopo? }`, já filtrados pela autorização.
 * O `mapa` e as `opcoes` ficam locais; somente `projecao` pode sair.
 */
export function montarContextoCadastro({ pedido, catalogo, cadastros = {}, revisoes } = {}) {
  if (!texto(pedido) || !Array.isArray(catalogo)) return { valido: false, erro: "entrada_invalida" };
  const parametros = parametrosDe(catalogo);
  const projecao = { pedido, plano: [] };

  if (parametros.some(({ restricoes }) => restricoes.origem === "trecho")) {
    const gerados = gerarCandidatosTrechoPaginados(pedido);
    if (!gerados.valido) return { valido: false, erro: gerados.erro };
    projecao.trechos = gerados.trechos;
  }

  const ditas = new Map();
  for (const palavra of palavras(pedido)) {
    if (!ditas.has(normalizar(palavra))) ditas.set(normalizar(palavra), palavra);
  }
  const opcoes = new Map();
  const referencias = {};
  projecao.candidatos = {};
  const tipos = new Set(parametros.filter(({ tipo }) => tipo === "referencia").map(({ restricoes }) => restricoes.tipo));
  for (const tipo of tipos) {
    const lista = Object.hasOwn(cadastros, tipo) ? cadastros[tipo] : [];
    if (!Array.isArray(lista) || !lista.every((item) => texto(item?.id) && texto(item?.rotulo))) {
      return { valido: false, erro: "entrada_invalida" };
    }
    const citados = lista.map(({ id, rotulo, escopo = null }) => ({ id, escopo, ...citar(rotulo, ditas) }))
      .filter(({ significativas }) => significativas.size);
    projecao.candidatos[tipo] = citados.map((item) => {
      const opaco = `r${opcoes.size + 1}`;
      opcoes.set(opaco, { tipo, ambiguo: ambiguo(item, citados) });
      referencias[opaco] = { tipo, id: item.id, escopo: item.escopo };
      return { id: opaco, rotulo: item.rotulo };
    });
  }
  return { valido: true, projecao, catalogo, opcoes, mapa: { referencias }, revisoes };
}

/**
 * Troca os IDs opacos do plano do laço pelas referências locais, na forma que o preflight recebe.
 * Referência a item de ação anterior segue como veio; chave desconhecida também, e o preflight a recusa.
 */
export function traduzirReferenciasCadastro(acoes, { catalogo, mapa, projecao }) {
  return acoes.map(({ posicao, operacao_id, parametros }) => {
    const declarados = catalogo.find(({ id }) => id === operacao_id)?.parametros ?? [];
    const ehOpaco = (nome, valor) => declarados.some((p) => p.nome === nome && p.tipo === "referencia")
      && typeof valor === "string" && Object.hasOwn(mapa.referencias, valor);
    return {
      posicao,
      operacao_id,
      parametros: Object.fromEntries(Object.entries(parametros)
        .map(([nome, valor]) => [nome, ehOpaco(nome, valor) ? { ...mapa.referencias[valor] } : valor])),
      trecho: projecao.pedido,
    };
  });
}
