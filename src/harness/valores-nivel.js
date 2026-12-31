/**
 * Conferência local de nível, mute e desfazer: lê da fala o canal, o destino, o sentido e a quantidade e exige que
 * o plano do intérprete seja exatamente isso. O vocabulário é fechado: palavra que sobra é dúvida.
 * Contrato: docs/especificacoes/harness-interpretacao.md#nível-e-mute-por-voz
 */
import {
  COLOCAR, DEIXAR, DESLIGAR, LIBERAR, LIGAR, MOVER, POR, RELATIVO, SILENCIAR,
} from "./formas-controle.js";
import { citaProcessamento, converterNumeros, NEGACAO, normalizarFala, separar } from "./valores-processamento.js";

const NIVEL = "ajustar_nivel";
const MUTE = "definir_mute";
const DESFAZER = "desfazer_ajuste";

const TIRAR = "(?:tira|tire|tirar|retira|retire|retirar|remove|remova|remover)";
const SUBIR = "(?:sobe|suba|subir|aumenta|aumente|aumentar|levanta|levante|levantar|eleva|eleve|elevar|acrescenta|acrescente|acrescentar|soma|somar)";
const DESCER = `(?:desce|desca|descer|(?!${SUBIR}\\b)${RELATIVO})`;
const FECHAR = `(?:${SILENCIAR}|corta|corte|cortar|fecha|feche|fechar)`;
const ABRIR = `(?:${LIBERAR}|abre|abra|abrir)`;
const DEFINIR = `(?:${MOVER}|${POR})`;
const REVERTER = "(?:desfaz|desfaca|desfazer)";
const ZERAR = "(?:zera|zere|zerar)";
const VERBO = `(?:${[SUBIR, DESCER, FECHAR, ABRIR, TIRAR, DESLIGAR, LIGAR, DEFINIR, ZERAR, REVERTER].join("|")})`;
const DESFEITO = new RegExp("^(?:(?:desfaz|desfaca|desfazer)(?: (?:isso|o ultimo|a ultima(?: alteracao)?))?"
  + "|(?:volta|volte|voltar)(?: (?:como|ao que|do jeito que) (?:estava|era)| atras)?)$");

const ESTADO = /\b(?:esta|estao|estava|estavam|ta|tao|tava|foi|foram|era|eram|ficou|ficaram|continua|parece|tem)\b/;
const CONDICAO = /\b(?:se|caso|quando|enquanto|assim que|depois que|antes que|ate que|a menos que)\b/;
const CONJUNTO = /\b(?:tudo|todos|todas|todo mundo|exceto|salvo|resto|demais canais|outros|outras)\b/;
const INTERROMPIDO = /\b(?:para|pare|parar|deixa|deixe|deixar) de\b|\b(?:sem|jamais)\b/;
const MUDO = /\b(?:mud[oa]s?|mutad[oa]s?|silenciad[oa]s?|em silencio)\b/;
const ABERTO = /\b(?:abert[oa]s?|desmutad[oa]s?|liberad[oa]s?)\b/;
const UM_POUCO = /\bum (?:pouco|pouquinho|tanto|tiquinho)\b/;
const EXPLICA = /^(?:porque|pois|ja que|que)\b/;
/** Grandezas que o nível não tem. */
const UNIDADE_ALHEIA = /\b(?:hz|hertz|khz|k|quilos?|quilohertz|ms|milissegundos?|q)\b/;
/** O que pode sobrar numa oração depois do verbo e dos alvos. */
const COMUM = new RegExp("^(?:@[cd]\\d+|-?\\d+(?:\\.\\d+)?|[,oae]|os|as|um|uma|uns|umas|d[oae]|n[oa]|em|ao|para|pra|pro|ate|com|pontos?|db|decibe(?:l|is)|"
  + "ele|ela|eles|elas|isso|pouco|pouquinho|tanto|tiquinho|bastante|muito|bem|mais|menos|alt[oa]s?|baix[oa]s?|fortes?|frac[oa]s?|maximo|minimo|volume|nivel|som|"
  + "agora|ai|so|tambem|entao|oi|eu|voce|me|quero|queria|preciso|pode|poderia|consegue|obrigad[oa]|valeu|"
  + "mud[oa]s?|mutad[oa]s?|silenciad[oa]s?|silencio|abert[oa]s?|desmutad[oa]s?|liberad[oa]s?)$");
