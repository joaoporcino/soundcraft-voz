import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarEquipamentoEntrada } from '../../src/dominio/equipamentos/equipamento-entrada.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';

const TABELA_EQUIPAMENTO = 'equipamento_local_experimental';
const TABELA_PORTA = 'porta_local_embutida_experimental';

function comRepositorio(callback) {
  const db = new DatabaseSync(':memory:');
  try {
    return callback(db, criarPersistenciaEquipamentosSQLite(db));
  } finally {
    db.close();
  }
}

function equipamento(id, portasAdicionais = []) {
  return { id, ...criarEquipamentoEntrada({
    tipo: 'microfone',
    nome: 'Voz principal',
    portasAdicionais,
  }) };
}

test('cadastra equipamento e portas padrão/adicionais na conexão SQLite em memória', () => comRepositorio((_db, persistencia) => {
  const dados = equipamento('eq-1', [
    { codigo: 'OUT-2', nome: 'Saída auxiliar', funcaoAudio: 'saida' },
  ]);
  const salvo = persistencia.cadastrarEquipamento(dados);

  assert.deepEqual(salvo, dados);
  assert.deepEqual(persistencia.consultarEquipamento('eq-1'), dados);
}));

test('rejeita duplicidade de equipamento ou de código de porta sem alterar registros', () => comRepositorio((_db, persistencia) => {
  persistencia.cadastrarEquipamento(equipamento('eq-1'));
  assert.throws(() => persistencia.cadastrarEquipamento(equipamento('eq-1')), RangeError);
  assert.throws(() => persistencia.cadastrarEquipamento(equipamento('eq-2', [
    { codigo: 'PADRAO_SAIDA', nome: 'Duplicada', funcaoAudio: 'saida' },
  ])), RangeError);
  assert.equal(persistencia.consultarEquipamento('eq-2'), undefined);
  assert.deepEqual(persistencia.consultarEquipamento('eq-1'), equipamento('eq-1'));
}));

