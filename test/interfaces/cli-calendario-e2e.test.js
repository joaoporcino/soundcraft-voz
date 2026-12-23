import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';

const EXECUTAVEL = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const executar = promisify(execFile);
const HORA = 3_600_000;
// Fuso sem horário de verão; o horário local é o UTC menos três horas.
const FUSO = 'America/Sao_Paulo';
const local = (deslocamento) => new Date(Date.now() + deslocamento - 3 * HORA).toISOString().slice(0, 16);

async function soundcraft(banco, argv, operador = 'tecnico') {
  const env = { ...process.env, TZ: FUSO, SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_OPERADOR: operador, SOUNDCRAFT_REGISTRO: '' };
  let saida;
  try { saida = { code: 0, ...await executar(process.execPath, [EXECUTAVEL, ...argv.split(' '), '--json'], { env, windowsHide: true }) }; }
  catch (erro) { saida = erro; }
  return { codigo: saida.code, ...(saida.stdout.trim() ? JSON.parse(saida.stdout) : {}), stderr: saida.stderr };
}

test('CAL-01: ocorrências, seleção, encerramento e limite pelo executável em processos distintos', { timeout: 120_000 }, async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-calendario-cli-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const arquivo = path.join(dir, 'banco.json');
  const banco = criarBancoJsonTeste(arquivo);
  banco.eventos.criarEvento({ id: 'culto', nome: 'Culto' });
  banco.eventos.criarEvento({ id: 'ensaio', nome: 'Ensaio' });
  const rodar = (argv, operador) => soundcraft(arquivo, argv, operador);

  let r = await rodar('evento atual');
  assert.deepEqual([r.codigo, r.estado, r.origem], [0, 'recuperado', 'padrao']);

  const inicio = local(-HORA);
  const fim = local(2 * HORA);
  r = await rodar(`evento ocorrencia criar --evento culto --id domingo --inicio ${inicio} --fim ${fim}`);
  assert.deepEqual([r.codigo, r.estado, r.ocorrencia.revisao], [0, 'ocorrencia_criada', 1]);
  const antes = readFileSync(arquivo, 'utf8');
  r = await rodar(`evento ocorrencia criar --evento ensaio --id e --inicio ${local(HORA)} --fim ${local(3 * HORA)}`);
  assert.deepEqual([r.codigo, r.motivo], [1, 'ocorrencia_sobreposta']);
  r = await rodar(`evento ocorrencia remover --id domingo --revisao 1`);
  assert.deepEqual([r.codigo, r.motivo], [1, 'ocorrencia_em_andamento']);
  r = await rodar(`evento ocorrencia criar --evento culto --id semana --inicio ${local(48 * HORA)} --fim ${local(49 * HORA)}`, '');
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /negada/);
  assert.equal(readFileSync(arquivo, 'utf8'), antes);

  r = await rodar('evento atual');
  assert.deepEqual([r.codigo, r.origem, r.evento.id, r.ocorrencia.id], [0, 'ocorrencia', 'culto', 'domingo']);
  r = await rodar('evento selecionar --id culto');
  assert.deepEqual([r.codigo, r.estado], [0, 'inalterado']);
  r = await rodar('evento selecionar --id ensaio');
  assert.deepEqual([r.codigo, r.estado], [0, 'evento_selecionado']);
  r = await rodar('evento atual');
  assert.deepEqual([r.origem, r.evento.id, typeof r.selecionadoEm, typeof r.expiraEm], ['manual', 'ensaio', 'string', 'string']);
  r = await rodar('evento encerrar --evento culto');
  assert.deepEqual([r.codigo, r.motivo], [1, 'evento_divergente']);
  r = await rodar('evento encerrar');
  assert.deepEqual([r.codigo, r.estado, r.evento, r.origem], [0, 'evento_encerrado', 'ensaio', 'manual']);
  r = await rodar('evento atual');
  assert.equal(r.origem, 'padrao');
  r = await rodar('evento encerrar');
  assert.deepEqual([r.codigo, r.estado], [0, 'inalterado']);

  r = await rodar(`evento ocorrencia criar --evento culto --id semana --inicio ${local(48 * HORA)} --fim ${local(49 * HORA)}`);
  assert.equal(r.codigo, 0);
  r = await rodar(`evento ocorrencia alterar --id semana --revisao 1 --fim ${local(50 * HORA)}`);
  assert.deepEqual([r.codigo, r.estado, r.ocorrencia.revisao], [0, 'ocorrencia_alterada', 2]);
  r = await rodar(`evento ocorrencia listar --de ${local(-24 * HORA).slice(0, 10)} --ate ${local(72 * HORA).slice(0, 10)}`);
  assert.deepEqual(r.ocorrencias.map((o) => [o.id, o.situacao]), [['domingo', 'encerrada'], ['semana', 'futura']]);
  r = await rodar('evento ocorrencia remover --id semana --revisao 2');
  assert.deepEqual([r.codigo, r.estado], [0, 'ocorrencia_removida']);

  r = await rodar('instalacao limite-evento consultar');
  assert.deepEqual(r.limite, { horas: 3, revisao: 0, origem: 'padrao' });
  r = await rodar('instalacao limite-evento definir --horas 5 --revisao 0');
  assert.deepEqual([r.codigo, r.estado], [0, 'limite_salvo']);
  r = await rodar('instalacao limite-evento consultar');
  assert.deepEqual(r.limite, { horas: 5, revisao: 1, origem: 'configurado' });
});
