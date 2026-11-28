import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarEquipamentoEntrada } from '../../src/dominio/equipamentos/equipamento-entrada.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from '../../src/integracoes/persistencia-pessoas-sqlite.js';

const TABELA_PAPEL = 'papel_local_experimental';
const TABELA_PESSOA = 'pessoa_local_experimental';
const TABELA_OPCAO_PAPEL = 'pessoa_opcao_papel_experimental';
const TABELA_OPCAO_EQUIPAMENTO = 'pessoa_opcao_equipamento_experimental';
const TABELA_EQUIPAMENTO = 'equipamento_local_experimental';

function comRepositorios(callback) {
  const db = new DatabaseSync(':memory:');
  try {
    const persistenciaEquipamentos = criarPersistenciaEquipamentosSQLite(db);
    const persistenciaPessoas = criarPersistenciaPessoasSQLite(db);
    return callback(db, persistenciaEquipamentos, persistenciaPessoas);
  } finally {
    db.close();
  }
}

function cadastrarEquipamento(persistencia, id, nome = 'Microfone') {
  return persistencia.cadastrarEquipamento({
    id,
    ...criarEquipamentoEntrada({ tipo: 'microfone', nome }),
  });
}

function contar(db, tabela) {
  return db.prepare(`SELECT COUNT(*) AS quantidade FROM ${tabela}`).get().quantidade;
}

test('persiste papel, pessoa e opções com referências existentes e cópias independentes', () => comRepositorios((_db, equipamentos, pessoas) => {
  cadastrarEquipamento(equipamentos, 'eq-voz');
  const papel1 = pessoas.cadastrarPapel({ id: 'pap-1', codigo: 'ARTISTA', nome: 'Artista' });
  const papel2 = pessoas.cadastrarPapel({ id: 'pap-2', codigo: 'ARTISTA', nome: 'Artista convidado' });
  const pessoa = pessoas.cadastrarPessoa({
    id: 'pes-1', nome: 'Ana', papeis: [papel1.id, papel2.id], equipamentos: ['eq-voz'],
  });
  pessoa.papeis.pop();
  pessoa.equipamentos[0] = 'mutado';

  assert.equal(Object.hasOwn(pessoas.consultarPapel('pap-1'), 'acessos'), false);
  assert.deepEqual(pessoas.consultarPessoa('pes-1'), {
    id: 'pes-1', nome: 'Ana', papeis: ['pap-1', 'pap-2'], equipamentos: ['eq-voz'],
  });
  assert.equal(pessoas.consultarPapel('ausente'), undefined);
  assert.equal(pessoas.consultarPessoa('ausente'), undefined);
}));

test('cria pessoa sem listas e associa opções existentes sem conceder papel ativo', () => comRepositorios((_db, equipamentos, pessoas) => {
  cadastrarEquipamento(equipamentos, 'eq-1');
  pessoas.cadastrarPapel({ id: 'pap-1', codigo: 'C1', nome: 'Papel um' });
  pessoas.cadastrarPapel({ id: 'pap-2', codigo: 'C2', nome: 'Papel dois' });
  assert.deepEqual(pessoas.cadastrarPessoa({ id: 'pes-1', nome: 'Bia' }), {
    id: 'pes-1', nome: 'Bia', papeis: [], equipamentos: [],
  });

  pessoas.associarOpcaoPapel('pes-1', 'pap-1');
  pessoas.associarOpcaoPapel('pes-1', 'pap-2');
  pessoas.associarOpcaoEquipamento('pes-1', 'eq-1');
  assert.deepEqual(pessoas.consultarPessoa('pes-1'), {
    id: 'pes-1', nome: 'Bia', papeis: ['pap-1', 'pap-2'], equipamentos: ['eq-1'],
  });
  assert.equal(Object.hasOwn(pessoas.consultarPapel('pap-1'), 'acessos'), false);
}));

