/**
 * Conteúdo gravado de um pedido ou de uma sessão de escuta: formato, revisão e redução por tipo.
 * Contrato: docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#o-que-é-guardado.
 */
import { codigo, contagem, exigir, instanteUtc, inteiroPositivo, medida, projetar, texto } from "./campos-registro.js";

export const VERSAO_GRAVACAO = "soundcraft.gravacao_voz.v1";
export const VERSAO_REVISAO = "soundcraft.revisao_gravacao_voz.v1";
export const TIPOS_CONTEUDO = Object.freeze(["frase", "contexto", "audio"]);
export const MODOS_GRAVACAO = Object.freeze(["texto", "pedidos", "sessao"]);
export const SITUACOES_GRAVACAO = Object.freeze(["em_curso", "completa", "incompleta"]);
export const MARCACOES = Object.freeze([
  "certo", "ouviu_errado", "entendeu_errado", "recusou_certo", "nao_era_pedido", "nao_ouviu",
]);
/** PU-70: recomendações em uso até a decisão do usuário. */
export const LIMITES_GRAVACAO = Object.freeze({
  prazoMs: 30 * 24 * 60 * 60 * 1000, totalBytes: 2 * 1024 ** 3, livreBytes: 2 * 1024 ** 3,
});
const MAXIMO_TEXTO = 4000;
const ID = /^[a-z0-9][a-z0-9-]{7,63}$/;

export const idGravacaoValido = (valor) => typeof valor === "string" && ID.test(valor);
const frase = (valor) => typeof valor === "string" && valor.length <= MAXIMO_TEXTO && !/\p{Cc}/u.test(valor);
const objeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const instante = (valor) => Number.isFinite(instanteUtc(valor));
const umDe = (lista) => (valor) => lista.includes(valor);

function lerPedido(pedido) {
  exigir(objeto(pedido) && texto(pedido.pedido_id) && objeto(pedido.desfecho) && codigo(pedido.desfecho.estado));
  const { desfecho, frase: dita, contexto } = pedido;
  exigir((dita === undefined || objeto(dita)) && (contexto === undefined || objeto(contexto)));
  return {
    pedido_id: pedido.pedido_id, ...projetar(pedido, { inicio_ms: medida, fim_ms: medida }),
    desfecho: { estado: desfecho.estado, ...projetar(desfecho, { motivo: codigo }) },
    ...(dita && { frase: projetar(dita, { transcricao: frase, palavra: frase, palavra_fim: frase, texto: frase }) }),
    ...(contexto && { contexto: structuredClone(contexto) }),
  };
}

/** Confere e reduz ao formato; campo desconhecido não entra. */
export function lerGravacao(dados) {
  exigir(objeto(dados) && dados.versao === VERSAO_GRAVACAO && idGravacaoValido(dados.gravacao_id)
    && umDe(MODOS_GRAVACAO)(dados.modo) && umDe(SITUACOES_GRAVACAO)(dados.situacao) && instante(dados.iniciado_em)
    && texto(dados.pessoa_id) && inteiroPositivo(dados.via) && Array.isArray(dados.pedidos));
  return {
    versao: VERSAO_GRAVACAO, gravacao_id: dados.gravacao_id, modo: dados.modo, situacao: dados.situacao,
    iniciado_em: dados.iniciado_em, pessoa_id: dados.pessoa_id, via: dados.via,
    ...projetar(dados, { encerrado_em: instante, motivo: codigo, taxa: inteiroPositivo, duracao_ms: medida }),
    pedidos: dados.pedidos.map(lerPedido),
  };
}

function lerMarcacao(item) {
  exigir(objeto(item) && umDe(MARCACOES)(item.marcacao) && instante(item.revisado_em));
  const { marcacao, revisado_em } = item;
  exigir((marcacao === "nao_ouviu") === (item.pedido_id === undefined));
  return { marcacao, revisado_em, ...projetar(item, { pedido_id: texto, complemento: frase, posicao_ms: contagem }) };
}

export function lerRevisao(dados) {
  exigir(objeto(dados) && dados.versao === VERSAO_REVISAO && idGravacaoValido(dados.gravacao_id) && Array.isArray(dados.marcacoes));
  return { versao: VERSAO_REVISAO, gravacao_id: dados.gravacao_id, marcacoes: dados.marcacoes.map(lerMarcacao) };
}

/** Marca um pedido, ou um ponto da sessão que o sistema perdeu; marcar de novo substitui a marcação anterior. */
export function revisarGravacao({ gravacao, revisao, pedido, marcacao, complemento, posicaoMs, em }) {
  if (!MARCACOES.includes(marcacao)) throw new RangeError("marcacao_invalida");
  const dito = complemento?.trim() || undefined;
  if (dito !== undefined && !frase(dito)) throw new RangeError("complemento_invalido");
  if (["ouviu_errado", "nao_ouviu"].includes(marcacao) && !dito) throw new RangeError("complemento_obrigatorio");
  let alvo;
  if (marcacao === "nao_ouviu") {
    if (gravacao.modo !== "sessao" || pedido !== undefined) throw new RangeError("marcacao_invalida");
    if (!contagem(posicaoMs) || posicaoMs > (gravacao.duracao_ms ?? 0)) throw new RangeError("posicao_invalida");
  } else {
    if (posicaoMs !== undefined) throw new RangeError("posicao_invalida");
    alvo = pedido ?? (gravacao.pedidos.length === 1 ? gravacao.pedidos[0].pedido_id : undefined);
    if (alvo === undefined) throw new RangeError("pedido_obrigatorio");
    if (!gravacao.pedidos.some(({ pedido_id }) => pedido_id === alvo)) throw new RangeError("pedido_nao_encontrado");
  }
  const nova = { marcacao, revisado_em: em, ...(alvo !== undefined && { pedido_id: alvo }),
    ...(dito !== undefined && { complemento: dito }), ...(posicaoMs !== undefined && { posicao_ms: posicaoMs }) };
  const outras = (revisao?.marcacoes ?? []).filter((item) => (alvo !== undefined ? item.pedido_id !== alvo
    : item.pedido_id !== undefined || item.posicao_ms !== posicaoMs));
  return { versao: VERSAO_REVISAO, gravacao_id: gravacao.gravacao_id, marcacoes: [...outras, nova] };
}

export const temTipo = (gravacao, tipo) => gravacao.pedidos.some((pedido) => pedido[tipo] !== undefined);

/** A gravação sem os tipos de texto pedidos; o áudio é outro arquivo. */
export const semTipos = (gravacao, tipos) => ({ ...gravacao, pedidos: gravacao.pedidos.map((pedido) =>
  Object.fromEntries(Object.entries(pedido).filter(([nome]) => !tipos.includes(nome)))) });

/** O complemento escrito na revisão é o que a pessoa disse: sai junto com a frase. */
export const revisaoSemFrase = (revisao) => ({ ...revisao,
  marcacoes: revisao.marcacoes.map(({ complemento: _dito, ...item }) => item) });
