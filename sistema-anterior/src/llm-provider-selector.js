import { isSafeMixedBatchProjection } from './mixed-batch-contract.js';

const PROVIDERS = Object.freeze(['none', 'gemini', 'openai', 'anthropic', 'jev']);
const FIELDS = ['intent', 'target', 'action', 'value', 'relative', 'clarification'];
const MIXED_FIELDS = ['id', 'order', 'family', 'intent', 'confidence'];

export class LlmProviderError extends Error {
  constructor(code) {
    super(`Interpretação indisponível: ${code}`);
    this.name = 'LlmProviderError';
    this.code = code;
  }
}

function fail(code) { throw new LlmProviderError(code); }

function validateOutput(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== FIELDS.length || FIELDS.some(key => !Object.hasOwn(value, key)) ||
      !['command', 'query', 'clarify', 'unknown'].includes(value.intent) ||
      !['mute', 'unmute', 'set_level', 'adjust_level', 'set_points', 'adjust_points', 'create_registry', 'manage_team', 'review_soundcheck', 'propose_physical_link', 'create_physical_point', 'manage_assignment', 'correct_soundcheck', 'bind_input_source', 'unbind_input_source', 'set_aux_config', 'corrigir_pessoa_global', 'corrigir_equipamento_global', 'none'].includes(value.action) ||
      (value.target !== null && (typeof value.target !== 'string' || value.target.length > 160)) ||
      (value.value !== null && (typeof value.value !== 'number' || !Number.isFinite(value.value))) ||
      typeof value.relative !== 'boolean' ||
      (value.clarification !== null && (typeof value.clarification !== 'string' || value.clarification.length > 500)) ||
      (value.intent !== 'command' && value.action !== 'none')) fail('invalid_response');
  return Object.freeze(Object.fromEntries(FIELDS.map(key => [key, value[key]])));
}

/** In-memory selection only; downstream authorization and command validation remain mandatory. */
export function createLlmProviderSelector({ adapters = {} } = {}) {
  if (!adapters || typeof adapters !== 'object' || Array.isArray(adapters)) throw new TypeError('Adaptadores inválidos.');
  const allowed = new Set(PROVIDERS.filter(name => name !== 'none'));
  if (Object.keys(adapters).some(name => !allowed.has(name))) throw new TypeError('Provedor desconhecido.');
  const registered = new Map();
  for (const [name, adapter] of Object.entries(adapters)) {
    if (!adapter || typeof adapter.interpret !== 'function') throw new TypeError('Adaptador inválido.');
    registered.set(name, adapter);
  }
  let selected = 'none';
  let generation = 0;
  function select(name) {
    if (!PROVIDERS.includes(name)) throw new TypeError('Provedor desconhecido.');
    if (selected !== name) { selected = name; generation += 1; }
    return status();
  }
  function status() {
    return { selected, available: selected !== 'none' && registered.has(selected), providers: PROVIDERS.map(name => ({
      id: name, available: name === 'none' || registered.has(name),
    })) };
  }
  async function interpret(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) fail('invalid_input');
    if (input.consent !== true) fail('consent_required');
    if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 2000 ||
        (input.context !== undefined && (typeof input.context !== 'string' || input.context.length > 1000))) fail('invalid_input');
    const adapter = registered.get(selected);
    if (!adapter) fail('provider_unavailable');
    const currentGeneration = generation;
    let result;
    try {
      result = await adapter.interpret({ text: input.text, ...(input.context === undefined ? {} : { context: input.context }), consent: true });
    } catch { fail(currentGeneration === generation ? 'provider_failed' : 'selection_changed'); }
    if (currentGeneration !== generation) fail('selection_changed');
    try { return validateOutput(result); } catch { fail('invalid_response'); }
  }
  function canInterpretBatch() { return typeof registered.get(selected)?.interpretBatch === 'function'; }
  async function interpretBatch(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) fail('invalid_input');
    if (input.consent !== true) fail('consent_required');
    if (typeof input.text !== 'string' || !input.text.trim() || input.text.length > 2000) fail('invalid_input');
    const adapter = registered.get(selected);
    if (typeof adapter?.interpretBatch !== 'function') fail('provider_unavailable');
    const currentGeneration = generation;
    let result;
    try { result = await adapter.interpretBatch({ text: input.text, consent: true }); }
    catch { fail(currentGeneration === generation ? 'provider_failed' : 'selection_changed'); }
    if (currentGeneration !== generation) fail('selection_changed');
    if (!Array.isArray(result) || result.length < 2 || result.length > 4) fail('invalid_response');
    try { return Object.freeze(result.map(validateOutput)); } catch { fail('invalid_response'); }
  }
  function canInterpretMixedBatch() { return typeof registered.get(selected)?.interpretMixedBatch === 'function'; }
  async function interpretMixedBatch(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || input.consent !== true ||
        !isSafeMixedBatchProjection(input.projection) || input.projection.length < 2 || input.projection.length > 4) fail('invalid_input');
    const adapter = registered.get(selected);
    if (typeof adapter?.interpretMixedBatch !== 'function') fail('provider_unavailable');
    const currentGeneration = generation;
    let result;
    try { result = await adapter.interpretMixedBatch({ projection: input.projection, consent: true }); }
    catch { fail(currentGeneration === generation ? 'provider_failed' : 'selection_changed'); }
    if (currentGeneration !== generation) fail('selection_changed');
    if (!Array.isArray(result) || result.length !== input.projection.length) fail('invalid_response');
    const checked = [];
    for (let index = 0; index < result.length; index += 1) {
      const item = result[index], expected = input.projection[index];
      if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).length !== MIXED_FIELDS.length ||
          MIXED_FIELDS.some(key => !Object.hasOwn(item, key)) || item.id !== expected.id || item.order !== expected.order ||
          item.family !== expected.family || !item.intent || typeof item.intent !== 'object' || Array.isArray(item.intent) ||
          Object.keys(item.intent).length !== Object.keys(expected.intent).length ||
          Object.keys(expected.intent).some(key => !Object.hasOwn(item.intent, key) || item.intent[key] !== expected.intent[key]) ||
          typeof item.confidence !== 'number' || !Number.isFinite(item.confidence) || item.confidence < 0.8 || item.confidence > 1) fail('invalid_response');
      checked.push(Object.freeze({ id: expected.id, order: expected.order, family: expected.family,
        intent: expected.intent, confidence: item.confidence }));
    }
    return Object.freeze(checked);
  }
  return Object.freeze({ select, status, interpret, canInterpretBatch, interpretBatch, canInterpretMixedBatch, interpretMixedBatch });
}
