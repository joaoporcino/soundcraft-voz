/**
 * Análise local dos pedidos dos controles de canal, envio, efeito e grupo de mute. Cada oração de um controle
 * precisa casar por inteiro com uma forma conhecida, que fixa o sentido, o alvo e o valor; o provedor só
 * escolhe entre o que saiu daqui. Forma não reconhecida é incerta, e nada é lido nem escrito.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */
import { ALGORITMOS_FX, CONTROLES_MESA } from "../dominio/mesa/controle-mesa.js";
import { converterNumeros, NEGACAO, normalizarFala, separar } from "./valores-processamento.js";

const LIGAR = "(?:liga|ligue|ligar|ativa|ative|ativar)";
const DESLIGAR = "(?:tira|tire|tirar|retira|retire|retirar|remove|remova|remover|desliga|desligue|desligar|desativa|desative|desativar)";
const COLOCAR = "(?:coloca|coloque|colocar|bota|bote|botar|poe|ponha|por)";
const DEIXAR = "(?:deixa|deixe|deixar)";
const POR = `(?:${COLOCAR}|${DEIXAR}|define|defina|definir|ajusta|ajuste|ajustar|muda|mude|mudar)`;
const RELATIVO = "(?:sobe|suba|subir|baixa|baixe|baixar|abaixa|abaixe|abaixar|aumenta|aumente|aumentar|diminui|diminua|diminuir|reduz|reduza|reduzir)";
const SILENCIAR = "(?:silencia|silencie|silenciar|muta|mute|mutar)";
const LIBERAR = "(?:libera|libere|liberar|desmuta|desmute|desmutar|reativa|reative|reativar)";
const MOVER = `(?:${POR}|joga|jogue|jogar|move|mova|mover|manda|mande|mandar|passa|passe|passar)`;
const INVERTER = "(?:inverte|inverta|inverter)";
const RESTAURAR = "(?:desinverte|desinverta|desinverter|restaura|restaure|restaurar)";
const CENTRALIZAR = "(?:centraliza|centralize|centralizar)";
const VERBOS = [LIGAR, DESLIGAR, POR, RELATIVO, SILENCIAR, LIBERAR, MOVER, INVERTER, RESTAURAR, CENTRALIZAR,
  "(?:abre|abra|fecha|feche|corta|corte|refor\\w+|realc\\w+|desfaz|desfaca|volta|volte)"].join("|");
const VERBO = new RegExp(`^(?:${VERBOS})$`);

const PALAVRA_DE_CONTROLE = /\b(phantom|fantasma|solo|pan|panorama|polaridade|fase|inversao|inverte|inverta|inverter|desinvert\w*|ganho|atraso|delay|efeitos?|fx|grupo|bpm|parametros?|pre-fader|pos-fader|reverb|chorus|room|centraliz\w*)\b|@grupo|@fx/;
const PROCESSAMENTO = /\b(gate|porta de ruido|compressor|compressao|de-?ess?er|de esser|equalizador|equalizacao|eq|banda|passa[- ]?altas?|hpf|low[- ]?cut|razao|limiar|threshold)\b/;

const PREPOSICAO = "(?:do|no|da|na|de|para o|para a|pro|pra|para|ao|em)";
const de = (alvo) => `(?:${PREPOSICAO} )?${alvo}`;
const ARTIGO = "(?:(?:o|a) )?";
const CANAL = de("@canal");
const AUX = de("@aux");
const FX = de("@fx");
/** Os dois alvos, ditos em qualquer ordem. */
const par = (a, b) => `(?:${a} ${b}|${b} ${a})`;
const NUMERO = "(-?\\d+(?:\\.\\d+)?|menos \\d+(?:\\.\\d+)?)";
const EM = "(?:em|para|pra)";
const PARA = "(?:para|pra)";
const PHANTOM = `${ARTIGO}phantom(?: power)?(?: (?:de )?48(?: (?:v|volts))?)? ${CANAL}`;
const SOLO = `${ARTIGO}solo ${CANAL}`;
const PAN = `${ARTIGO}pan ${CANAL}`;
const PAN_ENVIO = `${ARTIGO}pan ${par(CANAL, AUX)}`;
const ENVIO = `${ARTIGO}envio ${par(CANAL, AUX)}`;
const ENVIO_FX = `${ARTIGO}(?:envio )?${par(CANAL, FX)}`;
const RETORNO_FX = `${ARTIGO}retorno ${FX}`;
const PRE_POS = "(?:(?:em|como|para|pra) )?(pre|pos)-fader";

