import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODIGO_PORTA_PADRAO_SAIDA,
  criarEquipamentoSaida,
} from '../../../src/dominio/equipamentos/equipamento-saida.js';

test('cria equipamento de saída com porta padrão de entrada', () => {
  assert.deepEqual(criarEquipamentoSaida({ tipo: 'caixa', nome: 'Monitor' }), {
    tipo: 'caixa',
    nome: 'Monitor',
    portas: [{ codigo: CODIGO_PORTA_PADRAO_SAIDA, nome: 'Entrada padrão', funcaoAudio: 'entrada' }],
  });
});

test('preserva uma coleção de portas adicionais e valida cada porta', () => {
  const adicional = { codigo: 'BUS-1', nome: 'Entrada alternativa', funcaoAudio: 'ambas' };
  assert.deepEqual(criarEquipamentoSaida({
    tipo: 'sistema', nome: 'Fone', portasAdicionais: [adicional],
  }).portas, [
    { codigo: CODIGO_PORTA_PADRAO_SAIDA, nome: 'Entrada padrão', funcaoAudio: 'entrada' },
    adicional,
  ]);
  assert.throws(() => criarEquipamentoSaida({
    tipo: 'sistema', nome: 'Fone', portasAdicionais: [{ codigo: 'X', nome: 'X', funcaoAudio: 'invalida' }],
  }), RangeError);
});

test('códigos da porta padrão e adicionais são comparados exatamente', () => {
  const equipamento = criarEquipamentoSaida({
    tipo: 'caixa', nome: 'Monitor',
    portasAdicionais: [{ codigo: 'padrao_entrada', nome: 'Outra', funcaoAudio: 'entrada' }],
  });
  assert.equal(equipamento.portas.length, 2);
});
