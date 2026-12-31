/**
 * Comparação das gravações com a revisão e promoção de um pedido revisado a caso só de texto.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#uso-nas-melhorias.
 */
import { pedidoDepoisDaPalavra, separarFimDoPedido } from "../voz/palavra-de-aviso.js";

export const VERSAO_CASO_VOZ = "soundcraft.caso_voz.v1";

const chaveDe = (palavra) => palavra.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palavrasDe = (texto) => [...texto.normalize("NFC").matchAll(/[\p{L}\p{N}]+/gu)]
  .map((achado) => ({ chave: chaveDe(achado[0]), inicio: achado.index, fim: achado.index + achado[0].length }));
const comparavel = (texto) => palavrasDe(texto).map(({ chave }) => chave).join(" ");

/** Sem maiúsculas, acentos, pontuação e espaços repetidos. Número por extenso não é convertido. */
export const mesmaFala = (a, b) => comparavel(a) === comparavel(b);

/**
 * O texto que o pedido devia ter; `null` quando não devia haver pedido e `undefined` quando a frase não existe mais.
 * A pessoa pode escrever o complemento com as expressões de início e fim, que não fazem parte do pedido.
 */
export function esperadoDaMarcacao(marcacao, pedido) {
  if (marcacao.marcacao === "nao_era_pedido") return null;
  if (!["ouviu_errado", "nao_ouviu"].includes(marcacao.marcacao)) return pedido?.frase?.texto;
  if (marcacao.complemento === undefined) return undefined;
  const dito = pedidoDepoisDaPalavra(marcacao.complemento, pedido?.frase?.palavra) ?? marcacao.complemento;
  return separarFimDoPedido(dito, pedido?.frase?.palavra_fim) || dito;
}

function mediana(valores) {
  const ordem = valores.filter(Number.isFinite).toSorted((a, b) => a - b);
  if (!ordem.length) return undefined;
  const meio = Math.floor(ordem.length / 2);
  return Math.round(ordem.length % 2 ? ordem[meio] : (ordem[meio - 1] + ordem[meio]) / 2);
}

export function resumirAvaliacao(itens) {
  const quantos = (condicao) => itens.filter(condicao).length;
  const deteccao = mediana(itens.map((item) => item.deteccao_ms));
  const transcricao = mediana(itens.map((item) => item.transcricao_ms));
  return {
    avaliados: itens.length,
    pedidos_perdidos: quantos(({ marcacao, obtido }) => marcacao !== "nao_era_pedido" && !obtido),
    pedidos_a_mais: quantos(({ marcacao, obtido }) => marcacao === "nao_era_pedido" && obtido),
    trechos_sem_fala: itens.reduce((total, { sem_fala }) => total + Number(sem_fala ?? 0), 0),
    transcricoes_diferentes: quantos(({ esperado, obtido }) => esperado && obtido && !mesmaFala(esperado, obtido)),
    planos_errados_aceitos: quantos(({ marcacao, conferencia }) => marcacao === "entendeu_errado" && conferencia === "aceita"),
    planos_certos_recusados: quantos(({ marcacao, conferencia }) => marcacao === "certo" && conferencia === "recusada"),
    sem_conferencia: quantos(({ conferencia }) => conferencia === "sem_conferencia"),
    sem_frase: quantos(({ esperado }) => esperado === undefined),
    tempos_ms: { ...(deteccao !== undefined && { deteccao }), ...(transcricao !== undefined && { transcricao }) },
  };
}

const ESPERADO_DO_CASO = { certo: "aceitar", entendeu_errado: "recusar", recusou_certo: "recusar", ouviu_errado: "recusar" };
const GENERICO = /^(?:meu retorno|master|retorno \d+)$/;
const NUMERACAO = /\s*\((?:canal|auxiliar) \d+\)$/;
const FICTICIOS = ["Alfa", "Beta", "Gama", "Delta", "Épsilon", "Zeta", "Eta", "Teta", "Iota", "Capa", "Lambda", "Sigma"];
/** Palavras dos próprios comandos: num nome do cadastro, não identificam ninguém. */
const VOCABULARIO = new Set([
  "canal", "retorno", "auxiliar", "aux", "voz", "vocal", "mesa", "microfone", "mic", "som", "volume", "nivel", "master",
  "principal", "mute", "mudo", "aumentar", "aumenta", "abaixar", "abaixa", "diminuir", "diminui", "meu", "minha",
  "mais", "menos", "para", "com", "dos", "das",
]);

