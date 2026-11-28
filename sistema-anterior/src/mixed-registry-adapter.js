import { randomUUID } from 'node:crypto';
import { openRegistry } from './registry.js';
import { parseMixedBatch } from './mixed-batch-contract.js';

const CATEGORIES = new Set(['pessoa', 'equipamento', 'sessao', 'grupo', 'papel', 'dispositivo']);

function freeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freeze(child);
  return Object.freeze(value);
}

function cleanCreation(candidate) {
  const { category, name, kind, deviceType, color, wireless, capsule, model } = candidate;
  if (!CATEGORIES.has(category) || typeof name !== 'string') throw new TypeError('invalid_creation');
  if (category === 'equipamento') {
    if (typeof kind !== 'string') throw new TypeError('invalid_creation');
    return Object.hasOwn(candidate, 'color')
      ? { category, name, kind, color, wireless, capsule, model }
      : { category, name, kind };
  }
  if (category === 'dispositivo') return { category, name, deviceType };
  return { category, name };
}

/** Local review and one-shot, item-scoped authorization for mixed-batch creations. */
export function createMixedRegistryAdapter({ registryPath, open = openRegistry } = {}) {
  if (typeof registryPath !== 'string' || !registryPath) throw new TypeError('registryPath_required');
  const prepared = new WeakMap();
  const authorizations = new WeakMap();

  function prepare({ text } = {}) {
    const parsed = parseMixedBatch(text);
    if (!parsed) return { status: 'invalid-batch' };
    const entries = parsed.filter(item => item.family === 'registry_creation');
    if (!entries.length || entries.some(item => !CATEGORIES.has(item.candidate?.category))) return { status: 'no-creations' };
    if (new Set(entries.map(item => item.candidate.category)).size !== entries.length) return { status: 'unsupported-duplicate-category' };
    let registry;
    try {
      registry = open(registryPath, { readOnly: true, requireExisting: true });
      const reviewed = registry.withReadSnapshot(() => entries.map(item => {
        const creation = cleanCreation(item.candidate);
        const result = registry.reviewRegistryCreation(creation);
        return { id: item.id, order: item.order, creation, revision: result.revision, matches: result.matches };
      }));
      const id = randomUUID();
      const review = freeze({ id, items: reviewed });
      prepared.set(review, { id, items: reviewed, used: new Set() });
      return { status: 'review', review };
    } catch {
      return { status: 'failed' };
    } finally { registry?.close(); }
  }

  function authorize(review, itemId, { authorized } = {}) {
    const state = review && prepared.get(review);
    if (!state || authorized !== true) return { status: 'denied' };
    const item = state.items.find(entry => entry.id === itemId);
    if (!item || state.used.has(itemId)) return { status: 'not-found' };
    const capability = Object.freeze(Object.create(null));
    authorizations.set(capability, { state, item, used: false });
    return { status: 'authorized', capability, item };
  }

  function dispatch(capability, { authorized } = {}) {
    const grant = capability && authorizations.get(capability);
    if (!grant || grant.used || grant.state.used.has(grant.item.id) || authorized !== true) return { status: 'denied' };
    grant.used = true;
    grant.state.used.add(grant.item.id);
    let registry;
    try {
      registry = open(registryPath, { requireExisting: true });
      const item = registry.createRegistryReviewed(grant.item.creation, grant.item.revision);
      return { status: 'persisted', itemId: grant.item.id, item };
    } catch (error) {
      return { status: error?.code === 'stale_registry_revision' ? 'stale' : 'failed', itemId: grant.item.id };
    } finally { registry?.close(); }
  }

  return Object.freeze({ prepare, authorize, dispatch });
}
