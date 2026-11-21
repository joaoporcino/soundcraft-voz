import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { createMixedQueryAdapter } from '../src/mixed-query-adapter.js';

const decision = target => ({ intent: 'query', target, action: 'none', value: null, relative: false, clarification: null });
async function setup({ create = true } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mixed-query-'));
  const file = path.join(dir, 'registry.sqlite');
  if (create) {
    const db = openRegistry(file);
    db.createSession('Ensaio'); const group = db.addTeam('Louvor');
    const person = db.addPerson('Ana'), mic = db.addEquipment({ name: 'Mic', kind: 'microfone', color: 'Azul' });
    db.addSignalPoint({ type: 'equipment', label: 'Mic', equipmentId: mic.id, direction: 'output' });
    db.addTeamMember({ teamId: group.id, personId: person.id });
    db.close();
  }
  return { dir, file, adapter: createMixedQueryAdapter({ registryPath: file }), async close() { await rm(dir, { recursive: true, force: true }); } };
}
const item = (id, text, target, order = 0) => ({ id, order, text, decision: decision(target) });

test('prepara consultas heterogêneas sem escrita e revisa identidade de sessão, grupo e ponto', async () => {
  const ctx = await setup();
  try {
    const result = ctx.adapter.prepare({ items: [
      item('s', 'mostrar formação da sessão "Ensaio"', 'formacao'),
      item('g', 'listar integrantes do grupo "Louvor"', 'integrantes', 1),
      item('p', 'consultar caminho do ponto "Mic" na sessão id 1', 'caminho', 2),
      item('e', 'listar equipamentos de cor "Azul"', 'equipamentos', 3),
    ] });
    assert.equal(result.status, 'review');
    assert.deepEqual(result.review.items.map(x => x.target), ['formacao', 'integrantes', 'caminho', 'equipamentos']);
    assert.equal(result.review.items[0].identities.ref.name, 'Ensaio');
    assert.equal(result.review.items[1].identities.ref.name, 'Louvor');
    assert.equal(result.review.items[2].identities.point.name, 'Mic');
    assert.equal(Object.isFrozen(result.review.items[0].identities), true);
    const db = openRegistry(ctx.file, { readOnly: true });
    assert.equal(db.listPeople().length, 1); db.close();
  } finally { await ctx.close(); }
});

test('executa apenas sob autorização vinculada à revisão e retorna dados atuais ao chamador', async () => {
  const ctx = await setup();
  try {
    const review = ctx.adapter.prepare({ items: [item('g', 'listar integrantes do grupo "Louvor"', 'integrantes')] }).review;
    assert.equal(ctx.adapter.authorize(review, 'g', { authorized: false }).status, 'denied');
    const grant = ctx.adapter.authorize(review, 'g', { authorized: true });
    assert.equal(grant.status, 'authorized');
    const db = openRegistry(ctx.file); const person = db.addPerson('Bia'); db.addTeamMember({ teamId: 1, personId: person.id }); db.close();
    const result = ctx.adapter.dispatch(grant.capability, { authorized: true });
    assert.equal(result.status, 'ok');
    assert.deepEqual(result.items.map(x => x.personName), ['Ana', 'Bia']);
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: true }).status, 'denied');
  } finally { await ctx.close(); }
});

test('recusa referências ambíguas/ausentes e alterações concorrentes de identidade', async () => {
  const ctx = await setup();
  try {
    const db = openRegistry(ctx.file); db.createSession('ENSAIO'); db.close();
    const ambiguous = ctx.adapter.prepare({ items: [item('x', 'mostrar formação da sessão "Ensaio"', 'formacao')] });
    assert.equal(ambiguous.status, 'clarification'); assert.equal(ambiguous.reason, 'reference_ambiguous');
    const absent = ctx.adapter.prepare({ items: [item('x', 'listar integrantes do grupo "Ninguém"', 'integrantes')] });
    assert.equal(absent.reason, 'reference_not_found');
    const review = ctx.adapter.prepare({ items: [item('x', 'mostrar formação da sessão id 1', 'formacao')] }).review;
    const grant = ctx.adapter.authorize(review, 'x', { authorized: true });
    const writer = new DatabaseSync(ctx.file); writer.prepare('UPDATE sessions SET name=? WHERE id=?').run('Outro', 1); writer.close();
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: true }).status, 'stale');
  } finally { await ctx.close(); }
});

test('valida texto, parâmetros, decisão e autorização antes de ler; banco ausente não é criado', async () => {
  const ctx = await setup();
  try {
    for (const bad of [
      item('x', 'mostrar formação da sessão Ensaio', 'formacao'),
      item('x', 'listar equipamentos de cor azul', 'equipamentos'),
      item('x', 'listar equipamentos de cor "Azul"', 'pessoas'),
      { ...item('x', 'listar pessoas', 'pessoas'), decision: { ...decision('pessoas'), extra: 1 } },
      item('x', 'listar pessoas e listar grupos', 'pessoas'),
    ]) assert.equal(ctx.adapter.prepare({ items: [bad] }).status, 'failed');
    assert.equal(ctx.adapter.prepare({ items: [] }).status, 'invalid-batch');
    const review = ctx.adapter.prepare({ items: [item('x', 'listar pessoas', 'pessoas')] }).review;
    const grant = ctx.adapter.authorize(review, 'x', { authorized: true });
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: false }).status, 'denied');
  } finally { await ctx.close(); }
  const missing = await setup({ create: false });
  try { assert.equal(missing.adapter.prepare({ items: [item('x', 'listar pessoas', 'pessoas')] }).status, 'failed'); }
  finally { await missing.close(); }
});
