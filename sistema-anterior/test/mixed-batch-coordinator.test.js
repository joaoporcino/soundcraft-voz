import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as yieldImmediate } from 'node:timers/promises';
import { createMixedBatchCoordinator } from '../src/mixed-batch-coordinator.js';

const items = () => [
  { family: 'registry_creation', prepared: { op: 'create', name: 'Ana' }, display: { name: 'Ana' } },
  { family: 'mixer', prepared: { op: 'set', channel: 2 }, display: { channel: 2 } },
];

function fixture(overrides = {}) {
  const calls = [];
  let time = 10;
  const options = {
    authorizeFamily: () => true,
    revalidate: () => true,
    execute: async ({ item }) => ({ status: item.family === 'registry_creation' ? 'committed' : 'sent_unverified' }),
    acquireLock: async () => () => calls.push('released'),
    now: () => time,
    idFactory: () => 'batch-1',
    ...overrides,
  };
  return { calls, coordinator: createMixedBatchCoordinator(options), setTime: value => { time = value; } };
}

test('prepares immutable proposal and commits then sends in input order', async () => {
  const { coordinator, calls } = fixture({ execute: async ({ item }) => {
    calls.push(item.family);
    return { status: item.family === 'registry_creation' ? 'committed' : 'sent_unverified' };
  } });
  const proposal = coordinator.prepare({ items: items(), context: { session: 3 }, providerRevision: 8 });
  assert.equal(proposal.status, 'proposal');
  assert.equal(proposal.confirmed, false);
  const result = await coordinator.confirm({ id: proposal.id });
  assert.equal(result.confirmed, false);
  assert.equal(result.operatorConfirmed, true);
  assert.deepEqual(calls, ['registry_creation', 'mixer', 'released']);
  assert.deepEqual(result.results.map(value => value.status), ['committed', 'sent_unverified']);
  assert.equal((await coordinator.confirm({ id: proposal.id })).status, 'not_found');
});

test('returns a local query result in order and fails closed if result is missing', async () => {
  const queryItems = [
    { family: 'registry_query', prepared: { target: 'pessoas' }, display: { target: 'pessoas' } },
    { family: 'mixer', prepared: { channel: 2 }, display: { channel: 2 } },
  ];
  const { coordinator } = fixture({ execute: ({ item }) => item.family === 'registry_query'
    ? { status: 'queried', result: [{ id: 1, name: 'Ana' }] } : { status: 'sent_unverified' } });
  const proposal = coordinator.prepare({ items: queryItems });
  const result = await coordinator.confirm({ id: proposal.id });
  assert.deepEqual(result.results.map(value => value.status), ['queried', 'sent_unverified']);
  assert.deepEqual(result.results[0].result, [{ id: 1, name: 'Ana' }]);
  const broken = fixture({ execute: () => ({ status: 'queried' }) }).coordinator;
  const second = broken.prepare({ items: queryItems });
  const rejected = await broken.confirm({ id: second.id });
  assert.deepEqual(rejected.results.map(value => value.status), ['failed', 'skipped']);
});

test('requires two to four typed, authorized items before issuing an id', () => {
  let auth = 0;
  const { coordinator } = fixture({ authorizeFamily: () => { auth += 1; return true; } });
  assert.equal(coordinator.prepare({ items: [items()[0]] }).status, 'blocked');
  assert.equal(coordinator.prepare({ items: [{ ...items()[0], family: 'unknown' }, items()[1]] }).status, 'blocked');
  assert.equal(coordinator.prepare({ items: items() }).status, 'proposal');
  assert.equal(coordinator.prepare({ items: items().map(item => ({ ...item, family: 'mixer' })) }).reason, 'both_families_required');
  assert.equal(auth, 4);
});

test('rejects expiry overflow instead of creating an unusable proposal', () => {
  const { coordinator } = fixture({ now: () => Number.MAX_VALUE, ttlMs: 1 });
  assert.equal(coordinator.prepare({ items: items() }).reason, 'invalid_clock');
});

test('checks authorization again per effect and skips remaining items on denial', async () => {
  let calls = 0;
  const { coordinator } = fixture({ authorizeFamily: (_family, { phase }) => phase === 'proposal' || ++calls < 4,
    execute: async () => ({ status: 'committed' }) });
  const proposal = coordinator.prepare({ items: items() });
  const result = await coordinator.confirm({ id: proposal.id });
  assert.deepEqual(result.results.map(value => value.status), ['committed', 'skipped']);
  assert.equal(result.results[1].reason, 'unauthorized');
});

test('stops at first failed effect and classifies delivery as unknown', async () => {
  const { coordinator } = fixture({ execute: async () => { throw new Error('transport lost'); } });
  const proposal = coordinator.prepare({ items: items() });
  const result = await coordinator.confirm({ id: proposal.id });
  assert.deepEqual(result.results.map(value => value.status), ['unknown_delivery', 'skipped']);
});

