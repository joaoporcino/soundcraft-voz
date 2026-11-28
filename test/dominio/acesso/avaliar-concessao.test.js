import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarConcessao } from '../../../src/dominio/acesso/avaliar-concessao.js';

const regra = (sobrescrita = {}) => ({
  papel: 'operador',
  permissao: 'campo.canal.nome.ler',
  contexto: 'evento-7',
  escopo: { mesa: 'mesa-1', canal: 'canal-2' },
  ...sobrescrita,
});

const pedido = (sobrescrita = {}) => ({
  papeis: ['operador'],
  regras: [regra()],
  permissao: 'campo.canal.nome.ler',
  contexto: 'evento-7',
  alvo: { mesa: 'mesa-1', canal: 'canal-2' },
  ...sobrescrita,
});

test('concede quando regra, papel, permissão, contexto e escopo correspondem', () => {
  assert.equal(avaliarConcessao(pedido()), true);
});

test('acumula concessões de qualquer papel atribuído', () => {
  assert.equal(avaliarConcessao(pedido({
    papeis: ['tecnico', 'operador'],
    regras: [regra({ papel: 'tecnico' })],
  })), true);
});

test('nega se não existir concessão ou se papel, permissão ou contexto divergirem', () => {
  assert.equal(avaliarConcessao(pedido({ regras: [] })), false);
  assert.equal(avaliarConcessao(pedido({ papeis: ['convidado'] })), false);
  assert.equal(avaliarConcessao(pedido({ permissao: 'campo.canal.nome.alterar' })), false);
  assert.equal(avaliarConcessao(pedido({ contexto: 'evento-8' })), false);
});

test('escopo requer o mesmo conjunto exato de chaves e valores', () => {
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: 'mesa-1' } })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: 'mesa-1', canal: 'outro' } })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: 'mesa-1', canal: 'canal-2', via: 'v1' } })), false);
  assert.equal(avaliarConcessao(pedido({ regras: [regra({ escopo: {} })] })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { '': 'x' }, regras: [regra({ escopo: { '': 'x' } })] })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { '   ': 'x' }, regras: [regra({ escopo: { '   ': 'x' } })] })), false);
});

test('ausência ou malformação falha fechada sem lançar exceção', () => {
  assert.equal(avaliarConcessao(null), false);
  assert.equal(avaliarConcessao(pedido({ papeis: null })), false);
  assert.equal(avaliarConcessao(pedido({ alvo: { mesa: '' } })), false);
  const comGetter = Object.defineProperty({}, 'papeis', { get() { throw new Error('não deve ser avaliado'); } });
  assert.equal(avaliarConcessao(comGetter), false);
});

test('ignora formato de regra com campo extra desconhecido', () => {
  assert.equal(avaliarConcessao(pedido({ regras: [{ ...regra(), efeito: 'conceder' }] })), false);
});
