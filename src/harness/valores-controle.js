/**
 * Análise local dos pedidos dos controles de canal, envio, efeito e grupo de mute. Cada oração de um controle
 * precisa casar por inteiro com uma forma conhecida, que fixa o sentido, o alvo e o valor; o provedor só
 * escolhe entre o que saiu daqui. Forma não reconhecida é incerta, e nada é lido nem escrito.
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */
import { ALGORITMOS_FX, CONTROLES_MESA } from "../dominio/mesa/controle-mesa.js";
import {
  absoluto, ARTIGO, AUX, CANAL, chave, COLOCAR, CENTRALIZAR, de, DECIBEIS, DEIXAR, DESLIGAR, dentro, EM, fixo, forma,
  formas, formasDePan, LIBERAR, LIGAR, lido, MOVER, NUMERO, par, PASSAR, POR, RELATIVO, SILENCIAR,
} from "./formas-controle.js";
import "./formas-controle-saidas.js";
import "./formas-controle-transporte.js";
import { comandoComNome, escolherNasListas, nomeLiteral } from "./nomes-ditos.js";
import { converterNumeros, NEGACAO, normalizarFala, separar } from "./valores-processamento.js";

const INVERTER = "(?:inverte|inverta|inverter)";
const RESTAURAR = "(?:desinverte|desinverta|desinverter|restaura|restaure|restaurar)";
const VERBOS = [LIGAR, DESLIGAR, POR, RELATIVO, SILENCIAR, LIBERAR, MOVER, INVERTER, RESTAURAR, CENTRALIZAR,
  "(?:abre|abra|fecha|feche|corta|corte|refor\\w+|realc\\w+|desfaz|desfaca|volta|volte)",
  "(?:inclui|inclua|seleciona|selecione|marca|marque|desmarca|desmarque|renomeia|renomeie)",
  "(?:toca|toque|pausa|pause|grava|gravar|inicia|inicie|comeca|comece|encerra|encerre|carrega|carregue|troca|troque)",
].join("|");
export const VERBO = new RegExp(`^(?:${VERBOS})$`);

/** "para" é preposição: só é verbo de parar diante do que se para. */
const PARADA = /^(?:para|pare) (?:(?:o|a) )?(?:player|multipista|gravacao|de gravar)\b/;
const PALAVRA_DE_CONTROLE = /\b(phantom|fantasma|solo|pan|panorama|polaridade|fase|inversao|inverte|inverta|inverter|desinvert\w*|ganho|atraso|delay|efeitos?|fx|grupo|bpm|parametros?|pre-fader|pos-fader|reverb|chorus|room|centraliz\w*)\b|\b(automix|dim|grafico|nome|renomei\w*|matriz|aleatori\w*|shuffle|player|multipista|digitech|pre-processamento|pos-processamento|playlist|faixa|snapshot|cue|soundcheck|gravacao|gravar|grava|2 pistas)\b|@grupo|@fx/;
const PROCESSAMENTO = /\b(gate|porta de ruido|compressor|compressao|de-?ess?er|de esser|equalizador|equalizacao|eq|banda|passa-(?:altas|baixas)|cort\w+ (?:(?:o|os|de|do|dos) )?(?:graves?|agudos?)|razao|limiar|threshold)\b/;

const FX = de("@fx");
const PHANTOM = `${ARTIGO}phantom(?: power)?(?: (?:de )?48(?: (?:v|volts))?)? ${CANAL}`;
const SOLO = `${ARTIGO}solo ${CANAL}`;
const PAN = `${ARTIGO}pan ${CANAL}`;
const PAN_ENVIO = `${ARTIGO}pan ${par(CANAL, AUX)}`;
const ENVIO = `${ARTIGO}envio ${par(CANAL, AUX)}`;
const ENVIO_FX = `${ARTIGO}(?:envio )?${par(CANAL, FX)}`;
const RETORNO_FX = `${ARTIGO}retorno ${FX}`;
const PRE_POS = "(?:(?:em|como|para|pra) )?(pre|pos)-fader";

