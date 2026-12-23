import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXECUTAVEL = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const AUSENTE = path.join(os.tmpdir(), `soundcraft-tui-sem-tty-${process.pid}.json`);

async function soundcraft(argv) {
  const filho = spawn(process.execPath, [EXECUTAVEL, ...argv], {
    windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, SOUNDCRAFT_BANCO: AUSENTE, SOUNDCRAFT_OPERADOR: 'admin' },
  });
  let stdout = '';
  let stderr = '';
  filho.stdout.setEncoding('utf8').on('data', (x) => { stdout += x; });
  filho.stderr.setEncoding('utf8').on('data', (x) => { stderr += x; });
  const [codigo] = await once(filho, 'close');
  return { codigo, stdout, stderr };
}

test('o executável recusa o terminal administrativo sem TTY com mensagem legível e código 1', { timeout: 30_000 }, async () => {
  const r = await soundcraft(['tui']);
  assert.equal(r.codigo, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /exige um terminal interativo \(TTY\)/);
  assert.equal(r.stderr.includes(String.fromCharCode(27)), false);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
  assert.equal(existsSync(AUSENTE), false);
});

test('o executável mostra a ajuda do terminal e recusa argumentos com código 2', { timeout: 30_000 }, async () => {
  const ajuda = await soundcraft(['tui', '--help']);
  assert.deepEqual([ajuda.codigo, ajuda.stderr], [0, '']);
  assert.match(ajuda.stdout, /Uso: soundcraft tui/);
  const invalido = await soundcraft(['tui', '--banco', 'x']);
  assert.deepEqual([invalido.codigo, invalido.stdout], [2, '']);
  assert.match(invalido.stderr, /não aceita argumentos/);
});

test('a ajuda da raiz do executável menciona o terminal administrativo', { timeout: 30_000 }, async () => {
  const r = await soundcraft(['--help']);
  assert.deepEqual([r.codigo, r.stderr], [0, '']);
  assert.match(r.stdout, /soundcraft tui/);
});
