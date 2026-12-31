/**
 * Análise local dos pedidos de processamento de canal: tira da transcrição os valores ditos e confere o
 * plano antes de qualquer leitura ou escrita. O provedor só escolhe entre esses valores.
 * Contrato: docs/especificacoes/harness-interpretacao.md#processamentos-de-canal-por-voz
 */
import { PROCESSAMENTOS_CANAL } from "../dominio/mesa/processamento-canal.js";
import { canaisPorTrecho, citaDesconhecido } from "./canais-por-trecho.js";
import { lerCortes } from "./valores-corte.js";

const NUMERO = /^-?\d+(\.\d+)?$/;
const UNIDADES_PALAVRA = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
};
const ESPECIAIS = {
  dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16,
  dezessete: 17, dezoito: 18, dezenove: 19,
};
const DEZENAS = {
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
};
const CENTENAS = {
  cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
  seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
};
const UNIDADES = {
  db: ["db", 1], decibel: ["db", 1], decibeis: ["db", 1],
  hz: ["hz", 1], hertz: ["hz", 1], khz: ["hz", 1000], k: ["hz", 1000], quilohertz: ["hz", 1000], kilohertz: ["hz", 1000], quilo: ["hz", 1000],
  ms: ["ms", 1], milissegundo: ["ms", 1], milissegundos: ["ms", 1], s: ["ms", 1000], segundo: ["ms", 1000],
  segundos: ["ms", 1000],
};
const ORDINAIS = { primeira: 1, segunda: 2, terceira: 3, quarta: 4 };

const NOMES = {
  gate: /\bgate\b|\bporta de ruido\b/,
  compressor: /\bcompressor\b|\bcompressao\b/,
  deesser: /\bde-?ess?er\b|\bde esser\b|\bdeess?er\b/,
  eq: /\bequalizador\b|\bequalizacao\b|\beq\b|\bbanda \d|\bpassa-(?:altas|baixas)\b/,
};
/** `normalizarFala` já reduziu os outros nomes dos filtros a estes. */
const FILTROS = { "passa-altas": "hpf", "passa-baixas": "lpf" };
const FILTRO = /\bpassa-(?:altas|baixas)\b/;
/** Filtro citado no trecho: o prefixo dos campos dele, `null` quando há dois, `undefined` sem nenhum. */
function filtroCitado(texto) {
  const nomes = new Set(texto.match(new RegExp(FILTRO, "g")));
  return nomes.size > 1 ? null : FILTROS[[...nomes][0]];
}
const CORTE_DE_TIMBRE = /\bcort(?:a|e|ar) (?:(?:o|os|de|do|dos) )?(graves?|agudos?)\b/;
const LISTA_DE_CORTES = /( ,| e| e tambem) (?:(?:o|os|de|do|dos) )?(graves?|agudos?)\b/g;
const DO_TIMBRE = (dito) => (dito.startsWith("grave") ? "passa-altas" : "passa-baixas");
const EM_HERTZ = /\b(?:hz|hertz|khz|k|quilohertz|kilohertz|quilo)\b/;

/**
 * "Corta os graves em 100 hertz" é o passa-altas, e "corta os agudos", o passa-baixas. Só com a frequência ou
 * a inclinação dita: sem ela, com decibéis ou com banda, o pedido pode ser do equalizador e continua incerto.
 */
function nomearCortes(trecho) {
  if (!CORTE_DE_TIMBRE.test(trecho)) return trecho;
  const decibeis = /\b(?:db|decibel|decibeis)\b(?! por oitava)/.test(trecho) && !/\b(?:inclinacao|slope)\b/.test(trecho);
  const nomeado = trecho.replace(LISTA_DE_CORTES, (_, ligacao, dito) => ` | ${DO_TIMBRE(dito)}`)
    .replace(CORTE_DE_TIMBRE, (_, dito) => DO_TIMBRE(dito));
  const claro = nomeado.split("|").every((parte) => EM_HERTZ.test(parte) || /\b(?:inclinacao|slope|por oitava)\b/.test(parte));
  if (!claro || decibeis || /\bbanda\b/.test(trecho)) return trecho;
  // "Graves abaixo de" e "agudos acima de" é o sentido do filtro; o contrário fica na frase e vira dúvida.
  return nomeado.split("|").map((parte) => parte.replace(/passa-altas/.test(parte) ? /\babaixo d[eo]s?\b/g : /\bacima d[eo]s?\b/g, "em")).join("|");
}
const ALVO = "(?:gate|compressor|de-?ess?er|de esser|equalizador|equalizacao|eq)";
const LISTA = `(?:(?:o|a|no|do) )?${ALVO}(?: e (?:(?:o|a|no|do) )?${ALVO})*`;

