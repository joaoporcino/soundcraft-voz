import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPrePosFaderSimulado } from '../../src/integracoes/pre-pos-fader-simulada.js';

const alvo = { mesa: 'm1', canal: 'c1', saida: 's1' };
const capacidade = { suportado: true, modosPermitidos: ['PRE', 'POST'] };

test('observa fixture e aplica modo com revisão correspondente', async () => {
  const mesa = criarPrePosFaderSimulado([{ alvo, modo: 'PRE', capacidade }]);
  assert.deepEqual(await mesa.observar(alvo), { ...capacidade, revisao: '1' });
  assert.equal(await mesa.aplicarModo({ alvo, modo: 'POST', revisao: '1' }), 'aplicado_simulado');
  assert.deepEqual(mesa.consultarParaTeste(alvo), { alvo, modo: 'POST', capacidade, revisao: '2' });
});

test('conflito, suporte ausente e entradas inválidas não alteram o estado', async () => {
  const mesa = criarPrePosFaderSimulado([{ alvo, modo: 'PRE', capacidade: { suportado: true, modosPermitidos: ['PRE'] } }]);
  assert.equal(await mesa.aplicarModo({ alvo, modo: 'PRE', revisao: 'stale' }), 'conflito');
  await assert.rejects(mesa.aplicarModo({ alvo, modo: 'SIDE', revisao: '1' }), TypeError);
  await assert.rejects(mesa.aplicarModo({ alvo, modo: 'POST', revisao: '1' }), RangeError);
  assert.deepEqual(mesa.consultarParaTeste(alvo), { alvo, modo: 'PRE', capacidade: { suportado: true, modosPermitidos: ['PRE'] }, revisao: '1' });
  const indisponivel = criarPrePosFaderSimulado([{ alvo, modo: 'PRE', capacidade: { suportado: false, modosPermitidos: ['PRE'] } }]);
  await assert.rejects(indisponivel.aplicarModo({ alvo, modo: 'PRE', revisao: '1' }), RangeError);
});

test('fixture exige referências únicas e capacidade válida', () => {
  assert.throws(() => criarPrePosFaderSimulado([{ alvo, modo: 'POST', capacidade: { suportado: true, modosPermitidos: ['PRE'] } }]), RangeError);
  assert.throws(() => criarPrePosFaderSimulado([{ alvo, modo: 'PRE', capacidade: { suportado: true, modosPermitidos: ['PRE', 'SIDE'] } }]), TypeError);
  assert.throws(() => criarPrePosFaderSimulado([{ alvo, modo: 'PRE', capacidade }, { alvo, modo: 'POST', capacidade }]), TypeError);
});
