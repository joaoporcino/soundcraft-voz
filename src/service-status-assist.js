// Provider-independent, read-only contract for an explicit local service-health query.
// The provider sees only the fixed prompt below; snapshot fields are projected locally.

export const SERVICE_STATUS_TARGET = 'service_status';
export const SERVICE_STATUS_QUERY_PROMPT = 'consultar saude do servico';
export const SERVICE_STATUS_QUERY_CONTEXT = `Consulta local permitida: ${SERVICE_STATUS_QUERY_PROMPT}. Responda com intent query, target ${SERVICE_STATUS_TARGET}, action none, value null, relative false e clarification null. Não solicite nem forneça parâmetros.`;

const SERVICE_STATES = new Set(['ativo', 'requer-configuracao', 'erro-configuracao', 'encerrando', 'encerrado']);
const MIXER_STATES = new Set(['conectada', 'conectando', 'tentando novamente', 'desconectada', 'sem-configuracao', 'erro-configuracao']);
const VOICE_STATES = new Set(['idle', 'starting', 'ready', 'capturing', 'failed', 'stopping', 'stopped', 'unconfigured']);
const MODES = new Set(['paused', 'passage', 'worship']);
const DECISION_FIELDS = ['action', 'clarification', 'intent', 'relative', 'target', 'value'];

function normalized(value) {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/gu, '').replace(/\s+/gu, ' ');
}

/** Return the fixed target only for a whole, explicit, parameter-free health query. */
export function parseServiceStatusQuery(text) {
  if (typeof text !== 'string' || text.length > 2000 ||
      Array.from(text).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return null;
  const value = normalized(text).replace(/[.!?]+$/u, '').trim();
  return [
    'status do servico',
    'consultar status do servico',
    'consultar saude do servico',
    'mostrar estado do servico',
    'mostrar saude do servico',
    'qual e o estado do servico',
  ].includes(value) ? SERVICE_STATUS_TARGET : null;
}

/** The provider-facing intent is constant and contains no user text or service state. */
export function serviceStatusQueryPrompt(target = SERVICE_STATUS_TARGET) {
  if (target !== SERVICE_STATUS_TARGET) throw new Error('invalid_query');
  return SERVICE_STATUS_QUERY_PROMPT;
}

export function parseServiceStatusQueryIntent(text) {
  return text === SERVICE_STATUS_QUERY_PROMPT ? SERVICE_STATUS_TARGET : parseServiceStatusQuery(text);
}

function validDecision(decision, target) {
  if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return false;
  const prototype = Object.getPrototypeOf(decision);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const descriptors = Object.getOwnPropertyDescriptors(decision);
  if (Object.keys(descriptors).sort().join(',') !== DECISION_FIELDS.join(',')) return false;
  if (Object.values(descriptors).some(descriptor => !Object.hasOwn(descriptor, 'value'))) return false;
  const value = Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
  return value.intent === 'query' && value.target === target && value.action === 'none' && value.value === null &&
    value.relative === false && value.clarification === null;
}

function ownData(object, key) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
}

function known(value, allowed) {
  return typeof value === 'string' && allowed.has(value) ? value : 'unknown';
}

function booleanOrUnknown(value) {
  return typeof value === 'boolean' ? value : null;
}

/** Project an already available in-memory status snapshot; this function performs no I/O. */
export function projectServiceStatus(snapshot) {
  const mixer = ownData(snapshot, 'mixer');
  const commands = ownData(snapshot, 'commands');
  const voice = ownData(snapshot, 'voice');
  return Object.freeze({
    service: known(ownData(snapshot, 'service'), SERVICE_STATES),
    mixer: Object.freeze({
      status: known(ownData(mixer, 'status'), MIXER_STATES),
      connected: booleanOrUnknown(ownData(mixer, 'connected')),
      restartRequired: booleanOrUnknown(ownData(mixer, 'restartRequired')),
    }),
    mode: known(ownData(commands, 'mode'), MODES),
    voice: known(ownData(voice, 'state'), VOICE_STATES),
    physicalStateVerified: false,
  });
}

/** Validate a provider decision and return only the sanitized projection. No mutation or I/O. */
export function dispatchServiceStatusQuery({ text, decision, snapshot, authorize } = {}) {
  const target = parseServiceStatusQuery(text);
  if (!target) throw new Error('invalid_query');
  if (typeof authorize !== 'function' || authorize(target) !== true) throw new Error('not_authorized');
  if (!validDecision(decision, target)) throw new Error('invalid_query');
  return projectServiceStatus(snapshot);
}