// Ligar e desligar só valem nas formas abaixo: polaridade nunca é deduzida do que sobrou da frase.
const DESLIGAR = "(?:tira|tire|tirar|retira|retire|retirar|remove|remova|remover|desliga|desligue|desligar|desativa|desative|desativar)";
const LIGAR = "(?:liga|ligue|ligar|ativa|ative|ativar)";
const POR = "(?:coloca|coloque|colocar|bota|bote|botar|poe|ponha|por|deixa|deixe|deixar)";
const INICIO = "^(?:(?:e|agora|entao|por favor|no canal \\d+|,|\\.) )*";
/** Palavras entre o processamento e o estado dele ("do canal 3"), sem verbo que mude ou descreva o estado. */
const COMPLEMENTO = `(?: (?!(?:esta|ta|estava|ficou|continua|parece|foi|ja|sai|saia|sair|sem|joelho|${DESLIGAR}|${LIGAR})\\b)\\S+)*?`;
const BYPASS_DESLIGADO = [
  `\\b${DESLIGAR} (?:o )?bypass\\b`,
  "\\b(?:sai|saia|sair) d[oe] bypass\\b",
  "\\bsem (?:o )?bypass\\b",
  `\\b${DESLIGAR} (?:o )?${ALVO}${COMPLEMENTO} d[oe] bypass\\b`,
];
const BYPASS_LIGADO = [
  `\\b${LIGAR} (?:o )?bypass\\b`,
  `${INICIO}bypass(?:a|e|ar)? (?:(?:o|no|do) )?(?=${ALVO}\\b)`,
  `${INICIO}(?:${POR} )?(?:(?:o|no) )?${ALVO}${COMPLEMENTO} em bypass\\b`,
];
const ESTADO = new RegExp(`${INICIO}(?:${POR} )?(?:(?:o|no) )?(${ALVO})\\b${COMPLEMENTO} (desligad[oa]|desativad[oa]|ligad[oa]|ativad[oa])(?: [.,])*$`);
const ADJETIVO = /\b(desligad|desativad|ligad|ativad)\w*/;
const VERBO_DE_CHAVE = new RegExp(`\\b(?:${DESLIGAR}|${LIGAR})\\b`);
/** Parte do equalizador que não tem chave própria; "liga o passa-altas em 100 hertz" diz o valor. */
const DESLIGAR_PARTE = new RegExp(`\\b${DESLIGAR} (?:(?:o|a) )?(?:passa-(?:altas|baixas)|banda)\\b`);
const LIGAR_PARTE = new RegExp(`\\b${LIGAR} (?:(?:o|a) )?(?:passa-(?:altas|baixas)|banda)\\b`);
const semChave = (texto) => DESLIGAR_PARTE.test(texto)
  || (LIGAR_PARTE.test(texto) && !(FILTRO.test(texto) && EM_HERTZ.test(texto)));

/** Palavra que indica o campo, por classe de unidade. */
const PALAVRAS_CHAVE = {
  db: { limiar: "limiar", threshold: "limiar", atenuacao: "atenuacao", profundidade: "atenuacao", depth: "atenuacao",
    ganho: "ganho", compensacao: "ganho", makeup: "ganho", inclinacao: "inclinacao", slope: "inclinacao" },
  ms: { ataque: "ataque", attack: "ataque", retencao: "retencao", hold: "retencao", liberacao: "liberacao",
    release: "liberacao", soltura: "liberacao" },
};
/** Chaves que só existem em processamento: bastam para o pedido ser conferido mesmo sem o nome dele. */
const SO_DE_PROCESSAMENTO = /\b(limiar|threshold|atenuacao|inclinacao|ataque|retencao|liberacao|razao|joelho)\b|\bbypass|\bdb por oitava\b|\bq (de )?\d/;

/** Timbre não é nível: só um processamento pode atender. */
const TIMBRE = /^(graves?|medios?|agudos?)$/;
const VAGO = /\b(um pouco|um pouquinho|um tanto|um tiquinho|bastante|mais ou menos|levemente)\b/;
export const NEGACAO = /\b(nao|nem|nunca|evita|evite)\b|\b(sem|deixa de|deixe de|para de|pare de) (cortar|mexer|alterar|ligar|desligar|ativar|desativar)\b/;
const RELATIVO = /\b(aument\w*|diminu\w*|abaix\w*|reduz\w*|acrescent\w*|sobe|suba|subir|some|somar|soma|baixa|baixe|baixar|tira|tire|tirar|mais)\b/;
const CORTE = /\b(corta|corte|cortar)\b/;
const REFORCO = /\b(reforc\w*|realc\w*)\b/;
const VERBOS = "corta|corte|reforc\\w+|realc\\w+|desliga|liga|abre|fecha|ajusta|coloca|poe|bota|deixa|muda|define|"
  + "ativa|desativa|remove|retira|sai|coloque|deixe|desligue|aumenta|abaixa|diminui|sobe|baixa|tira|no canal|na banda|no compressor|no gate|no de-?ess?er|"
  + "no equalizador|no eq\\b";

const VERBOS_DE_MUTE = "silenci\\w+|mut[ae]r?|desmut\\w+|liber\\w+";
const VERBOS_DE_NIVEL = "zer[ae]|levant[ae]|desc[ea]|sub[ai]|diminua|aumente|abaixe|baixe|mantem|mantenha";
/** Cada filtro fica no próprio trecho. */
const separarFiltros = (texto) => texto.replace(/(?: ?,| e| com)+ (?=(?:(?:o|um|no|do) )?passa-(?:altas|baixas)\b)/g, " | ");
/**
 * O pedido de nível ou mute também: o canal dele não é o do processamento ao lado. E, depois de um valor,
 * "e compressor da voz" começa outro ajuste.
 */