const ADJETIVO = /\b(?:alt|baix|frac)[oa]s?\b|\bfortes?\b/;
/** Entre dois canais da mesma oração só cabe a ligação da lista: "o violão, a voz e o baixo". */
const LIGACAO = /^ (?:(?:e|,) )+(?:(?:o|a|os|as|d[oae]|n[oa]|em|ao|tambem) )*$/;

const semNumero = (nome) => nome.replace(/ \((?:canal|auxiliar) \d+\)$/, "");
const falar = (nome) => converterNumeros(separar(normalizarFala(nome))).join(" ");
const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const palavra = (fala) => `(?<![\\w@-])${escapar(fala)}(?![\\w-])`;

/** Nome comparável de cada alvo e os IDs a que ele serve, do mais longo para o mais curto. */
function nomesDosAlvos(alvos) {
  const nomes = new Map();
  for (const { id, rotulo } of alvos) {
    for (const nome of rotulo.split(" ou ")) {
      const fala = falar(semNumero(nome));
      if (fala) nomes.set(fala, new Set([...nomes.get(fala) ?? [], id]));
    }
  }
  return [...nomes].sort(([a], [b]) => b.length - a.length);
}

/** Troca canais e destinos ditos por marcas `@cN` e `@dN`; `ditos` guarda os IDs possíveis de cada marca. */
function marcarAlvos(fala, { canais, destinos, proprio }) {
  const ditos = { c: [], d: [] };
  const marca = (tipo, ids) => `@${tipo}${ditos[tipo].push(new Set(ids)) - 1}`;
  const nomesCanais = nomesDosAlvos(canais);
  const nomesDestinos = nomesDosAlvos(destinos.filter(({ id }) => id !== "principal" && id !== proprio));
  const deCanal = new Set(nomesCanais.map(([nome]) => nome));
  const porNumero = new Map(canais.map(({ id, numero }) => [numero, id]));
  const doNumero = (numero) => porNumero.get(Number(numero)) ?? `canal-${numero}`;

  let texto = fala
    .replace(/\b(?:meu|minha) (?:retorno|fone|ouvido|monitor)\b|\b(?:para|pra) mim\b/g, () => marca("d", [proprio]));
  for (const [nome, ids] of nomesDestinos) {
    texto = texto.replace(new RegExp(`\\b(?:retorno|fone|ouvido|monitor) (?:d[oae] )?${palavra(nome)}`, "g"), () => marca("d", ids));
  }
  // Nome que serve a canal e a destino vale como canal, salvo em "para a Ana" e "no da Ana".
  for (const [nome, ids] of nomesDestinos) {
    const antes = deCanal.has(nome) ? "\\b(?:(?:para|pra) (?:(?:o|a) )?|pro |no d[oa] )" : "";
    texto = texto.replace(new RegExp(antes + palavra(nome), "g"), () => marca("d", ids));
  }
  for (const [nome, ids] of nomesCanais) texto = texto.replace(new RegExp(palavra(nome), "g"), () => marca("c", ids));
  texto = texto
    .replace(/\bcanais (\d+(?:(?: ,| e)+ \d+)*)/g, (_, lista) => lista.match(/\d+/g).map((n) => marca("c", [doNumero(n)])).join(" e "))
    .replace(/\bcanal (?:numero )?(\d+)\b/g, (_, numero) => marca("c", [doNumero(numero)]))
    .replace(/\b(?:aux|auxiliar|retorno) (?:numero )?(\d+)\b/g, (_, numero) => marca("d", [`aux-${numero}`]))
    .replace(/\b(?:(?:mesa|saida) )?(?:principal|master)\b|\b(?<=(?:o|no|do|ao) )pa\b(?! \d)/g, () => marca("d", ["principal"]))
    .replace(/\b(?:canal|microfone|mic) (?:(?:do|da|de) )?(?=@c)|\b(?:meu|minha) (?=@c)/g, "")
    .replace(/\b(?:no|do) retorno\b(?! (?:d[oae]|\d|@))/g, () => marca("d", [proprio]));
  // "violão do caio" e "computador canal 22" são um canal só: o que os dois nomes têm em comum.
  const juntos = /@c(\d+) (?:(?:do|da|de) )?@c(\d+)/;
  for (let par = juntos.exec(texto); par; par = juntos.exec(texto)) {
    const comuns = [...ditos.c[par[1]]].filter((id) => ditos.c[par[2]].has(id));
    texto = texto.replace(par[0], marca("c", comuns));
  }
  return { texto, ditos };
}

