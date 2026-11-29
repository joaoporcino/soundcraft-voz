import test from 'node:test';
import assert from 'node:assert/strict';
import { criarIntencaoMute, criarIntencaoNivel, criarIntencaoPrePosFader } from '../../../src/dominio/mesa/envio.js';

const alvo = Object.freeze({ mesa: 'mesa-a', canal: 'canal-a', saida: 'saida-a' });
const capacidade = Object.freeze({ suportado: true, unidade: 'unidade-simulada', minimo: -20, maximo: 5 });

test('nível gera intenção independente sem alterar os argumentos', () => {
  const nivel = Object.freeze({ valor: -10, unidade: 'unidade-simulada' });
  const resultado = criarIntencaoNivel(alvo, nivel, capacidade);
  assert.deepEqual(resultado, { tipo: 'nivel', alvo, nivel });
  assert.notStrictEqual(resultado.alvo, alvo);
  assert.notStrictEqual(resultado.nivel, nivel);
});

test('limites simulados são inclusivos e fora deles são recusados', () => {
  for (const valor of [-20, 5]) assert.equal(criarIntencaoNivel(alvo, { valor, unidade: capacidade.unidade }, capacidade).nivel.valor, valor);
  for (const valor of [-21, 6]) assert.throws(() => criarIntencaoNivel(alvo, { valor, unidade: capacidade.unidade }, capacidade), RangeError);
});

test('recusa alvo, nível e capacidade inválidos ou desconhecidos', () => {
  const nivel = { valor: 0, unidade: capacidade.unidade };
  assert.throws(() => criarIntencaoNivel({ ...alvo, saida: ' ' }, nivel, capacidade), TypeError);
  for (const valor of [NaN, Infinity, '0']) assert.throws(() => criarIntencaoNivel(alvo, { ...nivel, valor }, capacidade), TypeError);
  assert.throws(() => criarIntencaoNivel(alvo, { ...nivel, unidade: 'outra' }, capacidade), RangeError);
  assert.throws(() => criarIntencaoNivel(alvo, nivel, { ...capacidade, minimo: 10 }), TypeError);
  for (const suportado of [false, undefined]) assert.throws(() => criarIntencaoNivel(alvo, nivel, { ...capacidade, suportado }), RangeError);
  assert.throws(() => criarIntencaoNivel(alvo, nivel, null), TypeError);
});

test('mute cria intenção para ambos estados e recusa dados inválidos', () => {
  for (const mute of [true, false]) assert.deepEqual(criarIntencaoMute(alvo, mute, { suportado: true }), { tipo: 'mute', alvo, mute });
  assert.throws(() => criarIntencaoMute(alvo, 'true', { suportado: true }), TypeError);
  assert.throws(() => criarIntencaoMute(alvo, true, { suportado: false }), RangeError);
  assert.throws(() => criarIntencaoMute(null, true, { suportado: true }), TypeError);
});

test('pré/pós cria intenção somente para modo explicitamente suportado', () => {
  const capacidadeModo = { suportado: true, modosPermitidos: ['PRE', 'POST'] };
  assert.deepEqual(criarIntencaoPrePosFader(alvo, 'PRE', capacidadeModo), { tipo: 'pre_pos_fader', alvo, modo: 'PRE' });
  assert.deepEqual(criarIntencaoPrePosFader(alvo, 'POST', capacidadeModo), { tipo: 'pre_pos_fader', alvo, modo: 'POST' });
  assert.throws(() => criarIntencaoPrePosFader(alvo, 'POST', { suportado: true, modosPermitidos: ['PRE'] }), RangeError);
  assert.throws(() => criarIntencaoPrePosFader(alvo, 'PROCESSAMENTO', capacidadeModo), TypeError);
  assert.throws(() => criarIntencaoPrePosFader(alvo, 'PRE', { suportado: false, modosPermitidos: ['PRE'] }), RangeError);
  assert.throws(() => criarIntencaoPrePosFader(alvo, 'PRE', { suportado: true }), TypeError);
});
