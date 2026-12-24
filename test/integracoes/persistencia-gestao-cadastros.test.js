import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';

function banco(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-gestao-db-'));
  const b = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    b.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  b.pessoas.cadastrarPapel({ id: 'p1', codigo: 'op', nome: 'Operação' });
  b.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana', papeis: ['p1'] });
  return b;
}

test('atualizarPessoa altera só o nome e preserva opções; recusa pessoa ausente e campos extras', (t) => {
  const b = banco(t);
  assert.deepEqual(b.pessoas.atualizarPessoa('ana', { nome: 'Ana Maria' }), { id: 'ana', nome: 'Ana Maria', papeis: ['p1'], equipamentos: [] });
  assert.throws(() => b.pessoas.atualizarPessoa('ninguem', { nome: 'X' }), /não encontrada/);
  assert.throws(() => b.pessoas.atualizarPessoa('ana', { nome: 'X', papeis: [] }), /campo não permitido/);
  assert.throws(() => b.pessoas.atualizarPessoa('ana', { nome: '  ' }));
  assert.equal(b.pessoas.consultarPessoa('ana').nome, 'Ana Maria');
});

test('atualizarEquipamento altera só o nome e preserva portas; recusa ausente e campos extras', (t) => {
  const b = banco(t);
  b.equipamentos.cadastrarEquipamento({ id: 'mic', tipo: 'entrada', nome: 'Mic', portas: [{ codigo: 'p1', nome: 'P1', funcaoAudio: 'entrada' }] });
  const novo = b.equipamentos.atualizarEquipamento('mic', { nome: 'Mic 2' });
  assert.equal(novo.nome, 'Mic 2');
  assert.equal(novo.portas.length, 1);
  assert.throws(() => b.equipamentos.atualizarEquipamento('x', { nome: 'N' }), /não encontrado/);
  assert.throws(() => b.equipamentos.atualizarEquipamento('mic', { nome: 'N', portas: [] }), /campo não permitido/);
  assert.equal(b.equipamentos.atualizarEquipamento('mic', { tipo: 'saida' }).tipo, 'saida');
});

test('excluirEquipe remove equipe e vínculos de integrantes, preserva pessoas e papéis; ausente devolve false', (t) => {
  const b = banco(t);
  b.equipes.criarEquipe({ id: 'e1', codigo: 'E', nome: 'Equipe', integrantes: [{ pessoa: 'ana', papeis: ['p1'] }] });
  assert.equal(b.equipes.excluirEquipe('e1'), true);
  assert.equal(b.equipes.consultarEquipe('e1'), undefined);
  assert.equal(b.equipes.excluirEquipe('e1'), false);
  assert.equal(b.pessoas.consultarPessoa('ana').nome, 'Ana');
  assert.equal(b.pessoas.consultarPapel('p1').nome, 'Operação');
  assert.equal(b.db.prepare('PRAGMA foreign_key_check').all().length, 0);
  b.equipes.criarEquipe({ id: 'e1', codigo: 'E', nome: 'Nova', integrantes: [{ pessoa: 'ana', papeis: ['p1'] }] });
  assert.equal(b.equipes.consultarEquipe('e1').nome, 'Nova');
});

test('o papel de administrador não é excluído enquanto uma participação o tiver', (t) => {
  const b = banco(t);
  b.pessoas.cadastrarPapel({ id: 'administrador', codigo: 'administrador', nome: 'Administrador' });
  b.eventos.criarEvento({ id: 'ev', participantes: [
    { id: 'p-ana', evento: 'ev', pessoa: 'ana', papeis: ['administrador'] },
  ] });
  assert.deepEqual(b.exclusoes.excluirPapel('administrador'), { estado: 'recusado', motivo: 'ultimo_administrador' });
  assert.deepEqual(b.eventos.consultarEvento('ev').participantes[0].papeis, ['administrador']);
  assert.equal(b.pessoas.consultarPapel('administrador').nome, 'Administrador');
});
