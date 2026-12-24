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
