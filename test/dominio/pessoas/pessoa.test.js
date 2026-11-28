import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adicionarOpcaoEquipamento,
  adicionarOpcaoPapel,
  criarPessoa,
  temOpcaoEquipamento,
  temOpcaoPapel,
} from '../../../src/dominio/pessoas/pessoa.js';

test('cria pessoa com várias opções independentes e listas vazias por padrão', () => {
  const pessoa = criarPessoa({
    id: ' p-1 ',
    nome: ' Ana ',
    papeis: ['papel-a', 'papel-b'],
    equipamentos: ['equip-a', 'equip-b'],
  });
  assert.deepEqual(pessoa, {
    id: ' p-1 ', nome: ' Ana ',
    papeis: ['papel-a', 'papel-b'], equipamentos: ['equip-a', 'equip-b'],
  });
  assert.deepEqual(criarPessoa({ id: 'p-2', nome: 'Bia' }), {
    id: 'p-2', nome: 'Bia', papeis: [], equipamentos: [],
  });
});

test('adiciona opções sem mutação e rejeita repetição exata', () => {
  const pessoa = criarPessoa({ id: 'p1', nome: 'Ana', papeis: ['papel-a'], equipamentos: ['eq-a'] });
  const comPapel = adicionarOpcaoPapel(pessoa, 'papel-b');
  const comEquipamento = adicionarOpcaoEquipamento(pessoa, 'eq-b');

  assert.deepEqual(comPapel.papeis, ['papel-a', 'papel-b']);
  assert.deepEqual(comEquipamento.equipamentos, ['eq-a', 'eq-b']);
  assert.deepEqual(pessoa, { id: 'p1', nome: 'Ana', papeis: ['papel-a'], equipamentos: ['eq-a'] });
  assert.throws(() => adicionarOpcaoPapel(pessoa, 'papel-a'), RangeError);
  assert.throws(() => adicionarOpcaoEquipamento(pessoa, 'eq-a'), RangeError);
});

test('predicados consultam opções, com comparação exata e sem inferência adicional', () => {
  const pessoa = criarPessoa({ id: 'p1', nome: 'Ana', papeis: ['papel-a'], equipamentos: ['eq-a'] });
  assert.equal(temOpcaoPapel(pessoa, 'papel-a'), true);
  assert.equal(temOpcaoPapel(pessoa, 'PAPEL-A'), false);
  assert.equal(temOpcaoEquipamento(pessoa, 'eq-a'), true);
  assert.equal(temOpcaoEquipamento(pessoa, 'eq-b'), false);
});

test('recusa dados básicos inválidos, IDs vazios e duplicatas nas listas', () => {
  for (const dados of [null, [], undefined]) assert.throws(() => criarPessoa(dados), TypeError);
  for (const campo of ['id', 'nome']) {
    for (const valor of [undefined, null, 0, '', '  ']) {
      assert.throws(() => criarPessoa({ id: 'p1', nome: 'Ana', [campo]: valor }), TypeError);
    }
  }
  assert.throws(() => criarPessoa({ id: 'p1', nome: 'Ana', papeis: ['p1', 'p1'] }), RangeError);
  assert.throws(() => criarPessoa({ id: 'p1', nome: 'Ana', equipamentos: ['eq1', 'eq1'] }), RangeError);
  assert.throws(() => criarPessoa({ id: 'p1', nome: 'Ana', papeis: [''] }), TypeError);
});