/** Um nome fictício por parte de rótulo; a mesma parte em canal e destino recebe o mesmo. */
function ficticiosDe({ canais = [], destinos = [] }) {
  const trocas = new Map();
  for (const [lista, tipo] of [[canais, "Canal"], [destinos, "Retorno"]]) {
    let usados = 0;
    for (const { rotulo } of lista) {
      for (const parte of rotulo.split(" ou ")) {
        const chave = comparavel(parte.replace(NUMERACAO, ""));
        if (!chave || GENERICO.test(chave) || trocas.has(chave)) continue;
        const volta = Math.floor(usados / FICTICIOS.length);
        trocas.set(chave, `${tipo} ${FICTICIOS[usados % FICTICIOS.length]}${volta ? ` ${volta + 1}` : ""}`);
        usados += 1;
      }
    }
  }
  return [...trocas].map(([chave, ficticio]) => ({ chaves: chave.split(" "), tamanho: chave.length, ficticio }))
    .toSorted((a, b) => b.chaves.length - a.chaves.length || b.tamanho - a.tamanho);
}

/** Troca por palavra inteira, do rótulo mais longo para o mais curto, sem reler o que já foi trocado. */
function trocar(texto, trocas) {
  const original = texto.normalize("NFC");
  const palavras = palavrasDe(original);
  const ocupadas = new Set();
  const achados = [];
  for (const { chaves, ficticio } of trocas) {
    for (let i = 0; i + chaves.length <= palavras.length; i += 1) {
      if (!chaves.every((chave, j) => palavras[i + j].chave === chave && !ocupadas.has(i + j))) continue;
      chaves.forEach((_, j) => ocupadas.add(i + j));
      achados.push({ inicio: palavras[i].inicio, fim: palavras[i + chaves.length - 1].fim, ficticio });
    }
  }
  return achados.toSorted((a, b) => b.inicio - a.inicio)
    .reduce((atual, { inicio, fim, ficticio }) => atual.slice(0, inicio) + ficticio + atual.slice(fim), original);
}

function trocarValores(valor, trocas) {
  if (typeof valor === "string") return trocar(valor, trocas);
  if (Array.isArray(valor)) return valor.map((item) => trocarValores(item, trocas));
  if (valor === null || typeof valor !== "object") return valor;
  return Object.fromEntries(Object.entries(valor).map(([nome, item]) => [nome, trocarValores(item, trocas)]));
}

function textosDe(valor) {
  if (typeof valor === "string") return [valor];
  return valor !== null && typeof valor === "object" ? Object.values(valor).flatMap(textosDe) : [];
}

/** Caso só de texto, sem identificador nem data. `pedido` é o `pedido_id`, dispensável quando há um só. */
export function prepararCaso({ gravacao, revisao, pedido, nomes }) {
  const id = pedido ?? (gravacao.pedidos.length === 1 ? gravacao.pedidos[0].pedido_id : undefined);
  if (id === undefined) throw new RangeError("pedido_obrigatorio");
  const alvo = gravacao.pedidos.find(({ pedido_id }) => pedido_id === id);
  if (!alvo) throw new RangeError("pedido_nao_encontrado");
  const marcacao = revisao?.marcacoes.find(({ pedido_id }) => pedido_id === id);
  if (!marcacao) throw new RangeError("gravacao_sem_revisao");
  const esperado = ESPERADO_DO_CASO[marcacao.marcacao];
  if (!esperado) throw new RangeError("marcacao_nao_promovivel");
  const texto = esperadoDaMarcacao(marcacao, alvo);
  const { contexto } = alvo;
  if (!texto || !contexto) throw new RangeError("conteudo_apagado");
  if (contexto.tipo === "cadastro" || contexto.alvo_escolhido || !contexto.plano?.length) throw new RangeError("marcacao_nao_promovivel");

  const trocas = ficticiosDe(contexto.alvos ?? {});
  const { proprio, canais = [], destinos = [] } = contexto.alvos ?? {};
  const rotulado = (item) => ({ ...item, rotulo: trocar(item.rotulo, trocas) });
  const caso = {
    versao: VERSAO_CASO_VOZ,
    texto: trocar(texto, trocas),
    alvos: {
      ...(proprio !== undefined && { proprio }),
      canais: canais.map(({ id: canal, numero, rotulo }) => rotulado({ id: canal, numero, rotulo })),
      destinos: destinos.map(({ id: destino, rotulo }) => rotulado({ id: destino, rotulo })),
    },
    ...(contexto.controles && { controles: true }),
    ...(contexto.passo !== undefined && { passo: trocarValores(contexto.passo, trocas) }),
    plano: contexto.plano.map(({ posicao, operacao_id, parametros }) =>
      ({ posicao, operacao_id, parametros: trocarValores(parametros, trocas) })),
    esperado,
  };

  const proibidas = new Set(nomes.flatMap((nome) => palavrasDe(nome).map(({ chave }) => chave))
    .filter((chave) => (chave.match(/\p{L}/gu)?.length ?? 0) >= 3 && !VOCABULARIO.has(chave)));
  const livres = [caso.texto, ...caso.alvos.canais.map(({ rotulo }) => rotulo), ...caso.alvos.destinos.map(({ rotulo }) => rotulo),
    ...textosDe(caso.passo), ...caso.plano.flatMap(({ parametros }) => textosDe(parametros))];
  if (livres.some((livre) => palavrasDe(livre).some(({ chave }) => proibidas.has(chave)))) throw new RangeError("nome_na_frase");
  return caso;
}