test('cancellation during an awaited effect records that effect and skips later items', async () => {
  let finish;
  const gate = new Promise(resolve => { finish = resolve; });
  const { coordinator } = fixture({ execute: async ({ item }) => {
    if (item.family === 'registry_creation') { await gate; return { status: 'committed' }; }
    return { status: 'sent_unverified' };
  } });
  const proposal = coordinator.prepare({ items: items() });
  const running = coordinator.confirm({ id: proposal.id });
  await yieldImmediate();
  assert.equal(coordinator.cancel(proposal.id).status, 'cancellation_requested');
  finish();
  const result = await running;
  assert.deepEqual(result.results.map(value => value.status), ['committed', 'skipped']);
  assert.equal(result.results[1].reason, 'cancelled');
});

test('lock contention rejects without effects; lock is always released after effects', async () => {
  let executeCount = 0;
  let attempts = 0;
  const { coordinator } = fixture({ acquireLock: async () => ++attempts === 1 ? null : () => {}, execute: async ({ item }) => {
    executeCount += 1;
    return { status: item.family === 'registry_creation' ? 'committed' : 'sent_unverified' };
  } });
  const proposal = coordinator.prepare({ items: items() });
  assert.equal((await coordinator.confirm({ id: proposal.id })).status, 'busy');
  assert.equal(executeCount, 0);
  assert.equal((await coordinator.confirm({ id: proposal.id })).status, 'completed');
  assert.equal(executeCount, 2);
});

test('revalidation, expiry, and callback ambiguity fail closed before effect', async t => {
  await t.test('stale context', async () => {
    let count = 0;
    const { coordinator } = fixture({ revalidate: async () => ++count === 1 });
    const proposal = coordinator.prepare({ items: items() });
    const result = await coordinator.confirm({ id: proposal.id });
    assert.deepEqual(result.results.map(value => value.status), ['committed', 'skipped']);
  });
  await t.test('expired before first item', async () => {
    const { coordinator, setTime } = fixture();
    const proposal = coordinator.prepare({ items: items() });
    setTime(proposal.expiresAt);
    const result = await coordinator.confirm({ id: proposal.id });
    assert.deepEqual(result.results.map(value => value.status), ['skipped', 'skipped']);
  });
  await t.test('invalid executor outcome', async () => {
    const { coordinator } = fixture({ execute: async () => ({ status: 'success' }) });
    const proposal = coordinator.prepare({ items: items() });
    const result = await coordinator.confirm({ id: proposal.id });
    assert.equal(result.results[0].status, 'unknown_delivery');
  });
  await t.test('executor can report definite no-effect failures', async () => {
    for (const status of ['stale', 'denied', 'failed']) {
      const { coordinator } = fixture({ execute: async () => ({ status }) });
      const proposal = coordinator.prepare({ items: items() });
      const result = await coordinator.confirm({ id: proposal.id });
      assert.equal(result.results[0].status, status);
      assert.equal(result.results[1].status, 'skipped');
    }
  });
});

test('concurrent confirmation is rejected while a shared lock is held', async () => {
  let release;
  const lock = new Promise(resolve => { release = resolve; });
  let effects = 0;
  let id = 0;
  const { coordinator } = fixture({ idFactory: () => `batch-${++id}`, acquireLock: async () => { await lock; return () => {}; },
    execute: async ({ item }) => { effects += 1; return { status: item.family === 'registry_creation' ? 'committed' : 'sent_unverified' }; } });
  const first = coordinator.prepare({ items: items() });
  const second = coordinator.prepare({ items: items() });
  const running = coordinator.confirm({ id: first.id });
  await yieldImmediate();
  assert.equal((await coordinator.confirm({ id: second.id })).status, 'busy');
  release();
  await running;
  assert.equal(effects, 2);
});

test('cancel during lock wait removes the still-pending proposal and prevents effects', async () => {
  let release;
  const lock = new Promise(resolve => { release = resolve; });
  let effects = 0;
  const { coordinator } = fixture({ acquireLock: async () => { await lock; return () => {}; },
    execute: async () => { effects += 1; return { status: 'committed' }; } });
  const proposal = coordinator.prepare({ items: items() });
  const running = coordinator.confirm({ id: proposal.id });
  await yieldImmediate();
  assert.equal(coordinator.cancel(proposal.id).status, 'cancellation_requested');
  release();
  assert.equal((await running).status, 'cancelled');
  assert.equal(effects, 0);
  assert.equal((await coordinator.confirm({ id: proposal.id })).status, 'not_found');
});

test('late cancellation after the final successful effect does not undo completion', async () => {
  let coordinator;
  const { coordinator: instance } = fixture({ execute: async ({ item, proposal }) => {
    if (item.family === 'mixer') coordinator.cancel(proposal.id);
    return { status: item.family === 'registry_creation' ? 'committed' : 'sent_unverified' };
  } });
  coordinator = instance;
  const proposal = coordinator.prepare({ items: items() });
  const result = await coordinator.confirm({ id: proposal.id });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.results.map(value => value.status), ['committed', 'sent_unverified']);
});
