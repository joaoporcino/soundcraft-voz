// Controles de automix, nome do canal, dim, matriz e EQ gráfico das mixagens.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
import { booleano, controle, enumeracao, numero, opcional, texto } from './controle-definicao.js';

export const GRUPOS_AUTOMIX = Object.freeze(['a', 'b', 'nenhum']);
/** O EQ gráfico da mesa tem 31 bandas. */
export const BANDAS_EQ_GRAFICO = 31;
/**
 * Centrais ISO de 1/3 de oitava, na ordem das bandas. O fork não publica as frequências: é uma suposição não
 * conferida na mesa, usada só para entender a frequência dita.
 */
export const FREQUENCIAS_EQ_GRAFICO = Object.freeze([20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500,
  630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]);
/** O que um bus de matriz recebe. */
export const FONTES_MATRIZ = Object.freeze(['principal',
  ...Array.from({ length: 10 }, (_, i) => `aux-${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `sub-${i + 1}`)]);
const DA_MATRIZ = 'Vale para o bus de matriz e o seu par estéreo.';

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
  nome_canal: controle('nome_canal_mesa', 'canal', ['mesa', 'canal', 'nome'],
    'Define o nome de um canal de entrada, como a mesa o mostra.', {
      nome: texto('Nome de até 20 caracteres, sem ^; a mesa o grava em maiúsculas.', (valor) => valor.toUpperCase()),
    }),
  dim: controle('dim_mesa', 'mesa', ['mesa', 'dim', 'definir'], 'Liga ou desliga o dim da principal.', {
    ligado: booleano('true atenua a principal, false volta ao nível normal.'),
  }, { consulta: 'geral' }),
  modo_matriz: controle('modo_matriz_mesa', 'saida_matriz', ['mesa', 'matriz', 'modo'],
    `Transforma um AUX em matriz ou o devolve a AUX; muda o que sai nele e não há desfazer. ${DA_MATRIZ}`, {
      matriz: booleano('true usa a saída como matriz, false como AUX.'),
    }, { semDesfazer: true }),
  envio_matriz: controle('envio_matriz_mesa', 'envio_matriz', ['mesa', 'matriz-envio', 'definir'],
    'Ajusta o que uma fonte manda para uma matriz.', {
      'nivel-db': opcional(numero('Nível em dB, de -90 a 10.')),
      mute: opcional(booleano('true silencia a fonte na matriz, false libera.')),
      'pos-processamento': opcional(booleano('true toma a fonte depois do processamento, false antes.')),
    }),
  pan_matriz: controle('pan_matriz_mesa', 'envio_matriz', ['mesa', 'matriz-envio', 'pan'],
    'Ajusta o pan de uma fonte numa matriz em par estéreo.', {
      posicao: numero('Posição do pan, de -100 (esquerda) a 100 (direita); 0 é o centro.'),
    }),
});