/** A chave dita como substantivo ("tira o mute", "no mudo", "sem mute") vira o verbo do sentido dela. */
function resolverMute(texto) {
  const MEIO = `((?: (?!(?:e|,|\\||${VERBO})(?: |$))\\S+)*?)`;
  const chave = "(?:mute|mudo|silencio)";
  const trocar = (atual, verbos, ligacao, verbo) => atual.replace(
    new RegExp(`(?<!\\S)${verbos}${MEIO} ${ligacao}${chave}(?!\\S)`, "g"), (_, meio) => `${verbo}${meio}`);
  // "Deixa a voz sem som" pede o mute; em "coloca a voz que está sem som", é a queixa.
  const alvo = "(?:@[cd]\\d+|os|as|[oae]|n[oa]|d[oa]|,)";
  const deSom = (atual, ligacao, verbo) => atual.replace(
    new RegExp(`(?<!\\S)(?:${COLOCAR}|${DEIXAR})((?: ${alvo})*? @[cd]\\d+) ${ligacao} som(?!\\S)`, "g"), (_, meio) => `${verbo}${meio}`);
  let saida = trocar(deSom(deSom(texto, "sem", "silencia"), "com", "libera"), `(?:${COLOCAR}|${DEIXAR})`, "sem (?:o )?", "libera");
  saida = trocar(saida, `(?:${DESLIGAR}|${TIRAR}|sai|saia)`, "(?:(?:o|do|de) )?", "libera");
  return trocar(saida, `(?:${LIGAR}|${COLOCAR}|${DEIXAR})`, "(?:(?:o|no|em) )?", "silencia")
    // "deixa a voz muda" é estado; "muda a voz" é verbo.
    .replace(/(@c\d+(?: (?:no|na) @d\d+)?) muda(?= (?:e|,|\||no|na)(?: |$)|$)/g, "$1 mudo");
}

const CANAL_VARIADO = "(?:mais|menos) (?:\\d+ (?:pontos? )?)?(?:d[oae] )?@c\\d+";
/** "Mais violão e menos voz": sem verbo, cada canal tem o próprio sentido. Com artigo ou verbo, "menos" é ressalva. */
const SO_VARIACOES = new RegExp(`^(?:(?:eu )?(?:quero|queria|me da|me de) )?(${CANAL_VARIADO}(?: (?:(?:e|,) )*${CANAL_VARIADO})+(?: (?:n[oa] )?@d\\d+)?)[ ,|]*$`);

function verbosDasVariacoes(texto) {
  const [, variacoes] = SO_VARIACOES.exec(texto) ?? [];
  return variacoes?.replace(/\bmais\b/g, "aumenta").replace(/\bmenos\b/g, "abaixa") ?? texto;
}

const VARIACAO = /\b(?:mais|menos)\b|\b(?:para|pra|ate) (?=\d)/g;

