/**
 * Análise local das perguntas sobre o estado da mesa. A frase inteira precisa casar com uma única forma, que fixa
 * a consulta e o alvo; nada vai ao provedor. Pergunta fora das formas é reconhecida como pergunta, para o
 * chamador impedir que ela vire ajuste. Contrato: docs/especificacoes/aplicacao/leitura-mesa-voz.md
 */
import { CONSULTAR_NIVEL } from "../dominio/mesa/consulta-nivel.js";
import { CONSULTAS_CONTROLE } from "../dominio/mesa/controle-mesa.js";
import { CONSULTAR_PROCESSAMENTOS } from "../dominio/mesa/processamento-canal.js";
import { alvosDaOracao, nomesDosCanais, VERBO } from "./valores-controle.js";
import { descreveEstado, pedeAjusteDeNivel } from "./valores-nivel.js";
import { converterNumeros, normalizarFala, separar } from "./valores-processamento.js";

const AMBIGUO = Symbol("ambiguo");
const ESTA = "(?:esta|ta)";
const LUGAR = "(?: (?:no|na|do|da|em) (?:@aux|@principal))?";
const DO_CANAL = "(?:do|da|no|na|de) @canal";
const CANAL = "(?:(?:o|a) )?@canal";
const MUDO = "(?:mutad[oa]|silenciad[oa]|mud[oa]|em mute|no mute)";
const SECOES = {
  gate: "(?:gate|porta de ruido)", compressor: "(?:compressor|compressao)", deesser: "(?:de-?ess?er|de esser)",
  eq: "(?:equalizador|equalizacao|eq)",
};
const VALORES = { ganho_canal: "ganho", pan_canal: "(?:pan|panorama)", delay_canal: "(?:atraso|delay)" };
const CHAVES = { phantom_canal: "phantom(?: power)?", solo_canal: "solo", inversao_canal: "(?:polaridade|fase)" };
const LIGADO = "(?:ligad[oa]|desligad[oa]|ativad[oa]|desativad[oa]|ativ[oa]|invertid[oa]|normal)";
const QUAL = "(?:qual|quanto) (?:(?:e|esta|ta) )?(?:o|a)";

const formas = [];
const forma = (padrao, consulta) => formas.push({ padrao: new RegExp(`^${padrao}$`), ...consulta });

const nivel = (campos) => ({ operacao: CONSULTAR_NIVEL, campos });
forma(`como ${ESTA} ${CANAL}${LUGAR}`, nivel(["nivel", "mute"]));
forma(`(?:como ${ESTA} o|${QUAL}) (?:nivel|volume) ${DO_CANAL}${LUGAR}`, nivel(["nivel"]));
forma(`${CANAL} ${ESTA} ${MUDO}${LUGAR}`, nivel(["mute"]));
forma(`${ESTA} ${MUDO} ${CANAL}${LUGAR}`, nivel(["mute"]));
for (const [secao, nome] of Object.entries(SECOES)) {
  const consulta = { operacao: CONSULTAR_PROCESSAMENTOS, secao };
  forma(`como ${ESTA} (?:o|a) ${nome} ${DO_CANAL}`, consulta);
  forma(`(?:o|a) ${nome} ${DO_CANAL} ${ESTA} ${LIGADO}`, consulta);
}
const controle = (secao) => ({ operacao: CONSULTAS_CONTROLE.canal.operacao, secao });
for (const [secao, nome] of Object.entries(VALORES)) forma(`(?:como ${ESTA} (?:o|a)|${QUAL}) ${nome} ${DO_CANAL}`, controle(secao));
for (const [secao, nome] of Object.entries(CHAVES)) {
  forma(`como ${ESTA} (?:o|a) ${nome} ${DO_CANAL}`, controle(secao));
  forma(`(?:o|a) ${nome} ${DO_CANAL} ${ESTA} ${LIGADO}`, controle(secao));
}
forma("quais (?:sao )?(?:os )?grupos de mute (?:que )?(?:estao|tao) (?:ligados|ativos)", { operacao: CONSULTAS_CONTROLE.grupos.operacao });

const PERGUNTA = /^(?:como (?:esta|estao|ta|tao)|qual|quais|quantos?|quantas?|onde)\b/;
const DUVIDA = /^(?:sera que|por ?que|quem|cade|tem|existe)\b/;
const ENFEITE = /^(?:(?:e|entao|agora|por favor|(?:me )?(?:diz|diga|fala|fale|mostra|mostre)(?: ai)?)\b ?)+(?=\S)| (?:por favor|agora|ai)$/g;