test('chave estrangeira impede porta sem proprietário e falha de porta desfaz cadastro completo', () => comRepositorio((db, persistencia) => {
  assert.throws(() => db.prepare(`INSERT INTO ${TABELA_PORTA}
    (equipamento_id, ordem, codigo, nome, funcao_audio) VALUES (?, ?, ?, ?, ?)`)
    .run('inexistente', 0, 'P1', 'Porta', 'entrada'));
  assert.equal(persistencia.consultarEquipamento('inexistente'), undefined);

  db.exec(`CREATE TRIGGER falhar_porta BEFORE INSERT ON ${TABELA_PORTA}
    BEGIN SELECT RAISE(ABORT, 'falha de porta injetada'); END`);
  assert.throws(() => persistencia.cadastrarEquipamento(equipamento('eq-rollback', [
    { codigo: 'OUT-2', nome: 'Saída auxiliar', funcaoAudio: 'saida' },
  ])), /falha de porta injetada/);
  assert.equal(persistencia.consultarEquipamento('eq-rollback'), undefined);
  assert.equal(db.prepare(`SELECT COUNT(*) AS quantidade FROM ${TABELA_EQUIPAMENTO}`).get().quantidade, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS quantidade FROM ${TABELA_PORTA}`).get().quantidade, 0);
}));

test('roundtrip preserva campos de texto, funções de áudio e ordem das portas', () => comRepositorio((_db, persistencia) => {
  const original = equipamento(' id com espaços ', [
    { codigo: 'z-2', nome: 'Segunda porta', funcaoAudio: 'ambas' },
    { codigo: 'a-1', nome: 'Terceira porta', funcaoAudio: 'entrada' },
  ]);
  persistencia.cadastrarEquipamento(original);
  assert.deepEqual(persistencia.consultarEquipamento(' id com espaços '), original);
  assert.equal(persistencia.consultarEquipamento('ausente'), undefined);
}));

test('recusa conexão que declare banco principal baseado em arquivo sem executar SQL de criação', () => {
  let execucoes = 0;
  const arquivoFake = {
    exec() { execucoes += 1; },
    prepare(sql) {
      assert.equal(sql, 'PRAGMA database_list');
      return { all: () => [{ name: 'main', file: 'banco-ficticio.db' }] };
    },
  };
  assert.throws(() => criarPersistenciaEquipamentosSQLite(arquivoFake), TypeError);
  assert.equal(execucoes, 0);
});

test('recusa conexão injetada enquanto ela já participa de uma transação', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE marcador (valor TEXT NOT NULL)');
    db.exec('BEGIN');
    db.prepare('INSERT INTO marcador (valor) VALUES (?)').run('transação do chamador');
    const compatibilidade22_13 = {
      exec: db.exec.bind(db),
      prepare: db.prepare.bind(db),
    };
    assert.equal(Object.hasOwn(compatibilidade22_13, 'isTransaction'), false);
    assert.throws(() => criarPersistenciaEquipamentosSQLite(compatibilidade22_13), TypeError);
    assert.equal(db.prepare('SELECT COUNT(*) AS quantidade FROM marcador').get().quantidade, 1);
    db.exec('ROLLBACK');
    assert.equal(db.prepare('SELECT COUNT(*) AS quantidade FROM marcador').get().quantidade, 0);
  } finally {
    try { db.exec('ROLLBACK'); } catch { /* pode já ter sido encerrada */ }
    db.close();
  }
});

test('aceita conexão compatível sem propriedade isTransaction quando livre', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const compatibilidade22_13 = {
      exec: db.exec.bind(db),
      prepare: db.prepare.bind(db),
    };
    const persistencia = criarPersistenciaEquipamentosSQLite(compatibilidade22_13);
    assert.deepEqual(persistencia.cadastrarEquipamento(equipamento('eq-compat')), equipamento('eq-compat'));
  } finally {
    db.close();
  }
});

test('consulta e inicialização rejeitam porta órfã persistida com foreign_keys desativadas', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const persistencia = criarPersistenciaEquipamentosSQLite(db);
    db.exec('PRAGMA foreign_keys = OFF');
    db.prepare(`INSERT INTO ${TABELA_PORTA}
      (equipamento_id, ordem, codigo, nome, funcao_audio) VALUES (?, ?, ?, ?, ?)`)
      .run('equipamento-inexistente', 0, 'P1', 'Porta órfã', 'entrada');
    db.exec('PRAGMA foreign_keys = ON');

    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 1);
    assert.throws(() => persistencia.consultarEquipamento('equipamento-inexistente'), /referências órfãs/);
    assert.throws(() => criarPersistenciaEquipamentosSQLite(db), /referências órfãs/);
  } finally {
    db.close();
  }
});

test('inicialização rejeita schema de porta sem UNIQUE global na ordem declarada', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaEquipamentosSQLite(db);
    db.exec(`ALTER TABLE ${TABELA_PORTA} RENAME TO porta_antiga;
      CREATE TABLE ${TABELA_PORTA} (
        equipamento_id TEXT NOT NULL, ordem INTEGER NOT NULL CHECK (ordem >= 0),
        codigo TEXT NOT NULL, nome TEXT NOT NULL,
        funcao_audio TEXT NOT NULL CHECK (funcao_audio IN ('entrada', 'saida', 'ambas')),
        PRIMARY KEY (equipamento_id, codigo),
        FOREIGN KEY (equipamento_id) REFERENCES ${TABELA_EQUIPAMENTO}(id)
      );
      DROP TABLE porta_antiga;`);
    assert.throws(() => criarPersistenciaEquipamentosSQLite(db), /índice UNIQUE experimental ausente/);
  } finally { db.close(); }
});

test('inicialização rejeita cascata FK em portas que apagaria linhas relacionadas', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaEquipamentosSQLite(db);
    db.exec(`ALTER TABLE ${TABELA_PORTA} RENAME TO porta_antiga;
      CREATE TABLE ${TABELA_PORTA} (
        equipamento_id TEXT NOT NULL, ordem INTEGER NOT NULL CHECK (ordem >= 0),
        codigo TEXT NOT NULL, nome TEXT NOT NULL,
        funcao_audio TEXT NOT NULL CHECK (funcao_audio IN ('entrada', 'saida', 'ambas')),
        PRIMARY KEY (equipamento_id, codigo), UNIQUE (equipamento_id, ordem),
        FOREIGN KEY (equipamento_id) REFERENCES ${TABELA_EQUIPAMENTO}(id) ON DELETE CASCADE
      );
      DROP TABLE porta_antiga;`);
    assert.throws(() => criarPersistenciaEquipamentosSQLite(db), /chaves estrangeiras experimentais incompatíveis/);
  } finally { db.close(); }
});