// Phantom só liga com o verbo de ligar.
chave("phantom_canal", "ligado", `${LIGAR} ${PHANTOM}`, `${DESLIGAR} ${PHANTOM}`, { unica: true });
forma("phantom_canal", `${DEIXAR} ${PHANTOM} (?:desligado|desativado)`, fixo("ligado", false), { unica: true });

chave("solo_canal", "solo", `(?:${LIGAR}|${COLOCAR}) ${SOLO}`, `${DESLIGAR} ${SOLO}`);
chave("solo_canal", "solo", `(?:${DEIXAR}|${COLOCAR}) ${SOLO} (?:ligado|ativado)`,
  `(?:${DEIXAR}|${COLOCAR}) ${SOLO} (?:desligado|desativado)`);
chave("solo_canal", "solo", `${COLOCAR} ${ARTIGO}@canal em solo`, `(?:tira|tire|tirar|retira|retire) ${ARTIGO}@canal do solo`);

chave("inversao_canal", "invertido", `${INVERTER} ${ARTIGO}(?:polaridade|fase) ${CANAL}`,
  `${RESTAURAR} ${ARTIGO}(?:polaridade|fase) ${CANAL}`);
chave("inversao_canal", "invertido", `${LIGAR} ${ARTIGO}inversao(?: de (?:polaridade|fase))? ${CANAL}`,
  `${DESLIGAR} ${ARTIGO}inversao(?: de (?:polaridade|fase))? ${CANAL}`);

formasDePan("pan_canal", PAN);
formasDePan("pan_envio", PAN_ENVIO);

forma("prepos_envio", `${PASSAR} ${ENVIO} ${PRE_POS}`, ([ponto]) => ({ pos: ponto === "pos" }));
forma("prepos_envio_fx", `${PASSAR} ${ENVIO_FX} ${PRE_POS}`, ([ponto]) => ({ pos: ponto === "pos" }));

absoluto("nivel_envio_fx", ENVIO_FX, DECIBEIS, lido("nivel-db"));
forma("nivel_envio_fx", `(?:manda|mande|mandar) ${ENVIO_FX} (?:em|com) ${NUMERO} (?:db|decibeis|decibel)`, lido("nivel-db"));
chave("mute_envio_fx", "mute", `${SILENCIAR} ${ENVIO_FX}`, `${LIBERAR} ${ENVIO_FX}`);
chave("mute_envio_fx", "mute", `${LIGAR} ${ARTIGO}mute (?:do )?${ENVIO_FX}`, `${DESLIGAR} ${ARTIGO}mute (?:do )?${ENVIO_FX}`);
absoluto("nivel_retorno_fx", RETORNO_FX, DECIBEIS, lido("nivel-db"));
chave("mute_retorno_fx", "mute", `${SILENCIAR} ${RETORNO_FX}`, `${LIBERAR} ${RETORNO_FX}`);
chave("mute_retorno_fx", "mute", `${LIGAR} ${ARTIGO}mute (?:do )?${RETORNO_FX}`,
  `${DESLIGAR} ${ARTIGO}mute (?:do )?${RETORNO_FX}`);

forma("bpm_fx", `${POR} ${ARTIGO}bpm ${FX} ${EM} (\\d+)(?: bpm)?`, lido("bpm", Number));
forma("parametros_fx", `${POR} ${ARTIGO}parametro ([1-6]) (?:do|no|de) (${ALGORITMOS_FX.join("|")}) ${FX} ${EM} (\\d+(?:\\.\\d+)?)`,
  ([posicao, algoritmo, dito]) => (dentro(Number(dito), 0, 1) === undefined
    ? null : { algoritmo, [`parametro${posicao}`]: Number(dito) }));

absoluto("ganho_canal", `${ARTIGO}ganho ${CANAL}`, DECIBEIS, lido("ganho-db"));
absoluto("delay_canal", `${ARTIGO}(?:atraso|delay) ${CANAL}`, " (?:ms|milissegundos|milissegundo)", lido("atraso-ms"));