const separarOutros = (texto) => texto
  .replace(new RegExp(`(?: ?,| e)+ (?=(?:${VERBOS_DE_MUTE}|${VERBOS_DE_NIVEL}|(?:des)?(?:lig|ativ)ar|colocar|cortar)\\b)`, "g"), " | ")
  .replace(new RegExp(`(?<=\\b(?:db|decibeis|hz|hertz|khz|quilohertz|ms|milissegundos|segundos|para (?:1|um)|suave|macio|duro))`
    + `(?: ?,| e)+ (?=(?:(?:o|a|no|do) )?${ALVO} [dn][oae] )`, "g"), " | ");

export function normalizarFala(texto) {
  return String(texto).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/−/g, "-")
    .replace(/\b([1-9]\d{0,2})\.(\d{3})\b/g, "$1$2")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/(\d):(\d)/g, "$1 para $2")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/\bq(\d)/g, "q $1")
    .replace(/\bpassa[- ]?alt[ao]s?\b|\bhpf\b|\blow[- ]?cut\b/g, "passa-altas")
    .replace(/\bpassa[- ]?baix[ao]s?\b|\blpf\b|\b(?:high|hi)[- ]?cut\b/g, "passa-baixas")
    .replace(/(?<![\d.])(\d{1,2}(?:\.\d)?) mil(?= (?:hz|hertz)\b)/g, (_, numero) => String(Math.round(Number(numero) * 1000)))
    .replace(/\s+/g, " ").trim();
}

export const separar = (texto) => texto.replace(/([,;!?|])/g, " $1 ").replace(/\.(?!\d)/g, " . ").split(/\s+/).filter(Boolean);

/** Lê um número por extenso a partir de `indice`; devolve `{ valor, fim }` ou `null`. */
function lerExtenso(palavras, indice) {
  let posicao = indice;
  let total = 0;
  let limite = Infinity;
  let lidos = 0;
  const tomar = (tabela, teto) => {
    const palavra = palavras[posicao];
    if (!Object.hasOwn(tabela, palavra) || tabela[palavra] >= limite || teto <= 0) return false;
    total += tabela[palavra];
    posicao += 1;
    lidos += 1;
    return true;
  };
  if (palavras[posicao] === "mil") { total = 1000; posicao += 1; lidos += 1; }
  for (;;) {
    const marca = posicao;
    if (lidos && palavras[posicao] === "e") posicao += 1;
    if (tomar(CENTENAS, 1)) limite = 100;
    else if (tomar(DEZENAS, 1)) limite = 10;
    else if (tomar(ESPECIAIS, 1)) limite = 1;
    else if (tomar(UNIDADES_PALAVRA, 1)) limite = 0;
    else if (lidos && palavras[posicao] === "mil" && total < 1000) { total *= 1000; posicao += 1; limite = Infinity; }
    else { posicao = marca; break; }
    if (limite === 0 && palavras[posicao] !== "mil") break;
  }
  return lidos ? { valor: total, fim: posicao } : null;
}

/** "um" e "uma" só são número quando o que vem antes ou depois o diz; senão são artigo. */
function ehArtigo(palavras, indice, fim) {
  if (fim !== indice + 1 || !["um", "uma"].includes(palavras[indice])) return false;
  const depois = palavras[fim];
  const antes = palavras[indice - 1];
  return !(Object.hasOwn(UNIDADES, depois) || ["virgula", "mil"].includes(depois)
    || ["canal", "banda", "q", "razao", "para"].includes(antes));
}

/** Troca números por extenso e ordinais de banda por algarismos. */
export function converterNumeros(palavras) {
  const saida = [];
  for (let indice = 0; indice < palavras.length;) {
    if (Object.hasOwn(ORDINAIS, palavras[indice]) && palavras[indice + 1] === "banda") {
      saida.push("banda", String(ORDINAIS[palavras[indice]]));
      indice += 2;
      continue;
    }
    const lido = lerExtenso(palavras, indice);
    let valor;
    if (lido && !ehArtigo(palavras, indice, lido.fim)) {
      valor = lido.valor;
      indice = lido.fim;
    } else if (NUMERO.test(palavras[indice])) {
      valor = Number(palavras[indice]);
      indice += 1;
    } else {
      saida.push(palavras[indice]);
      indice += 1;
      continue;
    }
    if (palavras[indice] === "virgula") {
      const casas = lerExtenso(palavras, indice + 1)
        ?? (/^\d+$/.test(palavras[indice + 1] ?? "") ? { valor: palavras[indice + 1], fim: indice + 2 } : null);
      if (casas) {
        // "Oito vírgula cinco mil": o mil vale para o número inteiro.
        const milhar = Number(casas.valor) >= 1000 && palavras[casas.fim - 1] === "mil";
        valor = milhar ? Math.round(Number(`${valor}.${casas.valor / 1000}`) * 1000) : Number(`${valor}.${casas.valor}`);
        indice = casas.fim;
      }
    } else if (palavras[indice] === "e" && palavras[indice + 1] === "meio") {
      valor += 0.5;
      indice += 2;
    } else if (UNIDADES[palavras[indice]]?.[1] === 1000 && palavras[indice + 1] === "e" && palavras[indice + 2] === "meio") {
      saida.push(String(valor + 0.5), palavras[indice]);
      indice += 3;
      continue;
    }
    saida.push(String(valor));
  }
  return saida;
}

const comCampo = (processamentos, campo) => processamentos.filter((nome) =>
  Object.hasOwn(PROCESSAMENTOS_CANAL[nome].campos, campo));

const citados = (texto) => Object.keys(NOMES).filter((nome) => NOMES[nome].test(texto));

