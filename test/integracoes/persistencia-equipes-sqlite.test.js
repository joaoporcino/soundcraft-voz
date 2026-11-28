import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarPersistenciaPessoasSQLite } from '../../src/integracoes/persistencia-pessoas-sqlite.js';
import { criarPersistenciaEquipesSQLite } from '../../src/integracoes/persistencia-equipes-sqlite.js';

const TABELA_EQUIPE = 'equipe_local_experimental';
const TABELA_INTEGRANTE = 'equipe_integrante_experimental';
const TABELA_PAPEL_INTEGRANTE = 'equipe_integrante_papel_experimental';
const TABELA_PESSOA = 'pessoa_local_experimental';
const TABELA_PAPEL = 'papel_local_experimental';

function comRepositorios(callback) {
  const db = new DatabaseSync(':memory:');
  try {
    const pessoas = criarPersistenciaPessoasSQLite(db);
    const equipes = criarPersistenciaEquipesSQLite(db);
    return callback(db, pessoas, equipes);
  } finally {
    db.close();
  }
}

function cadastrarRefs(pessoas) {
  pessoas.cadastrarPapel({ id: 'pap-voz', codigo: 'VOZ', nome: 'Voz' });
  pessoas.cadastrarPapel({ id: 'pap-operacao', codigo: 'OPS', nome: 'Operação' });
  pessoas.cadastrarPessoa({ id: 'pes-1', nome: 'Ana' });
  pessoas.cadastrarPessoa({ id: 'pes-2', nome: 'Bia' });
}

function contar(db, tabela) {
  return db.prepare(`SELECT COUNT(*) AS quantidade FROM ${tabela}`).get().quantidade;
}

test('persiste equipe com integrantes e múltiplos papéis habituais', () => comRepositorios((db, pessoas, equipes) => {
  cadastrarRefs(pessoas);
  const salvo = equipes.criarEquipe({
    id: 'eqp-1',
    codigo: 'banda',
    nome: 'Banda de domingo',
    integrantes: [
      { pessoa: 'pes-1', papeis: ['pap-voz', 'pap-operacao'] },
      { pessoa: 'pes-2', papeis: ['pap-voz'] },
    ],
  });
  assert.deepEqual(salvo, {
    id: 'eqp-1', codigo: 'banda', nome: 'Banda de domingo',
    integrantes: [
      { pessoa: 'pes-1', papeis: ['pap-voz', 'pap-operacao'] },
      { pessoa: 'pes-2', papeis: ['pap-voz'] },
    ],
  });
  assert.equal(contar(db, TABELA_EQUIPE), 1);
  assert.equal(contar(db, TABELA_INTEGRANTE), 2);
  assert.equal(contar(db, TABELA_PAPEL_INTEGRANTE), 3);
  assert.equal(equipes.consultarEquipe('ausente'), undefined);
}));

test('aceita equipe vazia e não exige que papéis habituais sejam opções da pessoa', () => comRepositorios((_db, pessoas, equipes) => {
  pessoas.cadastrarPapel({ id: 'pap-equipe', codigo: 'LOCAL', nome: 'Papel equipe' });
  pessoas.cadastrarPessoa({ id: 'pes-1', nome: 'Ana', papeis: [] });
  assert.deepEqual(equipes.criarEquipe({ id: 'eqp-vazia', codigo: 'vazia', nome: 'Vazia' }), {
    id: 'eqp-vazia', codigo: 'vazia', nome: 'Vazia', integrantes: [],
  });
  assert.deepEqual(equipes.criarEquipe({
    id: 'eqp-1', codigo: 'outra', nome: 'Outra',
    integrantes: [{ pessoa: 'pes-1', papeis: ['pap-equipe'] }],
  }).integrantes, [{ pessoa: 'pes-1', papeis: ['pap-equipe'] }]);
}));

test('adiciona integrante e substitui papéis habituais mantendo ordem e cópias', () => comRepositorios((_db, pessoas, equipes) => {
  cadastrarRefs(pessoas);
  pessoas.cadastrarPapel({ id: 'pap-novo', codigo: 'NOVO', nome: 'Papel novo' });
  const original = equipes.criarEquipe({
    id: 'eqp-1', codigo: 'banda', nome: 'Banda',
    integrantes: [{ pessoa: 'pes-1', papeis: ['pap-voz'] }],
  });
  original.integrantes[0].papeis.push('mutado');
  assert.deepEqual(equipes.consultarEquipe('eqp-1').integrantes, [{ pessoa: 'pes-1', papeis: ['pap-voz'] }]);

  equipes.adicionarIntegrante('eqp-1', 'pes-2', ['pap-operacao', 'pap-voz']);
  equipes.substituirPapeisHabituais('eqp-1', 'pes-1', ['pap-novo', 'pap-operacao']);
  assert.deepEqual(equipes.consultarEquipe('eqp-1').integrantes, [
    { pessoa: 'pes-1', papeis: ['pap-novo', 'pap-operacao'] },
    { pessoa: 'pes-2', papeis: ['pap-operacao', 'pap-voz'] },
  ]);
  assert.deepEqual(equipes.substituirPapeisHabituais('eqp-1', 'pes-1', []).integrantes[0].papeis, []);
}));