chave("grupo_mute", "mute", `(?:${LIGAR}|${SILENCIAR}) ${ARTIGO}@grupo`, `(?:${DESLIGAR}|${LIBERAR}) ${ARTIGO}@grupo`);
chave("grupo_mute", "mute", `${LIGAR} ${ARTIGO}mute ${de("@grupo")}`, `${DESLIGAR} ${ARTIGO}mute ${de("@grupo")}`);

/** Palavras das orações: separadas na pontuação e antes de um novo verbo. */
function oracoes(pedido) {
  const texto = normalizarFala(pedido)
    .replace(/%/g, " por cento ")
    .replace(/\b(pre|pos)[ -]?(fader|processamento)\b/g, "$1-$2")
    .replace(/[;!?]|\.(?!\d)/g, " | ");
  const palavras = separar(texto);
  // "um" depois de um identificador é o número 1, não artigo.
  for (let indice = 1; indice < palavras.length; indice += 1) {
    if (["um", "uma"].includes(palavras[indice])
      && ["efeito", "fx", "grupo", "mute", "aux", "retorno", "parametro", "canal", "sub", "subgrupo", "matriz"].includes(palavras[indice - 1])) {
      palavras[indice] = "1";
    }
  }
  const saida = [[]];
  const convertidas = converterNumeros(palavras);
  for (let indice = 0; indice < convertidas.length; indice += 1) {
    const palavra = convertidas[indice];
    let salto = indice + 1;
    if (convertidas[salto] === "depois") salto += 1;
    const novoVerbo = () => VERBO.test(convertidas[salto] ?? "")
      || PARADA.test(convertidas.slice(salto, salto + 3).join(" "));
    if (["|", ","].includes(palavra) || (["e", "depois"].includes(palavra) && novoVerbo())) {
      saida.push([]);
    } else saida.at(-1).push(palavra);
  }
  const enfeite = /^(?:(?:e|depois|agora|entao|tambem|por favor)\b ?)+| (?:por favor|agora|tambem)$/g;
  return saida.map((partes) => partes.join(" ").replace(enfeite, "").trim()).filter(Boolean);
}

/** Troca cada alvo dito por um marcador e devolve os alvos; alvo repetido do mesmo tipo é incerto. */
export function alvosDaOracao(oracao, { nomes, porNumero, proprio }) {
  const achados = { canal: [], aux: [], fx: [], grupo: [], matriz: [], principal: [], sub: [] };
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
    // A saída em "matriz do aux 3" é a da matriz; as demais menções de AUX são a fonte.
    .replace(/\bmatriz (?:(?:do|da|no|na|de) )?(?:meu retorno|(?:aux|retorno) (\d+))\b/g,
      (_, aux) => `matriz ${marcar("matriz", aux === undefined ? proprio : Number(aux))}`)
    .replace(/(?<!@)\b(?:principal|master)\b/g, () => marcar("principal", "principal"))
    .replace(/(?<!@)\b(?:subgrupo|sub) (\d+)\b/g, (_, sub) => marcar("sub", Number(sub)))
    .replace(/\bmeu retorno\b/g, () => marcar("aux", proprio))
    .replace(/(?<!@)\b(?:aux|retorno) (\d+)\b/g, (_, aux) => marcar("aux", Number(aux)));
  return { texto, achados };
}

const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Nomes dos canais, do maior para o menor, como aparecem na fala normalizada. */
export function nomesDosCanais(canais) {
  return canais.flatMap(({ id, rotulo }) => rotulo.split(" ou ")
    .map((nome) => ({ id, fala: converterNumeros(separar(normalizarFala(nome))).join(" ") })))
    .filter(({ fala }) => fala)
    .sort((a, b) => b.fala.length - a.fala.length)
    .map(({ id, fala }) => ({ id, padrao: new RegExp(`(?<![\\w@])${escapar(fala)}(?![\\w-])`, "g") }));
}