const PALAVRA_DE_TIMBRE = /\b(?:graves?|medios?|agudos?)\b/;
/** Trecho sobre processamento ou timbre, e não sobre nível ou mute. */
export const citaProcessamento = (texto) => citados(texto).length > 0 || SO_DE_PROCESSAMENTO.test(texto) || PALAVRA_DE_TIMBRE.test(texto);

/** Operações dos processamentos que a fala cita pelo nome, mesmo sem valor ou com forma não reconhecida. */
export const operacoesCitadas = (analise) => analise.nomeados.map((nome) => PROCESSAMENTOS_CANAL[nome].operacao);

/** Marca como lidos os números de "canal N", "banda N" e "retorno N"; o destino é conferido com o nível. */
function lerIndices(palavras, lidos) {
  const canais = [];
  const bandas = new Map();
  for (let indice = 0; indice < palavras.length; indice += 1) {
    if (palavras[indice] === "banda" && NUMERO.test(palavras[indice + 1] ?? "")) {
      bandas.set(indice + 1, Number(palavras[indice + 1]));
      lidos.add(indice + 1);
    }
    if (["aux", "auxiliar", "retorno"].includes(palavras[indice]) && NUMERO.test(palavras[indice + 1] ?? "")) lidos.add(indice + 1);
    if (!["canal", "canais"].includes(palavras[indice])) continue;
    let posicao = indice + 1;
    if (palavras[posicao] === "numero") posicao += 1;
    while (NUMERO.test(palavras[posicao] ?? "") && !Object.hasOwn(UNIDADES, palavras[posicao + 1])) {
      canais.push(Number(palavras[posicao]));
      lidos.add(posicao);
      posicao += 1;
      if (["e", ","].includes(palavras[posicao])) posicao += 1;
    }
  }
  return { canais, bandas };
}

/** Chave posposta ("3 dB de ganho") vale antes da anteposta ("ganho de 3 dB"). */
function palavraChave(palavras, inicio, fim, classe, usadas) {
  const tabela = PALAVRAS_CHAVE[classe];
  if (!tabela) return undefined;
  const chave = (indice) => (!usadas.has(indice) && Object.hasOwn(tabela, palavras[indice]) ? tabela[palavras[indice]] : undefined);
  const usar = (indice) => {
    usadas.add(indice);
    return tabela[palavras[indice]];
  };
  const numeroLogoApos = (indice) => NUMERO.test(palavras[indice + 1] ?? "")
    || (["de", "em"].includes(palavras[indice + 1]) && NUMERO.test(palavras[indice + 2] ?? ""))
    || (["de", "em"].includes(palavras[indice + 1]) && palavras[indice + 2] === "menos");
  if (["de", "no"].includes(palavras[fim]) && chave(fim + 1) && !numeroLogoApos(fim + 1)) return usar(fim + 1);
  // A busca para no valor vizinho, que tem unidade; número de canal, de banda ou de nome não interrompe.
  const segue = (indice) => palavras[indice] !== "|"
    && !(NUMERO.test(palavras[indice]) && Object.hasOwn(UNIDADES, palavras[indice + 1]));
  for (let indice = inicio - 1; indice >= 0 && segue(indice); indice -= 1) {
    if (chave(indice)) return usar(indice);
  }
  for (let indice = fim; indice < palavras.length && segue(indice); indice += 1) {
    if (chave(indice)) return usar(indice);
  }
  return undefined;
}

/** Devolve `{ campo, processamentos }` somente quando o campo é único. */
function campoDoValor({ unidade, chave, escopo, banda, filtro, texto }) {
  const unico = (campo) => {
    const processamentos = comCampo(escopo, campo);
    return processamentos.length ? { campo, processamentos } : null;
  };
  const deUmSo = (campos) => {
    const possiveis = [...new Set(campos)].map(unico).filter(Boolean);
    return possiveis.length === 1 ? possiveis[0] : null;
  };
  const ganhoDaBanda = banda ? `banda${banda}-ganho-db` : null;
  const corteOuReforco = CORTE.test(texto) || REFORCO.test(texto);
  const inclinacoes = filtro ? [`${filtro}-inclinacao-db`] : ["hpf-inclinacao-db", "lpf-inclinacao-db"];
  switch (unidade) {
    case "dbo": return deUmSo(inclinacoes);
    case "db":
      if (chave === "limiar") return unico("limiar-db");
      if (chave === "atenuacao") return unico("atenuacao-db");
      if (chave === "inclinacao") return deUmSo(inclinacoes);
      if (corteOuReforco) return ganhoDaBanda ? unico(ganhoDaBanda) : null;
      if (chave === "ganho") return deUmSo([ganhoDaBanda, "ganho-db"].filter(Boolean));
      return deUmSo(escopo.flatMap((nome) => ({
        gate: ["limiar-db", "atenuacao-db"], compressor: ["limiar-db", "ganho-db"], deesser: ["limiar-db"],
        eq: ganhoDaBanda ? [ganhoDaBanda] : inclinacoes,
      })[nome]));
    case "hz":
      if (FILTRO.test(texto)) return banda || !filtro ? null : unico(`${filtro}-frequencia-hz`);
      return deUmSo([banda ? `banda${banda}-frequencia-hz` : null, "frequencia-hz"].filter(Boolean));
    case "ms": return chave ? unico(`${chave}-ms`) : null;
    case "q": return banda ? unico(`banda${banda}-q`) : null;
    case "razao": return unico("razao");
    default: return null;
  }
}

