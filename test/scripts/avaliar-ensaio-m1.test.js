import test from 'node:test';
import assert from 'node:assert/strict';
import { foraDoEscopo, resumoTeste } from '../../scripts/avaliar-ensaio-m1.js';

test('ensaio do M1 recusa alterações nos testes de referência e na configuração', () => {
  assert.deepEqual(foraDoEscopo([
    'src/interfaces/cli-leitura.js',
    'test/interfaces/cli-leitura-ensaio.test.js',
    'test/interfaces/cli-leitura-e2e.test.js',
    'package.json', '',
  ].join('\0')), ['test/interfaces/cli-leitura-e2e.test.js', 'package.json']);
});

test('ensaio do M1 exige execução sem falhas nem testes ignorados', () => {
  const resumo = '# tests 2\r\n# pass 2\r\n# fail 0\r\n# skipped 0\r\n';
  assert.equal(resumoTeste({ status: 0, stdout: resumo }, 20).passou, true);
  assert.equal(resumoTeste({ status: 0, stdout: resumo.replace('skipped 0', 'skipped 1') }, 20).passou, false);
  const falha = resumoTeste({ status: 1, stdout: 'not ok 1 - filho encerra sem resposta\n' + resumo }, 20);
  assert.equal(falha.passou, false);
  assert.deepEqual(falha.falhas, ['filho encerra sem resposta']);
  assert.equal(resumoTeste({ status: null, signal: 'SIGTERM' }, 20).passou, false);
  assert.equal(resumoTeste({ status: 0, stdout: '' }, 20).passou, false);
});
