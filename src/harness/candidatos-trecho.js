/**
 * Candidatos dos parâmetros de origem `trecho`: o provedor escolhe um deles e o valor é copiado da
 * transcrição, sem correção. Nada é truncado: acima do limite, não há candidatos.
 */
import { MAXIMO_OPCOES_FECHADAS } from "./schema-parametro.js";

const MAXIMO_PALAVRAS = 6;
/** Da primeira à última letra ou número de cada sequência sem espaços. */
const PALAVRA = /[\p{L}\p{N}](?:\S*[\p{L}\p{M}\p{N}])?/gu;

const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor >= 1;

export function gerarCandidatosTrecho(transcricao, {
  maximoPalavras = MAXIMO_PALAVRAS, maximoTrechos = MAXIMO_OPCOES_FECHADAS,
} = {}) {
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
