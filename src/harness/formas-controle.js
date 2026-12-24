/**
 * Peças das formas de fala dos controles: verbos, alvos marcados, números e o registro das formas. Cada família
 * registra as suas nos arquivos `formas-controle-*.js` e em `valores-controle.js`.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */
export const LIGAR = "(?:liga|ligue|ligar|ativa|ative|ativar)";
export const DESLIGAR = "(?:tira|tire|tirar|retira|retire|retirar|remove|remova|remover|desliga|desligue|desligar|desativa|desative|desativar)";
export const COLOCAR = "(?:coloca|coloque|colocar|bota|bote|botar|poe|ponha|por)";
export const DEIXAR = "(?:deixa|deixe|deixar)";
export const POR = `(?:${COLOCAR}|${DEIXAR}|define|defina|definir|ajusta|ajuste|ajustar|muda|mude|mudar)`;
export const RELATIVO = "(?:sobe|suba|subir|baixa|baixe|baixar|abaixa|abaixe|abaixar|aumenta|aumente|aumentar|diminui|diminua|diminuir|reduz|reduza|reduzir)";
export const SILENCIAR = "(?:silencia|silencie|silenciar|muta|mute|mutar)";
export const LIBERAR = "(?:libera|libere|liberar|desmuta|desmute|desmutar|reativa|reative|reativar)";
export const MOVER = `(?:${POR}|joga|jogue|jogar|move|mova|mover|manda|mande|mandar|passa|passe|passar)`;
export const CENTRALIZAR = "(?:centraliza|centralize|centralizar)";
export const PASSAR = `(?:${POR}|passa|passe|passar)`;

export const PREPOSICAO = "(?:do|no|da|na|de|para o|para a|pro|pra|para|ao|em)";
export const de = (alvo) => `(?:${PREPOSICAO} )?${alvo}`;
export const ARTIGO = "(?:(?:o|a) )?";
/** Os dois alvos, ditos em qualquer ordem. */
export const par = (a, b) => `(?:${a} ${b}|${b} ${a})`;
export const EM = "(?:em|para|pra)";
export const PARA = "(?:para|pra)";
export const CANAL = de("@canal");
export const AUX = de("@aux");

export const NUMERO = "(-?\\d+(?:\\.\\d+)?|menos \\d+(?:\\.\\d+)?)";
/** Aceita também o sinal dito: "mais 3". */
export const NUMERO_COM_SINAL = "(-?\\d+(?:\\.\\d+)?|(?:menos|mais) \\d+(?:\\.\\d+)?)";
export const DECIBEIS = " (?:db|decibeis|decibel)";
export const numero = (dito) => Number(dito.replace("menos ", "-").replace("mais ", ""));
export const dentro = (valor, minimo, maximo) => (valor >= minimo && valor <= maximo ? valor : undefined);

export const formas = [];
/**
 * `ler` recebe os grupos da forma e devolve os campos, ou `null` quando o valor não serve. Forma `unica` só vale
 * como o único pedido da frase.
 */
export const forma = (controle, padrao, ler, extras = {}) => formas.push({
  controle, padrao: new RegExp(`^${padrao}$`), ler, ...extras,
});
export const fixo = (campo, valor) => () => ({ [campo]: valor });
export const lido = (campo, converter = numero) => ([dito]) => {
  const valor = converter(dito);
  return valor === undefined ? null : { [campo]: valor };
};
/** Verbo de definir aceita "em" ou "para"; de variar, só "para", que é valor absoluto. */
export function absoluto(controle, alvo, unidade, ler, valor = NUMERO) {
  forma(controle, `${POR} ${alvo} ${EM} ${valor}${unidade}`, ler);
  forma(controle, `${RELATIVO} ${alvo} ${PARA} ${valor}${unidade}`, ler);
}
/** Chave de duas posições com um verbo para cada sentido. */
export function chave(controle, campo, ligado, desligado, extras) {
  forma(controle, ligado, fixo(campo, true), extras);
  forma(controle, desligado, fixo(campo, false), extras);
}

const lado = (dito, sentido) => {
  const valor = dentro(Number(dito), 0, 100);
  return valor === undefined ? undefined : (sentido === "esquerda" && valor ? -valor : valor);
};
/** Pan: centro, tudo para um lado ou uma quantidade para um lado. */
export function formasDePan(controle, alvo) {
  forma(controle, `${MOVER} ${alvo} (?:no|para o|pro|ao|em) (?:centro|meio)`, fixo("posicao", 0));
  forma(controle, `${CENTRALIZAR} ${alvo}`, fixo("posicao", 0));
  forma(controle, `${MOVER} ${alvo} (?:tudo|todo|totalmente) (?:(?:para|pra) )?(?:a )?(esquerda|direita)`,
    ([sentido]) => ({ posicao: lado(100, sentido) }));
  forma(controle, `${MOVER} ${alvo} (?:${EM} )?(\\d+(?:\\.\\d+)?)(?: por cento)? (?:para a|para|pra|a|na) (esquerda|direita)`,
    ([dito, sentido]) => (lado(dito, sentido) === undefined ? null : { posicao: lado(dito, sentido) }));
}
