import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { createMixedRegistryAdapter } from '../src/mixed-registry-adapter.js';

async function setup({ create = true } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mixed-registry-'));
  const file = path.join(dir, 'registry.sqlite');
  if (create) openRegistry(file).close();
  return { dir, file, adapter: createMixedRegistryAdapter({ registryPath: file }), async close() { await rm(dir, { recursive: true, force: true }); } };
}
const utterance = 'muta canal 3 e cadastrar pessoa "Ana" e criar equipamento "Mic" tipo "condensador"';

test('prepara revisão imutável, com homônimos, sem gravar nem chamar fornecedor', async () => {
  const ctx = await setup();
  try {
    const db = openRegistry(ctx.file); db.addPerson('ANA'); db.close();
    const result = ctx.adapter.prepare({ text: utterance });
    assert.equal(result.status, 'review');
    assert.equal(Object.isFrozen(result.review), true);
    assert.equal(Object.isFrozen(result.review.items[0].creation), true);
    assert.equal(result.review.items[0].matches[0].name, 'ANA');
    const verify = openRegistry(ctx.file);
    assert.deepEqual(verify.listPeople().map(x => x.name), ['ANA']);
    assert.deepEqual(verify.listEquipment(), []); verify.close();
    assert.equal(ctx.adapter.prepare({ text: utterance }).status, 'review');
  } finally { await ctx.close(); }
});

test('recusa lote forjado, repetição de categoria e banco ausente', async () => {
  const ctx = await setup();
  try {
    assert.equal(ctx.adapter.prepare({ text: 'criar pessoa "Ana" e criar pessoa "Bia"' }).status, 'invalid-batch');
    assert.equal(ctx.adapter.prepare({ text: utterance, items: [{ family: 'registry_creation' }] }).status, 'review');
    const fake = Object.freeze({ id: 'x', items: [] });
    assert.equal(ctx.adapter.authorize(fake, 'acao2', { authorized: true }).status, 'denied');
  } finally { await ctx.close(); }
  const missing = await setup({ create: false });
  try { assert.equal(missing.adapter.prepare({ text: utterance }).status, 'failed'); }
  finally { await missing.close(); }
});

test('autorização explícita fica vinculada ao item e despacho é único', async () => {
  const ctx = await setup();
  try {
    const review = ctx.adapter.prepare({ text: utterance }).review;
    const person = review.items.find(x => x.creation.category === 'pessoa');
    const equipment = review.items.find(x => x.creation.category === 'equipamento');
    assert.equal(ctx.adapter.authorize(review, person.id, { authorized: false }).status, 'denied');
    const grant = ctx.adapter.authorize(review, person.id, { authorized: true });
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: false }).status, 'denied');
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: true }).status, 'persisted');
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: true }).status, 'denied');
    assert.equal(ctx.adapter.authorize(review, equipment.id, { authorized: true }).status, 'authorized');
    const db = openRegistry(ctx.file); assert.deepEqual(db.listPeople().map(x => x.name), ['Ana']);
    assert.deepEqual(db.listEquipment(), []); db.close();
  } finally { await ctx.close(); }
});

test('duas autorizações emitidas antes do despacho não permitem replay do mesmo item', async () => {
  const ctx = await setup();
  try {
    const review = ctx.adapter.prepare({ text: utterance }).review;
    const first = ctx.adapter.authorize(review, 'acao2', { authorized: true });
    const second = ctx.adapter.authorize(review, 'acao2', { authorized: true });
    assert.equal(first.status, 'authorized');
    assert.equal(second.status, 'authorized');
    assert.equal(ctx.adapter.dispatch(first.capability, { authorized: true }).status, 'persisted');
    assert.equal(ctx.adapter.dispatch(second.capability, { authorized: true }).status, 'denied');
    const db = openRegistry(ctx.file); assert.deepEqual(db.listPeople().map(x => x.name), ['Ana']); db.close();
  } finally { await ctx.close(); }
});

test('revisão antiga falha fechada, sem efeitos, e preparações concorrentes não se sobrescrevem', async () => {
  const ctx = await setup();
  try {
    const first = ctx.adapter.prepare({ text: utterance }).review;
    const second = ctx.adapter.prepare({ text: utterance }).review;
    const grantA = ctx.adapter.authorize(first, 'acao2', { authorized: true });
    const grantB = ctx.adapter.authorize(second, 'acao2', { authorized: true });
    const competing = openRegistry(ctx.file); competing.addPerson('Bia'); competing.close();
    const outcomes = await Promise.all([
      Promise.resolve().then(() => ctx.adapter.dispatch(grantA.capability, { authorized: true })),
      Promise.resolve().then(() => ctx.adapter.dispatch(grantB.capability, { authorized: true })),
    ]);
    assert.deepEqual(outcomes.map(x => x.status).sort(), ['stale', 'stale']);
    const db = openRegistry(ctx.file); assert.deepEqual(db.listPeople().map(x => x.name), ['Bia']);
    assert.deepEqual(db.listEquipment(), []); db.close();
  } finally { await ctx.close(); }
});

test('falha no banco consome autorização sem repetir nem alterar proposta', async () => {
  const ctx = await setup();
  try {
    const review = ctx.adapter.prepare({ text: utterance }).review;
    const grant = ctx.adapter.authorize(review, 'acao2', { authorized: true });
    await rm(ctx.file);
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: true }).status, 'failed');
    assert.equal(ctx.adapter.dispatch(grant.capability, { authorized: true }).status, 'denied');
    assert.equal(review.items[0].creation.name, 'Ana');
  } finally { await ctx.close(); }
});
