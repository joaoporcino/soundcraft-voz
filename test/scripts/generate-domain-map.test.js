import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projeto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const script = path.join(projeto, 'scripts/generate-domain-map.js');

test('docs:map:check aceita apenas diferença de fim de linha CRLF', async (t) => {
  const temporario = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-domain-map-'));
  t.after(() => rm(temporario, { recursive: true, force: true }));
  const entrada = path.join(temporario, 'entrada');
  const saida = path.join(temporario, 'mapa.md');
  await mkdir(entrada);
  await writeFile(path.join(entrada, 'contrato.md'), '---\nnome: fixture\n---\n', 'utf8');

  const gerar = spawnSync(process.execPath, [script, '--input', entrada, '--output', saida], { encoding: 'utf8' });
  assert.equal(gerar.status, 0, gerar.stderr);

  const gerado = await readFile(saida, 'utf8');
  await writeFile(saida, gerado.replaceAll('\n', '\r\n'), 'utf8');
  const validarCrlf = spawnSync(process.execPath, [script, '--input', entrada, '--output', saida, '--check'], { encoding: 'utf8' });
  assert.equal(validarCrlf.status, 0, validarCrlf.stderr);

  await writeFile(saida, `${gerado}conteúdo divergente\n`, 'utf8');
  const validarDivergencia = spawnSync(process.execPath, [script, '--input', entrada, '--output', saida, '--check'], { encoding: 'utf8' });
  assert.notEqual(validarDivergencia.status, 0);
  assert.match(validarDivergencia.stderr, /Mapa ausente ou desatualizado/);
});

test('mapa é idêntico com LF e CRLF e inventaria apenas contratos de blocos JSON reais', async (t) => {
  const raiz = await mkdtemp(path.join(os.tmpdir(), 'soundcraft-mapa-contratos-'));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const entrada = path.join(raiz, 'entrada');
  const saida = path.join(raiz, 'mapa.md');
  await mkdir(entrada);
  const contrato = (id) => JSON.stringify({ formato: 'soundcraft.entidade.v1', id, estado: 'proposto', campos: [] });
  const cabecalho = (data) => [
    '---', 'nome: "Fixture"', 'resumo: "Contrato"', 'status: "em_construcao"',
    `ultima_alteracao: "${data}"`, 'links_referencia: []', '---',
  ];
  const arquivos = [
    ['a.md', [...cabecalho('2026-03-01'), 'ultima_alteracao: "2099-01-01"',
      '~~~~md', '```json', contrato('ficticio'), '```', '~~~~',
      '~~~json', contrato('ativo'), '~~~']],
    ['b.md', [...cabecalho('2099-03-01'), '# Documento sem contrato']],
  ];
  async function escrever(terminador) {
    for (const [nome, linhas] of arquivos) {
      await writeFile(path.join(entrada, nome), [...linhas, ''].join(terminador), 'utf8');
    }
  }
  function gerar(...args) {
    return spawnSync(process.execPath, [script, '--input', entrada, '--output', saida, ...args], { encoding: 'utf8' });
  }
  await escrever('\n');
  const primeira = gerar();
  assert.equal(primeira.status, 0, primeira.stderr);
  const esperado = await readFile(saida, 'utf8');
  assert.match(esperado, /ultima_alteracao: "2026-03-01"/);
  assert.match(esperado, /\[ativo\]/);
  assert.doesNotMatch(esperado, /ficticio|2099/);

  await escrever('\r\n');
  const segunda = gerar();
  assert.equal(segunda.status, 0, segunda.stderr);
  assert.equal(await readFile(saida, 'utf8'), esperado);
  assert.equal(gerar('--check').status, 0);
});
