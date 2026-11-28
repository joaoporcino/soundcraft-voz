import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import { parseRegistryCreation } from '../src/registry-creation.js';

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'equipment-options-assist-'));
  const filename = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(filename);
  return { directory, filename, registry,
    close: async () => { registry.close(); await rm(directory, { recursive: true, force: true }); } };
}

const explicit = 'cadastrar equipamento "Microfone Beta" tipo "microfone condensador" cor "preto" sem-fio não cápsula "condensador" modelo "AT2020"';
const explicitUnknown = 'cadastrar equipamento "DI Beta" tipo "direct box" cor desconhecida sem-fio desconhecido cápsula desconhecida modelo desconhecido';

function withReader(filename, callback) {
  const reader = openRegistry(filename, { readOnly: true, requireExisting: true });
  try { return callback(reader); } finally { reader.close(); }
}

test('parser fechado aceita todos os opcionais explícitos e desconhecidos, preservando o formato anterior', () => {
  assert.deepEqual(parseRegistryCreation(explicit), { category: 'equipamento', name: 'Microfone Beta', kind: 'microfone condensador',
    color: 'preto', wireless: false, capsule: 'condensador', model: 'AT2020' });
  assert.deepEqual(parseRegistryCreation(explicitUnknown), { category: 'equipamento', name: 'DI Beta', kind: 'direct box',
    color: null, wireless: null, capsule: null, model: null });
  assert.deepEqual(parseRegistryCreation('cadastrar equipamento "Microfone Alpha" tipo "dinâmico"'),
    { category: 'equipamento', name: 'Microfone Alpha', kind: 'dinâmico' });
  assert.deepEqual(parseRegistryCreation('cadastrar pessoa "Ana"'), { category: 'pessoa', name: 'Ana' });
});

test('parser exige cada opcional ou marcador de desconhecido e recusa adições/inferências', () => {
  for (const text of [
    'cadastrar equipamento "X" tipo "microfone" cor "preto" sem-fio não cápsula "dinâmica"',
    'cadastrar equipamento "X" tipo "microfone" cor "preto" sem-fio talvez cápsula "dinâmica" modelo "M1"',
    'cadastrar equipamento "X" tipo "microfone" cor "" sem-fio não cápsula "dinâmica" modelo "M1"',
    `${explicit} e cadastrar outra coisa`,
    'cadastrar equipamento "X" tipo "microfone" cor desconhecida sem-fio desconhecido cápsula desconhecida modelo desconhecido wireless sim',
  ]) assert.equal(parseRegistryCreation(text), null, text);
});

test('criação revisada persiste os campos explicitamente escolhidos e mantém o caminho antigo', async () => {
  const ctx = await setup();
  try {
    const parsed = parseRegistryCreation(explicit);
    const review = ctx.registry.reviewRegistryCreation(parsed);
    assert.deepEqual(review.matches, []);
    const created = ctx.registry.createRegistryReviewed(parsed, review.revision);
    assert.deepEqual(created, { id: 1, name: 'Microfone Beta', kind: 'microfone condensador', color: 'preto', wireless: false,
      capsule: 'condensador', model: 'AT2020' });
    const unknown = parseRegistryCreation(explicitUnknown);
    const unknownReview = ctx.registry.reviewRegistryCreation(unknown);
    const unknownCreated = ctx.registry.createRegistryReviewed(unknown, unknownReview.revision);
    assert.deepEqual(unknownCreated, { id: 2, name: 'DI Beta', kind: 'direct box', color: null, wireless: null, capsule: null, model: null });

    const legacy = ctx.registry.createRegistryReviewed({ category: 'equipamento', name: 'Legado', kind: 'instrumento' },
      ctx.registry.reviewRegistryCreation({ category: 'equipamento', name: 'Legado', kind: 'instrumento' }).revision);
    assert.deepEqual(legacy, { id: 3, name: 'Legado', kind: 'instrumento', color: null, wireless: null, capsule: null, model: null });
    const direct = ctx.registry.addEquipment({ name: 'Direto', kind: 'voz', color: 'azul', wireless: true, capsule: 'dinâmica', model: 'M2' });
    assert.equal(direct.wireless, true);
    ctx.registry.close();
    const reopened = openRegistry(ctx.filename, { readOnly: true, requireExisting: true });
    try {
      assert.deepEqual(reopened.listEquipment(), [created, unknownCreated, legacy, direct]);
    } finally { reopened.close(); }
  } finally { await ctx.close(); }
});

test('snapshot de homônimos apresenta apenas id e nome, mesmos campos cobertos pela revisão', async () => {
  const ctx = await setup();
  try {
    ctx.registry.addEquipment({ name: 'Microfone Beta', kind: 'dinâmico', color: 'vermelho', wireless: true, capsule: 'dinâmica', model: 'M1' });
    const parsed = parseRegistryCreation(explicit);
    const review = ctx.registry.reviewRegistryCreation(parsed);
    assert.deepEqual(review.matches.map(item => ({ ...item })), [{ id: 1, name: 'Microfone Beta' }]);
    assert.deepEqual(Object.keys(review.matches[0]).sort(), ['id', 'name']);
  } finally { await ctx.close(); }
});

test('domínio exige shape exato e valida valor explícito antes de qualquer gravação', async () => {
  const ctx = await setup();
  try {
    const review = ctx.registry.reviewRegistryCreation(parseRegistryCreation(explicit));
    for (const invalid of [
      { category: 'equipamento', name: 'X', kind: 'microfone', color: 'preto', wireless: false, capsule: 'dinâmica' },
      { category: 'equipamento', name: 'X', kind: 'microfone', color: 'preto', wireless: 'desconhecido', capsule: null, model: null },
      { category: 'equipamento', name: 'X', kind: 'microfone', color: '', wireless: false, capsule: null, model: null },
      { category: 'equipamento', name: 'X', kind: 'microfone', color: null, wireless: null, capsule: null, model: null, extra: true },
    ]) assert.throws(() => ctx.registry.createRegistryReviewed(invalid, review.revision));
    assert.deepEqual(ctx.registry.listEquipment(), []);
  } finally { await ctx.close(); }
});

test('mudança concorrente no inventário invalida a revisão sem inserir equipamento', async () => {
  const ctx = await setup();
  try {
    ctx.registry.addEquipment({ name: 'Microfone existente', kind: 'voz' });
    const parsed = parseRegistryCreation(explicit);
    const review = withReader(ctx.filename, reader => reader.reviewRegistryCreation(parsed));
    const concurrent = new DatabaseSync(ctx.filename);
    concurrent.prepare('UPDATE equipment SET name=? WHERE id=?').run('Microfone renomeado', 1);
    concurrent.close();
    assert.throws(() => ctx.registry.createRegistryReviewed(parsed, review.revision), error => error.code === 'stale_registry_revision');
    assert.deepEqual(ctx.registry.listEquipment().map(item => item.name), ['Microfone renomeado']);
  } finally { await ctx.close(); }
});