/** Parâmetros que identificam o alvo, tirados dos marcadores da oração. */
function alvoDaIntencao(tipo, { canal: [canal], aux: [aux], fx: [efeito], grupo: [grupo], matriz: [matriz],
  principal: [principal], sub: [sub] }) {
  const doCanal = canal === undefined ? {} : { canal };
  const saidaDaMatriz = matriz ?? aux;
  const fonte = principal ?? (sub === undefined ? `aux-${aux}` : `sub-${sub}`);
  return {
    canal: doCanal,
    envio: { ...doCanal, saida: `aux-${aux}` },
    envio_fx: { ...doCanal, efeito: `fx-${efeito}` },
    efeito: { efeito: `fx-${efeito}` },
    grupo: { grupo },
    mixagem: { destino: principal ?? `aux-${aux}` },
    saida_matriz: { saida: `aux-${saidaDaMatriz}` },
    envio_matriz: { saida: `aux-${matriz}`, fonte },
    mesa: {},
  }[tipo];
}

/** A intenção de uma oração, ou `null` quando ela não casa com uma única forma. */
function intencaoDe({ texto, achados }, trecho) {
  if (Object.values(achados).some((lista) => lista.length > 1)) return null;
  const casadas = formas.flatMap(({ controle, padrao, ler, unica }) => {
    const casou = padrao.exec(texto);
    return casou ? [{ controle, unica, campos: ler(casou.slice(1).filter((grupo) => grupo !== undefined)) }] : [];
  });
  if (casadas.length !== 1 || !casadas[0].campos) return null;
  const [{ controle, campos, unica }] = casadas;
  return {
    controle, campos, trecho, ...(unica ? { unica } : {}),
    ...alvoDaIntencao(CONTROLES_MESA[controle].alvo, achados),
  };
}

/** Campo cujo valor é um nome: o provedor só vê um rótulo opaco. */
export const campoDeNome = (controle, campo) => ["nome", "texto"].includes(CONTROLES_MESA[controle].campos[campo].tipo);

/** Os valores ditos, um por controle, campo e valor, com o ID que o provedor escolhe. */
function ditosDe(intencoes) {
  const ditos = intencoes.flatMap(({ controle, campos, trecho }) => Object.entries(campos)
    .map(([campo, valor]) => ({ controle, campo, valor, ...(campoDeNome(controle, campo) ? { opaco: true } : { trecho }) })));
  const unicos = new Map(ditos.map((dito) => [JSON.stringify([dito.controle, dito.campo, dito.valor]), dito]));
  return [...unicos.values()].map((dito, indice) => ({ id: `k${indice + 1}`, ...dito }));
}

const desfecho = (dados) => ({
  temControle: true, incerto: false, intencoes: [], restante: "", canaisRestantes: [], ...dados,
  ditos: ditosDe(dados.intencoes ?? []),
});

/** Pedido com nome dito: a frase inteira é um comando só. */
function analisarComNome(pedido, comando, referencias) {
  const incerto = desfecho({ incerto: true });
  if (pedido.includes("?") || NEGACAO.test(normalizarFala(pedido))) return incerto;
  const frase = { controle: comando.controle, unica: true, trecho: comando.comando.trim() };
  // O item da lista só é conhecido depois de a mesa ser lida: até lá, nenhum plano passa.
  if (comando.lista) {
    return comando.resto ? desfecho({ intencoes: [{ ...frase, campos: {}, lista: comando.resto }] }) : incerto;
  }
  const [oracao] = oracoes(comando.alvo);
  const { texto, achados } = alvosDaOracao(oracao ?? "", referencias);
  const nome = nomeLiteral(comando.resto);
  if (!nome || texto !== "@canal" || achados.canal.length !== 1) return incerto;
  return desfecho({ intencoes: [{ ...frase, campos: { [comando.campo]: nome }, canal: achados.canal[0] }] });
}