test('papel e equipamento sem origem verificável recusam pessoa inteira e mantêm FK', () => comRepositorios((db, equipamentos, pessoas) => {
  cadastrarEquipamento(equipamentos, 'eq-1');
  pessoas.cadastrarPapel({ id: 'pap-1', codigo: 'C1', nome: 'Válido' });
  assert.throws(() => pessoas.cadastrarPessoa({
    id: 'pes-invalid', nome: 'Sem origem', papeis: ['pap-1', 'pap-ausente'], equipamentos: ['eq-1'],
  }), ReferenceError);
  assert.throws(() => pessoas.cadastrarPessoa({
    id: 'pes-eq-invalid', nome: 'Equipamento ausente', papeis: ['pap-1'], equipamentos: ['eq-ausente'],
  }), ReferenceError);
  assert.equal(pessoas.consultarPessoa('pes-invalid'), undefined);
  assert.equal(pessoas.consultarPessoa('pes-eq-invalid'), undefined);
  assert.throws(() => db.prepare(`INSERT INTO ${TABELA_OPCAO_EQUIPAMENTO}
    (pessoa_id, ordem, equipamento_id) VALUES (?, ?, ?)`)
    .run('pessoa-ausente', 0, 'eq-1'));
  assert.throws(() => db.prepare(`INSERT INTO ${TABELA_OPCAO_PAPEL}
    (pessoa_id, ordem, papel_id) VALUES (?, ?, ?)`)
    .run('pessoa-ausente', 0, 'pap-1'));
}));

test('falha no vínculo de opção desfaz pessoa e todas as opções da criação', () => comRepositorios((db, equipamentos, pessoas) => {
  cadastrarEquipamento(equipamentos, 'eq-1');
  pessoas.cadastrarPapel({ id: 'pap-1', codigo: 'C1', nome: 'Válido' });
  db.exec(`CREATE TRIGGER falhar_opcao_equipamento BEFORE INSERT ON ${TABELA_OPCAO_EQUIPAMENTO}
    BEGIN SELECT RAISE(ABORT, 'falha injetada em opção equipamento'); END`);
  assert.throws(() => pessoas.cadastrarPessoa({
    id: 'pes-rollback', nome: 'Rollback', papeis: ['pap-1'], equipamentos: ['eq-1'],
  }), /falha injetada em opção equipamento/);
  assert.equal(pessoas.consultarPessoa('pes-rollback'), undefined);
  assert.equal(contar(db, TABELA_PESSOA), 0);
  assert.equal(contar(db, TABELA_OPCAO_PAPEL), 0);
  assert.equal(contar(db, TABELA_OPCAO_EQUIPAMENTO), 0);
  assert.equal(contar(db, TABELA_PAPEL), 1);
  assert.equal(contar(db, TABELA_EQUIPAMENTO), 1);
}));

test('rejeita IDs e associações duplicados sem substituir dados existentes', () => comRepositorios((_db, equipamentos, pessoas) => {
  cadastrarEquipamento(equipamentos, 'eq-1');
  pessoas.cadastrarPapel({ id: 'pap-1', codigo: 'C1', nome: 'Papel' });
  pessoas.cadastrarPessoa({ id: 'pes-1', nome: 'Ana', papeis: ['pap-1'], equipamentos: ['eq-1'] });
  assert.throws(() => pessoas.cadastrarPapel({ id: 'pap-1', codigo: 'C2', nome: 'Outro' }), RangeError);
  assert.throws(() => pessoas.cadastrarPessoa({ id: 'pes-1', nome: 'Outra pessoa' }), RangeError);
  assert.throws(() => pessoas.associarOpcaoPapel('pes-1', 'pap-1'), RangeError);
  assert.throws(() => pessoas.associarOpcaoEquipamento('pes-1', 'eq-1'), RangeError);
  assert.deepEqual(pessoas.consultarPessoa('pes-1'), {
    id: 'pes-1', nome: 'Ana', papeis: ['pap-1'], equipamentos: ['eq-1'],
  });
}));

