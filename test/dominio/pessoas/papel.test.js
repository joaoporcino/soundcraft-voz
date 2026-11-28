import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPapel } from '../../../src/dominio/pessoas/papel.js';

test('cria representação local com ID opaco, código e nome sem normalizar', () => {
  const dados = Object.freeze({ id: ' papel-1 ', codigo: 'MUSICO', nome: ' Músico ' });
  assert.deepEqual(criarPapel(dados), {
    id: ' papel-1 ',
    codigo: 'MUSICO',
    nome: ' Músico ',
  });
  assert.deepEqual(dados, { id: ' papel-1 ', codigo: 'MUSICO', nome: ' Músico ' });
});

test('aceita código não catalogado sem impor enumeração ou unicidade global', () => {
  const codigo = 'papel livre / futura configuração';
  const primeiro = criarPapel({ id: 'p-1', codigo, nome: 'Operador auxiliar' });
  const segundo = criarPapel({ id: 'p-2', codigo, nome: 'Operador de apoio' });
  assert.equal(primeiro.codigo, codigo);
  assert.equal(segundo.codigo, codigo);
});

test('exige os três textos locais não vazios', () => {
  for (const dados of [null, undefined, [], 'papel']) assert.throws(() => criarPapel(dados), TypeError);
  for (const campo of ['id', 'codigo', 'nome']) {
    for (const valor of [undefined, null, 1, '', '   ']) {
      assert.throws(() => criarPapel({ id: 'p-1', codigo: 'C1', nome: 'Nome', [campo]: valor }), TypeError);
    }
  }
});

test('não aceita nem devolve acessos ou outros campos no contrato local', () => {
  const dados = { id: 'p-1', codigo: 'C1', nome: 'Papel' };
  assert.throws(() => criarPapel({ ...dados, acessos: ['concessao-1'] }), TypeError);
  assert.throws(() => criarPapel({ ...dados, permissao: 'mesa:alterar' }), TypeError);
  assert.throws(() => criarPapel({ ...dados, [Symbol('campo-extra')]: true }), TypeError);
  assert.equal(Object.hasOwn(criarPapel(dados), 'acessos'), false);
});