function normalizar(texto) {
  const palavras = separar(normalizarFala(texto)).filter((palavra) => !/^[,;!?|.]+$/.test(palavra));
  return converterNumeros(palavras).join(" ").replace(/\b(phantom|fantasma)\b/g, "phantom")
    .replace(/\bauxiliar (?=\d)/g, "aux ").replace(ENFEITE, "").trim();
}

/** Descrever o estado sem pedir nada ("será que o canal 5 está mutado") também é pergunta. */
function descreveSemPedir(pedido, frase) {
  const semAdjetivo = frase.replace(/\b(?:com|em|no|de|o) mute\b/g, "mudo")
    .replace(/\b(?:esta|ta|muito|bem) baixa\b/g, "fraco").replace(/\bpor que\b/g, "porque");
  if (/^(?:por ?que|quem|cade)\b/.test(frase)) return true;
  return (descreveEstado(frase) || DUVIDA.test(frase)) && !pedeAjusteDeNivel(pedido)
    && !semAdjetivo.split(" ").some((palavra) => VERBO.test(palavra));
}

/** Nome sem o número que o distingue para o intérprete: aqui o nome repetido é que precisa ser percebido. */
const semNumero = (nome) => nome.replace(/ \(canal \d+\)$/, "");
const comparavel = (nome) => converterNumeros(separar(normalizarFala(nome))).join(" ");

/** Um item por nome; o que serve a mais de um canal leva o alvo ambíguo. */
function porNome(canais) {
  const nomes = new Map();
  for (const { id, numero, rotulo } of canais) {
    for (const nome of rotulo.split(" ou ").map(semNumero)) {
      const fala = comparavel(nome);
      const atual = nomes.get(fala);
      nomes.set(fala, { rotulo: nome, numero, id: atual && atual.id !== id ? AMBIGUO : id });
    }
  }
  return [...nomes.values()];
}

/** "violão do caio" cita um canal só quando os dois nomes são dele. */
function juntarMesmoCanal({ texto, achados }) {
  const canais = new Set(achados.canal);
  return canais.size === 1
    ? { texto: texto.replace(/@canal(?: (?:(?:do|da|de) )?@canal)+/g, "@canal"), achados: { ...achados, canal: [...canais] } }
    : { texto, achados };
}

const casar = (texto) => formas.filter(({ padrao }) => padrao.test(texto));
const VARIOS = /@(canal|aux)(?:(?: e| ou)? (?:(?:o|a|do|da|no|na) )?@\1)+/g;

/**
 * `canais` são os candidatos locais `{ id, rotulo, numero }` e `proprio` é o AUX da pessoa. Devolve
 * `{ tipo: "consulta", operacao, canal?, destino?, secao?, campos?, nome? }`, `{ tipo: "duvida", motivo }`,
 * `{ tipo: "recusado", motivo }`, `{ tipo: "nao_reconhecida" }` ou `{ tipo: "nenhuma" }`.
 */
export function analisarPerguntaMesa(pedido, { canais = [], proprio } = {}) {
  const frase = normalizar(pedido);
  const nomes = porNome(canais);
  const { texto, achados } = juntarMesmoCanal(alvosDaOracao(frase, {
    nomes: nomesDosCanais(nomes), porNumero: new Map(canais.map(({ id, numero }) => [numero, id])), proprio,
  }));
  const [consulta] = casar(texto);
  if (!consulta) {
    if (casar(texto.replace(VARIOS, "@$1")).length) return { tipo: "duvida", motivo: "alvo_indefinido" };
    return { tipo: PERGUNTA.test(frase) || descreveSemPedir(pedido, frase) ? "nao_reconhecida" : "nenhuma" };
  }
  const [canal] = achados.canal;
  if (canal === AMBIGUO) return { tipo: "duvida", motivo: "alvo_indefinido" };
  const { operacao, secao, campos } = consulta;
  const resposta = { tipo: "consulta", operacao, ...(secao && { secao }), ...(campos && { campos }) };
  if (canal === undefined) return resposta;
  // O número dito vale mesmo fora do cadastro: a permissão e a mesa decidem.
  resposta.canal = canal.replace(/^canal (?=\d+$)/, "canal-");
  const dito = nomes.filter(({ id, rotulo }) => id === canal && ` ${frase} `.includes(` ${comparavel(rotulo)} `));
  if (dito.length) resposta.nome = dito[0].rotulo;
  if (operacao !== CONSULTAR_NIVEL) return resposta;
  if (achados.aux.length && !Number.isInteger(achados.aux[0])) return { tipo: "recusado", motivo: "retorno_nao_vinculado" };
  resposta.destino = achados.aux.length ? `aux-${achados.aux[0]}` : "principal";
  if (/\bmeu retorno\b/.test(frase)) resposta.proprio = true;
  return resposta;
}
