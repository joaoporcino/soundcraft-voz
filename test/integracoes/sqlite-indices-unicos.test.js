import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { verificarIndicesUnicos } from '../../src/integracoes/sqlite-indices-unicos.js';

test('reconhece índices UNIQUE e chaves primárias com colunas na ordem contratada', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE exemplo (
      a TEXT NOT NULL, b TEXT NOT NULL, c TEXT NOT NULL,
      PRIMARY KEY (a, b), UNIQUE (a, c)
    )`);
    assert.doesNotThrow(() => verificarIndicesUnicos(db, 'exemplo', [['a', 'b'], ['a', 'c']]));
    assert.throws(() => verificarIndicesUnicos(db, 'exemplo', [['b', 'a']]), /UNIQUE experimental ausente/);
  } finally { db.close(); }
});

test('não aceita UNIQUE parcial nem índice de expressão como constraint global', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE exemplo (a TEXT NOT NULL, b TEXT NOT NULL);
      CREATE UNIQUE INDEX parcial ON exemplo(a) WHERE b <> '';
      CREATE UNIQUE INDEX expressao ON exemplo(lower(b));`);
    assert.throws(() => verificarIndicesUnicos(db, 'exemplo', [['a']]), /UNIQUE experimental ausente/);
    assert.throws(() => verificarIndicesUnicos(db, 'exemplo', [['b']]), /UNIQUE experimental ausente/);
  } finally { db.close(); }
});

test('rejeita parâmetros de schema inválidos antes de consultar o catálogo', () => {
  const db = new DatabaseSync(':memory:');
  try {
    assert.throws(() => verificarIndicesUnicos(db, 'x; DROP TABLE x', [['id']]), TypeError);
    assert.throws(() => verificarIndicesUnicos(db, 'x', [['id DESC']]), TypeError);
    assert.throws(() => verificarIndicesUnicos(db, 'x', []), TypeError);
  } finally { db.close(); }
});