/**
 * Orações `{ verbo, resto }` com um verbo cada; a que o omite ("e o violão em 48") recebe o da anterior. Devolve
 * `null` quando não dá para saber de quem é o canal ou o sentido.
 */
function separarOracoes(texto) {
  const partes = texto
    .replace(/\b(?:porque|pois|ja que|que)\b/g, "| $& ")
    .replace(new RegExp(`(?:(?: e| ,| depois| entao)+ )?(?<!\\S)(?=${VERBO}(?!\\S))`, "g"), " | ")
    .split("|").map((parte) => parte.trim().replace(/\s+/g, " ").replace(/^(?:(?:e|,|depois|entao) )+|(?: (?:e|,))+$/g, ""))
    // A queixa antes da vírgula ("está baixo, quero mais") só dá o contexto.
    .filter(Boolean).flatMap((parte) => (ESTADO.test(parte) ? parte.split(/ , /) : [parte]));
  const saida = [];
  for (const [indice, parte] of partes.entries()) {
    const verbo = new RegExp(`^${VERBO}(?!\\S)`).exec(parte)?.[0];
    let resto = verbo ? parte.slice(verbo.length).trim() : parte;
    // "abaixa 5 e a voz aumenta 3": o canal do fim é o sujeito do verbo seguinte.
    const seguinte = partes[indice + 1];
    if (verbo && seguinte && new RegExp(`^${VERBO}(?!\\S)`).test(seguinte) && !/@c/.test(seguinte)
      && /(?:^| )(?:e|,) [^@]*@c/.test(resto)) return null;
    const herdadas = [];
    for (const corte of [...resto.matchAll(/ (?:e|,) /g)].reverse()) {
      const [antes, depois] = [resto.slice(0, corte.index), resto.slice(corte.index + corte[0].length)];
      const nosDois = (padrao) => padrao.test(antes) && padrao.test(depois);
      if (!nosDois(/@c/) || !(nosDois(/(?<!\S)\d/) || nosDois(/@d/))) continue;
      herdadas.unshift({ verbo, resto: depois });
      resto = antes;
    }
    const sentidos = [resto, ...herdadas.map((oracao) => oracao.resto)].map((trecho) => (trecho.match(VARIACAO) ?? []).join());
    if (new Set(sentidos).size > 1) return null;
    saida.push({ verbo, resto }, ...herdadas);
  }
  return saida;
}

const ehVerbo = (padrao, verbo) => verbo !== undefined && new RegExp(`^(?:${padrao})$`).test(verbo);

