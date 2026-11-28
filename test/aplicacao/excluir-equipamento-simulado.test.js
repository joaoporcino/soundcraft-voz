import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { excluirEquipamentoSimulado } from '../../src/aplicacao/excluir-equipamento-simulado.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { criarPersistenciaEquipesSQLite } from '../../src/integracoes/persistencia-equipes-sqlite.js';
import { criarPersistenciaEventosSQLite } from '../../src/integracoes/persistencia-eventos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from '../../src/integracoes/persistencia-pessoas-sqlite.js';

function comFixture(callback) {
  const db = new DatabaseSync(':memory:');
  try {
    const equipamentos = criarPersistenciaEquipamentosSQLite(db);
    equipamentos.cadastrarEquipamento({ id: 'eq-alvo', tipo: 'entrada', nome: 'Alvo', portas: [
      { codigo: 'in', nome: 'Entrada', funcaoAudio: 'entrada' },
      { codigo: 'out', nome: 'Saída', funcaoAudio: 'saida' },
    ] });
    equipamentos.cadastrarEquipamento({ id: 'eq-outro', tipo: 'saida', nome: 'Outro', portas: [
      { codigo: 'out', nome: 'Saída', funcaoAudio: 'saida' },
    ] });
    const pessoas = criarPersistenciaPessoasSQLite(db);
    pessoas.cadastrarPapel({ id: 'papel-op', codigo: 'op', nome: 'Operação' });
    pessoas.cadastrarPessoa({ id: 'pessoa-1', nome: 'Ana', equipamentos: ['eq-alvo', 'eq-outro'] });
    pessoas.cadastrarPessoa({ id: 'pessoa-2', nome: 'Bia', equipamentos: ['eq-outro'] });
    const equipes = criarPersistenciaEquipesSQLite(db);
    equipes.criarEquipe({ id: 'equipe-1', codigo: 'eq', nome: 'Equipe', integrantes: [
      { pessoa: 'pessoa-1', papeis: ['papel-op'] },
    ] });
    const eventos = criarPersistenciaEventosSQLite(db);
    eventos.criarEvento({ id: 'evento-1', participantes: [
      { id: 'part-1', evento: 'evento-1', pessoa: 'pessoa-1', papeis: ['papel-op'] },
    ], usosEquipamento: [
      { id: 'uso-alvo', evento: 'evento-1', equipamento: 'eq-alvo', participante: 'part-1' },
      { id: 'uso-outro', evento: 'evento-1', equipamento: 'eq-outro' },
    ] });
    eventos.criarEvento({ id: 'evento-2', usosEquipamento: [
      { id: 'uso-outro-evento', evento: 'evento-2', equipamento: 'eq-outro' },
    ] });
    return callback({ db, equipamentos, pessoas, equipes, eventos });
  } finally {
    db.close();
  }
}

test('remove opções, usos, portas e equipamento alvo preservando cadastros e demais vínculos', () => comFixture(({
  db, equipamentos, pessoas, equipes, eventos,
}) => {
  const equipeAntes = equipes.consultarEquipe('equipe-1');
  const evento2Antes = eventos.consultarEvento('evento-2');
  assert.equal(excluirEquipamentoSimulado({ db, equipamentoId: 'eq-alvo' }), true);

  assert.equal(equipamentos.consultarEquipamento('eq-alvo'), undefined);
  assert.deepEqual(eventos.consultarEvento('evento-1'), {
    id: 'evento-1',
    participantes: [{ id: 'part-1', evento: 'evento-1', pessoa: 'pessoa-1', papeis: ['papel-op'] }],
    usosEquipamento: [{ id: 'uso-outro', evento: 'evento-1', equipamento: 'eq-outro' }],
  });
  assert.deepEqual(eventos.consultarEvento('evento-2'), evento2Antes);
  assert.deepEqual(pessoas.consultarPessoa('pessoa-1'), { id: 'pessoa-1', nome: 'Ana', papeis: [], equipamentos: ['eq-outro'] });
  assert.deepEqual(pessoas.consultarPessoa('pessoa-2'), { id: 'pessoa-2', nome: 'Bia', papeis: [], equipamentos: ['eq-outro'] });
  assert.deepEqual(equipes.consultarEquipe('equipe-1'), equipeAntes);
  assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM porta_local_embutida_experimental
    WHERE equipamento_id = 'eq-alvo'`).get().total, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM pessoa_opcao_equipamento_experimental
    WHERE equipamento_id = 'eq-alvo'`).get().total, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM evento_uso_equipamento_experimental
    WHERE equipamento_id = 'eq-alvo'`).get().total, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM pessoa_local_experimental').get().total, 2);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM evento_local_experimental').get().total, 2);
  assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM equipamento_local_experimental
    WHERE id = 'eq-outro'`).get().total, 1);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
}));

