import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createMixedQueryAdapter } from '../src/mixed-query-adapter.js';

const decision = target => ({ intent: 'query', target, action: 'none', value: null, relative: false, clarification: null });
const item = (id, text, target) => ({ id, order: 0, text, decision: decision(target) });

async function setup() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mixed-query-contracts-'));
  const file = path.join(dir, 'registry.sqlite');
  const db = openRegistry(file);
  db.createSession('Ensaio');
  const team = db.addTeam('Louvor');
  const person = db.addPerson('Ana');
  db.addTeamMember({ teamId: team.id, personId: person.id });
  const equipment = db.addEquipment({ name: 'Mic', kind: 'microfone', color: 'Azul' });
  db.addSignalPoint({ type: 'equipment', label: 'Mic', equipmentId: equipment.id, direction: 'output' });
  db.close();
  return { file, adapter: createMixedQueryAdapter({ registryPath: file }), close: () => rm(dir, { recursive: true, force: true }) };
}

const cases = [
  ['pessoas', 'listar pessoas', 'array'],
  ['equipamentos', 'mostrar equipamentos', 'array'],
  ['sessoes', 'listar sessoes', 'array'],
  ['grupos', 'mostrar grupos', 'array'],
  ['papeis', 'listar papeis', 'array'],
  ['pontos', 'mostrar pontos fisicos', 'array'],
  ['dispositivos', 'listar dispositivos fisicos', 'array'],
  ['aux', 'mostrar configuracao aux', 'object'],
  ['formacao', 'mostrar formacao da sessao "Ensaio"', 'array'],
  ['vinculos', 'listar vinculos da sessao "Ensaio"', 'array'],
  ['retornos', 'listar retornos da sessao "Ensaio"', 'array'],
  ['vinculos_retorno', 'listar vinculos de retorno da sessao "Ensaio"', 'array'],
  ['entradas_fonte', 'listar entradas de fonte da sessao "Ensaio"', 'array'],
  ['ligacoes', 'listar ligacoes da sessao "Ensaio"', 'array'],
  ['propostas_voz', 'listar propostas de voz da sessao "Ensaio"', 'array'],
  ['passagem', 'mostrar passagem da sessao "Ensaio"', 'object'],
  ['integrantes', 'listar integrantes do grupo "Louvor"', 'array'],
  ['caminho', 'consultar caminho do ponto "Mic" na sessao "Ensaio"', 'object'],
  ['equipamentos', 'listar equipamentos de cor "Azul"', 'array'],
];

test('prepara, autoriza e executa cada consulta registrada com decisão exata e forma de retorno', async t => {
  const ctx = await setup();
  t.after(ctx.close);
  for (const [target, text, shape] of cases) {
    const prepared = ctx.adapter.prepare({ items: [item(target, text, target)] });
    assert.equal(prepared.status, 'review', `${target}: ${text}`);
    assert.equal(prepared.review.items[0].target, target);
    assert.equal(prepared.review.items[0].id, target);
    assert.equal(prepared.review.items[0].order, 0);
    assert.ok(Object.isFrozen(prepared.review) && Object.isFrozen(prepared.review.items[0]));

    const authorized = ctx.adapter.authorize(prepared.review, target, { authorized: true });
    assert.equal(authorized.status, 'authorized', target);
    const result = ctx.adapter.dispatch(authorized.capability, { authorized: true });
    assert.equal(result.status, 'ok', target);
    assert.equal(result.itemId, target);
    assert.equal(result.target, target);
    if (shape === 'array') assert.ok(Array.isArray(result.items), `${target} should return an array`);
    else assert.equal(typeof result.items, 'object', `${target} should return an object`);
    if (target === 'aux') assert.deepEqual(Object.keys(result.items).sort(), ['auxCount', 'source']);
    if (target === 'caminho') assert.deepEqual(Object.keys(result.items).sort(), ['issues', 'links', 'points', 'startPointId']);
    if (target === 'equipamentos' && text.includes('de cor')) assert.ok(result.items.every(entry => entry.color === 'Azul'));
  }
});

test('nega capacidade de consulta e identifica item inexistente sem despachar', async t => {
  const ctx = await setup();
  t.after(ctx.close);
  const prepared = ctx.adapter.prepare({ items: [item('p', 'listar pessoas', 'pessoas')] });
  assert.equal(prepared.status, 'review');
  assert.equal(ctx.adapter.authorize(prepared.review, 'p', { authorized: false }).status, 'denied');
  assert.equal(ctx.adapter.authorize(prepared.review, 'missing', { authorized: true }).status, 'not-found');
  const grant = ctx.adapter.authorize(prepared.review, 'p', { authorized: true });
  assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: false }).status, 'denied');
  assert.equal(ctx.adapter.dispatch({}, { authorized: true }).status, 'denied');
});

test('pede esclarecimento para referência ausente ou sessão ambígua', async t => {
  const ctx = await setup();
  t.after(ctx.close);
  const missing = ctx.adapter.prepare({ items: [item('x', 'mostrar formacao da sessao "Desconhecida"', 'formacao')] });
  assert.equal(missing.status, 'clarification');
  assert.equal(missing.reason, 'reference_not_found');
  assert.equal(missing.reference, 'sessao');

  const db = openRegistry(ctx.file);
  db.createSession('Ensaio');
  db.close();
  const ambiguous = ctx.adapter.prepare({ items: [item('x', 'mostrar formacao da sessao "Ensaio"', 'formacao')] });
  assert.equal(ambiguous.status, 'clarification');
  assert.equal(ambiguous.reason, 'reference_ambiguous');
  assert.equal(ambiguous.reference, 'sessao');
});