/** O efeito pedido por uma oração, `null` quando não há nenhum, ou `{ motivo }` quando há dúvida. */
function efeitoDe({ verbo, resto }, passo) {
  const numeros = [...resto.matchAll(/(?<!\S)(-?\d+(?:\.\d+)?)(?!\S)/g)].map(([, dito]) => Number(dito));
  if (numeros.length > 1 || numeros[0] < 0 || /\b(?:em|para|pra|ate) menos \d/.test(resto)) return { motivo: "valor_indefinido" };
  const [numero] = numeros;
  // "Põe mais alto, em 40" diz dois sentidos, e decibel não é ponto.
  if (/\b(?:mais|menos)\b/.test(resto) && /\b(?:em|com|para) \d/.test(resto) && ehVerbo(DEFINIR, verbo)) return { motivo: "valor_indefinido" };
  if (/(?<!\S)(?:a|ao) \d|\bdb\b|\bdecibe/.test(resto)) return { motivo: "valor_indefinido" };
  if (/\bn[oa] \d/.test(resto) && !ehVerbo(DEFINIR, verbo)) return { motivo: "valor_indefinido" };
  // "Tira da voz" não diz quanto, e não é o mesmo que "tira a voz".
  if (numero === undefined && ehVerbo(TIRAR, verbo) && !UM_POUCO.test(resto) && /^d[oa] @c/.test(resto)) return { motivo: "valor_indefinido" };
  // Estado ou comparação só cabem com verbo de definir: "silencia o violão e a voz mais alta" são dois pedidos.
  if (verbo && !ehVerbo(DEFINIR, verbo) && (ADJETIVO.test(resto) || MUDO.test(resto) || ABERTO.test(resto))) {
    return { motivo: "pedido_ambiguo" };
  }
  // "menos no meu retorno" é ressalva, e "aumenta 5 a menos" se contradiz.
  if (/\bmenos\b/.test(resto) && (ehVerbo(`${SUBIR}|${DESCER}|${FECHAR}|${ABRIR}|${TIRAR}|${LIGAR}|${ZERAR}`, verbo)
    || /\bmenos (?:(?:o|a|os|as|d[oa]|n[oa]) )@/.test(resto))) return { motivo: "pedido_ambiguo" };
  const mute = (valor) => (numero === undefined && !/\b(?:mais|maximo|minimo|pouco|pouquinho)\b/.test(resto) ? { operacao: MUTE, mute: valor } : { motivo: "pedido_ambiguo" });
  const definir = (valor) => ({ operacao: NIVEL, valor });
  const extremo = /\bmaximo\b/.test(resto) ? 100 : /\bminimo\b/.test(resto) ? 0 : undefined;
  const variar = (sinal) => {
    if (extremo !== undefined) return numero === undefined ? definir(extremo) : { motivo: "valor_indefinido" };
    if (/\b(?:para|pra|ate) \d/.test(resto)) return definir(numero);
    const pontos = numero ?? passo;
    return pontos ? { operacao: NIVEL, variacao: sinal * pontos } : { motivo: "valor_indefinido" };
  };
  if (ehVerbo(SUBIR, verbo)) return variar(1);
  if (ehVerbo(DESCER, verbo)) return variar(-1);
  if (ehVerbo(ZERAR, verbo)) return numero === undefined ? definir(0) : { motivo: "valor_indefinido" };
  if (ehVerbo(`${TIRAR}|corta|corte|cortar|fecha|feche|fechar`, verbo) && (numero !== undefined || UM_POUCO.test(resto))) return variar(-1);
  if (ehVerbo(`${FECHAR}|${DESLIGAR}`, verbo)) return mute(true);
  if (ehVerbo(`${ABRIR}|${LIGAR}`, verbo)) return mute(false);
  if (!verbo && ESTADO.test(resto)) return null;
  // Sem verbo, "o violão mudo" pode ser pergunta.
  if (!verbo && (MUDO.test(resto) || ABERTO.test(resto))) return { motivo: "acao_indefinida" };
  if (MUDO.test(resto)) return mute(true);
  if (ABERTO.test(resto)) return mute(false);
  if (/\bmais (?:baix[oa]|frac[oa])s?\b|\bmenos\b/.test(resto)) return variar(-1);
  if (/\bmais\b/.test(resto)) return variar(1);
  if (extremo !== undefined) return definir(extremo);
  if (numero === undefined) return null;
  return verbo || /\b(?:em|para|pra|com) \d/.test(resto) ? definir(numero) : { motivo: "acao_indefinida" };
}

function preparar(texto) {
  // "por" também é verbo ("pôr") e "cento" também é número.
  const limpo = normalizarFala(texto).replace(/%| por cento\b|\bpor favor\b/g, "").replace(/\bpor que\b/g, "porque");
  const fala = converterNumeros(separar(limpo.replace(/[;!?]|\.(?!\d)/g, " | "))).join(" ")
    .replace(/\bmais ou menos\b/g, "").replace(/^[ ,]*(?:(?:nao|opa|ei|ah) , )?/, "")
    // "a voz está baixa" descreve e "baixa a voz" pede; "baixo" também pode ser o instrumento.
    .replace(/\b(?:para|pra|pro|pa|ate)(?: (?:o|uns|umas))? (?=\d)/g, "para ")
    .replace(/\bum (?=ponto\b)/g, "1 ").replace(/\bcanais \d+ (?:a|ao|para) (?=\d)/g, "intervalo ").replace(/\b(desfaz|desfaca|desfazer) (?:o |esse )?(?:ultimo )?ajuste\b/g, "$1")
    .replace(/\b(?:para|pra) (?:cima|baixo)\b/g, "direcao")
    .replace(/\b(esta|ta|estava|tava|ficou|continua|parece|muito|mais|tao|bem|meio|pouco) baix[oa]\b/g, "$1 fraco");
  return fala.replace(/\s+/g, " ").trim();
}