test('ID ausente retorna false, ID inválido falha e não altera registros', () => comFixture(({ db, eventos }) => {
  const antes = eventos.consultarEvento('evento-1');
  assert.equal(excluirEquipamentoSimulado({ db, equipamentoId: 'inexistente' }), false);
  assert.throws(() => excluirEquipamentoSimulado({ db, equipamentoId: ' ' }), TypeError);
  assert.deepEqual(eventos.consultarEvento('evento-1'), antes);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM equipamento_local_experimental').get().total, 2);
}));

test('conexão deve ser apenas em memória e não pode estar em transação do chamador', () => comFixture(({ db }) => {
  db.exec('BEGIN IMMEDIATE');
  assert.throws(() => excluirEquipamentoSimulado({ db, equipamentoId: 'eq-alvo' }), /fora de uma transação/);
  db.exec('ROLLBACK');
  assert.throws(() => excluirEquipamentoSimulado({ equipamentoId: 'eq-alvo' }), TypeError);
  const dbDeArquivoSimulado = {
    exec() {},
    prepare(sql) {
      assert.equal(sql, 'PRAGMA database_list');
      return { all: () => [{ file: 'banco-persistente.sqlite' }] };
    },
  };
  assert.throws(() => excluirEquipamentoSimulado({ db: dbDeArquivoSimulado, equipamentoId: 'eq-alvo' }), /exclusivamente bancos SQLite em memória/);
}));

test('falha no DELETE do equipamento reverte opções, usos e portas removidos antes', () => comFixture(({
  db, equipamentos, pessoas, eventos,
}) => {
  db.exec(`CREATE TRIGGER falhar_exclusao BEFORE DELETE ON equipamento_local_experimental
    WHEN OLD.id = 'eq-alvo'
    BEGIN SELECT RAISE(ABORT, 'falha simulada ao excluir equipamento'); END`);
  assert.throws(() => excluirEquipamentoSimulado({ db, equipamentoId: 'eq-alvo' }), /falha simulada ao excluir equipamento/);
  assert.ok(equipamentos.consultarEquipamento('eq-alvo'));
  assert.deepEqual(pessoas.consultarPessoa('pessoa-1'), {
    id: 'pessoa-1', nome: 'Ana', papeis: [], equipamentos: ['eq-alvo', 'eq-outro'],
  });
  assert.deepEqual(eventos.consultarEvento('evento-1').usosEquipamento, [
    { id: 'uso-alvo', evento: 'evento-1', equipamento: 'eq-alvo', participante: 'part-1' },
    { id: 'uso-outro', evento: 'evento-1', equipamento: 'eq-outro' },
  ]);
  assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM porta_local_embutida_experimental
    WHERE equipamento_id = 'eq-alvo'`).get().total, 2);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
}));

test('FK impede excluir diretamente equipamento que tem opções e usos', () => comFixture(({ db, equipamentos, pessoas, eventos }) => {
  assert.throws(() => db.prepare('DELETE FROM equipamento_local_experimental WHERE id = ?').run('eq-alvo'));
  assert.ok(equipamentos.consultarEquipamento('eq-alvo'));
  assert.ok(pessoas.consultarPessoa('pessoa-1').equipamentos.includes('eq-alvo'));
  assert.ok(eventos.consultarEvento('evento-1').usosEquipamento.some(uso => uso.equipamento === 'eq-alvo'));
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
}));
