/**
 * Formas de fala do player, dos gravadores, do soundcheck e da seleção de canais do multipista.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */
import {
  ARTIGO, chave, COLOCAR, DESLIGAR, fixo, forma, LIGAR, POR,
} from "./formas-controle.js";

const TOCAR = "(?:toca|toque|tocar|da play (?:no|em)|de play (?:no|em))";
const PAUSAR = "(?:pausa|pause|pausar)";
const PARAR = "(?:para|pare|parar)";
/** Player e sessão do multipista têm os mesmos três verbos; o alvo precisa ser dito. */
for (const [controle, alvo] of [["player", `${ARTIGO}player`], ["multipista", `${ARTIGO}multipista`]]) {
  for (const [verbo, estado] of [[TOCAR, "tocando"], [PAUSAR, "pausado"], [PARAR, "parado"]]) {
    forma(controle, `${verbo} ${alvo}`, fixo("estado", estado));
  }
}

// Troca a fonte dos canais e não há desfazer: é o único pedido da frase.
chave("soundcheck", "ligado", `${LIGAR} ${ARTIGO}soundcheck`, `${DESLIGAR} ${ARTIGO}soundcheck`, { unica: true });

const INICIAR = "(?:inicia|inicie|iniciar|comeca|comece|comecar|liga|ligue|ligar)";
const ENCERRAR = "(?:para|pare|parar|encerra|encerre|encerrar|desliga|desligue|desligar)";
/** O gravador é sempre dito: "a gravação" sozinha não diz qual dos dois. */
for (const [controle, gravador] of [["gravacao_estereo", "(?:2 pistas|estereo)"], ["gravacao_multipista", "multipista"]]) {
  const gravacao = `${ARTIGO}gravacao (?:(?:em|de|do) )?${gravador}`;
  chave(controle, "gravando", `${INICIAR} ${gravacao}`, `${ENCERRAR} ${gravacao}`);
  forma(controle, `(?:grava|gravar|(?:comeca|comece) a gravar) em ${gravador}`, fixo("gravando", true));
  forma(controle, `(?:para|pare|parar) de gravar em ${gravador}`, fixo("gravando", false));
}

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
