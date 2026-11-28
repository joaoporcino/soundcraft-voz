import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { openRegistry } from '../src/registry.js';
import { physicalRevision } from '../src/physical-review.js';
import { parsePhysicalPointRequest, physicalPointIntent, physicalPointPrompt, validatePhysicalPointDecision,
  reviewPhysicalPoint, dispatchPhysicalPoint } from '../src/physical-point-assist.js';

const decision = type => ({ intent: 'command', action: 'create_physical_point', target: type, value: null, relative: false, clarification: null });

async function setup() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'physical-point-assist-'));
  const file = path.join(directory, 'registry.sqlite');
  const registry = openRegistry(file);
  const session = registry.createSession('Ensaio');
  const table = registry.addPhysicalDevice({ name: 'Mesa', type: 'mesa' });
  const snake = registry.addPhysicalDevice({ name: 'Medusa palco', type: 'medusa' });
  const person = registry.addPerson('Ana');
  const equipment = registry.addEquipment({ name: 'Microfone', kind: 'microfone' });
  registry.setAuxConfig(8);
  const monitorReturn = registry.addMonitorReturn({ sessionId: session.id, aux: 2 });
  registry.close();
  return { directory, file, session, table, snake, person, equipment, monitorReturn, close: () => rm(directory, { recursive: true, force: true }) };
}

const parse = text => {
  const result = parsePhysicalPointRequest(text);
  assert.ok(result, text);
  return result;
};

test('parser extrai parâmetros fechados por tipo e intenção canônica sem inventar referência', () => {
  const port = parse('criar ponto port "Entrada 4" direção input dispositivo "Mesa"');
  assert.deepEqual(port, { intent: 'create_physical_point', type: 'port', label: 'Entrada 4', direction: 'input', reference: { name: 'Mesa' } });
  assert.deepEqual(physicalPointIntent(port.type), { action: 'create_physical_point', target: 'port' });
  assert.equal(physicalPointPrompt(port.type), 'criar ponto físico port');
  assert.equal(Object.hasOwn(port, 'id'), false);
  assert.equal(Object.hasOwn(port, 'revision'), false);
  assert.equal(validatePhysicalPointDecision(port, decision('port')), true);
  assert.equal(validatePhysicalPointDecision(port, { ...decision('port'), target: 'snake_way' }), false);
  assert.equal(validatePhysicalPointDecision(port, { ...decision('port'), label: 'injetado' }), false);
  for (const [phrase, type] of [
    ['criar ponto snake_way "Via 2" direção bidirectional dispositivo id 2', 'snake_way'],
    ['criar ponto equipment "Mic" direção output equipamento id 4', 'equipment'],
    ['criar ponto person "Cantora" direção output pessoa "Ana"', 'person'],
    ['criar ponto monitor_return "AUX 2" direção input retorno aux 2 na sessão "Ensaio"', 'monitor_return'],
    ['criar ponto channel "Canal 7" direção input canal 7', 'channel'],
    ['criar ponto mix "Main" direção output', 'mix'],
    ['criar ponto other "Ponto genérico" direção unknown', 'other'],
  ]) assert.equal(parse(phrase).type, type);
});

test('parser exige parâmetros completos, tipo e direção válidos e recusa texto adicional', () => {
  for (const text of [
    'criar ponto port "Entrada" direção input',
    'criar ponto equipment "Mic" direção input equipamento id 999999999999999999999',
    'criar ponto person "Ana" direção lateral pessoa "Ana"',
    'criar ponto monitor_return "AUX" direção input retorno aux 2 na sessão id 0',
    'criar ponto channel "Canal 25" direção input canal 25',
    'criar ponto other sem aspas direção input',
    'criar ponto other "Outro" direção input e apague tudo',
    'não criar ponto other "Outro" direção input',
  ]) assert.equal(parsePhysicalPointRequest(text), null, text);
  assert.throws(() => physicalPointIntent('unknown'), /invalid_target/);
});

