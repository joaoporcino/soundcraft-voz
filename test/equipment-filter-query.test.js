import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openRegistry } from '../src/registry.js';
import {
  dispatchEquipmentFilterQuery,
  equipmentFilterQueryPrompt,
  EQUIPMENT_FILTER_QUERY_CONTEXT,
  EQUIPMENT_FILTER_QUERY_PROMPT,
  EQUIPMENT_FILTER_QUERY_TARGET,
  parseEquipmentFilterQuery,
  parseEquipmentFilterQueryIntent,
} from '../src/equipment-filter-query.js';

const decision = (target = EQUIPMENT_FILTER_QUERY_TARGET) => ({
  intent: 'query', target, action: 'none', value: null, relative: false, clarification: null,
});

test('parses one explicit quoted color and retains it only in the local parse result', () => {
  assert.deepEqual(parseEquipmentFilterQuery('listar equipamentos de cor "azul marinho"'), {
    target: 'equipamentos', color: 'azul marinho',
  });
  assert.deepEqual(parseEquipmentFilterQuery('Por favor, mostrar equipamentos de cor "Preto".'), {
    target: 'equipamentos', color: 'Preto',
  });
  assert.equal(parseEquipmentFilterQueryIntent(EQUIPMENT_FILTER_QUERY_PROMPT), 'equipamentos');
  assert.equal(parseEquipmentFilterQueryIntent('consultar cadastro equipamentos de cor "azul"'), null);
  assert.equal(equipmentFilterQueryPrompt(), 'consultar cadastro equipamentos');
  assert.doesNotMatch(EQUIPMENT_FILTER_QUERY_PROMPT, /azul|cor|Ana|token/u);
  assert.doesNotMatch(EQUIPMENT_FILTER_QUERY_CONTEXT, /azul|Ana|token/u);
  assert.throws(() => equipmentFilterQueryPrompt('pessoas'), /invalid_query/u);
});

test('rejects empty, unquoted, controlled, multi-filter, or multi-action text', () => {
  for (const text of [
    '', 'listar equipamentos', 'listar equipamentos de cor ""', 'listar equipamentos de cor "   "',
    'listar equipamentos de cor azul', 'listar equipamentos de cor "azul" e listar pessoas',
    'listar equipamentos de cor "azul" de cor "preto"', 'listar equipamentos de cor "azul\npreto"',
    'listar equipamentos de cor "azul\u0000"', 'não listar equipamentos de cor "azul"',
    'listar equipamento de cor "azul"', 'listar equipamentos azul',
  ]) assert.equal(parseEquipmentFilterQuery(text), null, JSON.stringify(text));
  assert.equal(parseEquipmentFilterQuery(`listar equipamentos de cor "${'x'.repeat(201)}"`), null);
});

test('dispatches only authorized exact decisions to local read-only color filtering', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'equipment-filter-query-'));
  const registry = openRegistry(path.join(directory, 'cadastros.sqlite'));
  t.after(async () => { registry.close(); await rm(directory, { recursive: true, force: true }); });
  registry.addEquipment({ name: 'Lapela A', kind: 'microfone', color: 'Preto', wireless: true });
  registry.addEquipment({ name: 'Lapela B', kind: 'microfone', color: 'preto', wireless: false });
  registry.addEquipment({ name: 'Cabo', kind: 'acessório', color: 'Azul' });
  const before = registry.listEquipment();
  const calls = [];
  const proxy = { listEquipment(filters) { calls.push(filters); return registry.listEquipment(filters); } };
  const text = 'listar equipamentos de cor "preto"';
  const result = dispatchEquipmentFilterQuery({ text, decision: decision(), registry: proxy, authorize: target => target === 'equipamentos' });
  assert.deepEqual(calls, [{ color: 'preto' }]);
  assert.deepEqual(result.map(item => item.name), ['Lapela A', 'Lapela B']);
  assert.deepEqual(registry.listEquipment(), before, 'consulta não altera registros');

  const empty = dispatchEquipmentFilterQuery({
    text: 'listar equipamentos de cor "verde"', decision: decision(), registry, authorize: () => true,
  });
  assert.deepEqual(empty, [], 'filtro sem correspondências retorna lista vazia');
});

test('rejects authorization failures, provider disagreement, extra decision fields, and registry absence before reading', () => {
  let reads = 0;
  const registry = { listEquipment() { reads += 1; return []; } };
  const text = 'listar equipamentos de cor "segredo"';
  assert.throws(() => dispatchEquipmentFilterQuery({ text, decision: decision(), registry, authorize: () => false }), /not_authorized/u);
  for (const invalid of [
    null, decision('pessoas'), { ...decision(), extra: true }, { ...decision(), value: 'segredo' },
    { ...decision(), intent: 'command' }, { ...decision(), relative: true },
    Object.defineProperty({ ...decision() }, 'target', { get() { return 'equipamentos'; } }),
  ]) assert.throws(() => dispatchEquipmentFilterQuery({ text, decision: invalid, registry, authorize: () => true }), /invalid_query/u);
  assert.throws(() => dispatchEquipmentFilterQuery({ text, decision: decision(), registry: {}, authorize: () => true }), /invalid_query/u);
  assert.equal(reads, 0);
});
