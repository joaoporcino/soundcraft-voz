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

/** Arquivos ainda fora da estrutura. A lista só diminui: retire o item ao mover ou remover o arquivo. */
const SOLTOS = [
  'src/aplicacao/acesso-retorno-texto.js',
  'src/aplicacao/avaliar-interpretacao.js',
  'src/aplicacao/cadastrar-patch-observado.js',
  'src/aplicacao/cadastro-instalacao.js',
  'src/aplicacao/catalogo-operacoes-piloto.js',
  'src/aplicacao/composicao-controle-retorno.js',
  'src/aplicacao/escolha-retorno-local.js',
  'src/aplicacao/nivel-envio-retorno.js',
  'src/aplicacao/retorno-texto-acl.js',
  'src/aplicacao/sessao-estado-mesa.js',
  'src/aplicacao/simular-troca-etapa.js',
];

/** Casos de uso ainda sem documento próprio. A lista só diminui. */
const SEM_DOCUMENTO = [];

module.exports = { MODULOS, PROFUNDIDADE_MAXIMA, SOLTOS, SEM_DOCUMENTO };
