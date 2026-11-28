import { criarEspecializacaoComPorta } from './criar-especializacao-com-porta.js';

export const CODIGO_PORTA_PADRAO_ENTRADA = 'PADRAO_SAIDA';

const PORTA_PADRAO = Object.freeze({
  codigo: CODIGO_PORTA_PADRAO_ENTRADA,
  nome: 'Saída padrão',
  funcaoAudio: 'saida',
});

/** Cria representação local de equipamento de entrada com porta padrão de saída. */
export function criarEquipamentoEntrada(dados) {
  return criarEspecializacaoComPorta(dados, PORTA_PADRAO);
}