/** Casa as formas no texto e devolve o que sobra dele. */
function colher(texto, padroes) {
  let resto = texto;
  let achou = false;
  for (const padrao of padroes) {
    resto = resto.replace(new RegExp(padrao, "g"), () => { achou = true; return " "; });
  }
  return { achou, resto };
}

const chaveDe = (nome, ligado) => (nome === "deesser"
  ? { campo: "ativo", valor: ligado, processamentos: [nome] }
  : { campo: "bypass", valor: !ligado, processamentos: [nome] });

/** Em bypass o processamento fica desligado; no de-esser isso é `ativo` falso. */
function chaveDeBypass(texto, escopo) {
  const tirar = colher(texto, BYPASS_DESLIGADO);
  const { achou, resto } = tirar.achou ? tirar : colher(texto, BYPASS_LIGADO);
  if (!achou || /\bbypass/.test(resto) || VERBO_DE_CHAVE.test(resto) || filtroCitado(texto) !== undefined || /\bbanda \d/.test(texto)) {
    return { ditos: [], incerto: true };
  }
  let alvos = citados(texto);
  if (!alvos.length) alvos = escopo.length === 1 ? escopo : [];
  // Vários processamentos só valem como lista seguida ("do gate e do compressor").
  else if (alvos.length > 1 && citados(new RegExp(LISTA).exec(texto)?.[0] ?? "").length !== alvos.length) alvos = [];
  return alvos.length
    ? { ditos: alvos.map((nome) => chaveDe(nome, tirar.achou)), incerto: false } : { ditos: [], incerto: true };
}

function chaveDeEstado(texto) {
  if (semChave(texto)) return { ditos: [], incerto: true };
  const ditos = [];
  const colherLista = (verbos, ligado) => texto.replace(new RegExp(`\\b${verbos} ${LISTA}`, "g"), (achado) => {
    citados(achado).forEach((nome) => ditos.push(chaveDe(nome, ligado)));
    return achado;
  });
  colherLista("(?:desliga|desligar|desligue|desativa|desativar|desative)", false);
  colherLista(LIGAR, true);
  if (!ADJETIVO.test(texto)) return { ditos, incerto: false };
  const estado = ESTADO.exec(texto);
  if (!estado || ditos.length || citados(texto).length !== 1) return { ditos, incerto: true };
  return { ditos: citados(estado[1]).map((nome) => chaveDe(nome, /^(ligad|ativad)/.test(estado[2]))), incerto: false };
}

/** `joelho-suave`: só as formas listadas têm sentido certo. */
function chaveDoJoelho(texto) {
  if (!/\bjoelho\b/.test(texto)) return { ditos: [], incerto: false };
  const dito = (valor) => ({ ditos: [{ campo: "joelho-suave", valor, processamentos: ["compressor"] }], incerto: false });
  const incerto = { ditos: [], incerto: true };
  if (texto.split(/\bjoelho\b/).length > 2 || ADJETIVO.test(texto) || /\bbypass/.test(texto)) return incerto;
  if (new RegExp(`\\b(?:${DESLIGAR}|sem) (?:o )?joelho (?:suave|macio)\\b`).test(texto)) return dito(false);
  const afirmado = new RegExp(`(?:${INICIO}|\\b(?:${LIGAR}|${POR}|usa|use|usar|com) (?:(?:o|um) )?|, )joelho (suave|macio|duro)\\b`)
    .exec(texto);
  if (afirmado) return dito(afirmado[1] !== "duro");
  // Depois de "e", só quando nada no trecho tira ou desliga.
  const somado = /\be joelho (suave|macio|duro)\b/.exec(texto);
  return somado && !new RegExp(`\\b(?:${DESLIGAR}|sem)\\b`).test(texto) ? dito(somado[1] !== "duro") : incerto;
}

/** Chaves de ligar, desligar e tipo de joelho ditas num trecho. */
function chavesDoTrecho(texto, escopo) {
  const chave = /\bbypass/.test(texto) ? chaveDeBypass(texto, escopo) : chaveDeEstado(texto);
  const joelho = chaveDoJoelho(texto);
  return { ditos: [...chave.ditos, ...joelho.ditos], incerto: chave.incerto || joelho.incerto };
}

/**
 * `ditos` são os valores que a fala permite pedir; `incerto` marca pedido vago, negado, relativo ou com
 * campo que não é único. `soltos` são os números que não são canal, banda nem valor de processamento.
 */