/** A intenção que ainda depende das listas da mesa. */
export const listaPendente = (analise) => analise.intencoes.find(({ lista }) => lista !== undefined);

/** Troca o nome dito pelos itens da lista; sem exatamente uma coincidência, o pedido é incerto. */
export function resolverListas(analise, camposDaMesa) {
  const { lista, ...intencao } = listaPendente(analise);
  const campos = camposDaMesa && escolherNasListas(intencao.controle, lista, camposDaMesa);
  return campos ? desfecho({ intencoes: [{ ...intencao, campos }] }) : desfecho({ incerto: true });
}

/**
 * `canais` são os candidatos locais `{ id, rotulo, numero }` e `proprio` é o AUX da pessoa. `restante` é o
 * que não é controle, para os processamentos e o nível; `canaisRestantes` são os canais citados nele.
 */
export function analisarPedidoControle(pedido, { canais, proprio }) {
  const referencias = {
    nomes: nomesDosCanais(canais), porNumero: new Map(canais.map(({ id, numero }) => [numero, id])), proprio,
  };
  const comando = comandoComNome(pedido);
  if (comando) return analisarComNome(pedido, comando, referencias);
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

  return {
    temControle, incerto, intencoes, restante: restantes.join(" . "), canaisRestantes: [...canaisRestantes],
    ditos: ditosDe(intencoes),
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
  if (analise.incerto || listaPendente(analise) || doControle.length !== analise.intencoes.length) return false;
  // Phantom, nome dito e comando sem volta são o único efeito e a única oração do pedido.
  if (analise.intencoes.some(({ unica }) => unica) && (acoes.length !== 1 || analise.restante !== "")) return false;
  // Oração que não é controle e não gerou ação pode ser uma condição ou uma ressalva.
  if (analise.restante !== "" && doControle.length === acoes.length) return false;

  const iguais = analise.intencoes.every((intencao, indice) => {
    const acao = doControle[indice];
    if (PORCONTROLE.get(acao.operacao_id) !== intencao.controle) return false;
    const parametros = { ...acao.parametros };
    delete parametros.mesa;
    const { alvo } = CONTROLES_MESA[intencao.controle];
    if (parametros.canal !== undefined) parametros.canal = mapa.canais[parametros.canal];
    if (alvo === "envio") parametros.saida = mapa.destinos[parametros.saida];
    if (alvo === "mixagem") parametros.destino = mapa.destinos[parametros.destino];
    const esperado = Object.fromEntries(["canal", "saida", "efeito", "grupo", "destino", "fonte"]
      .filter((chave) => intencao[chave] !== undefined).map((chave) => [chave, intencao[chave]]));
    // O nome chega do provedor como o ID do dito.
    const campos = Object.fromEntries(Object.entries(intencao.campos).map(([campo, valor]) => [campo,
      analise.ditos.find((dito) => dito.opaco && dito.controle === intencao.controle && dito.campo === campo
        && dito.valor === valor)?.id ?? valor]));
    return ordenado(parametros) === ordenado({ ...esperado, ...campos });
  });
  // Outra ação do mesmo pedido só alcança canal citado fora das orações de controle.
  return iguais && acoes.filter((acao) => !ehAcaoDeControle(acao)).every(({ parametros }) => analise.restante !== ""
    && (parametros.canal === undefined || analise.canaisRestantes.includes(mapa.canais[parametros.canal])));
}

/**
 * Depois de conferido o plano, devolve às ações os nomes que o provedor só viu como rótulo. As ações de
 * controle estão na ordem das intenções.
 */
export function revelarNomes(analise, acoes) {
  let indice = 0;
  return acoes.map((acao) => {
    if (!ehAcaoDeControle(acao)) return acao;
    const { controle, campos } = analise.intencoes[indice++];
    const nomes = Object.fromEntries(Object.entries(campos).filter(([campo]) => campoDeNome(controle, campo)));
    return { ...acao, parametros: { ...acao.parametros, ...nomes } };
  });
}
