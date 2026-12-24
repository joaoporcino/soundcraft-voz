/**
 * Formas de fala das opções do player e da seleção de canais do multipista.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */
import {
  ARTIGO, chave, COLOCAR, DESLIGAR, forma, LIGAR, POR,
} from "./formas-controle.js";

const ALEATORIO = `${ARTIGO}(?:(?:(?:ordem|modo|reproducao) )?aleatori[ao]|shuffle)(?: do player)?`;
chave("aleatorio_player", "ligado", `${LIGAR} ${ALEATORIO}`, `${DESLIGAR} ${ALEATORIO}`);
forma("aleatorio_player", `${COLOCAR} ${ARTIGO}player (?:em|no) (?:(?:ordem|modo) )?aleatori[ao]`,
  () => ({ ligado: true }));

const modo = ([dito]) => ({ modo: dito });
forma("modo_player", `${POR} ${ARTIGO}player (?:em|no|para o|pro) (?:modo )?(manual|automatico)`, modo);
forma("modo_player", `${POR} ${ARTIGO}modo do player (?:em|para|pra) (manual|automatico)`, modo);

const MULTIPISTA = "(?:(?:gravacao|selecao) )?multipista";
chave("selecao_multipista", "selecionado",
  `(?:inclui|inclua|incluir|seleciona|selecione|selecionar|marca|marque|marcar|${COLOCAR}) ${ARTIGO}@canal (?:na|no|para a|para o|pro|pra) ${MULTIPISTA}`,
  `(?:tira|tire|tirar|retira|retire|retirar|remove|remova|desmarca|desmarque|desmarcar) ${ARTIGO}@canal (?:da|do) ${MULTIPISTA}`);