export function analisarPedidoProcessamento(pedido) {
  const cortado = normalizarFala(pedido)
    .replace(/[;!?]|\.(?!\d)/g, " | ")
    .replace(new RegExp(`(,|\\be depois\\b|\\bdepois\\b|\\be\\b)(?= +(?:${VERBOS})\\b)`, "g"), " | ")
    .split("|").map(nomearCortes).join("|");
  const palavras = converterNumeros(separar(separarOutros(FILTRO.test(cortado) ? separarFiltros(cortado) : cortado)));
  const texto = palavras.join(" ");
  const lidos = new Set();
  const usadas = new Set();
  const { canais, bandas } = lerIndices(palavras, lidos);
  const nomeados = citados(texto);
  const ditos = [];
  // A negação de "sem cortar os graves" está no verbo que o nome do filtro substitui.
  let incerto = VAGO.test(texto) || NEGACAO.test(texto) || NEGACAO.test(normalizarFala(pedido));

  const trechos = [];
  for (let inicio = 0; inicio <= palavras.length;) {
    let fim = palavras.indexOf("|", inicio);
    if (fim < 0) fim = palavras.length;
    if (fim > inicio) trechos.push({ inicio, fim, texto: palavras.slice(inicio, fim).join(" ") });
    inicio = fim + 1;
  }

  let anteriores = [];
  let filtroAnterior;
  const bandasDitas = [...new Set(bandas.values())];
  for (const [ordem, trecho] of trechos.entries()) {
    const proprios = citados(trecho.texto);
    // Trecho sem nome continua o processamento do anterior; o primeiro vale o pedido inteiro.
    const escopo = proprios.length ? proprios : anteriores.length ? anteriores : nomeados;
    if (proprios.length) anteriores = proprios;
    const noTrecho = [...new Set([...bandas].filter(([indice]) => indice >= trecho.inicio && indice < trecho.fim)
      .map(([, banda]) => banda))];
    const citado = filtroCitado(trecho.texto);
    if (citado !== undefined || noTrecho.length) filtroAnterior = citado;
    const candidatas = noTrecho.length || citado !== undefined ? noTrecho : bandasDitas;
    const banda = candidatas.length === 1 && candidatas[0] >= 1 && candidatas[0] <= 4 ? candidatas[0] : undefined;
    let sinalUsado = false;

    for (let indice = trecho.inicio; indice < trecho.fim; indice += 1) {
      if (!NUMERO.test(palavras[indice]) || lidos.has(indice)) continue;
      let valor = Number(palavras[indice]);
      let inicio = indice;
      if (palavras[indice - 1] === "menos") {
        valor = -Math.abs(valor);
        inicio -= 1;
      }
      let fim = indice + 1;
      let unidade, fator = 1;
      const seguinte = palavras[fim];
      if (Object.hasOwn(UNIDADES, seguinte)) {
        [unidade, fator] = UNIDADES[seguinte];
        fim += 1;
        if (unidade === "db" && palavras[fim] === "por" && palavras[fim + 1] === "oitava") {
          unidade = "dbo";
          fim += 2;
        }
      }
      const antes = palavras.slice(Math.max(trecho.inicio, inicio - 3), inicio).join(" ");
      if (!unidade && /\bq( de| em)?$/.test(antes)) unidade = "q";
      if (!unidade && seguinte === "para" && palavras[fim + 1] === "1") {
        unidade = "razao";
        lidos.add(fim + 1);
        fim += 2;
      }
      if (!unidade && /\brazao( de| em)?$/.test(antes)) unidade = "razao";
      if (!unidade) continue;

      const classe = unidade === "db" ? "db" : unidade === "ms" ? "ms" : null;
      const chave = palavraChave(palavras, inicio, fim, classe, usadas);
      const achado = campoDoValor({ unidade, chave, escopo, banda, filtro: filtroAnterior, texto: trecho.texto });
      lidos.add(indice);
      indice = fim - 1;
      if (!achado) {
        incerto = true;
        continue;
      }
      // Variação não é pedido absoluto: "aumenta em 3 dB" difere de "sobe para 3 dB".
      if (RELATIVO.test(trecho.texto) && !/\b(para|pra)( menos)?$/.test(palavras.slice(trecho.inicio, inicio).join(" "))) {
        incerto = true;
      }
      valor = Math.round(valor * fator * 1000) / 1000;
      if (/^banda\d-ganho-db$/.test(achado.campo)) {
        if (CORTE.test(trecho.texto)) { valor = -Math.abs(valor); sinalUsado = true; }
        else if (REFORCO.test(trecho.texto)) {
          if (valor < 0) incerto = true;
          sinalUsado = true;
        }
      }
      if (/^[hl]pf-frequencia-hz$/.test(achado.campo)) sinalUsado = true;
      ditos.push({ ...achado, valor, trecho: trecho.texto, ordem });
    }
    if ((CORTE.test(trecho.texto) || REFORCO.test(trecho.texto)) && !sinalUsado) incerto = true;
    const chaves = chavesDoTrecho(trecho.texto, escopo);
    incerto ||= chaves.incerto;
    ditos.push(...chaves.ditos.map((dito) => ({ ...dito, trecho: trecho.texto, ordem })));
  }

  // Filtro citado sem valor próprio: "passa-altas e passa-baixas em 100 hertz" não diz a frequência de um deles.
  const comFiltro = new Set(ditos.map(({ campo }) => /^[hl]pf(?=-)/.exec(campo)?.[0]).filter(Boolean));
  if (Object.entries(FILTROS).some(([nome, prefixo]) => texto.includes(nome) && !comFiltro.has(prefixo))) incerto = true;

  const unicos = new Map(ditos.map((dito) => [JSON.stringify([dito.campo, dito.valor, dito.processamentos]), dito]));
  const soltos = palavras.flatMap((palavra, posicao) => (NUMERO.test(palavra) && !lidos.has(posicao)
    ? [{ posicao, valor: Number(palavra) }] : []));
  return {
    palavras, canais, nomeados, incerto, soltos, pergunta: /\?/.test(pedido) && !/\b(?:pode|poderia|podia|consegue)\b/i.test(pedido),
    ditos: [...unicos.values()].map(({ ordem: _, ...dito }, indice) => ({ id: `v${indice + 1}`, ...dito })),
    // Com as repetições: o mesmo valor pode ter sido pedido em dois canais.
    porTrecho: ditos.map(({ ordem, campo, valor, processamentos }) => ({ ordem, campo, valor, processamentos })),
    soDeProcessamento: SO_DE_PROCESSAMENTO.test(texto),
  };
}