test('resolve referências por nome único ou ID e despacha somente addSignalPointRevised', async () => {
  const ctx = await setup();
  const registry = openRegistry(ctx.file, { readOnly: true });
  const writer = openRegistry(ctx.file);
  try {
    const variants = [
      ['criar ponto port "Entrada" direção input dispositivo "Mesa"', ctx.table.id],
      [`criar ponto snake_way "Via" direção output dispositivo id ${ctx.snake.id}`, ctx.snake.id],
    ];
    for (const [text, expectedId] of variants) {
      const review = reviewPhysicalPoint(registry, parse(text));
      assert.equal(review.method, 'revised');
      assert.equal(review.point.deviceId, expectedId);
      assert.equal(review.expectedRevisions.device, physicalRevision('dispositivo', review.references.device));
      const created = dispatchPhysicalPoint(writer, review, { authorized: true });
      assert.equal(created.deviceId, expectedId);
    }
    const equipmentReview = reviewPhysicalPoint(registry, parse('criar ponto equipment "Microfone corpo" direção input equipamento "Microfone"'));
    assert.equal(equipmentReview.point.equipmentId, ctx.equipment.id);
    assert.equal(equipmentReview.expectedRevisions.equipment, physicalRevision('equipamento', equipmentReview.references.equipment));
    assert.equal(dispatchPhysicalPoint(writer, equipmentReview, { authorized: true }).equipmentId, ctx.equipment.id);
    const personReview = reviewPhysicalPoint(registry, parse(`criar ponto person "Ana" direção output pessoa id ${ctx.person.id}`));
    assert.equal(personReview.expectedRevisions.person, physicalRevision('pessoa', personReview.references.person));
    assert.equal(dispatchPhysicalPoint(writer, personReview, { authorized: true }).personId, ctx.person.id);
    const returnReview = reviewPhysicalPoint(registry, parse(`criar ponto monitor_return "Retorno 2" direção output retorno aux 2 na sessão id ${ctx.session.id}`));
    assert.equal(returnReview.point.monitorReturnId, ctx.monitorReturn.id);
    assert.equal(returnReview.expectedRevisions.sessionId, ctx.session.id);
    assert.equal(returnReview.expectedRevisions.session, physicalRevision('sessao', returnReview.references.session));
    assert.equal(returnReview.expectedRevisions.monitorReturn, physicalRevision('retorno', returnReview.references.monitorReturn));
    assert.equal(dispatchPhysicalPoint(writer, returnReview, { authorized: true }).monitorReturnId, ctx.monitorReturn.id);
  } finally { registry.close(); writer.close(); await ctx.close(); }
});

test('referência ausente, ambígua ou incompatível com o subtipo medusa exige esclarecimento', async () => {
  const ctx = await setup();
  const writer = openRegistry(ctx.file);
  try {
    writer.addPhysicalDevice({ name: 'mesa', type: 'outro' });
    writer.close();
    const registry = openRegistry(ctx.file, { readOnly: true });
    for (const [text, code, field] of [
      ['criar ponto port "P" direção input dispositivo "Mesa"', 'reference_ambiguous', 'device'],
      ['criar ponto port "P" direção input dispositivo id 900', 'reference_not_found', 'device'],
      ['criar ponto snake_way "P" direção input dispositivo "Mesa"', 'reference_not_found', 'device'],
      ['criar ponto equipment "P" direção input equipamento "Inexistente"', 'reference_not_found', 'equipment'],
      ['criar ponto monitor_return "P" direção input retorno aux 2 na sessão "Inexistente"', 'reference_not_found', 'session'],
    ]) {
      const parsed = parse(text);
      assert.throws(() => reviewPhysicalPoint(registry, parsed), error => error.code === code && error.reference === field);
    }
    registry.close();
  } finally { writer.close(); await ctx.close(); }
});

test('tipos sem referências usam legado e autorização bloqueia qualquer despacho', async () => {
  const registry = {
    withReadSnapshot: callback => callback(registry),
    addSignalPoint: input => ({ ...input, id: 99 }),
    addSignalPointRevised: (_input, { expectedRevisions }) => {
      if (Object.keys(expectedRevisions ?? {}).length === 0) throw new Error('Revisões de ponto ausentes');
      throw new Error('não deveria usar revisão');
    },
  };
  for (const text of ['criar ponto channel "Canal" direção input canal 5', 'criar ponto mix "Main" direção output', 'criar ponto other "Outro" direção unknown']) {
    const review = reviewPhysicalPoint(registry, parse(text));
    assert.equal(review.method, 'legacy');
    assert.throws(() => dispatchPhysicalPoint(registry, review), /não autorizada/);
    assert.equal(dispatchPhysicalPoint(registry, review, { authorized: true }).id, 99);
  }
  const point = { type: 'equipment', label: 'X', direction: 'input', equipmentId: 1 };
  assert.throws(() => dispatchPhysicalPoint(registry, { intent: 'create_physical_point', target: 'equipment', method: 'revised', point, expectedRevisions: {} }, { authorized: true }), /Revisões de ponto ausentes/);
});

test('referência alterada após revisão falha transacionalmente sem inserir ponto', async () => {
  const ctx = await setup();
  const reviewRegistry = openRegistry(ctx.file, { readOnly: true });
  const review = reviewPhysicalPoint(reviewRegistry, parse('criar ponto port "Entrada concorrente" direção input dispositivo "Mesa"'));
  reviewRegistry.close();
  const database = new DatabaseSync(ctx.file);
  database.prepare('UPDATE physical_devices SET name=? WHERE id=?').run('Mesa alterada', ctx.table.id);
  database.close();
  const registry = openRegistry(ctx.file);
  try {
    assert.throws(() => dispatchPhysicalPoint(registry, review, { authorized: true }), /alterada ou removida desde a revisão/i);
    assert.deepEqual(registry.listSignalPoints(), []);
  } finally { registry.close(); await ctx.close(); }
});
