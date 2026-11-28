// A color is extracted and retained locally. Providers receive only the fixed
// category intent and cannot supply or alter the filter value.
export const EQUIPMENT_FILTER_QUERY_TARGET = 'equipamentos';
export const EQUIPMENT_FILTER_QUERY_PROMPT = 'consultar cadastro equipamentos';
export const EQUIPMENT_FILTER_QUERY_CONTEXT = `Consulta local permitida: ${EQUIPMENT_FILTER_QUERY_PROMPT}. Responda com intent query, target ${EQUIPMENT_FILTER_QUERY_TARGET}, action none, value null, relative false e clarification null. O filtro é definido localmente e não deve ser inferido.`;

const DECISION_FIELDS = ['action', 'clarification', 'intent', 'relative', 'target', 'value'];
const MAX_COLOR_LENGTH = 200;

/** Parse one explicit color-filter query; the filter text is never sent by this module. */
export function parseEquipmentFilterQuery(text) {
  if (typeof text !== 'string' || text.length > 2000 ||
      Array.from(text).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return null;
  const match = text.trim().match(/^(?:por favor[, ]+)?(?:listar|liste|mostrar|mostre) equipamentos de cor "([^"\r\n]{1,200})"[.!?]?\s*$/iu);
  if (!match) return null;
  const color = match[1];
  if (!color.trim() || color !== color.trim() || color.length > MAX_COLOR_LENGTH) return null;
  return Object.freeze({ target: EQUIPMENT_FILTER_QUERY_TARGET, color });
}

/** Fixed provider-facing intent; no user filter, record, or other parameter. */
export function equipmentFilterQueryPrompt(target = EQUIPMENT_FILTER_QUERY_TARGET) {
  if (target !== EQUIPMENT_FILTER_QUERY_TARGET) throw new Error('invalid_query');
  return EQUIPMENT_FILTER_QUERY_PROMPT;
}

export function parseEquipmentFilterQueryIntent(text) {
  return text === EQUIPMENT_FILTER_QUERY_PROMPT ? EQUIPMENT_FILTER_QUERY_TARGET : null;
}

function validDecision(decision) {
  if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return false;
  const prototype = Object.getPrototypeOf(decision);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const descriptors = Object.getOwnPropertyDescriptors(decision);
  if (Object.keys(descriptors).sort().join(',') !== DECISION_FIELDS.join(',')) return false;
  if (Object.values(descriptors).some(descriptor => !Object.hasOwn(descriptor, 'value'))) return false;
  const value = Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
  return value.intent === 'query' && value.target === EQUIPMENT_FILTER_QUERY_TARGET && value.action === 'none' &&
    value.value === null && value.relative === false && value.clarification === null;
}

/** Execute the explicit local filter only after authorization and exact provider agreement. */
export function dispatchEquipmentFilterQuery({ text, decision, registry, authorize } = {}) {
  const parsed = parseEquipmentFilterQuery(text);
  if (!parsed) throw new Error('invalid_query');
  if (typeof authorize !== 'function' || authorize(EQUIPMENT_FILTER_QUERY_TARGET) !== true) throw new Error('not_authorized');
  if (!validDecision(decision)) throw new Error('invalid_query');
  if (!registry || typeof registry.listEquipment !== 'function') throw new Error('invalid_query');
  return registry.listEquipment(Object.freeze({ color: parsed.color }));
}