const OUTRO_PEDIDO = /^(?:para|pare) (?!mim\b)|\b(?:proxim[oa]|anterior|pula|pule|avanca|avance|finaliza|finalize|vincula|vincule|cancela|cancele|solta|solte)\b/;

/** A fala tem algum verbo ou palavra que peça alguma coisa, fora da descrição do estado? */
export function pedeAjusteDeNivel(texto) {
  const fala = resolverMute(preparar(texto)).replace(/\b(?:com|em|no|de|o) mute\b/g, "mudo");
  const oracoes = separarOracoes(fala);
  return !oracoes || OUTRO_PEDIDO.test(fala)
    || oracoes.some(({ verbo, resto }) => verbo || (!ESTADO.test(resto) && /\b(?:mais|menos)\b/.test(resto)));
}

/** Descrição do estado da mesa: "o canal 5 tá com quanto", "o violão está mutado". */
export function descreveEstado(texto) {
  const fala = preparar(texto);
  return ESTADO.test(fala) || MUDO.test(fala) || ABERTO.test(fala);
}

const conhecido = (trecho) => trecho.split(" ").filter(Boolean).every((dita) => COMUM.test(dita) || ESTADO.test(dita));

/** A descrição e a explicação não pedem nada; a que cita alvo não entendido ou junta outra oração é dúvida. */
function contextoClaro(resto) {
  if (EXPLICA.test(resto)) {
    if (/@d|(?:^| )(?:e|,|tambem)(?: |$)/.test(resto)) return false;
    return !resto.startsWith("que ") || (!/@c/.test(resto) && conhecido(resto.slice(4)));
  }
  const [, antes, depois] = /^(.*?)(?:^| )(?:esta|estao|estava|estavam|ta|tao|tava|foi|foram|era|eram|ficou|ficaram|continua|parece|tem)(?: |$)(.*)$/.exec(resto);
  return conhecido(antes) && !/(?:^| )(?:e|,) /.test(depois) && !(/@c/.test(antes) && /@c/.test(depois))
    && antes.split(/@c\d+/).slice(1, -1).every((ligacao) => LIGACAO.test(ligacao)) && (/@c/.test(resto) || conhecido(depois));
}

