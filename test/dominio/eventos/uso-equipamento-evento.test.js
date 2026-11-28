import test from 'node:test';
import assert from 'node:assert/strict';
import {
  criarUsoColetivoEquipamentoEvento,
  criarUsoIndividualEquipamentoEvento,
  substituirUsosEquipamentoEvento,
  usosDoParticipante,
} from '../../../src/dominio/eventos/uso-equipamento-evento.js';

const participante = Object.freeze({ id: 'pe-1', evento: 'ev-1', pessoa: 'p-ausente', papeis: ['papel-a'] });

test('distingue uso individual, que confere evento local, de uso coletivo sem participante', () => {
  const individual = criarUsoIndividualEquipamentoEvento({
    id: 'uso-1', evento: 'ev-1', equipamento: 'eq-ausente', participante,
  });
  const coletivo = criarUsoColetivoEquipamentoEvento({ id: 'uso-2', evento: 'ev-1', equipamento: 'eq-coral' });
  assert.deepEqual(individual, { id: 'uso-1', evento: 'ev-1', equipamento: 'eq-ausente', participante: 'pe-1' });
  assert.deepEqual(coletivo, { id: 'uso-2', evento: 'ev-1', equipamento: 'eq-coral' });
  assert.equal(Object.hasOwn(coletivo, 'participante'), false);
  assert.throws(() => criarUsoIndividualEquipamentoEvento({
    id: 'uso-3', evento: 'ev-2', equipamento: 'eq', participante,
  }), RangeError);
  assert.throws(() => criarUsoColetivoEquipamentoEvento({
    id: 'uso-3', evento: 'ev-1', equipamento: 'eq', participante: undefined,
  }), TypeError);
});

test('mantém múltiplos equipamentos por pessoa e não aplica exclusividade de usuário/equipamento', () => {
  const usos = Object.freeze([
    Object.freeze({ id: 'uso-1', evento: 'ev-1', equipamento: 'eq-1', participante: 'pe-1' }),
    Object.freeze({ id: 'uso-2', evento: 'ev-1', equipamento: 'eq-2', participante: 'pe-1' }),
    Object.freeze({ id: 'uso-3', evento: 'ev-1', equipamento: 'eq-1', participante: 'pe-2' }),
    Object.freeze({ id: 'uso-4', evento: 'ev-1', equipamento: 'eq-coletivo' }),
  ]);
  assert.deepEqual(usosDoParticipante('ev-1', usos, 'pe-1').map(({ equipamento }) => equipamento), ['eq-1', 'eq-2']);
  assert.deepEqual(usosDoParticipante('ev-1', usos, 'pe-ausente'), []);
  assert.deepEqual(usosDoParticipante('ev-1', usos, 'pe-2').map(({ equipamento }) => equipamento), ['eq-1']);
});

test('substitui coleção corrente de forma imutável e preserva vários usos iguais', () => {
  const atual = Object.freeze([
    Object.freeze({ id: 'uso-a', evento: 'ev-1', equipamento: 'eq-a', participante: 'pe-1' }),
  ]);
  const nova = substituirUsosEquipamentoEvento('ev-1', [
    { id: 'uso-b', evento: 'ev-1', equipamento: 'eq-a', participante: 'pe-1' },
    { id: 'uso-c', evento: 'ev-1', equipamento: 'eq-a', participante: 'pe-1' },
  ]);
  assert.equal(nova.length, 2);
  assert.equal(atual.length, 1);
  assert.deepEqual(substituirUsosEquipamentoEvento('ev-1', []), []);
});

test('valida IDs, propriedade participante e unicidade local dos usos', () => {
  assert.throws(() => criarUsoIndividualEquipamentoEvento({ id: '', evento: 'ev-1', equipamento: 'eq', participante }), TypeError);
  assert.throws(() => criarUsoIndividualEquipamentoEvento({ id: 'u', evento: 'ev-1', equipamento: 'eq', participante: null }), TypeError);
  assert.throws(() => criarUsoColetivoEquipamentoEvento({ id: 'u', evento: 'ev', equipamento: '' }), TypeError);
  assert.throws(() => substituirUsosEquipamentoEvento('ev-1', [
    { id: 'u', evento: 'ev-1', equipamento: 'eq' },
    { id: 'u', evento: 'ev-1', equipamento: 'eq', participante: 'pe-1' },
  ]), RangeError);
  assert.throws(() => substituirUsosEquipamentoEvento('ev-1', [
    { id: 'u', evento: 'ev-2', equipamento: 'eq' },
  ]), RangeError);
  assert.throws(() => usosDoParticipante('ev-1', [], ''), TypeError);
});
