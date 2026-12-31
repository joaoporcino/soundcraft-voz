/**
 * Leitura fechada dos cortes de graves (passa-altas) e de agudos (passa-baixas): cada filtro com o próprio
 * canal e os próprios valores, e nenhuma palavra sem sentido conhecido ao lado deles.
 * Contrato: docs/especificacoes/harness-interpretacao.md#cortes-de-graves-e-de-agudos
 */
const FATOR = { hz: 1, hertz: 1, khz: 1000, k: 1000, quilohertz: 1000, kilohertz: 1000, quilo: 1000 };
const FREQUENCIA = new RegExp(`(?<!\\S)(\\d+(?:\\.\\d+)?) (${Object.keys(FATOR).join("|")})(?!\\S)`, "g");
const INCLINACAO = /(?<!\S)(\d+(?:\.\d+)?) (?:db|decibel|decibeis)( por oitava)?(?!\S)/g;
const FILTRO = /(?<!\S)passa-(altas|baixas)(?!\S)/g;
const CONHECIDA = new RegExp("^(?:@c\\d+|passa-altas|passa-baixas|,|e|os|as|um|uma|[oa]|n[oa]s?|d[oae]|dos|das|em|para|pra|pro|com|"
  + "filtro|frequencia|inclinacao|slope|microfone|mic|equalizador|equalizacao|eq|"
  + "agora|ai|tambem|entao|favor|obrigad[oa]|valeu|oi|eu|voce|me|quero|queria|preciso|pode|poderia|podia|consegue|"
  + "coloca|coloque|colocar|bota|bote|botar|poe|ponha|por|deixa|deixe|deixar|ajusta|ajuste|ajustar|muda|mude|mudar|define|defina|"
  + "definir|aplica|aplique|aplicar|faz|faca|fazer|liga|ligue|ligar|ativa|ative|ativar|"
  + "aumenta|aumente|aumentar|sobe|suba|subir|abaixa|abaixe|abaixar|baixa|baixe|baixar|desce|desca|descer|reduz|reduza|reduzir|diminui|diminua|diminuir)$");
/** Condição, ressalva, descrição, desistência ou conjunto em qualquer ponto da fala. */
const RESSALVA = new RegExp("(?<!\\S)(?:se|caso|quando|enquanto|exceto|salvo|fora|tudo|todos|todas|resto|menos(?! \\d)|esta|estao|estava|ta|tava|era|foi|"
  + "ficou|continua|parece|cancela\\w*|desfa[zc]\\w*|zer[ae]\\w*|esquece|nao|nem|nunca|sem|ambos|como|porque|que)(?!\\S)");
const OUTRO_PEDIDO = /(?<!\S)(?:banda \d|gate|compressor|compressao|de-?ess?er|limiar|razao|bypass)(?!\S)/;

/** Pedido de equalizador, gate, compressor ou de-esser: os valores dele têm conferência própria. */
const DE_PROCESSAMENTO = new RegExp(`${OUTRO_PEDIDO.source}|(?<!\\S)(?:equalizador|equalizacao|eq|${Object.keys(FATOR).join("|")})(?!\\S)`);
/** "Coloca o violão" antes do filtro só diz o canal. */
const SO_CANAL = /^(?:(?:e|,) )*(?:coloca|coloque|bota|bote|poe|ponha|deixa|deixe|ajusta|ajuste)(?: (?:[oae]|os|as|n[oa]s?|d[oae]|,|@c\d+))+$/;
/** "Para o corte", "para com o corte": é o verbo parar, e não o destino. */
const PARAR = /(?<!\S)(?:para(?: (?![\d@])\S+)* passa-|para n[oa]s? |para$)/;
/** "...e na voz guia" depois do valor: outro canal do mesmo corte, ou o canal do pedido seguinte. */
const CANAL_NO_FIM = /(?<!\S)(?:hz|hertz|khz|k|quilohertz|kilohertz|quilo|oitava|db)(?: .*)? (?:e|,) (?:\S+ )?@c\d+[ ,]*$/;
/** "...em 100 hertz e na voz em 200 hertz": o segundo canal repete o filtro. */
const REPETE_FILTRO = /(?<=(?:hz|hertz|quilo|k|oitava))(?: ,| e)+ (?=(?:n[oa]|d[oae]) @c\d+(?:(?: ,| e)+ (?:(?:n[oa]|d[oae]) )?@c\d+)* (?:em|para|com) \d)/;

const repetirFiltro = (trecho) => {
  const [primeiro, ...outros] = trecho.split(REPETE_FILTRO);
  const filtro = primeiro.match(/passa-(?:altas|baixas)/)?.[0];
  return filtro ? [primeiro, ...outros.map((parte) => `${filtro} ${parte}`)] : [trecho];
};

