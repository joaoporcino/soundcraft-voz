import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import {
  AUX_CONFIG_INTENT, AUX_CONFIG_TARGET, auxConfigAssistPrompt, dispatchAuxConfigAssist,
  parseAuxConfigAssist, reviewAuxConfigAssist, validateAuxConfigDecision,
} from '../src/aux-config-assist.js';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'aux-config-assist-'));
  const filename = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(filename);
  const other = openRegistry(filename);
  return { registry, other, filename, close: async () => { other.close(); registry.close(); await rm(directory, { recursive: true, force: true }); } };
}

test('parser aceita somente quantidade AUX inteira, positiva e explícita', () => {
  assert.deepEqual(parseAuxConfigAssist('Definir quantidade de AUX para 12.'), {
    intent: AUX_CONFIG_INTENT, parameters: { auxCount: 12 },
  });
  assert.deepEqual(parseAuxConfigAssist({ intent: AUX_CONFIG_INTENT, parameters: { auxCount: 9007199254740991 } }).parameters,
    { auxCount: Number.MAX_SAFE_INTEGER });
  for (const input of [
    'definir quantidade de AUX para 0', 'definir quantidade de AUX para 12 e cadastrar retorno',
    'definir quantidade de AUX para doze', 'definir quantidade de AUX',
    'definir quantidade de AUX para 12.5', 'definir quantidade de AUX para 9007199254740992',
    { intent: AUX_CONFIG_INTENT, parameters: { auxCount: 12, maxAux: 8 } },
    { intent: 'command', parameters: { auxCount: 12 } },
  ]) assert.equal(parseAuxConfigAssist(input), null, JSON.stringify(input));
});

test('prompt e decisão do provedor não carregam quantidade nem dados locais', () => {
  const prompt = auxConfigAssistPrompt();
  assert.match(prompt, new RegExp(AUX_CONFIG_INTENT));
  assert.match(prompt, new RegExp(AUX_CONFIG_TARGET));
  assert.doesNotMatch(prompt, /\b\d+\b/u);
  assert.equal(validateAuxConfigDecision({ intent: 'command', action: AUX_CONFIG_INTENT, target: AUX_CONFIG_TARGET,
    value: null, relative: false, clarification: null }), true);
  assert.equal(validateAuxConfigDecision({ intent: 'command', action: AUX_CONFIG_INTENT, target: AUX_CONFIG_TARGET,
    value: 12, relative: false, clarification: null }), false);
});

test('revisão é somente leitura e dispatcher autorizado chama método revisado com retrato apresentado', async () => {
  const ctx = await setup();
  try {
    const review = reviewAuxConfigAssist(ctx.registry, 'definir quantidade de AUX para 12');
    assert.deepEqual({ config: review.config, maxAux: review.maxAux }, {
      config: { auxCount: null, source: 'nao_configurado' }, maxAux: null,
    });
    assert.equal(ctx.registry.getAuxConfig().auxCount, null);
    const calls = [];
    const registry = {
      setAuxConfig() { assert.fail('não deve usar o método legado'); },
      setAuxConfigReviewed(value) { calls.push(value); return { auxCount: value.auxCount, source: 'configurado' }; },
    };
    assert.throws(() => dispatchAuxConfigAssist(registry, review, { allowed: true, scope: 'aux-config-assist' }), /Autorização explícita/u);
    assert.throws(() => dispatchAuxConfigAssist(registry, review, { allowed: true, scope: 'aux-config-assist', review: {} }), /Autorização explícita/u);
    assert.deepEqual(dispatchAuxConfigAssist(registry, review, { allowed: true, scope: 'aux-config-assist', review }),
      { auxCount: 12, source: 'configurado' });
    assert.deepEqual(calls, [{ auxCount: 12, expectedConfigRevision: review.expectedConfigRevision, expectedMaxAux: null }]);
  } finally { await ctx.close(); }
});

test('origem legada existente é apresentada e revisada antes da configuração explícita', async () => {
  const ctx = await setup();
  try {
    const db = new DatabaseSync(ctx.filename);
    db.prepare("UPDATE monitor_config SET aux_count=8, source='legado' WHERE id=1").run();
    db.close();
    const review = reviewAuxConfigAssist(ctx.registry, 'definir quantidade de AUX para 8');
    assert.deepEqual(review.config, { auxCount: 8, source: 'legado' });
    assert.equal(dispatchAuxConfigAssist(ctx.registry, review,
      { allowed: true, scope: 'aux-config-assist', review }).source, 'configurado');
  } finally { await ctx.close(); }
});

test('revisões concorrentes de config ou retorno são recusadas sem alterar estado', async t => {
  for (const kind of ['config', 'max']) await t.test(kind, async () => {
    const ctx = await setup();
    try {
      ctx.registry.setAuxConfig(12);
      const session = ctx.registry.createSession('Ensaio');
      const review = reviewAuxConfigAssist(ctx.registry, 'definir quantidade de AUX para 10');
      if (kind === 'config') ctx.other.setAuxConfig(11);
      else ctx.other.addMonitorReturn({ sessionId: session.id, aux: 9 });
      assert.throws(() => dispatchAuxConfigAssist(ctx.registry, review,
        { allowed: true, scope: 'aux-config-assist', review }), error => error.code === 'stale_registry_revision');
      assert.equal(ctx.registry.getAuxConfig().auxCount, kind === 'config' ? 11 : 12);
      assert.equal(ctx.registry.reviewAuxConfig().maxAux, kind === 'config' ? null : 9);
    } finally { await ctx.close(); }
  });
});

test('redução incompatível respeita máximo global e não grava valor solicitado', async () => {
  const ctx = await setup();
  try {
    ctx.registry.setAuxConfig(12);
    const session = ctx.registry.createSession('Ensaio');
    ctx.registry.addMonitorReturn({ sessionId: session.id, aux: 8 });
    const review = reviewAuxConfigAssist(ctx.registry, 'definir quantidade de AUX para 6');
    assert.equal(review.maxAux, 8);
    assert.throws(() => dispatchAuxConfigAssist(ctx.registry, review,
      { allowed: true, scope: 'aux-config-assist', review }), /AUX 8 já cadastrado/u);
    assert.equal(ctx.registry.getAuxConfig().auxCount, 12);
  } finally { await ctx.close(); }
});
