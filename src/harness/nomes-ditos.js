/**
 * Pedidos que levam um nome dito pela pessoa. O nome é o trecho literal da transcrição, separado do comando por
 * uma forma que começa com o verbo, e só vale como o único pedido da frase. Nome de playlist ou faixa precisa
 * coincidir, sem acento e sem caixa, com exatamente um item da lista que a mesa informa; esses nomes não vão ao
 * provedor. Snapshot e cue seguem a mesma regra e aceitam somente o verbo "carregar".
 * Contrato: docs/especificacoes/harness-interpretacao.md#controles-por-voz
 */

/** Sem acento e sem caixa, ponto a ponto: o índice de cada caractere é o mesmo do original. */
function comparavelPorPonto(pontos) {
  return pontos.map((ponto) => {
    const base = ponto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    return base.length === ponto.length ? base : ponto;
  }).join("");
}

const INICIO = "^\\s*(?:(?:por favor|agora|entao)\\b[, ]*)?";
const FIM = /(?:\s*[.!]+|,?\s+por favor\b[.!]*)+\s*$/;
const CARREGAR = "(?:carrega|carregue|carregar)";
const BOTAR = "(?:carrega|carregue|carregar|coloca|coloque|colocar|bota|bote|botar)";
const POR_NOME = "(?:muda|mude|mudar|troca|troque|trocar|define|defina|definir|coloca|coloque|colocar|bota|bote|botar|poe|ponha|altera|altere|alterar)";

/** `alvo` é o trecho do canal; o resto da frase é o nome. */
const COMANDOS = [
  { controle: "nome_canal", campo: "nome",
    padrao: new RegExp(`${INICIO}${POR_NOME} o nome (?:do|da|no|na) (?<alvo>.+?) (?:para|pra|como) `, "d") },
  { controle: "nome_canal", campo: "nome",
    padrao: new RegExp(`${INICIO}(?:renomeia|renomeie|renomear) (?:o |a )?(?<alvo>.+?) (?:para|pra|como) `, "d") },
  { controle: "carregar_playlist", lista: true,
    padrao: new RegExp(`${INICIO}(?:${BOTAR}|troca|troque|trocar) (?:a )?playlist (?:do player )?`) },
  ...["snapshot", "cue"].map((tipo) => ({ controle: `carregar_${tipo}`, lista: true,
    padrao: new RegExp(`${INICIO}${CARREGAR} (?:o )?${tipo} `) })),
  { controle: "carregar_faixa", lista: true, padrao: new RegExp(`${INICIO}${BOTAR} (?:a )?faixa `) },
];

/**
 * Reconhece o comando no começo da frase e devolve `{ controle, campo, alvo, resto }`, com `resto` no texto
 * original, ou `null`.
 */
export function comandoComNome(pedido) {
  const pontos = [...String(pedido).normalize("NFC")];
  const comparavel = comparavelPorPonto(pontos);
  for (const { controle, campo, padrao, lista } of COMANDOS) {
    const casou = padrao.exec(comparavel);
    if (!casou) continue;
    // Os índices são em unidades UTF-16 e o texto comparável preserva o tamanho de cada ponto.
    const resto = pontos.join("").slice(casou[0].length).replace(FIM, "").trim();
    return { controle, campo, lista, alvo: casou.groups?.alvo, comando: comparavel.slice(0, casou[0].length), resto };
  }
  return null;
}

// Pontuação ou um segundo verbo no nome indicam mais de um pedido; o delimitador da mesa nunca entra.
const OUTRO_VERBO = ["liga", "ligue", "desliga", "desligue", "ativa", "ative", "desativa", "desative", "muta", "mute", "desmuta",
  "coloca", "coloque", "bota", "bote", "poe", "ponha", "deixa", "deixe", "passa", "passe", "manda", "mande", "joga", "jogue",
  "aumenta", "aumente", "abaixa", "abaixe", "diminui", "diminua", "sobe", "suba", "desce", "desca", "baixa", "baixe", "reduz",
  "reduza", "silencia", "silencie", "libera", "libere", "tira", "tire", "retira", "retire", "toca", "toque", "carrega",
  "carregue", "grava", "grave", "pausa", "pause", "para", "pare", "abre", "abra", "fecha", "feche", "muda", "mude", "troca",
  "troque", "renomeia", "renomeie", "inclui", "inclua", "centraliza", "centralize", "seleciona", "selecione", "cadastra",
  "cadastre", "ajusta", "ajuste", "desfaz", "desfaca"].join("|");
