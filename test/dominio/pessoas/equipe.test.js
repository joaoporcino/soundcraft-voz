import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adicionarIntegrante,
  criarEquipe,
  papeisHabituaisDe,
  substituirPapeisHabituais,
} from '../../../src/dominio/pessoas/equipe.js';

const equipeBase = Object.freeze({
  id: 'team-1', codigo: 'banda', nome: 'Banda',
  integrantes: Object.freeze([
    Object.freeze({ pessoa: 'p-1', papeis: Object.freeze(['papel-a', 'papel-b']) }),
  ]),
});

test('cria equipe vazia ou com vários integrantes e papéis habituais', () => {
  assert.deepEqual(criarEquipe({ id: 't0', codigo: 'vazia', nome: 'Vazia' }), {
    id: 't0', codigo: 'vazia', nome: 'Vazia', integrantes: [],
  });
  assert.deepEqual(criarEquipe(equipeBase), {
    id: 'team-1', codigo: 'banda', nome: 'Banda',
    integrantes: [{ pessoa: 'p-1', papeis: ['papel-a', 'papel-b'] }],
  });
});

test('consulta papéis habituais por pessoa, com lista vazia ou ausência distinta', () => {
  assert.deepEqual(papeisHabituaisDe(equipeBase, 'p-1'), ['papel-a', 'papel-b']);
  assert.deepEqual(papeisHabituaisDe(criarEquipe({ id: 't0', codigo: 'v', nome: 'V' , integrantes: [{ pessoa: 'p-2', papeis: [] }] }), 'p-2'), []);
  assert.equal(papeisHabituaisDe(equipeBase, 'p-2'), undefined);
});

test('adiciona integrante sem mutar equipe e permite papéis fora das opções conhecidas da pessoa', () => {
  const atualizada = adicionarIntegrante(equipeBase, 'p-2', ['papel-x', 'papel-y']);
  assert.deepEqual(atualizada.integrantes, [
    { pessoa: 'p-1', papeis: ['papel-a', 'papel-b'] },
    { pessoa: 'p-2', papeis: ['papel-x', 'papel-y'] },
  ]);
  assert.equal(equipeBase.integrantes.length, 1);
  assert.throws(() => adicionarIntegrante(equipeBase, 'p-1', []), RangeError);
});

test('substitui lista habitual sem alterar os outros integrantes ou a equipe original', () => {
  const atualizada = substituirPapeisHabituais(equipeBase, 'p-1', ['papel-c']);
  assert.deepEqual(papeisHabituaisDe(atualizada, 'p-1'), ['papel-c']);
  assert.deepEqual(papeisHabituaisDe(equipeBase, 'p-1'), ['papel-a', 'papel-b']);
  assert.deepEqual(papeisHabituaisDe(substituirPapeisHabituais(equipeBase, 'p-1', []), 'p-1'), []);
  assert.throws(() => substituirPapeisHabituais(equipeBase, 'p-missing', []), RangeError);
});

test('valida IDs não vazios e duplicidade exata em integrantes e listas de papéis', () => {
  assert.throws(() => criarEquipe({ id: '', codigo: 'x', nome: 'X' }), TypeError);
  assert.throws(() => criarEquipe({ id: 't', codigo: ' ', nome: 'X' }), TypeError);
  assert.throws(() => criarEquipe({ id: 't', codigo: 'x', nome: 'X', integrantes: [
    { pessoa: 'p', papeis: [] }, { pessoa: 'p', papeis: [] },
  ] }), RangeError);
  assert.throws(() => criarEquipe({ id: 't', codigo: 'x', nome: 'X', integrantes: [
    { pessoa: 'p', papeis: ['r', 'r'] },
  ] }), RangeError);
  assert.throws(() => criarEquipe({ id: 't', codigo: 'x', nome: 'X', integrantes: [
    { pessoa: '', papeis: [] },
  ] }), TypeError);
});
