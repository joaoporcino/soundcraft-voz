/**
 * Formas de fala de automix, dim, EQ gráfico, matriz e DigiTech.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */
import { FREQUENCIAS_EQ_GRAFICO } from "../dominio/mesa/controle-mesa-saidas.js";
import {
  absoluto, ARTIGO, CANAL, chave, COLOCAR, DECIBEIS, DEIXAR, DESLIGAR, EM, fixo, forma, formasDePan, LIBERAR, LIGAR,
  lido, numero, NUMERO, NUMERO_COM_SINAL, PARA, PASSAR, POR, PREPOSICAO, RELATIVO, SILENCIAR,
} from "./formas-controle.js";

// Automix do canal. O grupo dito é a letra; sair do automix é o grupo "nenhum".
const GRUPO_DO_AUTOMIX = "(?:grupo (?:(?:de|do) )?automix (a|b)|grupo (a|b) (?:de|do) automix|automix(?: grupo)? (a|b))";
forma("automix_canal", `${POR} ${ARTIGO}@canal (?:no|na|para o|pro|em) ${GRUPO_DO_AUTOMIX}`,
  ([grupo]) => ({ "grupo-automix": grupo }));
forma("automix_canal", `${DESLIGAR} ${ARTIGO}@canal do automix`, fixo("grupo-automix", "nenhum"));
absoluto("automix_canal", `${ARTIGO}peso (?:(?:do|no) automix ${CANAL}|${CANAL} (?:no|do) automix)`, DECIBEIS,
  lido("peso-db"), NUMERO_COM_SINAL);

// Automix da mesa: liga e desliga cada grupo e ajusta o tempo de resposta.
const GRUPO_DA_MESA = `(?:${ARTIGO}automix (?:do )?(?:grupo )?(a|b)|${ARTIGO}grupo (a|b) do automix)`;
for (const [verbo, valor] of [[LIGAR, true], [DESLIGAR, false]]) {
  forma("automix_mesa", `${verbo} ${GRUPO_DA_MESA}`, ([grupo]) => ({ [`grupo-${grupo}-ligado`]: valor }));
}
absoluto("automix_mesa", `${ARTIGO}tempo(?: de resposta)? do automix`, " (?:ms|milissegundos|milissegundo)",
  lido("tempo-resposta-ms"));

const DIM = `${ARTIGO}dim(?: (?:da|na|do|no) @principal)?`;
chave("dim", "ligado", `${LIGAR} ${DIM}`, `${DESLIGAR} ${DIM}`);
chave("dim", "ligado", `${DEIXAR} ${DIM} (?:ligado|ativado)`, `${DEIXAR} ${DIM} (?:desligado|desativado)`);

// EQ gráfico: só a frequência que coincide com uma banda e o valor final.
const GRAFICO = "(?:(?:eq|equalizador) )?grafico";
const MIXAGEM = `(?:${PREPOSICAO} )?(?:@aux|@principal)`;
const FREQUENCIA = "(?:(?:a )?(?:banda )?(?:de )?)?(\\d+(?:\\.\\d+)?) (hz|hertz|khz|quilohertz|k|quilo)";
const EM_HERTZ = { hz: 1, hertz: 1, khz: 1000, quilohertz: 1000, k: 1000, quilo: 1000 };
const banda = ([dito, unidade, valor]) => {
  const indice = FREQUENCIAS_EQ_GRAFICO.indexOf(Math.round(Number(dito) * EM_HERTZ[unidade] * 10) / 10);
  return indice < 0 ? null : { [`banda${indice + 1}-ganho-db`]: numero(valor) };
};
absoluto("eq_grafico", `${FREQUENCIA} (?:do|no) ${GRAFICO} ${MIXAGEM}`, DECIBEIS, banda, NUMERO_COM_SINAL);
chave("eq_grafico", "bypass", `${LIGAR} ${ARTIGO}bypass (?:do|no) ${GRAFICO} ${MIXAGEM}`,
  `${DESLIGAR} ${ARTIGO}bypass (?:do|no) ${GRAFICO} ${MIXAGEM}`);

// Matriz: a saída é "matriz do aux N"; a fonte, a principal, um AUX ou um subgrupo.
const NA_MATRIZ = "(?:(?:na|para a|pra|da|a) )?matriz @matriz";
const FONTE = `${ARTIGO}(?:(?:do|da|de) )?(?:@aux|@principal|@sub)`;
const ENVIO_MATRIZ = `${ARTIGO}(?:envio )?${FONTE} ${NA_MATRIZ}`;
forma("envio_matriz", `(?:${POR}|manda|mande|mandar) ${ENVIO_MATRIZ} (?:em|para|pra|com) ${NUMERO}${DECIBEIS}`,
  lido("nivel-db"));
forma("envio_matriz", `${RELATIVO} ${ENVIO_MATRIZ} ${PARA} ${NUMERO}${DECIBEIS}`, lido("nivel-db"));
chave("envio_matriz", "mute", `${SILENCIAR} ${ENVIO_MATRIZ}`, `${LIBERAR} ${ENVIO_MATRIZ}`);
forma("envio_matriz", `${PASSAR} ${ENVIO_MATRIZ} (?:${EM} |como )?(pre|pos)-processamento`,
  ([ponto]) => ({ "pos-processamento": ponto === "pos" }));
formasDePan("pan_matriz", `${ARTIGO}pan ${FONTE} ${NA_MATRIZ}`);

// DigiTech: ganho e nível vão de 0 a 1 e os tons de -100 a 100, sem unidade.
const DIGITECH = `${ARTIGO}digitech ${CANAL}`;
chave("digitech_canal", "ligado", `${LIGAR} ${DIGITECH}`, `${DESLIGAR} ${DIGITECH}`);
const CAMPO_DIGITECH = `(?:(?:o|a|os) )?(ganho|nivel|graves|medios|agudos) (?:do|no) digitech ${CANAL}`;
absoluto("digitech_canal", CAMPO_DIGITECH, "", ([campo, dito]) => ({ [campo]: numero(dito) }), NUMERO_COM_SINAL);

// Verbo de ligar ou de pôr no modo para virar matriz; de retirar para voltar a AUX.
const SAIDA_DA_MATRIZ = "(?:(?:do|no|da|na|de|para o|pro) )?(?:@matriz|@aux)";
chave("modo_matriz", "matriz", `${LIGAR} ${ARTIGO}modo matriz ${SAIDA_DA_MATRIZ}`,
  `${DESLIGAR} ${ARTIGO}modo matriz ${SAIDA_DA_MATRIZ}`, { unica: true });
chave("modo_matriz", "matriz", `(?:${COLOCAR}|${DEIXAR}|muda|mude) ${ARTIGO}@aux (?:em|no|para|pra) (?:o )?modo matriz`,
  `(?:tira|tire|tirar|retira|retire) ${ARTIGO}@aux do modo matriz`, { unica: true });
