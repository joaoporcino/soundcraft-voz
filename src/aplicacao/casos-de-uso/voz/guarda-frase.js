/**
 * Guarda determinística da frase, aplicada antes de qualquer efeito.
 * Contrato: docs/especificacoes/aplicacao/piloto-voz-retorno.md#guarda-local-da-frase.
 */

const NEGACOES = new Set(["nao", "nem", "nunca", "jamais"]);
const ARTIGOS = new Set(["o", "a", "os", "as"]);
const SEPARADORES = new Set([",", ";", ".", "!", "?", "depois", "tambem", "entao", "mas"]);
const ACOES = new Set([
  "mais", "menos",
  "aumenta", "aumente", "aumentar", "sobe", "suba", "subir", "levanta", "levante", "levantar",
  "diminui", "diminua", "diminuir", "abaixa", "abaixe", "abaixar", "baixa", "baixe", "baixar",
  "reduz", "reduza", "reduzir", "muta", "mute", "mutar", "desmuta", "desmute", "desmutar",
  "silencia", "silencie", "silenciar", "tira", "tire", "tirar", "volta", "volte", "voltar",
  "desfaz", "desfaca", "desfazer", "coloca", "coloque", "colocar", "bota", "bote", "botar",
  "poe", "ponha", "ajusta", "ajuste", "ajustar", "deixa", "deixe", "deixar",
]);

/** Um trecho só com estas palavras reforça ou suaviza o pedido; não é outra ação. */
const COMPLEMENTOS = new Set(["mais", "um", "pouco", "pouquinho", "so", "por", "favor"]);

const semAcentos = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "");
/** Palavras e pontuação em minúsculas; o acento é mantido para distinguir "e" de "é". */
const separar = (texto) => texto.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+|[,;.!?]/gu) ?? [];

function trechosComAcao(palavras) {
  const trechos = [[]];
  for (const palavra of palavras) {
    if (SEPARADORES.has(palavra)) trechos.push([]);
    else trechos.at(-1).push(palavra);
  }
  return trechos.filter((trecho) => trecho.some((palavra) => ACOES.has(palavra))
    && !trecho.every((palavra) => COMPLEMENTOS.has(palavra))).length;
}

function alvosCitados(palavras, fontes) {
  const nomes = fontes
    .flatMap(({ canal, nomes: lista }) => lista.map((nome) => ({ canal, partes: separar(nome).map(semAcentos) })))
    .sort((a, b) => b.partes.length - a.partes.length);
  const restantes = [...palavras];
  const canais = new Set();
  for (const { canal, partes } of nomes) {
    for (let inicio = 0; partes.length && inicio + partes.length <= restantes.length; inicio += 1) {
      if (partes.every((parte, i) => restantes[inicio + i] === parte)) {
        canais.add(canal);
        restantes.fill(null, inicio, inicio + partes.length);
      }
    }
  }
  return canais.size;
}

/** Devolve o motivo da dúvida ou `null` quando a frase pode seguir para o efeito. */
export function avaliarGuardaFrase(texto, fontes = []) {
  const originais = separar(texto);
  const palavras = originais.map(semAcentos);
  if (palavras.some((palavra) => NEGACOES.has(palavra))) return "negacao_na_frase";

  const coordenada = originais.some((palavra, i) => i > 0 && (palavra === "e" || palavra === "ou"));
  const outroAlvo = palavras.some((palavra, i) => i > 0 && SEPARADORES.has(palavra) && ARTIGOS.has(palavras[i + 1]));
  return coordenada || outroAlvo || trechosComAcao(palavras) > 1 || alvosCitados(palavras, fontes) > 1
    ? "pedido_composto" : null;
}
