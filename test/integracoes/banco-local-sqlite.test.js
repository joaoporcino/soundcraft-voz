import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarPersistenciaEventosSQLite } from '../../src/integracoes/persistencia-eventos-sqlite.js';

function temporario(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-db-'));
  try { fn(dir); } finally { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows pode liberar handles SQLite logo após o fechamento */ } }
}

test('cria exclusivamente, fecha e reabre banco identificado com schema íntegro', () => temporario(dir => {
  const arquivo = path.join(dir, 'novo.sqlite');
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  banco.pessoas.cadastrarPapel({ id: 'papel-1', codigo: 'op', nome: 'Operação' });
  banco.pessoas.cadastrarPessoa({ id: 'pessoa-1', nome: 'Ana' });
  banco.equipamentos.cadastrarEquipamento({ id: 'eq-1', tipo: 'entrada', nome: 'Microfone', portas: [
    { codigo: 'p1', nome: 'Porta 1', funcaoAudio: 'entrada' },
  ] });
  banco.eventos.criarEvento({
    id: 'ev-1',
    participantes: [{ id: 'part-1', evento: 'ev-1', pessoa: 'pessoa-1', papeis: ['papel-1'] }],
    usosEquipamento: [{ id: 'uso-1', evento: 'ev-1', equipamento: 'eq-1', participante: 'part-1' }],
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  banco.equipes.criarEquipe({ id: 'e-1', codigo: 'E', nome: 'Equipe', integrantes: [{ pessoa: 'pessoa-1', papeis: ['papel-1'] }] });
  banco.fechar();
  const reaberto = criarBancoLocalSQLite(arquivo);
  assert.equal(reaberto.eventos.consultarUltimoEvento(), 'ev-1');
  assert.equal(reaberto.equipes.consultarEquipe('e-1').integrantes[0].pessoa, 'pessoa-1');
  assert.deepEqual(reaberto.eventos.consultarEvento('ev-1'), {
    id: 'ev-1',
    participantes: [{ id: 'part-1', evento: 'ev-1', pessoa: 'pessoa-1', papeis: ['papel-1'] }],
    usosEquipamento: [{ id: 'uso-1', evento: 'ev-1', equipamento: 'eq-1', participante: 'part-1' }],
  });
  reaberto.db.exec("CREATE TRIGGER falhar_exclusao BEFORE DELETE ON evento_local_experimental BEGIN SELECT RAISE(ABORT, 'falha simulada'); END");
  assert.throws(() => reaberto.eventos.excluirEvento('ev-1'), /falha simulada/);
  assert.equal(reaberto.eventos.consultarUltimoEvento(), 'ev-1');
  reaberto.db.exec('DROP TRIGGER falhar_exclusao');
  assert.equal(reaberto.eventos.excluirEvento('ev-1'), true);
  assert.equal(reaberto.eventos.consultarUltimoEvento(), undefined);
  reaberto.fechar();
}));

test('recusa arquivo existente na criação sem alterar seus bytes', () => temporario(dir => {
  const arquivo = path.join(dir, 'existente.sqlite');
  writeFileSync(arquivo, 'preservar');
  assert.throws(() => criarBancoLocalSQLite(arquivo, { criar: true }), /existente recusado/);
  assert.equal(readFileSync(arquivo, 'utf8'), 'preservar');
}));

test('recusa reabertura de arquivo ausente, incompleto, versão/identidade alterada e arquivo SQLite inválido', () => temporario(dir => {
  const ausente = path.join(dir, 'ausente.sqlite');
  assert.throws(() => criarBancoLocalSQLite(ausente), /não existe/);
  assert.equal(existsSync(ausente), false);
  const vazio = path.join(dir, 'vazio.sqlite');
  new DatabaseSync(vazio).close();
  assert.throws(() => criarBancoLocalSQLite(vazio));
  const arquivo = path.join(dir, 'válido.sqlite');
  const banco = criarBancoLocalSQLite(arquivo, { criar: true }); banco.fechar();
  let db = new DatabaseSync(arquivo); db.exec('PRAGMA user_version=77'); db.close();
  assert.throws(() => criarBancoLocalSQLite(arquivo), /identidade ou versão/);
  db = new DatabaseSync(arquivo); db.prepare('UPDATE _soundcraft_identidade SET identidade=?').run('outro'); db.close();
  assert.throws(() => criarBancoLocalSQLite(arquivo), /identidade ou versão/);
  const corrompido = path.join(dir, 'corrompido.sqlite'); writeFileSync(corrompido, 'não é SQLite');
  assert.throws(() => criarBancoLocalSQLite(corrompido));
}));

test('tabela ausente e referências órfãs impedem reabertura sem corrigir dados', () => temporario(dir => {
  const arquivo = path.join(dir, 'schema.sqlite');
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  banco.eventos.criarEvento({ id: 'evento' });
  banco.eventos.registrarUltimoEvento('evento');
  banco.fechar();
  let db = new DatabaseSync(arquivo);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec("UPDATE ultimo_evento_local_experimental SET evento_id='ausente'");
  db.close();
  assert.throws(() => criarBancoLocalSQLite(arquivo), /integridade SQLite inválida/);
  db = new DatabaseSync(arquivo);
  assert.equal(db.prepare('SELECT evento_id FROM ultimo_evento_local_experimental').get().evento_id, 'ausente');
  db.exec('DROP TABLE ultimo_evento_local_experimental');
  db.close();
  assert.throws(() => criarBancoLocalSQLite(arquivo), /conjunto de tabelas incompatível/);
}));

test('adapters existentes continuam recusando conexão de arquivo arbitrária', () => temporario(dir => {
  const db = new DatabaseSync(path.join(dir, 'arbitrario.sqlite'));
  try { assert.throws(() => criarPersistenciaEventosSQLite(db)); } finally { db.close(); }
}));

test('adapter de evento recusa conexão em memória com ATTACH de arquivo', () => temporario(dir => {
  const anexado = path.join(dir, 'anexado.sqlite');
  const db = new DatabaseSync(':memory:');
  try {
    db.prepare('ATTACH DATABASE ? AS externo').run(anexado);
    assert.throws(() => criarPersistenciaEventosSQLite(db), /memória/);
  } finally { db.close(); }
}));
