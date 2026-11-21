import { randomUUID } from 'node:crypto';

const FAMILIES = new Set(['registry_creation', 'registry_query', 'mixer']);

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function clone(value) {
  return globalThis.structuredClone(value);
}

/** Coordinates explicitly confirmed, already-prepared mixed effects. */
export function createMixedBatchCoordinator({ authorizeFamily, revalidate, execute, acquireLock,
  now = () => globalThis.performance.now(), ttlMs = 120000, idFactory = randomUUID } = {}) {
  if ([authorizeFamily, revalidate, execute, acquireLock, now, idFactory].some(value => typeof value !== 'function') ||
      !Number.isSafeInteger(ttlMs) || ttlMs < 1) throw new TypeError('Invalid mixed batch callbacks or limits');

  const pending = new Map();
  const active = new Map();

  function prepare({ items, context = null, providerRevision = null } = {}) {
    if (!Array.isArray(items) || items.length < 2 || items.length > 4) return { status: 'blocked', reason: 'invalid_items' };
    const prepared = [];
    const families = new Set();
    try {
      for (const [index, item] of items.entries()) {
        if (!item || !FAMILIES.has(item.family) || !Object.hasOwn(item, 'prepared') || !Object.hasOwn(item, 'display')) {
          return { status: 'blocked', reason: 'invalid_item' };
        }
        families.add(item.family);
        if (authorizeFamily(item.family, { phase: 'proposal', item: clone(item), index, context, providerRevision }) !== true) {
          return { status: 'blocked', reason: 'unauthorized', family: item.family };
        }
        prepared.push(freeze({ index, family: item.family, prepared: clone(item.prepared), display: clone(item.display) }));
      }
      if (families.size < 2) return { status: 'blocked', reason: 'both_families_required' };
      const timestamp = now();
      if (!Number.isFinite(timestamp)) return { status: 'blocked', reason: 'invalid_clock' };
      const expiresAt = timestamp + ttlMs;
      if (!Number.isFinite(expiresAt) || expiresAt <= timestamp) return { status: 'blocked', reason: 'invalid_clock' };
      const id = idFactory();
      if (typeof id !== 'string' || !id || pending.has(id) || active.has(id)) return { status: 'blocked', reason: 'invalid_id' };
      const proposal = freeze({ id, createdAt: timestamp, expiresAt,
        context: clone(context), providerRevision: clone(providerRevision), items: prepared });
      pending.set(id, proposal);
      return { status: 'proposal', id, requiresConfirmation: true, confirmed: false,
        items: clone(prepared.map(({ index, family, display }) => ({ index, family, display }))), expiresAt: proposal.expiresAt };
    } catch {
      return { status: 'blocked', reason: 'callback_failed' };
    }
  }

  async function confirm({ id } = {}) {
    if (typeof id !== 'string') return { status: 'not_found' };
    if (active.size) return { status: 'busy' };
    const proposal = pending.get(id);
    if (!proposal) return { status: 'not_found' };
    const run = { proposal, cancelled: false };
    active.set(id, run);
    const results = [];
    let stop = null;
    let release;
    const appendSkipped = reason => {
      for (let i = results.length; i < proposal.items.length; i += 1) {
        const item = proposal.items[i];
        results.push({ index: item.index, family: item.family, display: clone(item.display), status: 'skipped', reason });
      }
    };
    try {
      if (run.cancelled) stop = 'cancelled';
      else {
        let lock;
        try { lock = await acquireLock({ id, families: [...new Set(proposal.items.map(item => item.family))] }); }
        catch { stop = 'busy'; }
        if (typeof lock === 'function') release = lock;
        else if (!lock || typeof lock.release !== 'function') stop = 'busy';
        else release = () => lock.release();
        if (run.cancelled) stop = 'cancelled';
        if (!stop) pending.delete(id); // Consume only after exclusive ownership is secured.
      }
      for (const item of stop ? [] : proposal.items) {
        if (run.cancelled) { stop = 'cancelled'; break; }
        let timestamp;
        try {
          timestamp = now();
          if (!Number.isFinite(timestamp) || timestamp >= proposal.expiresAt) { stop = 'expired'; break; }
          if (authorizeFamily(item.family, { phase: 'effect', proposal, item, index: item.index }) !== true) {
            stop = 'unauthorized'; break;
          }
          if (await revalidate({ proposal, item, index: item.index }) !== true) { stop = 'stale'; break; }
          // Authorization is deliberately the final callback before the effect boundary.
          if (await authorizeFamily(item.family, { phase: 'effect', proposal, item, index: item.index }) !== true) {
            stop = 'unauthorized'; break;
          }
        } catch {
          stop = 'stale'; break;
        }
        if (run.cancelled) { stop = 'cancelled'; break; }
        let outcome;
        try { outcome = await execute({ proposal, item, index: item.index }); }
        catch {
          results.push({ index: item.index, family: item.family, display: clone(item.display), status: item.family === 'registry_query' ? 'failed' : 'unknown_delivery' });
          stop = 'failed'; break;
        }
        const expected = item.family === 'registry_creation' ? 'committed' : item.family === 'registry_query' ? 'queried' : 'sent_unverified';
        if (item.family === 'registry_query' && outcome?.status === expected && !Object.hasOwn(outcome, 'result')) {
          results.push({ index: item.index, family: item.family, display: clone(item.display), status: 'failed' });
          stop = 'failed'; break;
        }
        if (!outcome || outcome.status !== expected) {
          const definiteStops = new Set(['stale', 'denied', 'failed']);
          const resultStatus = definiteStops.has(outcome?.status) ? outcome.status : 'unknown_delivery';
          results.push({ index: item.index, family: item.family, display: clone(item.display), status: resultStatus });
          stop = resultStatus; break;
        }
        results.push({ index: item.index, family: item.family, display: clone(item.display), status: expected,
          ...(item.family === 'registry_query' ? { result: clone(outcome.result) } : {}) });
        if (run.cancelled) { stop = 'cancelled'; break; }
      }
      if (stop === 'busy') return { status: 'busy', confirmed: false, operatorConfirmed: false, results: [] };
      if (results.length === proposal.items.length && results.every(result => ['committed', 'sent_unverified', 'queried'].includes(result.status))) {
        return { status: 'completed', confirmed: false, operatorConfirmed: true, results };
      }
      appendSkipped(stop ?? 'failed');
      return { status: stop === 'cancelled' ? 'cancelled' : results.length ? 'partial' : stop,
        confirmed: false, operatorConfirmed: true, results };
    } catch {
      appendSkipped('failed');
      return { status: 'partial', confirmed: false, operatorConfirmed: true, results };
    } finally {
      try { await release?.(); } catch { /* Lock release failure cannot undo effects. */ }
      active.delete(id);
      if (run.cancelled && pending.has(id) && pending.get(id) === proposal) pending.delete(id);
    }
  }

  function cancel(id) {
    const run = active.get(id);
    if (run) { run.cancelled = true; pending.delete(id); return { status: 'cancellation_requested' }; }
    if (pending.delete(id)) return { status: 'cancelled' };
    return { status: 'not_found' };
  }

  return Object.freeze({ prepare, confirm, cancel });
}
