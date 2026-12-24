/**
 * Organização da camada de aplicação, lida por .dependency-cruiser.cjs e por verificar-organizacao.cjs.
 * Contrato: docs/arquitetura.md#organização-da-camada-de-aplicação.
 */

/** Módulos de casos de uso e de quais outros módulos cada um pode depender (grafo sem ciclos). */
const MODULOS = {
  acesso: [],
  equipamentos: [],
  eventos: [],
  instalacao: [],
  mesa: ['acesso'],
  pessoas: [],
  voz: ['acesso', 'mesa'],
};

/** Quantos casos de uso podem se chamar em cadeia (simples, composto, orquestrador). */
const PROFUNDIDADE_MAXIMA = 3;

/** Arquivos fora da estrutura: nenhum. A lista só diminui, então arquivo solto novo é sempre erro. */
const SOLTOS = [];

/** Casos de uso ainda sem documento próprio. A lista só diminui. */
const SEM_DOCUMENTO = [];

module.exports = { MODULOS, PROFUNDIDADE_MAXIMA, SOLTOS, SEM_DOCUMENTO };