const numero = (dito) => Number(dito.replace("menos ", "-"));
const dentro = (valor, minimo, maximo) => (valor >= minimo && valor <= maximo ? valor : undefined);
const formas = [];
/** `ler` recebe os grupos da forma e devolve os campos, ou `null` quando o valor não serve. */
const forma = (controle, padrao, ler) => formas.push({ controle, padrao: new RegExp(`^${padrao}$`), ler });
const fixo = (campo, valor) => () => ({ [campo]: valor });
const lido = (campo, converter = numero) => ([dito]) => {
  const valor = converter(dito);
  return valor === undefined ? null : { [campo]: valor };
};
/** Verbo de definir aceita "em" ou "para"; de variar, só "para", que é valor absoluto. */
function absoluto(controle, alvo, unidade, ler) {
  forma(controle, `${POR} ${alvo} ${EM} ${NUMERO}${unidade}`, ler);
  forma(controle, `${RELATIVO} ${alvo} ${PARA} ${NUMERO}${unidade}`, ler);
}
/** Chave de duas posições com um verbo para cada sentido. */
function chave(controle, campo, ligado, desligado) {
  forma(controle, ligado, fixo(campo, true));
  forma(controle, desligado, fixo(campo, false));
}

// Phantom só liga com o verbo de ligar.
chave("phantom_canal", "ligado", `${LIGAR} ${PHANTOM}`, `${DESLIGAR} ${PHANTOM}`);
forma("phantom_canal", `${DEIXAR} ${PHANTOM} (?:desligado|desativado)`, fixo("ligado", false));

chave("solo_canal", "solo", `(?:${LIGAR}|${COLOCAR}) ${SOLO}`, `${DESLIGAR} ${SOLO}`);
chave("solo_canal", "solo", `(?:${DEIXAR}|${COLOCAR}) ${SOLO} (?:ligado|ativado)`,
  `(?:${DEIXAR}|${COLOCAR}) ${SOLO} (?:desligado|desativado)`);
chave("solo_canal", "solo", `${COLOCAR} ${ARTIGO}@canal em solo`, `(?:tira|tire|tirar|retira|retire) ${ARTIGO}@canal do solo`);

chave("inversao_canal", "invertido", `${INVERTER} ${ARTIGO}(?:polaridade|fase) ${CANAL}`,
  `${RESTAURAR} ${ARTIGO}(?:polaridade|fase) ${CANAL}`);
chave("inversao_canal", "invertido", `${LIGAR} ${ARTIGO}inversao(?: de (?:polaridade|fase))? ${CANAL}`,
  `${DESLIGAR} ${ARTIGO}inversao(?: de (?:polaridade|fase))? ${CANAL}`);

const lado = (dito, sentido) => {
  const valor = dentro(Number(dito), 0, 100);
  return valor === undefined ? undefined : (sentido === "esquerda" && valor ? -valor : valor);
};
for (const [controle, alvo] of [["pan_canal", PAN], ["pan_envio", PAN_ENVIO]]) {
  forma(controle, `${MOVER} ${alvo} (?:no|para o|pro|ao|em) (?:centro|meio)`, fixo("posicao", 0));
  forma(controle, `${CENTRALIZAR} ${alvo}`, fixo("posicao", 0));
  forma(controle, `${MOVER} ${alvo} (?:tudo|todo|totalmente) (?:(?:para|pra) )?(?:a )?(esquerda|direita)`,
    ([sentido]) => ({ posicao: lado(100, sentido) }));
  forma(controle, `${MOVER} ${alvo} (?:${EM} )?(\\d+(?:\\.\\d+)?)(?: por cento)? (?:para a|para|pra|a|na) (esquerda|direita)`,
    ([dito, sentido]) => (lado(dito, sentido) === undefined ? null : { posicao: lado(dito, sentido) }));
}