/** Os efeitos que a fala pede, como `{ operacao, canal, destino, ... }` com IDs locais, ou `{ motivo }`. */
function lerPedido(texto, alvos) {
  const { unicoCanal, unicoDestino, proprio, passo } = alvos;
  const marcado = marcarAlvos(preparar(texto), alvos);
  const { ditos } = marcado;
  const fala = resolverMute(verbosDasVariacoes(marcado.texto));
  if (NEGACAO.test(fala) || INTERROMPIDO.test(fala) || CONDICAO.test(fala)) return { motivo: "pedido_ambiguo" };
  if (/\b(?:o|do|de|no|em|com) (?:mute|mudo)\b|\bdo silencio\b/.test(fala)) return { motivo: "acao_indefinida" };
  // "Lucas, aumenta 5": o nome solto no começo ou no fim pode ser só o chamamento de alguém.
  if (/^@[cd]\d+ ,|, @d\d+$/.test(fala) && !/^(?:canal|aux|auxiliar|retorno) \d/.test(preparar(texto))) {
    return { motivo: "alvo_indefinido" };
  }
  // "E a voz com som" herdaria o verbo da oração anterior, que pede o contrário.
  if (/\bcom som\b/.test(fala)) return { motivo: "pedido_ambiguo" };
  if (CONJUNTO.test(fala)) return { motivo: "alvo_indefinido" };
  const oracoes = separarOracoes(fala);
  if (!oracoes) return { motivo: "pedido_ambiguo" };

  const doProcessamento = (trecho) => citaProcessamento(trecho) || UNIDADE_ALHEIA.test(trecho);
  const temProcessamento = doProcessamento(fala);
  const idsDe = (tipo, trecho) => [...trecho.matchAll(new RegExp(`@${tipo}(\\d+)`, "g"))].map(([, indice]) => ditos[tipo][indice]);
  const incertos = (listas) => listas.some((ids) => ids.size !== 1 || ids.has(undefined));
  const unicos = (listas) => [...new Set(listas.map((ids) => [...ids][0]))];
  if (incertos(idsDe("d", fala))) return { motivo: "alvo_indefinido" };

  const efeitos = [];
  let anteriores = [];
  let solto = false;
  let destinoAnterior;
  let destinoDoContexto;
  let verboAnterior;
  for (const [indice, { verbo, resto }] of oracoes.entries()) {
    // Numa fala com processamento, só o que é claramente de nível ou mute precisa ser entendido.
    const deNivel = !temProcessamento || /@d/.test(resto) || MUDO.test(resto) || ABERTO.test(resto)
      || (!/\bdb\b/.test(resto) && ehVerbo(`${SUBIR}|${DESCER}|${SILENCIAR}|${LIBERAR}`, verbo));
    if (doProcessamento(resto)) {
      if (/@d/.test(resto) || MUDO.test(resto) || ABERTO.test(resto)) return { motivo: "pedido_ambiguo", firme: true };
      continue;
    }
    if (EXPLICA.test(resto)) {
      if (!contextoClaro(resto)) return { motivo: "pedido_ambiguo" };
      continue;
    }
    if (DESFEITO.test([verbo, resto].filter(Boolean).join(" "))) {
      efeitos.push({ operacao: DESFAZER });
      continue;
    }
    const citados = idsDe("c", resto);
    const daOracao = unicos(idsDe("d", resto));
    if (!verbo && ESTADO.test(resto)) {
      if (!contextoClaro(resto) || daOracao.length > 1) return { motivo: "alvo_indefinido" };
      if (citados.length) anteriores = citados;
      [destinoDoContexto] = daOracao;
      continue;
    }
    const duvidar = (motivo) => (deNivel ? { motivo, firme: true } : undefined);
    const entreCanais = resto.split(/@c\d+/).slice(1, -1);
    const semVerbo = !verbo && verboAnterior && /\d/.test(resto.replace(/@\w+/g, ""));
    if (semVerbo || (citados.length && /\bel[ea]s?\b/.test(resto))) {
      const duvida = duvidar("pedido_ambiguo");
      if (duvida) return duvida;
      continue;
    }
    verboAnterior ||= verbo;
    const lido = resto.split(" ").filter(Boolean).every((dita) => COMUM.test(dita))
      && entreCanais.every((ligacao) => LIGACAO.test(ligacao)) && !/@c\d+ (?:e|,) (?:(?:o|a|no|na) )?\d/.test(resto);
    const efeito = lido ? efeitoDe({ verbo, resto }, passo) : { motivo: "alvo_indefinido" };
    if (efeito === null) {
      // "No violão, aumenta 5": o canal só vale se a oração seguinte o usar.
      if (citados.length) {
        anteriores = citados;
        solto = true;
      }
      if (daOracao.length > 1 || (daOracao.length && !oracoes[indice + 1])) return { motivo: "alvo_indefinido" };
      if (daOracao.length) [destinoDoContexto] = daOracao;
      if (citados.length || daOracao.length) continue;
      if (verbo && !oracoes[indice + 1]) return duvidar("acao_indefinida") ?? { efeitos };
      continue;
    }
    if (efeito.motivo) {
      const duvida = duvidar(efeito.motivo);
      if (duvida) return duvida;
      continue;
    }
    if (solto && citados.length) return { motivo: "pedido_ambiguo" };
    solto = false;
    let canais = citados;
    if (!canais.length) canais = anteriores.length ? anteriores : unicoCanal ? [new Set([unicoCanal])] : [];
    if (!canais.length || incertos(canais)) return { motivo: "alvo_indefinido" };
    anteriores = canais;
    // O destino dito no fim vale para as orações de antes; o dito antes só passa adiante quando é o próprio.
    const adiante = unicos(oracoes.slice(indice + 1).flatMap((outra) => idsDe("d", outra.resto)));
    // "Silencia o violão e abre no retorno da Ana": o segundo destino é do mesmo canal, não da primeira oração.
    if (!daOracao.length && oracoes.slice(indice + 1).some((outra) => outra.verbo && /@d/.test(outra.resto) && !/@c/.test(outra.resto))) {
      return { motivo: "alvo_indefinido" };
    }
    if (!daOracao.length && !destinoDoContexto && ((destinoAnterior && destinoAnterior !== proprio) || adiante.length > 1)) return { motivo: "alvo_indefinido" };
    if (destinoDoContexto && daOracao.length && daOracao.join() !== destinoDoContexto) return { motivo: "alvo_indefinido" };
    if (destinoDoContexto) destinoAnterior = destinoDoContexto;
    const destinos = daOracao.length ? daOracao : destinoAnterior ? [destinoAnterior] : adiante.length ? adiante : [proprio ?? unicoDestino];
    if (destinos.includes(undefined)) return { motivo: "alvo_indefinido" };
    if (daOracao.length) destinoAnterior = daOracao.at(-1);
    destinoDoContexto = undefined;
    for (const canal of unicos(canais)) for (const destino of destinos) efeitos.push({ ...efeito, canal, destino });
  }
  return solto ? { motivo: "acao_indefinida" } : { efeitos };
}

