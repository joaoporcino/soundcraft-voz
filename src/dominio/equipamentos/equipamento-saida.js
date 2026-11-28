import { criarEspecializacaoComPorta } from './criar-especializacao-com-porta.js';

export const CODIGO_PORTA_PADRAO_SAIDA = 'PADRAO_ENTRADA';

const PORTA_PADRAO = Object.freeze({
  codigo: CODIGO_PORTA_PADRAO_SAIDA,
  nome: 'Entrada padrão',
  funcaoAudio: 'entrada',
});

/** Cria representação local de equipamento de saída com porta padrão de entrada. */
export function criarEquipamentoSaida(dados) {
  return criarEspecializacaoComPorta(dados, PORTA_PADRAO);
}