test('referências de pessoa/papel ausentes e entrada duplicada recusam a criação sem gravação parcial', () => comRepositorios((db, pessoas, equipes) => {
  cadastrarRefs(pessoas);
  assert.throws(() => equipes.criarEquipe({
    id: 'eqp-persona-ausente', codigo: 'x', nome: 'X',
    integrantes: [{ pessoa: 'ausente', papeis: [] }],
  }), ReferenceError);
  assert.throws(() => equipes.criarEquipe({
    id: 'eqp-papel-ausente', codigo: 'x', nome: 'X',
    integrantes: [{ pessoa: 'pes-1', papeis: ['pap-ausente'] }],
  }), ReferenceError);
  assert.throws(() => equipes.criarEquipe({
    id: 'eqp-duplicado', codigo: 'x', nome: 'X',
    integrantes: [
      { pessoa: 'pes-1', papeis: [] },
      { pessoa: 'pes-1', papeis: [] },
    ],
  }), RangeError);
  assert.throws(() => equipes.criarEquipe({
    id: 'eqp-papel-repetido', codigo: 'x', nome: 'X',
    integrantes: [{ pessoa: 'pes-1', papeis: ['pap-voz', 'pap-voz'] }],
  }), RangeError);
  assert.equal(equipes.consultarEquipe('eqp-persona-ausente'), undefined);
  assert.equal(equipes.consultarEquipe('eqp-papel-ausente'), undefined);
  assert.equal(equipes.consultarEquipe('eqp-duplicado'), undefined);
  assert.equal(equipes.consultarEquipe('eqp-papel-repetido'), undefined);
  assert.equal(contar(db, TABELA_EQUIPE), 0);
}));

test('falha na gravação de papel desfaz equipe e vínculos de integrante', () => comRepositorios((db, pessoas, equipes) => {
  cadastrarRefs(pessoas);
  db.exec(`CREATE TRIGGER falhar_papel BEFORE INSERT ON ${TABELA_PAPEL_INTEGRANTE}
    BEGIN SELECT RAISE(ABORT, 'falha injetada em papel de equipe'); END`);
  assert.throws(() => equipes.criarEquipe({
    id: 'eqp-rollback', codigo: 'x', nome: 'X',
    integrantes: [{ pessoa: 'pes-1', papeis: ['pap-voz'] }],
  }), /falha injetada em papel de equipe/);
  assert.equal(equipes.consultarEquipe('eqp-rollback'), undefined);
  assert.equal(contar(db, TABELA_EQUIPE), 0);
  assert.equal(contar(db, TABELA_INTEGRANTE), 0);
  assert.equal(contar(db, TABELA_PAPEL_INTEGRANTE), 0);
  assert.equal(contar(db, TABELA_PESSOA), 2);
  assert.equal(contar(db, TABELA_PAPEL), 2);
}));

test('FK bloqueia relações sem pai e não apaga registros relacionados por cascata', () => comRepositorios((db, pessoas, equipes) => {
  cadastrarRefs(pessoas);
  equipes.criarEquipe({
    id: 'eqp-1', codigo: 'banda', nome: 'Banda',
    integrantes: [{ pessoa: 'pes-1', papeis: ['pap-voz'] }],
  });
  assert.throws(() => db.prepare(`INSERT INTO ${TABELA_INTEGRANTE}
    (equipe_id, ordem, pessoa_id) VALUES (?, ?, ?)`)
    .run('eqp-1', 1, 'pessoa-ausente'));
  assert.throws(() => db.prepare(`INSERT INTO ${TABELA_PAPEL_INTEGRANTE}
    (equipe_id, pessoa_id, ordem, papel_id) VALUES (?, ?, ?, ?)`)
    .run('eqp-1', 'pes-1', 1, 'pap-ausente'));
  assert.throws(() => db.prepare(`DELETE FROM ${TABELA_PESSOA} WHERE id = ?`).run('pes-1'));
  assert.throws(() => db.prepare(`DELETE FROM ${TABELA_PAPEL} WHERE id = ?`).run('pap-voz'));
  assert.equal(equipes.consultarEquipe('eqp-1').integrantes[0].papeis[0], 'pap-voz');
}));

test('rejeita campos extras e IDs duplicados sem substituir equipe existente', () => comRepositorios((_db, pessoas, equipes) => {
  pessoas.cadastrarPessoa({ id: 'pes-1', nome: 'Ana' });
  equipes.criarEquipe({ id: 'eqp-1', codigo: 'banda', nome: 'Banda' });
  assert.throws(() => equipes.criarEquipe({ id: 'eqp-1', codigo: 'outra', nome: 'Outra' }), RangeError);
  assert.throws(() => equipes.criarEquipe({ id: 'eqp-2', codigo: 'x', nome: 'X', acessos: [] }), TypeError);
  assert.throws(() => equipes.criarEquipe({
    id: 'eqp-2', codigo: 'x', nome: 'X', integrantes: [{ pessoa: 'pes-1', papeis: [], extras: true }],
  }), TypeError);
  assert.deepEqual(equipes.consultarEquipe('eqp-1'), {
    id: 'eqp-1', codigo: 'banda', nome: 'Banda', integrantes: [],
  });
}));