forma("prepos_envio", `(?:${POR}|passa|passe|passar) ${ENVIO} ${PRE_POS}`, ([ponto]) => ({ pos: ponto === "pos" }));
forma("prepos_envio_fx", `(?:${POR}|passa|passe|passar) ${ENVIO_FX} ${PRE_POS}`, ([ponto]) => ({ pos: ponto === "pos" }));

absoluto("nivel_envio_fx", ENVIO_FX, " (?:db|decibeis|decibel)", lido("nivel-db"));
forma("nivel_envio_fx", `(?:manda|mande|mandar) ${ENVIO_FX} (?:em|com) ${NUMERO} (?:db|decibeis|decibel)`, lido("nivel-db"));
chave("mute_envio_fx", "mute", `${SILENCIAR} ${ENVIO_FX}`, `${LIBERAR} ${ENVIO_FX}`);
chave("mute_envio_fx", "mute", `${LIGAR} ${ARTIGO}mute (?:do )?${ENVIO_FX}`, `${DESLIGAR} ${ARTIGO}mute (?:do )?${ENVIO_FX}`);
absoluto("nivel_retorno_fx", RETORNO_FX, " (?:db|decibeis|decibel)", lido("nivel-db"));
chave("mute_retorno_fx", "mute", `${SILENCIAR} ${RETORNO_FX}`, `${LIBERAR} ${RETORNO_FX}`);
chave("mute_retorno_fx", "mute", `${LIGAR} ${ARTIGO}mute (?:do )?${RETORNO_FX}`,
  `${DESLIGAR} ${ARTIGO}mute (?:do )?${RETORNO_FX}`);

forma("bpm_fx", `${POR} ${ARTIGO}bpm ${FX} ${EM} (\\d+)(?: bpm)?`, lido("bpm", Number));
forma("parametros_fx", `${POR} ${ARTIGO}parametro ([1-6]) (?:do|no|de) (${ALGORITMOS_FX.join("|")}) ${FX} ${EM} (\\d+(?:\\.\\d+)?)`,
  ([posicao, algoritmo, dito]) => (dentro(Number(dito), 0, 1) === undefined
    ? null : { algoritmo, [`parametro${posicao}`]: Number(dito) }));

absoluto("ganho_canal", `${ARTIGO}ganho ${CANAL}`, " (?:db|decibeis|decibel)", lido("ganho-db"));
absoluto("delay_canal", `${ARTIGO}(?:atraso|delay) ${CANAL}`, " (?:ms|milissegundos|milissegundo)", lido("atraso-ms"));

chave("grupo_mute", "mute", `(?:${LIGAR}|${SILENCIAR}) ${ARTIGO}@grupo`, `(?:${DESLIGAR}|${LIBERAR}) ${ARTIGO}@grupo`);
chave("grupo_mute", "mute", `${LIGAR} ${ARTIGO}mute ${de("@grupo")}`, `${DESLIGAR} ${ARTIGO}mute ${de("@grupo")}`);

/** Palavras das orações: separadas na pontuação e antes de um novo verbo. */
function oracoes(pedido) {
  const texto = normalizarFala(pedido)
    .replace(/%/g, " por cento ")
    .replace(/\b(pre|pos)[ -]?fader\b/g, "$1-fader")
    .replace(/[;!?]|\.(?!\d)/g, " | ");
  const palavras = separar(texto);
  // "um" depois de um identificador é o número 1, não artigo.
  for (let indice = 1; indice < palavras.length; indice += 1) {
    if (["um", "uma"].includes(palavras[indice])
      && ["efeito", "fx", "grupo", "mute", "aux", "retorno", "parametro", "canal"].includes(palavras[indice - 1])) {
      palavras[indice] = "1";
    }
  }
  const saida = [[]];
  const convertidas = converterNumeros(palavras);
  for (let indice = 0; indice < convertidas.length; indice += 1) {
    const palavra = convertidas[indice];
    let salto = indice + 1;
    if (convertidas[salto] === "depois") salto += 1;
    if (["|", ","].includes(palavra) || (["e", "depois"].includes(palavra) && VERBO.test(convertidas[salto] ?? ""))) {
      saida.push([]);
    } else saida.at(-1).push(palavra);
  }
  const enfeite = /^(?:(?:e|depois|agora|entao|tambem|por favor) ?)+| (?:por favor|agora|tambem)$/g;
  return saida.map((partes) => partes.join(" ").replace(enfeite, "").trim()).filter(Boolean);
}

