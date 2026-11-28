import test from 'node:test';
import assert from 'node:assert/strict';
import { validarFuncaoAudio } from '../../../src/dominio/equipamentos/funcao-audio.js';

test('aceita e preserva os valores de função de áudio documentados', () => {
  for (const valor of ['entrada', 'saida', 'ambas']) {
    assert.equal(validarFuncaoAudio(valor), valor);
  }
});

test('recusa tipos que não sejam texto', () => {
  for (const valor of [undefined, null, 1, {}, []]) {
    assert.throws(() => validarFuncaoAudio(valor), TypeError);
  }
});

test('recusa textos não definidos sem normalizá-los', () => {
  for (const valor of ['', 'Entrada', 'saída', 'entrada ', 'nenhuma']) {
    assert.throws(() => validarFuncaoAudio(valor), RangeError);
  }
});
