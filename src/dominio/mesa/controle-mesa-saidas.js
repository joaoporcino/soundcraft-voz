// Controles de automix e das mixagens (EQ gráfico).
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
import { booleano, controle, enumeracao, numero, opcional } from './controle-definicao.js';

export const GRUPOS_AUTOMIX = Object.freeze(['a', 'b', 'nenhum']);
/** O EQ gráfico da mesa tem 31 bandas. */
export const BANDAS_EQ_GRAFICO = 31;

const BANDAS = Object.fromEntries(Array.from({ length: BANDAS_EQ_GRAFICO }, (_, indice) => [
  `banda${indice + 1}-ganho-db`, opcional(numero(`Ganho da banda ${indice + 1} em dB, de -15 a 15.`)),
]));

export const CONTROLES_SAIDAS = Object.freeze({
  automix_canal: controle('automix_canal_mesa', 'canal', ['mesa', 'canal', 'automix'],
    'Define o grupo de automix e o peso de um canal de entrada.', {
      'grupo-automix': opcional(enumeracao([...GRUPOS_AUTOMIX], 'Grupo de automix: a, b ou nenhum.')),
      'peso-db': opcional(numero('Peso do canal no automix em dB, de -12 a 12.')),
    }),
  automix_mesa: controle('automix_mesa', 'mesa', ['mesa', 'automix', 'definir'],
    'Liga ou desliga os grupos de automix e ajusta o tempo de resposta.', {
      'grupo-a-ligado': opcional(booleano('true liga o automix do grupo A, false desliga.')),
      'grupo-b-ligado': opcional(booleano('true liga o automix do grupo B, false desliga.')),
      'tempo-resposta-ms': opcional(numero('Tempo de resposta do automix em milissegundos, de 20 a 4000.')),
    }, { consulta: 'geral' }),
  eq_grafico: controle('eq_grafico_mesa', 'mixagem', ['mesa', 'saida', 'eq-grafico'],
    'Ajusta o EQ gráfico de um AUX ou da principal.', {
      bypass: opcional(booleano('true retira o EQ gráfico do caminho do áudio, false o aplica.')),
      ...BANDAS,
    }),
});