/** Sequência de efeitos de cada par (canal, destino). O desfazer alcança o último ajuste: com ele, vale a ordem toda. */
function porAlvo(efeitos) {
  const comDesfazer = efeitos.some(({ operacao }) => operacao === DESFAZER);
  const grupos = {};
  for (const { operacao, canal, destino, mute, valor, variacao } of efeitos) {
    const alvo = `${canal} ${destino}`;
    (grupos[comDesfazer ? "" : alvo] ??= []).push([alvo, operacao, mute, valor, variacao].join(" "));
  }
  return JSON.stringify(Object.entries(grupos).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * Confere as ações de nível, mute e desfazer do plano contra a fala. `canais` e `destinos` são os candidatos
 * locais, `mapa` traduz os IDs opacos das ações e `passo` é a quantidade de um ajuste sem número. Devolve o
 * motivo da dúvida, ou `undefined` quando o plano é o pedido.
 */
export function conferirPlanoNivel({ texto, acoes, mapa, canais, destinos, proprio, passo }) {
  const doNivel = acoes.filter(({ operacao_id }) => [NIVEL, MUTE, DESFAZER].includes(operacao_id));
  const unico = (tabela) => (Object.keys(tabela).length === 1 ? Object.values(tabela)[0] : undefined);
  const lido = lerPedido(texto, {
    canais, destinos, proprio, passo, unicoCanal: unico(mapa.canais), unicoDestino: unico(mapa.destinos),
  });
  // Sem ação de nível no plano, só importa o que a fala pede e ficou de fora.
  if (lido.motivo) return doNivel.length || lido.firme ? lido.motivo : undefined;
  const planejados = doNivel.map(({ operacao_id, parametros }) => ({
    ...parametros, operacao: operacao_id, canal: mapa.canais[parametros?.canal], destino: mapa.destinos[parametros?.destino],
  }));
  return porAlvo(planejados) === porAlvo(lido.efeitos) ? undefined : "pedido_ambiguo";
}
