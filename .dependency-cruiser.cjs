/**
 * Grafo de dependências de src/: ciclos, módulos de casos de uso, API pública e escrita na mesa.
 * As violações existentes ficam em .dependency-cruiser-known-violations.json, que só diminui.
 * Contrato: docs/especificacoes/infra/aderencia.md#organização-da-camada-de-aplicação.
 */
const { MODULOS } = require('./scripts/modulos-aplicacao.cjs');

const CASOS = '^src/aplicacao/casos-de-uso/';
const INDEX = `${CASOS}[^/]+/index\\.js$`;
/** Destino e, até os lotes de migração, os arquivos composicao-* ainda dentro da aplicação. */
const COMPOSICAO = '^src/(composicao/|aplicacao/composicao-)';
/** Mesmos arquivos de ESCRITA_MESA, em scripts/regras-fronteiras.js. Um teste confere. */
const ESCRITA = '^src/integracoes/adapters/soundcraft-ui-(controle-retorno|fader-canal|fader-envio|mute|pontos-envio|processamento-escrita)\\.js$';

const dependenciasDeModulo = Object.entries(MODULOS).map(([modulo, permitidos]) => ({
  name: `modulo-${modulo}`,
  comment: `${modulo} só depende de: ${permitidos.join(', ') || 'nenhum outro módulo'}`,
  severity: 'error',
  from: { path: `${CASOS}${modulo}/` },
  to: { path: CASOS, pathNot: `${CASOS}(${[modulo, ...permitidos].join('|')})/` },
}));

module.exports = {
  forbidden: [
    { name: 'sem-ciclos', severity: 'error', from: {}, to: { circular: true } },
    { name: 'so-via-index-de-fora', severity: 'error',
      from: { path: '^src/', pathNot: CASOS },
      to: { path: CASOS, pathNot: INDEX } },
    { name: 'so-via-index-entre-modulos', severity: 'error',
      from: { path: `${CASOS}([^/]+)/` },
      to: { path: CASOS, pathNot: [`${CASOS}$1/`, INDEX] } },
    { name: 'sem-proprio-index', severity: 'error',
      from: { path: `${CASOS}([^/]+)/`, pathNot: INDEX },
      to: { path: `${CASOS}$1/index\\.js$` } },
    { name: 'casos-nao-conhecem-fachada', severity: 'error',
      from: { path: CASOS },
      to: { path: ['^src/(aplicacao/operacoes|integracoes|interfaces)/', COMPOSICAO] } },
    { name: 'composicao-so-para-a-entrada', severity: 'error',
      from: { path: '^src/', pathNot: [COMPOSICAO, '^src/interfaces/'] },
      to: { path: COMPOSICAO } },
    { name: 'aplicacao-nao-alcanca-escrita', severity: 'error',
      from: { path: '^src/aplicacao/', pathNot: COMPOSICAO },
      to: { path: ESCRITA, reachable: true } },
    ...dependenciasDeModulo,
  ],
  options: { doNotFollow: { path: 'node_modules' } },
};