const inclinacoesDe = (trecho) => [...trecho.matchAll(INCLINACAO)];

/** Um trecho com filtro, ou só com a inclinação dele, em `{ frequencia, inclinacao }`; `null` quando sobra palavra. */
function valoresDoTrecho(trecho) {
  const frequencias = [...trecho.matchAll(FREQUENCIA)];
  const inclinacoes = inclinacoesDe(trecho);
  // "De 100 hertz para baixo" não é o canal Baixo.
  if (frequencias.length > 1 || inclinacoes.length > 1 || /(?<!\S)(?:para|pra) @c/.test(trecho)) return null;
  if (inclinacoes.length && !inclinacoes[0][2] && !/(?<!\S)(?:inclinacao|slope)(?!\S)/.test(trecho)) return null;
  const resto = trecho.replace(FREQUENCIA, " ").replace(INCLINACAO, " ").split(/\s+/).filter(Boolean);
  if (!resto.every((palavra) => CONHECIDA.test(palavra))) return null;
  return {
    ...(frequencias.length && { frequencia: Math.round(Number(frequencias[0][1]) * FATOR[frequencias[0][2]] * 1000) / 1000 }),
    ...(inclinacoes.length && { inclinacao: Number(inclinacoes[0][1]) }),
  };
}

/**
 * `trechos` são as partes da fala com cada canal dito trocado por `@cN`. `comecaPedido` diz se um trecho sem
 * filtro é outro pedido, que tem conferência própria, e `comOutros`, se o plano tem ação de nível ou mute para ele. Devolve `[{ canais, campo, valor }]`, ou `null` na dúvida.
 */
export function lerCortes(ditos, { comecaPedido, comOutros }) {
  if (ditos.some((trecho) => RESSALVA.test(trecho) || PARAR.test(trecho))) return null;
  const trechos = ditos.flatMap(repetirFiltro);
  // Com os dois filtros na fala, "e da voz em 200 hertz" não diz qual deles se repete.
  if (trechos.length > ditos.length && new Set(ditos.join(" ").match(FILTRO)).size > 1) return null;
  if (trechos.some((trecho, indice) => CANAL_NO_FIM.test(trecho) && trechos[indice + 1] && !/@c/.test(trechos[indice + 1]))) return null;
  const cortes = [];
  let canais = [];
  let contexto = false;
  for (const [indice, trecho] of trechos.entries()) {
    const citados = trecho.match(/@c\d+/g) ?? [];
    const filtros = [...trecho.matchAll(FILTRO)];
    const soCanal = SO_CANAL.test(trecho) && trechos[indice + 1]?.includes("passa-");
    if (!filtros.length && !soCanal && (comecaPedido(trecho) || OUTRO_PEDIDO.test(trecho))) {
      if (!comOutros && !DE_PROCESSAMENTO.test(trecho)) return null;
      canais = citados;
      contexto = false;
      continue;
    }
    const valores = valoresDoTrecho(trecho);
    if (!valores || filtros.length > 1) return null;
    const comValor = Object.keys(valores).length > 0;
    if (filtros.length) {
      if (!comValor) return null;
      if (citados.length) canais = citados;
      cortes.push({ filtro: filtros[0][1] === "altas" ? "hpf" : "lpf", canais, valores });
      contexto = false;
    } else if (comValor) {
      // "Inclinação de 24 dB" numa frase à parte só serve quando há um filtro e ele ainda não a tem.
      const [unico] = cortes;
      if (cortes.length !== 1 || valores.frequencia !== undefined || unico.valores.inclinacao !== undefined
        || (citados.length && citados.join() !== unico.canais.join())) return null;
      unico.valores.inclinacao = valores.inclinacao;
    } else if (citados.length) {
      if (contexto) return null;
      canais = citados;
      contexto = true;
    }
  }
  // O canal dito só no fim vale para os cortes de antes; o que ninguém usou é dúvida.
  let seguintes = contexto ? canais : [];
  let usado = !contexto;
  for (const corte of cortes.toReversed()) {
    if (corte.canais.length) seguintes = corte.canais;
    else {
      corte.canais = seguintes;
      usado = true;
    }
    if (!corte.canais.length) return null;
  }
  if (!usado) return null;
  return cortes.flatMap(({ filtro, canais: alvos, valores }) => Object.entries(valores)
    .map(([nome, valor]) => ({ canais: alvos, campo: `${filtro}-${nome === "frequencia" ? "frequencia-hz" : "inclinacao-db"}`, valor })));
}
