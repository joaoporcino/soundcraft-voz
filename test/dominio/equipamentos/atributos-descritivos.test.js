import test from 'node:test';
import assert from 'node:assert/strict';
import {
  atributosDescritivosGravados, validarAtributosDescritivos,
} from '../../../src/dominio/equipamentos/atributos-descritivos.js';

const COMPLETO = { cor: 'azul', conexao: 'sem_fio', modelo: 'SM58', fabricante: 'Shure' };

test('atributos descritivos são opcionais e só os informados são devolvidos', () => {
  assert.deepEqual(validarAtributosDescritivos({}), {});
  assert.deepEqual(validarAtributosDescritivos({ ...COMPLETO, nome: 'ignorado' }), COMPLETO);
  assert.deepEqual(validarAtributosDescritivos({ conexao: 'com_fio' }), { conexao: 'com_fio' });
});

test('atributo inválido é recusado com o nome do campo e omitido na leitura', () => {
  const invalidos = { cor: ['', ' azul', 'a'.repeat(41), 3, null], conexao: ['bluetooth', 'Sem_fio', true],
    modelo: ['a'.repeat(81), 'x\ty'], fabricante: ['', {}] };
  for (const [campo, valores] of Object.entries(invalidos)) {
    for (const valor of valores) {
      assert.throws(() => validarAtributosDescritivos({ [campo]: valor }), { message: `atributo_invalido: ${campo}` });
      assert.deepEqual(atributosDescritivosGravados({ ...COMPLETO, [campo]: valor }),
        Object.fromEntries(Object.entries(COMPLETO).filter(([chave]) => chave !== campo)));
    }
  }
});
