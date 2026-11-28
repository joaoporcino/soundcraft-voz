import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODIGO_PORTA_PADRAO_ENTRADA,
  criarEquipamentoEntrada,
} from '../../../src/dominio/equipamentos/equipamento-entrada.js';

test('cria equipamento de entrada com porta padrão de saída', () => {
  const dados = Object.freeze({ tipo: 'microfone', nome: 'Voz principal' });
  assert.deepEqual(criarEquipamentoEntrada(dados), {
    tipo: 'microfone',
    nome: 'Voz principal',
    portas: [{ codigo: CODIGO_PORTA_PADRAO_ENTRADA, nome: 'Saída padrão', funcaoAudio: 'saida' }],
  });
  assert.deepEqual(dados, { tipo: 'microfone', nome: 'Voz principal' });
});

test('mantém portas adicionais ao lado da padrão e rejeita código local repetido', () => {
  const adicional = { codigo: 'AUX-1', nome: 'Retorno auxiliar', funcaoAudio: 'ambas' };
  assert.deepEqual(criarEquipamentoEntrada({ tipo: 'instrumento', nome: 'Teclado', portasAdicionais: [adicional] }).portas, [
    { codigo: CODIGO_PORTA_PADRAO_ENTRADA, nome: 'Saída padrão', funcaoAudio: 'saida' },
    adicional,
  ]);
  assert.throws(() => criarEquipamentoEntrada({
    tipo: 'instrumento', nome: 'Teclado',
    portasAdicionais: [{ codigo: CODIGO_PORTA_PADRAO_ENTRADA, nome: 'Outra', funcaoAudio: 'saida' }],
  }), RangeError);
});

test('rejeita forma e campos obrigatórios inválidos', () => {
  for (const dados of [null, [], 'texto']) assert.throws(() => criarEquipamentoEntrada(dados), TypeError);
  for (const campo of ['tipo', 'nome']) {
    for (const valor of [undefined, null, '', '   ', 42]) {
      assert.throws(() => criarEquipamentoEntrada({ tipo: 'mic', nome: 'Voz', [campo]: valor }), TypeError);
    }
  }
  assert.throws(() => criarEquipamentoEntrada({ tipo: 'mic', nome: 'Voz', portasAdicionais: {} }), TypeError);
  assert.throws(() => criarEquipamentoEntrada({ tipo: 'mic', nome: 'Voz', outro: true }), TypeError);
});
