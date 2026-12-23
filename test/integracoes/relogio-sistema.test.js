import test from 'node:test';
import assert from 'node:assert/strict';
import { relogioSistema } from '../../src/integracoes/relogio-sistema.js';

test('relógio do sistema devolve o instante atual em milissegundos e o fuso IANA', () => {
  const antes = Date.now();
  const agora = relogioSistema.agora();
  const depois = Date.now();
  assert.equal(typeof agora, 'number');
  assert.ok(agora >= antes && agora <= depois, 'agora() fica entre as leituras de Date.now()');
  const fuso = relogioSistema.fuso();
  assert.equal(typeof fuso, 'string');
  assert.ok(fuso.length > 0, 'fuso não vazio');
  assert.doesNotThrow(() => new Intl.DateTimeFormat('en-US', { timeZone: fuso }));
});
