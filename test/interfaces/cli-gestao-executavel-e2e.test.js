import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXECUTAVEL = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));

async function soundcraft(argv, ambiente) {
  const filho = spawn(process.execPath, [EXECUTAVEL, ...argv, '--json'], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, SOUNDCRAFT_BANCO: '', SOUNDCRAFT_BANCO_CRIAR: '', SOUNDCRAFT_OPERADOR: '', ...ambiente },
  });
  let stdout = '';
  let stderr = '';
  filho.stdout.setEncoding('utf8').on('data', (x) => { stdout += x; });
  filho.stderr.setEncoding('utf8').on('data', (x) => { stderr += x; });
  const [codigo] = await once(filho, 'close');
  return { codigo, resultado: stdout.trim() ? JSON.parse(stdout) : null, stderr };
}

function diretorio(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-exe-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  return dir;
}

test('o executável cria o banco, cadastra e consulta em invocações separadas, sem ACL na gestão', { timeout: 30_000 }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.sqlite');
  const ambiente = { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' };
  let r = await soundcraft(['pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana'], { ...ambiente, SOUNDCRAFT_BANCO_CRIAR: '1' });
  assert.deepEqual([r.codigo, r.resultado.estado], [0, 'pessoa_cadastrada']);
  r = await soundcraft(['pessoa', 'consultar', '--id', 'ana'], ambiente);
  assert.deepEqual([r.codigo, r.resultado.pessoa.nome], [0, 'Ana']);
  r = await soundcraft(['pessoa', 'inativar', '--id', 'ana'], ambiente);
  assert.deepEqual([r.codigo, r.resultado.estado], [0, 'pessoa_inativada']);
});

test('sem criação explícita um banco ausente não é criado e o comando falha', { timeout: 30_000 }, async (t) => {
  const banco = path.join(diretorio(t), 'ausente.sqlite');
  const r = await soundcraft(['pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana'], { SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_OPERADOR: 'admin' });
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /Banco local indisponível/);
});

test('sem operador a gestão é negada e sem banco configurado fica indisponível', { timeout: 30_000 }, async (t) => {
  const banco = path.join(diretorio(t), 'banco.sqlite');
  let r = await soundcraft(['pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana'], { SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_BANCO_CRIAR: '1' });
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /negada/);
  r = await soundcraft(['pessoa', 'consultar', '--id', 'ana'], { SOUNDCRAFT_OPERADOR: 'admin' });
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'cadastros_indisponiveis' }]);
});
