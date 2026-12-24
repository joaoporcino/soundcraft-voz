// Controle do DigiTech (simulador de amplificador), que a mesa tem só nas entradas 1 e 2.
// Contrato: docs/especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute
import { booleano, controle, numero, opcional } from './controle-definicao.js';

export const CONTROLES_DIGITECH = Object.freeze({
  digitech_canal: controle('digitech_canal_mesa', 'canal', ['mesa', 'canal', 'digitech'],
    'Ajusta o DigiTech (simulador de amplificador) das entradas 1 e 2.', {
      ligado: opcional(booleano('true liga o DigiTech, false desliga.')),
      ganho: opcional(numero('Ganho, de 0 a 1.')),
      nivel: opcional(numero('Nível de saída, de 0 a 1.')),
      graves: opcional(numero('Graves, de -100 a 100.')),
      medios: opcional(numero('Médios, de -100 a 100.')),
      agudos: opcional(numero('Agudos, de -100 a 100.')),
    }),
});
