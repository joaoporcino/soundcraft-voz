import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry, registryContentRevision } from '../src/registry.js';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'aux-config-reviewed-'));
  const filename = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(filename);
  const session = registry.createSession('Ensaio');
  return { directory, filename, registry, session,
    close: async () => { registry.close(); await rm(directory, { recursive: true, force: true }); } };
}

function setReviewed(registry, auxCount, review) {
  return registry.setAuxConfigReviewed({ auxCount, expectedConfigRevision: review.expectedConfigRevision, expectedMaxAux: review.maxAux });
}

test('snapshot retorna revisão de config e máximo global e configuração revisada aceita máximo nulo', async () => {
  const ctx = await setup();
  try {
    const review = ctx.registry.reviewAuxConfig();
    assert.deepEqual(review.config, { auxCount: null, source: 'nao_configurado' });
    assert.equal(review.maxAux, null);
    assert.equal(review.expectedConfigRevision, registryContentRevision('aux-config', review.config));
    assert.deepEqual({ ...setReviewed(ctx.registry, 12, review) }, { auxCount: 12, source: 'configurado' });
    assert.deepEqual({ ...ctx.registry.getAuxConfig() }, { auxCount: 12, source: 'configurado' });
  } finally { await ctx.close(); }
});

test('muda configuração antiga ou legado em modo revisado e preserva setAuxConfig legado', async () => {
  const ctx = await setup();
  try {
    assert.deepEqual({ ...ctx.registry.setAuxConfig(8) }, { auxCount: 8, source: 'configurado' });
    let review = ctx.registry.reviewAuxConfig();
    assert.equal(review.maxAux, null);
    assert.deepEqual({ ...setReviewed(ctx.registry, 10, review) }, { auxCount: 10, source: 'configurado' });
    assert.deepEqual({ ...ctx.registry.setAuxConfig(9) }, { auxCount: 9, source: 'configurado' });
  } finally { await ctx.close(); }
});

test('revisão de máximo cobre retornos de todas as sessões e limite inferior continua protegido', async () => {
  const ctx = await setup();
  try {
    ctx.registry.setAuxConfig(12);
    ctx.registry.addMonitorReturn({ sessionId: ctx.session.id, aux: 5 });
    const other = ctx.registry.createSession('Outra sessão');
    ctx.registry.addMonitorReturn({ sessionId: other.id, aux: 7 });
    const review = ctx.registry.reviewAuxConfig();
    assert.equal(review.maxAux, 7);
    assert.throws(() => setReviewed(ctx.registry, 6, review), /AUX 7 já cadastrado/u);
    assert.deepEqual({ ...ctx.registry.getAuxConfig() }, { auxCount: 12, source: 'configurado' });
    assert.deepEqual(ctx.registry.listMonitorReturns(ctx.session.id).map(item => item.aux), [5]);
  } finally { await ctx.close(); }
});

test('mudança concorrente da configuração ou do máximo invalida revisão e não altera config', async t => {
  for (const kind of ['config', 'max']) {
    await t.test(kind, async () => {
      const ctx = await setup();
      const other = openRegistry(ctx.filename);
      try {
        ctx.registry.setAuxConfig(12);
        ctx.registry.addMonitorReturn({ sessionId: ctx.session.id, aux: 4 });
        const review = ctx.registry.reviewAuxConfig();
        if (kind === 'config') other.setAuxConfig(11);
        else other.addMonitorReturn({ sessionId: ctx.session.id, aux: 9 });
        assert.throws(() => setReviewed(ctx.registry, 10, review), error => error.code === 'stale_registry_revision');
        assert.equal(ctx.registry.getAuxConfig().auxCount, kind === 'config' ? 11 : 12);
        assert.equal(ctx.registry.reviewAuxConfig().maxAux, kind === 'config' ? 4 : 9);
      } finally { other.close(); await ctx.close(); }
    });
  }
});

test('revisada exige max explícito e rollback restaura config se a escrita falhar', async () => {
  const ctx = await setup();
  try {
    const review = ctx.registry.reviewAuxConfig();
    assert.throws(() => ctx.registry.setAuxConfigReviewed({ auxCount: 8, expectedConfigRevision: review.expectedConfigRevision }), /expectedMaxAux obrigatório/u);
    const db = new DatabaseSync(ctx.filename);
    db.exec(`CREATE TRIGGER reject_aux_config_update BEFORE UPDATE ON monitor_config
      BEGIN SELECT RAISE(ABORT, 'update blocked'); END`);
    db.close();
    assert.throws(() => setReviewed(ctx.registry, 8, review), /update blocked/u);
    assert.deepEqual({ ...ctx.registry.getAuxConfig() }, { auxCount: null, source: 'nao_configurado' });
    assert.equal(ctx.registry.reviewAuxConfig().maxAux, null);
  } finally { await ctx.close(); }
});
