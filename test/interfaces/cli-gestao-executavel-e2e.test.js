import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { LIMITE_TRAVAMENTO_MS } from '../fixtures/limite-travamento.js';

const EXECUTAVEL = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));

async function soundcraft(t, argv, ambiente) {
  const filho = spawn(process.execPath, [EXECUTAVEL, ...argv, '--json'], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], signal: t.signal,
    env: { ...process.env, SOUNDCRAFT_BANCO: '', SOUNDCRAFT_OPERADOR: '', ...ambiente },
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

test('o executável cadastra e consulta pessoas no JSON em invocações separadas', { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const arquivo = path.join(diretorio(t), 'banco.json');
  criarBancoJsonTeste(arquivo);
  const ambiente = { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' };
  let r = await soundcraft(t, ['pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana'], ambiente);
  assert.deepEqual([r.codigo, r.resultado.estado], [0, 'pessoa_cadastrada']);
  r = await soundcraft(t, ['pessoa', 'consultar', '--id', 'ana'], ambiente);
  assert.deepEqual([r.codigo, r.resultado.pessoa.nome], [0, 'Ana']);
  r = await soundcraft(t, ['pessoa', 'inativar', '--id', 'ana'], ambiente);
  assert.deepEqual([r.codigo, r.resultado.estado], [0, 'pessoa_inativada']);
});

test('uma escrita recusa o JSON ausente sem criar um arquivo', { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const banco = path.join(diretorio(t), 'ausente.json');
  const r = await soundcraft(t, ['pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana'], { SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_OPERADOR: 'admin' });
  assert.equal(r.codigo, 1);
  assert.equal(r.resultado.motivo, 'cadastro_ausente');
  assert.equal(existsSync(banco), false);
});

test('sem operador a gestão é negada e o JSON permanece intacto', { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const banco = path.join(diretorio(t), 'banco.json');
  criarBancoJsonTeste(banco);
  const antes = readFileSync(banco, 'utf8');
  const r = await soundcraft(t, ['pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana'], { SOUNDCRAFT_BANCO: banco });
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /negada/);
  assert.equal(readFileSync(banco, 'utf8'), antes);
});

test('operador local cadastra etapa em evento com escala vazia e escrita sem operador é negada', { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const ambiente = { SOUNDCRAFT_BANCO: path.join(diretorio(t), 'banco.json'), SOUNDCRAFT_OPERADOR: 'tecnico' };
  criarBancoJsonTeste(ambiente.SOUNDCRAFT_BANCO);
  const criada = await soundcraft(t, ['evento', 'criar', '--id', 'culto', '--nome', 'Evento culto'], ambiente);
  assert.equal(criada.codigo, 0);
  assert.deepEqual(criada.resultado.evento.participantes, []);

  const listar = ['evento', 'etapa', 'listar', '--evento', 'culto'];
  const inicial = await soundcraft(t, listar, ambiente);
  assert.equal(inicial.codigo, 0);
  assert.deepEqual(inicial.resultado.etapas, []);
  const { encarnacao, contador } = inicial.resultado.revisao;
  const criar = ['evento', 'etapa', 'criar', '--id', 'passagem', '--nome', 'Passagem de som',
    '--encarnacao', String(encarnacao), '--revisao', String(contador), '--evento'];

  const semOperador = await soundcraft(t, [...criar, 'culto'], { ...ambiente, SOUNDCRAFT_OPERADOR: '' });
  assert.equal(semOperador.codigo, 1);
  assert.match(semOperador.stderr, /Operação negada/);
  const semEvento = await soundcraft(t, [...criar, 'ausente'], ambiente);
  assert.deepEqual([semEvento.codigo, semEvento.resultado], [1, { estado: 'recusado', motivo: 'evento_nao_encontrado' }]);

  const etapa = await soundcraft(t, [...criar, 'culto'], ambiente);
  assert.equal(etapa.codigo, 0);
  assert.deepEqual(etapa.resultado.revisao, { encarnacao, contador: contador + 1 });
  const final = await soundcraft(t, listar, ambiente);
  assert.equal(final.codigo, 0);
  assert.deepEqual(final.resultado.etapas, [{ id: 'passagem', evento: 'culto', nome: 'Passagem de som' }]);
});
