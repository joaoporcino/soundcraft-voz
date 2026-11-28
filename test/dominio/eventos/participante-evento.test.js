import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adicionarPapelParticipante,
  criarParticipanteEvento,
  substituirPapeisParticipante,
  temPapelNoEvento,
} from '../../../src/dominio/eventos/participante-evento.js';

test('cria participante com vários papéis, preservando IDs opacos sem resolver referências', () => {
  const participante = criarParticipanteEvento({
    id: ' pe-1 ', evento: ' ev-1 ', pessoa: 'pessoa-ausente', papeis: ['papel-a', 'papel-b'],
  });
  assert.deepEqual(participante, {
    id: ' pe-1 ', evento: ' ev-1 ', pessoa: 'pessoa-ausente', papeis: ['papel-a', 'papel-b'],
  });
  assert.deepEqual(criarParticipanteEvento({ id: 'pe-2', evento: 'ev', pessoa: 'pessoa' }).papeis, []);
});

test('consulta, adiciona e substitui papéis sem mutar o participante', () => {
  const original = Object.freeze({
    id: 'pe-1', evento: 'ev-1', pessoa: 'p-1', papeis: Object.freeze(['r-1', 'r-2']),
  });
  assert.equal(temPapelNoEvento(original, 'r-1'), true);
  assert.equal(temPapelNoEvento(original, 'R-1'), false);
  assert.deepEqual(adicionarPapelParticipante(original, 'r-3').papeis, ['r-1', 'r-2', 'r-3']);
  assert.deepEqual(substituirPapeisParticipante(original, ['r-4', 'r-5']).papeis, ['r-4', 'r-5']);
  assert.deepEqual(substituirPapeisParticipante(original, []).papeis, []);
  assert.deepEqual(original.papeis, ['r-1', 'r-2']);
  assert.throws(() => adicionarPapelParticipante(original, 'r-1'), RangeError);
});

test('recusa IDs e estruturas inválidas e repetições exatas', () => {
  assert.throws(() => criarParticipanteEvento(null), TypeError);
  for (const campo of ['id', 'evento', 'pessoa']) {
    assert.throws(() => criarParticipanteEvento({ id: 'i', evento: 'e', pessoa: 'p', [campo]: ' ' }), TypeError);
  }
  assert.throws(() => criarParticipanteEvento({ id: 'i', evento: 'e', pessoa: 'p', papeis: ['r', 'r'] }), RangeError);
  assert.throws(() => substituirPapeisParticipante({ id: 'i', evento: 'e', pessoa: 'p', papeis: [] }, ['r', 'r']), RangeError);
});
