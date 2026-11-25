import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSafeParameterObservations, extractSafeParameterPaths } from '../scripts/mesa-playwright-filtros.js';

test('extrai somente caminhos conhecidos do canal escolhido sem valores', () => {
  const frame = '3:::SETD^i.16.mix^0.43\nSETD^i.16.eq.b1.gain^0.5\nSETD^i.15.mix^0.7\nSETD^i.16.aux.4.value^0';
  assert.deepEqual(extractSafeParameterPaths(frame, { channel: 17 }), ['i.16.mix', 'i.16.eq.b1.gain', 'i.16.aux.4.value']);
  assert.deepEqual(extractSafeParameterObservations('3:::SETD^i.16.mix^0.43', { channel: 17 }), [{ path: 'i.16.mix', value: 0.43 }]);
});

test('descarta senhas, textos, chaves inesperadas e valores inválidos', () => {
  for (const frame of ['3:::SETS^i.16.name^Ana', '3:::SETD^var.password^123', '3:::LOGIN^admin',
    '3:::SETD^i.16.eq.b1.gain^NaN', '3:::SETD^i.16.eq.b1.gain^0.4^segredo', 'SETD^i.16.mix^0.5']) {
    assert.deepEqual(extractSafeParameterPaths(frame, { channel: 17 }), []);
  }
});
