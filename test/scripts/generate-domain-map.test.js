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