/** Troca cada alvo dito por um marcador e devolve os alvos; alvo repetido do mesmo tipo é incerto. */
function alvosDaOracao(oracao, { nomes, porNumero, proprio }) {
  const achados = { canal: [], aux: [], fx: [], grupo: [] };
  const marcar = (tipo, valor) => {
    achados[tipo].push(valor);
    return `@${tipo}`;
  };
  let texto = oracao;
  for (const { padrao, id } of nomes) texto = texto.replace(padrao, () => marcar("canal", id));
  texto = texto
    .replace(/(?<!@)\bcanal (?:numero )?(\d+)\b/g, (_, dito) => marcar("canal", porNumero.get(Number(dito)) ?? `canal ${dito}`))
    .replace(/(?<!@)\bcanal (?:(?:do|da|de) )?@canal/g, "@canal")
    // "todos" e "efeitos" só com o nome completo do agrupamento.
    .replace(/\bgrupo de mute (?:(?:dos|de) )?(\d+|todos|efeitos)\b/g, (_, grupo) => marcar("grupo", grupo))
    .replace(/(?<!@)\bgrupo (\d+)\b/g, (_, grupo) => marcar("grupo", grupo))
    .replace(/\bmute (all|fx)\b/g, (_, nome) => marcar("grupo", nome === "all" ? "todos" : "efeitos"))
    .replace(/(?<!@)\b(?:efeito|fx) (\d+)\b/g, (_, efeito) => marcar("fx", Number(efeito)))
    .replace(/\bmeu retorno\b/g, () => marcar("aux", proprio))
    .replace(/(?<!@)\b(?:aux|retorno) (\d+)\b/g, (_, aux) => marcar("aux", Number(aux)));
  return { texto, achados };
}

const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Nomes dos canais, do maior para o menor, como aparecem na fala normalizada. */
function nomesDosCanais(canais) {
  return canais.flatMap(({ id, rotulo }) => rotulo.split(" ou ")
    .map((nome) => ({ id, fala: converterNumeros(separar(normalizarFala(nome))).join(" ") })))
    .filter(({ fala }) => fala)
    .sort((a, b) => b.fala.length - a.fala.length)
    .map(({ id, fala }) => ({ id, padrao: new RegExp(`(?<![\\w@])${escapar(fala)}(?![\\w-])`, "g") }));
}

/** A intenção de uma oração, ou `null` quando ela não casa com uma única forma. */
function intencaoDe({ texto, achados }, trecho) {
  if (Object.values(achados).some((lista) => lista.length > 1)) return null;
  const casadas = formas.flatMap(({ controle, padrao, ler }) => {
    const casou = padrao.exec(texto);
    return casou ? [{ controle, campos: ler(casou.slice(1).filter((grupo) => grupo !== undefined)) }] : [];
  });
  if (casadas.length !== 1 || !casadas[0].campos) return null;
  const [{ controle, campos }] = casadas;
  const [canal] = achados.canal;
  const [aux] = achados.aux;
  const [efeito] = achados.fx;
  const [grupo] = achados.grupo;
  const { alvo } = CONTROLES_MESA[controle];
  return {
    controle, campos, trecho,
    ...(canal === undefined ? {} : { canal }),
    ...(alvo === "envio" ? { saida: `aux-${aux}` } : {}),
    ...(efeito === undefined ? {} : { efeito: `fx-${efeito}` }),
    ...(grupo === undefined ? {} : { grupo }),
  };
}

/**
 * `canais` são os candidatos locais `{ id, rotulo, numero }` e `proprio` é o AUX da pessoa. `restante` é o
 * que não é controle, para os processamentos e o nível; `canaisRestantes` são os canais citados nele.
 */