/** Trechos da fala que dizem o nome de cada canal; nome contido num nome maior de outro canal não conta. */
function canaisPorNome(palavras, canais) {
  const achados = [];
  for (const { id, rotulo } of canais) {
    for (const nome of rotulo.split(" ou ")) {
      const alvo = converterNumeros(separar(normalizarFala(nome)));
      if (!alvo.length) continue;
      for (let inicio = 0; inicio + alvo.length <= palavras.length; inicio += 1) {
        if (alvo.every((palavra, i) => palavras[inicio + i] === palavra)) {
          achados.push({ id, inicio, fim: inicio + alvo.length });
        }
      }
    }
  }
  return achados.filter((achado) => !achados.some((outro) => outro.id !== achado.id
    && outro.inicio <= achado.inicio && outro.fim >= achado.fim && outro.fim - outro.inicio > achado.fim - achado.inicio));
}

/** Os trechos da fala com cada canal dito trocado por `@cN`; `ditos[N]` guarda os IDs possíveis. */
function marcarCanais({ palavras, canais: numeros }, canais, nomes) {
  const porNumero = new Map(canais.map(({ id, numero }) => [numero, id]));
  const ditos = [];
  const marca = (ids) => `@c${ditos.push(new Set(ids)) - 1}`;
  const saida = [];
  for (let indice = 0; indice < palavras.length;) {
    const aqui = nomes.filter(({ inicio }) => inicio === indice);
    if (aqui.length) {
      const fim = Math.max(...aqui.map((nome) => nome.fim));
      saida.push(marca(aqui.filter((nome) => nome.fim === fim).map(({ id }) => id)));
      indice = fim;
    } else saida.push(palavras[indice++]);
  }
  let texto = saida.join(" ")
    .replace(/\bcanais (\d+(?:(?: ,| e)+ \d+)*)/g, (_, lista) => lista.match(/\d+/g).map((n) => marca([porNumero.get(Number(n))])).join(" e "))
    // "Canal 3 e 5": o número sem unidade que a análise leu como canal.
    .replace(/\bcanal (?:numero )?\d+(?:(?: ,| e)+ \d+(?= (?:[,|e]|com|em)(?: |$)|$))+/g, (lista) => (lista.match(/\d+/g).every((n) => numeros.includes(Number(n)))
      ? lista.match(/\d+/g).map((n) => marca([porNumero.get(Number(n))])).join(" e ") : lista))
    .replace(/\bcanal (?:numero )?(\d+)\b/g, (_, numero) => marca([porNumero.get(Number(numero))]))
    .replace(/\bcanal (?=(?:d[oae] )?@c)/g, "");
  // "Canal 3 do violão" é um canal só: o que os dois nomes têm em comum.
  const juntos = /@c(\d+) (?:d[oae] )?@c(\d+)/;
  for (let par = juntos.exec(texto); par; par = juntos.exec(texto)) {
    texto = texto.replace(par[0], marca([...ditos[par[1]]].filter((id) => ditos[par[2]].has(id))));
  }
  return { trechos: texto.split("|").map((trecho) => trecho.trim()).filter(Boolean), ditos };
}

const CORTE_NO_PLANO = /^[hl]pf-/;
const COMECA_PEDIDO = new RegExp(`^(?:(?:e|,) )*(?:${VERBOS}|${VERBOS_DE_MUTE}|${VERBOS_DE_NIVEL})\\b`);

/** Os cortes do plano são exatamente os ditos: canal, filtro e valor de cada um. */
function conferirCortes({ analise, acoes, marcados: { trechos, ditos }, comOutros }) {
  if (analise.pergunta) return false;
  const cortes = lerCortes(trechos, { comecaPedido: (trecho) => COMECA_PEDIDO.test(trecho), comOutros });
  if (!cortes) return false;
  const pedidos = new Map();
  for (const { canais: marcas, campo, valor } of cortes) {
    for (const marca of marcas) {
      const ids = ditos[marca.slice(2)];
      const [id] = ids;
      const chave = `${id} ${campo}`;
      if (ids.size !== 1 || id === undefined || pedidos.has(chave)) return false;
      pedidos.set(chave, valor);
    }
  }
  const planejados = acoes.flatMap(({ parametros: { canal, ...valores } }) => Object.entries(valores)
    .filter(([campo]) => CORTE_NO_PLANO.test(campo)).map(([campo, valor]) => [`${canal} ${campo}`, valor]));
  return planejados.length === pedidos.size && planejados.every(([chave, valor]) => pedidos.get(chave) === valor);
}

