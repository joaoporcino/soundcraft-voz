/**
 * Pedidos que levam um nome dito pela pessoa. O nome é o trecho literal da transcrição, separado do comando por
 * uma forma que começa com o verbo, e só vale como o único pedido da frase.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */

/** Sem acento e sem caixa, ponto a ponto: o índice de cada caractere é o mesmo do original. */
function comparavelPorPonto(pontos) {
  return pontos.map((ponto) => {
    const base = ponto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    return base.length === ponto.length ? base : ponto;
  }).join("");
}

const INICIO = "^\\s*(?:(?:por favor|agora|entao)\\b[, ]*)?";
const FIM = /(?:\s*[.!]+|,?\s+por favor\b[.!]*)+\s*$/;
const POR_NOME = "(?:muda|mude|mudar|troca|troque|trocar|define|defina|definir|coloca|coloque|colocar|bota|bote|botar|poe|ponha|altera|altere|alterar)";

/** `alvo` é o trecho do canal; o resto da frase é o nome. */
const COMANDOS = [
  { controle: "nome_canal", campo: "nome",
    padrao: new RegExp(`${INICIO}${POR_NOME} o nome (?:do|da|no|na) (?<alvo>.+?) (?:para|pra|como) `, "d") },
  { controle: "nome_canal", campo: "nome",
    padrao: new RegExp(`${INICIO}(?:renomeia|renomeie|renomear) (?:o |a )?(?<alvo>.+?) (?:para|pra|como) `, "d") },
];

/**
 * Reconhece o comando no começo da frase e devolve `{ controle, campo, alvo, resto }`, com `resto` no texto
 * original, ou `null`.
 */
export function comandoComNome(pedido) {
  const pontos = [...String(pedido).normalize("NFC")];
  const comparavel = comparavelPorPonto(pontos);
  for (const { controle, campo, padrao } of COMANDOS) {
    const casou = padrao.exec(comparavel);
    if (!casou) continue;
    // Os índices são em unidades UTF-16 e o texto comparável preserva o tamanho de cada ponto.
    const resto = pontos.join("").slice(casou[0].length).replace(FIM, "").trim();
    return { controle, campo, alvo: casou.groups.alvo, comando: comparavel.slice(0, casou[0].length), resto };
  }
  return null;
}

// Pontuação ou um segundo verbo no nome indicam mais de um pedido; o delimitador da mesa nunca entra.
const SEPARADOR = /[.,;:!?|^\n\r]|(?:^|\s)(?:e|depois) (?:liga|ligue|desliga|desligue|muta|mute|coloca|coloque|aumenta|abaixa|tira|toca|carrega|grava|pausa|para|abre|fecha|deixa|poe|bota)\b/i;

/** O nome novo de um canal, literal, ou `null` quando ele não se separa do resto da frase. */
export function nomeLiteral(resto) {
  return resto && !SEPARADOR.test(resto.normalize("NFD").replace(/\p{M}/gu, "")) ? resto : null;
}