export function analisarPedidoControle(pedido, { canais, proprio }) {
  const referencias = {
    nomes: nomesDosCanais(canais), porNumero: new Map(canais.map(({ id, numero }) => [numero, id])), proprio,
  };
  const todas = oracoes(pedido);
  const citaProcessamento = PROCESSAMENTO.test(todas.join(" . "));
  const intencoes = [];
  const restantes = [];
  const canaisRestantes = new Set();
  let temControle = false;
  let incerto = false;

  for (const oracao of todas) {
    const marcada = alvosDaOracao(oracao, referencias);
    let ehControle = PALAVRA_DE_CONTROLE.test(marcada.texto);
    const intencao = ehControle ? intencaoDe(marcada, oracao) : null;
    // O ganho sem nome é do processamento citado no pedido; com a forma do pré-amplificador, há dois sentidos.
    if (ehControle && citaProcessamento && /\bganho\b/.test(marcada.texto)) {
      if (intencao?.controle === "ganho_canal") incerto = true;
      else if (!PALAVRA_DE_CONTROLE.test(marcada.texto.replace(/\bganho\b/g, " "))) ehControle = false;
    }
    if (!ehControle) {
      restantes.push(oracao);
      marcada.achados.canal.forEach((canal) => canaisRestantes.add(canal));
      continue;
    }
    temControle = true;
    if (intencao) intencoes.push(intencao);
    else incerto = true;
  }
  // Negação ou pergunta em qualquer parte do pedido com controle deixam o sentido em dúvida.
  if (temControle && (pedido.includes("?") || NEGACAO.test(todas.join(" . ")))) incerto = true;

  const ditos = intencoes.flatMap(({ controle, campos, trecho }) => Object.entries(campos)
    .map(([campo, valor]) => ({ controle, campo, valor, trecho })));
  const unicos = new Map(ditos.map((dito) => [JSON.stringify([dito.controle, dito.campo, dito.valor]), dito]));
  return {
    temControle, incerto, intencoes, restante: restantes.join(" . "), canaisRestantes: [...canaisRestantes],
    ditos: [...unicos.values()].map((dito, indice) => ({ id: `k${indice + 1}`, ...dito })),
  };
}

const PORCONTROLE = new Map(Object.entries(CONTROLES_MESA).map(([nome, { operacao }]) => [operacao, nome]));
export const ehAcaoDeControle = ({ operacao_id }) => PORCONTROLE.has(operacao_id);

const ordenado = (objeto) => JSON.stringify(Object.entries(objeto).sort(([a], [b]) => a.localeCompare(b)));

/**
 * Confere o plano contra o que foi dito: as ações de controle precisam ser as intenções, na ordem. `mapa`
 * traduz os IDs opacos de `canais` e `destinos` para os locais.
 */
export function conferirPlanoControle({ analise, acoes, mapa }) {
  const doControle = acoes.filter(ehAcaoDeControle);
  if (!analise.temControle) return doControle.length === 0;
  if (analise.incerto || doControle.length !== analise.intencoes.length) return false;
  // O phantom é o único efeito e a única oração do pedido em que aparece.
  if (analise.intencoes.some(({ controle }) => controle === "phantom_canal")
    && (acoes.length !== 1 || analise.restante !== "")) return false;
  // Oração que não é controle e não gerou ação pode ser uma condição ou uma ressalva.
  if (analise.restante !== "" && doControle.length === acoes.length) return false;

  const iguais = analise.intencoes.every((intencao, indice) => {
    const acao = doControle[indice];
    if (PORCONTROLE.get(acao.operacao_id) !== intencao.controle) return false;
    const parametros = { ...acao.parametros };
    delete parametros.mesa;
    if (parametros.canal !== undefined) parametros.canal = mapa.canais[parametros.canal];
    if (parametros.saida !== undefined) parametros.saida = mapa.destinos[parametros.saida];
    const esperado = Object.fromEntries(["canal", "saida", "efeito", "grupo"]
      .filter((chave) => intencao[chave] !== undefined).map((chave) => [chave, intencao[chave]]));
    return ordenado(parametros) === ordenado({ ...esperado, ...intencao.campos });
  });
  // Outra ação do mesmo pedido só alcança canal citado fora das orações de controle.
  return iguais && acoes.filter((acao) => !ehAcaoDeControle(acao)).every(({ parametros }) => analise.restante !== ""
    && (parametros.canal === undefined || analise.canaisRestantes.includes(mapa.canais[parametros.canal])));
}