test('recusa conexão SQLite em arquivo e conexão já transacionada antes de inicializar opções', () => {
  const arquivoFake = {
    exec() { assert.fail('não deve criar schema'); },
    prepare(sql) {
      assert.equal(sql, 'PRAGMA database_list');
      return { all: () => [{ name: 'main', file: 'falso.db' }] };
    },
  };
  assert.throws(() => criarPersistenciaPessoasSQLite(arquivoFake), TypeError);

  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE marcador (valor TEXT)');
    db.exec('BEGIN');
    db.prepare('INSERT INTO marcador (valor) VALUES (?)').run('preservar');
    assert.throws(() => criarPersistenciaPessoasSQLite(db), TypeError);
    assert.equal(db.prepare('SELECT COUNT(*) AS quantidade FROM marcador').get().quantidade, 1);
    db.exec('ROLLBACK');
    assert.equal(db.prepare('SELECT COUNT(*) AS quantidade FROM marcador').get().quantidade, 0);
  } finally {
    try { db.exec('ROLLBACK'); } catch { /* pode já ter sido encerrada */ }
    db.close();
  }
});

test('consulta e inicialização rejeitam opção órfã persistida com foreign_keys desativadas', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const pessoas = criarPersistenciaPessoasSQLite(db);
    db.exec('PRAGMA foreign_keys = OFF');
    db.prepare(`INSERT INTO ${TABELA_PESSOA} (id, nome) VALUES (?, ?)`)
      .run('pes-orfã', 'Pessoa fixture');
    db.prepare(`INSERT INTO ${TABELA_OPCAO_PAPEL} (pessoa_id, ordem, papel_id) VALUES (?, ?, ?)`)
      .run('pes-orfã', 0, 'papel-inexistente');
    db.exec('PRAGMA foreign_keys = ON');

    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 1);
    assert.throws(() => pessoas.consultarPessoa('pes-orfã'), /referências órfãs/);
    assert.throws(() => criarPersistenciaPessoasSQLite(db), /referências órfãs/);
  } finally {
    db.close();
  }
});

test('inicialização rejeita schema de opções de papel sem UNIQUE na ordem local', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaPessoasSQLite(db);
    db.exec(`ALTER TABLE ${TABELA_OPCAO_PAPEL} RENAME TO opcao_papel_antiga;
      CREATE TABLE ${TABELA_OPCAO_PAPEL} (
        pessoa_id TEXT NOT NULL, ordem INTEGER NOT NULL CHECK (ordem >= 0), papel_id TEXT NOT NULL,
        PRIMARY KEY (pessoa_id, papel_id),
        FOREIGN KEY (pessoa_id) REFERENCES ${TABELA_PESSOA}(id),
        FOREIGN KEY (papel_id) REFERENCES papel_local_experimental(id)
      );
      DROP TABLE opcao_papel_antiga;`);
    assert.throws(() => criarPersistenciaPessoasSQLite(db), /índice UNIQUE experimental ausente/);
  } finally { db.close(); }
});

test('inicialização rejeita ação de cascata incompatível na FK de opção de papel', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaPessoasSQLite(db);
    db.exec(`ALTER TABLE ${TABELA_OPCAO_PAPEL} RENAME TO opcao_papel_antiga;
      CREATE TABLE ${TABELA_OPCAO_PAPEL} (
        pessoa_id TEXT NOT NULL, ordem INTEGER NOT NULL CHECK (ordem >= 0), papel_id TEXT NOT NULL,
        PRIMARY KEY (pessoa_id, papel_id), UNIQUE (pessoa_id, ordem),
        FOREIGN KEY (pessoa_id) REFERENCES ${TABELA_PESSOA}(id),
        FOREIGN KEY (papel_id) REFERENCES ${TABELA_PAPEL}(id) ON DELETE CASCADE
      );
      DROP TABLE opcao_papel_antiga;`);
    assert.throws(() => criarPersistenciaPessoasSQLite(db), /chaves estrangeiras experimentais incompatíveis/);
  } finally { db.close(); }
});