const SEPARADOR = new RegExp(`[.,;:!?|^\\n\\r]|(?:^|\\s)(?:e|depois) (?:depois )?(?:${OUTRO_VERBO})\\b`, "i");

/** O nome novo de um canal, literal, ou `null` quando ele não se separa do resto da frase. */
export function nomeLiteral(resto) {
  return resto && !SEPARADOR.test(resto.normalize("NFD").replace(/\p{M}/gu, "")) ? resto : null;
}

const chaveDoNome = (nome) => nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const coincidentes = (itens, dito) => itens.filter((item) => chaveDoNome(item) === chaveDoNome(dito));
const semExtensao = (nome) => nome.replace(/\.[a-z0-9]{2,4}$/i, "");
/** A faixa é um arquivo: sem coincidência exata, vale o nome dito sem a extensão. */
function faixasCoincidentes(itens, dito) {
  const exatas = coincidentes(itens, dito);
  return exatas.length ? exatas : itens.filter((item) => chaveDoNome(semExtensao(item)) === chaveDoNome(dito));
}
/** Só há escolha quando exatamente um candidato coincide. */
const unico = (candidatos) => (candidatos.length === 1 ? candidatos[0] : null);
/** O trecho dito, também sem a preposição que o liga ao comando ("troca a playlist para X"). */
const alternativas = (dito) => [...new Set([dito, dito.replace(/^(?:para|pra) (?:a )?/i, "")])];
/** Todas as formas de partir o trecho em dois nomes por um separador. */
function partes(dito, separador) {
  return [...dito.matchAll(separador)].map((casou) =>
    [dito.slice(0, casou.index), dito.slice(casou.index + casou[0].length)]);
}

/** Sem show dito, o nome precisa existir em exatamente um show. */
function doShow(tipo, resto, { show, [tipo]: itens }) {
  const nosShows = (dito, shows) => shows.flatMap((nome) => coincidentes(itens.limite.opcoes[nome] ?? [], dito)
    .map((item) => ({ show: nome, [tipo]: item })));
  return unico([
    ...nosShows(resto, show.limite.opcoes),
    ...partes(resto, /\s+do show\s+/gi).flatMap(([dito, ditoDoShow]) => {
      const nome = unico(coincidentes(show.limite.opcoes, ditoDoShow));
      return nome === null ? [] : nosShows(dito, [nome]);
    }),
  ]);
}

const ESCOLHAS = {
  carregar_snapshot: (resto, campos) => doShow("snapshot", resto, campos),
  carregar_cue: (resto, campos) => doShow("cue", resto, campos),
  carregar_playlist: (resto, { playlist }) => unico(alternativas(resto)
    .flatMap((dito) => coincidentes(playlist.limite.opcoes, dito).map((nome) => ({ playlist: nome })))),
  carregar_faixa: (resto, { playlist, faixa }) => unico(partes(resto, /\s+da playlist\s+/gi)
    .flatMap(([ditoDaFaixa, ditoDaPlaylist]) => {
      const nome = unico(coincidentes(playlist.limite.opcoes, ditoDaPlaylist));
      return nome === null ? [] : faixasCoincidentes(faixa.limite.opcoes[nome] ?? [], ditoDaFaixa)
        .map((item) => ({ playlist: nome, faixa: item }));
    })),
};

/** Os campos do controle com os itens da lista que o trecho dito nomeia, ou `null`. `campos` vêm da leitura. */
export const escolherNasListas = (controle, resto, campos) => ESCOLHAS[controle](resto, campos);
