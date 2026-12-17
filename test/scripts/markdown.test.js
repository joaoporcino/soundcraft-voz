import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ancoras, blocosDeCodigo, linhasForaDeCodigo, secao, slug } from '../../scripts/markdown.js';

test('slug segue a âncora do GitHub com acentos, código inline e link', () => {
  assert.equal(slug('Verificação executável das fronteiras'), 'verificação-executável-das-fronteiras');
  assert.equal(slug('`npm run lint` e [CI](ci.md)'), 'npm-run-lint-e-ci');
  assert.equal(slug('M1 — Piloto: voz/retorno'), 'm1--piloto-vozretorno');
});

test('âncoras numeram títulos repetidos e incluem a id de elementos HTML', () => {
  const texto = '# Situação\n## Notas\n### Notas\n<a id="marco-antigo"></a>\n## Notas #\n';
  assert.deepEqual([...ancoras(texto)], ['situação', 'notas', 'notas-1', 'notas-2', 'marco-antigo']);
});

test('títulos e âncoras em bloco de código são ignorados até a cerca de fechamento', () => {
  const texto = '````md\n# Falso\n```\n<a id="falsa"></a>\n````\n# Real\n~~~\n## Também falso\n~~~ info\n~~~\n';
  assert.deepEqual([...ancoras(texto)], ['real']);
  assert.deepEqual(linhasForaDeCodigo(texto).map(({ codigo }) => codigo), [true, true, true, true, true, false, true, true, true, true, false]);
});

test('secao devolve o trecho até o próximo título de mesmo nível ou superior', () => {
  const texto = '# A\n## B\ntexto\n### C\nmais\n## D\n';
  assert.equal(secao(texto, 'b'), '## B\ntexto\n### C\nmais');
  assert.equal(secao(texto, 'inexistente'), null);
});

test('blocos de código preservam cercas aninhadas e ignoram bloco sem fechamento', () => {
  const texto = [
    '````md', '```json', '{"exemplo":true}', '```', '````',
    '  ~~~json dados', '  {"real":true}', '   ~~~',
    '```json', '{"incompleto":true}',
  ].join('\r\n');
  assert.deepEqual(blocosDeCodigo(texto), [
    { linguagem: 'md', texto: '```json\n{"exemplo":true}\n```' },
    { linguagem: 'json', texto: '{"real":true}' },
  ]);
});