/** Cada valor ou chave do plano fica no canal do trecho que o pediu. */
function conferirCanais({ analise, acoes, marcados: { trechos, ditos } }) {
  // "O compressor da guitarra", sem esse canal no cadastro, não pode cair no outro que foi dito.
  if (analise.porTrecho.some(({ ordem }) => citaDesconhecido(trechos[ordem]))) return false;
  const foraDoCorte = analise.porTrecho.filter(({ campo }) => !CORTE_NO_PLANO.test(campo));
  if (!foraDoCorte.length) return true;
  const porTrecho = canaisPorTrecho(trechos, {
    comValor: new Set(analise.porTrecho.map(({ ordem }) => ordem)), comecaPedido: (trecho) => COMECA_PEDIDO.test(trecho),
  });
  const pedidos = [];
  for (const { ordem, ...pedido } of foraDoCorte) {
    if (!porTrecho[ordem]?.length) return false;
    for (const marca of porTrecho[ordem]) {
      const [canal, ...outros] = ditos[marca.slice(2)];
      if (canal === undefined || outros.length) return false;
      pedidos.push({ canal, ...pedido });
    }
  }
  const planejados = acoes.flatMap(({ processamento, parametros: { canal, mesa: _, ...valores } }) => Object.entries(valores)
    .filter(([campo]) => !CORTE_NO_PLANO.test(campo)).map(([campo, valor]) => ({ processamento, canal, campo, valor })));
  const atende = (planejado, pedido) => planejado.canal === pedido.canal && planejado.campo === pedido.campo
    && planejado.valor === pedido.valor && pedido.processamentos.includes(planejado.processamento);
  return planejados.every((planejado) => pedidos.some((pedido) => atende(planejado, pedido)))
    && pedidos.every((pedido) => planejados.some((planejado) => atende(planejado, pedido)));
}

/**
 * Confere o plano inteiro contra o que foi dito. `canais` são `{ id, rotulo, numero }` com os mesmos IDs
 * que as ações citam. Plano e fala sem processamento não são alterados.
 */
export function conferirPlanoProcessamento({ analise, acoes, canais }) {
  const nomes = canaisPorNome(analise.palavras, canais);
  const emNome = (posicao) => nomes.some(({ inicio, fim }) => posicao >= inicio && posicao < fim);
  const timbre = analise.palavras.some((palavra, posicao) => TIMBRE.test(palavra) && !emNome(posicao));
  const porOperacao = new Map(Object.entries(PROCESSAMENTOS_CANAL).map(([nome, { operacao }]) => [operacao, nome]));
  const doProcessamento = acoes.filter(({ operacao_id }) => porOperacao.has(operacao_id));
  if (!doProcessamento.length && !analise.ditos.length && !analise.nomeados.length && !analise.soDeProcessamento
    && !timbre) return true;
  // O corte dito já saiu das palavras: o timbre que sobra ao lado dele é outro pedido.
  const comCorte = analise.palavras.some((palavra) => Object.hasOwn(FILTROS, palavra));
  if (analise.incerto || (timbre && (comCorte || !doProcessamento.length))) return false;
  // Campo repetido no mesmo canal esconderia o canal que ficou de fora.
  const escritas = doProcessamento.flatMap(({ operacao_id, parametros: { canal, ...valores } }) =>
    Object.keys(valores).filter((campo) => campo !== "mesa").map((campo) => `${operacao_id} ${canal} ${campo}`));
  if (new Set(escritas).size !== escritas.length) return false;
  const marcados = marcarCanais(analise, canais, nomes);
  if (comCorte && !conferirCortes({
    analise, acoes: doProcessamento, marcados, comOutros: acoes.length > doProcessamento.length,
  })) return false;
  if (!conferirCanais({
    analise, marcados, acoes: doProcessamento.map((acao) => ({ ...acao, processamento: porOperacao.get(acao.operacao_id) })),
  })) return false;

  const planejados = new Set(doProcessamento.map(({ operacao_id }) => porOperacao.get(operacao_id)));
  if (planejados.size !== analise.nomeados.length || analise.nomeados.some((nome) => !planejados.has(nome))) return false;

  const serve = (acao, dito) => dito.processamentos.includes(porOperacao.get(acao.operacao_id))
    && acao.parametros[dito.campo] === dito.valor;
  if (!analise.ditos.every((dito) => doProcessamento.some((acao) => serve(acao, dito)))) return false;

  const numeroDe = new Map(canais.map(({ id, numero }) => [id, numero]));
  for (const acao of doProcessamento) {
    const { canal } = acao.parametros;
    const valores = Object.entries(acao.parametros).filter(([campo]) => !["mesa", "canal"].includes(campo));
    if (!valores.every(([campo, valor]) => analise.ditos.some((dito) =>
      dito.campo === campo && dito.valor === valor && serve(acao, dito)))) return false;
    if (!analise.canais.includes(numeroDe.get(canal)) && !nomes.some(({ id }) => id === canal)) return false;
  }
  const alvos = new Set(acoes.map(({ parametros }) => numeroDe.get(parametros.canal)));
  if (!analise.canais.every((numero) => alvos.has(numero))) return false;

  // Número que sobra só pode ser a quantidade de um ajuste de nível do mesmo plano.
  const quantidades = acoes.filter(({ operacao_id }) => !porOperacao.has(operacao_id))
    .map(({ parametros }) => parametros.valor ?? Math.abs(parametros.variacao ?? NaN));
  for (const { posicao, valor } of analise.soltos) {
    if (emNome(posicao)) continue;
    const indice = quantidades.indexOf(Math.abs(valor));
    if (indice < 0) return false;
    quantidades.splice(indice, 1);
  }
  return true;
}
