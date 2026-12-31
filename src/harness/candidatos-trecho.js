/**
 * Candidatos dos parâmetros de origem `trecho`: o provedor escolhe um deles e o valor é copiado da
 * transcrição, sem correção. Nada é truncado: acima do limite, não há candidatos.
 */
import { MAXIMO_OPCOES_FECHADAS } from "./schema-parametro.js";

const MAXIMO_PALAVRAS = 6;
const MINIMO_PALAVRAS = 4;
/** Da primeira à última letra ou número de cada sequência sem espaços. */
const PALAVRA = /[\p{L}\p{N}](?:\S*[\p{L}\p{M}\p{N}])?/gu;

const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor >= 1;

/** Frase longa: trechos mais curtos, até o mínimo que ainda cobre um nome de quatro palavras. */
function comReducao(transcricao, maximoTrechos) {
  let resultado;
  for (let maximoPalavras = MAXIMO_PALAVRAS; maximoPalavras >= MINIMO_PALAVRAS; maximoPalavras -= 1) {
    resultado = gerarCandidatosTrecho(transcricao, { maximoPalavras, maximoTrechos });
    if (resultado.erro !== "limite") return resultado;
  }
  return resultado;
}

export function gerarCandidatosTrecho(transcricao, {
  maximoPalavras, maximoTrechos = MAXIMO_OPCOES_FECHADAS,
} = {}) {
  if (maximoPalavras === undefined) return comReducao(transcricao, maximoTrechos);
  if (typeof transcricao !== "string" || transcricao.trim() === "" || !inteiroPositivo(maximoPalavras)
    || !inteiroPositivo(maximoTrechos) || maximoTrechos > MAXIMO_OPCOES_FECHADAS) {
    return { valido: false, erro: "entrada_invalida" };
  }
  const palavras = [...transcricao.matchAll(PALAVRA)];
  const trechos = new Set();
  for (let inicio = 0; inicio < palavras.length; inicio += 1) {
    for (let fim = inicio; fim < Math.min(palavras.length, inicio + maximoPalavras); fim += 1) {
      trechos.add(transcricao.slice(palavras[inicio].index, palavras[fim].index + palavras[fim][0].length));
      if (trechos.size > maximoTrechos) return { valido: false, erro: "limite" };
    }
  }
  return { valido: true, trechos: [...trechos] };
}

/**
 * Conserva o recorte atual enquanto ele cabe numa pergunta. Para frases maiores, gera todos os trechos
 * de até quatro palavras sem truncar. A soma dos bytes dos candidatos é um limite inferior do corpo
 * que o Jev receberia; acima do limite da composição de voz, nenhuma paginação caberia no transporte.
 */
export function gerarCandidatosTrechoPaginados(transcricao) {
  const normal = gerarCandidatosTrecho(transcricao);
  if (normal.erro !== "limite") return normal;
  const palavras = [...transcricao.matchAll(PALAVRA)];
  const trechos = new Set();
  let bytes = 0;
  for (let inicio = 0; inicio < palavras.length; inicio += 1) {
    for (let fim = inicio; fim < Math.min(palavras.length, inicio + MINIMO_PALAVRAS); fim += 1) {
      const trecho = transcricao.slice(palavras[inicio].index, palavras[fim].index + palavras[fim][0].length);
      if (trechos.has(trecho)) continue;
      bytes += Buffer.byteLength(trecho, "utf8");
      if (bytes > 65536) return { valido: false, erro: "limite" };
      trechos.add(trecho);
    }
  }
  return { valido: true, trechos: [...trechos] };
}
