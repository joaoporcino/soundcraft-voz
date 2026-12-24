/**
 * Palavra de aviso que inicia um comando de voz, parâmetro de cada instalação (origem-voz.md, "Palavra de aviso").
 */
export const PALAVRA_PADRAO = "mesa de som";
const MAXIMO_PALAVRAS = 5;

/** Palavras do texto, só letras e números; acento e caixa não distinguem. `fim` é a posição no texto em NFC. */
function palavrasDe(texto) {
  return [...texto.matchAll(/[\p{L}\p{N}]+/gu)].map((achado) => ({
    chave: achado[0].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
    fim: achado.index + achado[0].length,
  }));
}

/** Forma gravada: sem espaços repetidos nem nas pontas. */
export const normalizarPalavra = (texto) => texto.normalize("NFC").trim().replace(/\s+/g, " ");

export function palavraValida(texto) {
  if (typeof texto !== "string") return false;
  const quantas = palavrasDe(texto.normalize("NFC")).length;
  return quantas >= 1 && quantas <= MAXIMO_PALAVRAS;
}

/**
 * O pedido dito depois da palavra, ou `undefined`. A palavra só vale no início do trecho e sozinha não gera
 * pedido (PU-50 aberta). O pedido segue como foi transcrito, sem a pontuação que o separava da palavra.
 */
export function pedidoDepoisDaPalavra(texto, palavra) {
  if (typeof texto !== "string" || !palavraValida(palavra)) return undefined;
  const transcrito = texto.normalize("NFC");
  const esperadas = palavrasDe(palavra.normalize("NFC"));
  const ditas = palavrasDe(transcrito);
  if (ditas.length <= esperadas.length
    || !esperadas.every(({ chave }, posicao) => ditas[posicao].chave === chave)) return undefined;
  return transcrito.slice(ditas[esperadas.length - 1].fim)
    .replace(/^[\s,.;:!?…]*(?:[-–—]+\s+)?/, "").trimEnd();
}