test('inicialização rejeita schema de papéis de integrante sem UNIQUE na ordem local', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaPessoasSQLite(db);
    criarPersistenciaEquipesSQLite(db);
    db.exec(`ALTER TABLE ${TABELA_PAPEL_INTEGRANTE} RENAME TO integrante_papel_antiga;
      CREATE TABLE ${TABELA_PAPEL_INTEGRANTE} (
        equipe_id TEXT NOT NULL, pessoa_id TEXT NOT NULL,
        ordem INTEGER NOT NULL CHECK (ordem >= 0), papel_id TEXT NOT NULL,
        PRIMARY KEY (equipe_id, pessoa_id, papel_id),
        FOREIGN KEY (equipe_id, pessoa_id)
          REFERENCES ${TABELA_INTEGRANTE}(equipe_id, pessoa_id),
        FOREIGN KEY (papel_id) REFERENCES ${TABELA_PAPEL}(id)
      );
      DROP TABLE integrante_papel_antiga;`);
    assert.throws(() => criarPersistenciaEquipesSQLite(db), /índice UNIQUE experimental ausente/);
  } finally { db.close(); }
});

test('inicialização rejeita FKs separadas no lugar da referência composta do papel de integrante', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaPessoasSQLite(db);
    criarPersistenciaEquipesSQLite(db);
    db.exec(`CREATE UNIQUE INDEX integrante_equipe_aux ON ${TABELA_INTEGRANTE}(equipe_id);
      CREATE UNIQUE INDEX integrante_pessoa_aux ON ${TABELA_INTEGRANTE}(pessoa_id);
      ALTER TABLE ${TABELA_PAPEL_INTEGRANTE} RENAME TO papel_antigo;
      CREATE TABLE ${TABELA_PAPEL_INTEGRANTE} (
        equipe_id TEXT NOT NULL, pessoa_id TEXT NOT NULL,
        ordem INTEGER NOT NULL CHECK (ordem >= 0), papel_id TEXT NOT NULL,
        PRIMARY KEY (equipe_id, pessoa_id, papel_id),
        UNIQUE (equipe_id, pessoa_id, ordem),
        FOREIGN KEY (equipe_id) REFERENCES ${TABELA_INTEGRANTE}(equipe_id),
        FOREIGN KEY (pessoa_id) REFERENCES ${TABELA_INTEGRANTE}(pessoa_id),
        FOREIGN KEY (papel_id) REFERENCES ${TABELA_PAPEL}(id)
      );
      DROP TABLE papel_antigo;`);
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.throws(() => criarPersistenciaEquipesSQLite(db), /chaves estrangeiras experimentais incompatíveis/);
  } finally { db.close(); }
});

test('consulta de equipe falha fechado quando uma FK virou órfã após inicialização', () => comRepositorios((db, pessoas, equipes) => {
  equipes.criarEquipe({ id: 'eqp-1', codigo: 'fixture', nome: 'Fixture' });
  db.exec('PRAGMA foreign_keys = OFF');
  db.prepare(`INSERT INTO ${TABELA_INTEGRANTE} (equipe_id, ordem, pessoa_id) VALUES (?, ?, ?)`)
    .run('eqp-1', 0, 'pessoa-ausente');
  db.exec('PRAGMA foreign_keys = ON');

  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 1);
  assert.throws(() => equipes.consultarEquipe('eqp-1'), /referências órfãs/);
}));

test('inicialização rejeita ação ON DELETE incompatível na FK de papel habitual', () => {
  const db = new DatabaseSync(':memory:');
  try {
    criarPersistenciaPessoasSQLite(db);
    criarPersistenciaEquipesSQLite(db);
    db.exec(`ALTER TABLE ${TABELA_PAPEL_INTEGRANTE} RENAME TO papel_antigo;
      CREATE TABLE ${TABELA_PAPEL_INTEGRANTE} (
        equipe_id TEXT NOT NULL, pessoa_id TEXT NOT NULL,
        ordem INTEGER NOT NULL CHECK (ordem >= 0), papel_id TEXT NOT NULL,
        PRIMARY KEY (equipe_id, pessoa_id, papel_id), UNIQUE (equipe_id, pessoa_id, ordem),
        FOREIGN KEY (equipe_id, pessoa_id)
          REFERENCES ${TABELA_INTEGRANTE}(equipe_id, pessoa_id),
        FOREIGN KEY (papel_id) REFERENCES ${TABELA_PAPEL}(id) ON DELETE CASCADE
      );
      DROP TABLE papel_antigo;`);
    assert.throws(() => criarPersistenciaEquipesSQLite(db), /chaves estrangeiras experimentais incompatíveis/);
  } finally { db.close(); }
});
