import { physicalRevision } from './physical-review.js';

const TYPES = new Set(['port', 'snake_way', 'equipment', 'person', 'monitor_return', 'channel', 'mix', 'other']);
const DIRECTIONS = Object.freeze({ input: 'input', entrada: 'input', output: 'output', saída: 'output', saida: 'output',
  bidirectional: 'bidirectional', bidirecional: 'bidirectional', unknown: 'unknown', desconhecida: 'unknown', desconhecido: 'unknown' });
const REFERENCE_TYPES = Object.freeze({ port: 'device', snake_way: 'device', equipment: 'equipment', person: 'person', monitor_return: 'monitorReturn' });
const INTENT = 'create_physical_point';
const reference = name => `(?:"(?<${name}Name>[^"\\r\\n]{1,200})"|id (?<${name}Id>[1-9]\\d*))`;
const base = 'criar ponto';
const patterns = [
  ['port', new RegExp(`^${base} port ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa]) dispositivo ${reference('device')}[.!?]?$`, 'iu')],
  ['snake_way', new RegExp(`^${base} snake_way ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa]) dispositivo ${reference('device')}[.!?]?$`, 'iu')],
  ['equipment', new RegExp(`^${base} equipment ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa]) equipamento ${reference('equipment')}[.!?]?$`, 'iu')],
  ['person', new RegExp(`^${base} person ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa]) pessoa ${reference('person')}[.!?]?$`, 'iu')],
  ['monitor_return', new RegExp(`^${base} monitor_return ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa]) retorno (?:(?<returnAux>aux(?:iliar)? ?[1-9]\\d*)|${reference('monitorReturn')}) na sess[aã]o ${reference('session')}[.!?]?$`, 'iu')],
  ['channel', new RegExp(`^${base} channel ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa]) canal (?<channel>[1-9]\\d*)[.!?]?$`, 'iu')],
  ['mix', new RegExp(`^${base} mix ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa])[.!?]?$`, 'iu')],
  ['other', new RegExp(`^${base} other ${reference('label')} dire[cç][aã]o (?<direction>input|entrada|output|sa[ií]da|bidirectional|bidirecional|unknown|desconhecid[oa])[.!?]?$`, 'iu')],
];

function selector(groups, name) {
  if (groups[`${name}Name`] !== undefined) {
    const value = groups[`${name}Name`].trim();
    return value ? { name: value } : null;
  }
  if (groups[`${name}Id`] !== undefined) {
    const id = Number(groups[`${name}Id`]);
    return Number.isSafeInteger(id) && id > 0 ? { id } : null;
  }
  return null;
}

function cleanText(value, maxLength, field) {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength ||
      Array.from(value).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
    throw new TypeError(`${field} inválido`);
  }
  return value.trim();
}

/** Parse every point parameter locally; the provider receives only its canonical type. */
export function parsePhysicalPointRequest(text) {
  if (typeof text !== 'string' || text.length > 2000 || Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  const normalized = text.trim();
  for (const [type, regex] of patterns) {
    const match = normalized.match(regex);
    if (!match) continue;
    const groups = match.groups;
    const label = groups.labelName?.trim();
    const direction = DIRECTIONS[groups.direction.toLocaleLowerCase('pt-BR')];
    if (!label || !direction) return null;
    const parsed = { intent: INTENT, type, label, direction };
    if (type === 'port' || type === 'snake_way') parsed.reference = selector(groups, 'device');
    else if (type === 'equipment') parsed.reference = selector(groups, 'equipment');
    else if (type === 'person') parsed.reference = selector(groups, 'person');
    else if (type === 'monitor_return') {
      if (groups.returnAux) {
        const aux = Number(groups.returnAux.match(/[1-9]\d*$/u)?.[0]);
        if (!Number.isSafeInteger(aux) || aux < 1) return null;
        parsed.reference = { aux };
      } else parsed.reference = selector(groups, 'monitorReturn');
      parsed.session = selector(groups, 'session');
    } else if (type === 'channel') {
      const channel = Number(groups.channel);
      if (!Number.isSafeInteger(channel) || channel < 1 || channel > 24) return null;
      parsed.channel = channel;
    }
    if ((type === 'port' || type === 'snake_way' || type === 'equipment' || type === 'person') && !parsed.reference) return null;
    if (type === 'monitor_return' && (!parsed.reference || !parsed.session)) return null;
    return parsed;
  }
  return null;
}

export function physicalPointIntent(type) {
  if (!TYPES.has(type)) throw new Error('invalid_target');
  return Object.freeze({ action: INTENT, target: type });
}

export function physicalPointPrompt(type) {
  return `criar ponto físico ${physicalPointIntent(type).target}`;
}

export const PHYSICAL_POINT_CONTEXT = 'Classifique a intenção local de criar um ponto físico. Retorne intent command, action create_physical_point, target com o tipo canônico informado, value null, relative false e clarification null. Não inclua etiqueta, referência, ID, revisão nem autorização; esses valores são resolvidos localmente. Em dúvida, use clarify.';

export function validatePhysicalPointDecision(parsed, decision) {
  if (!parsed || parsed.intent !== INTENT || !TYPES.has(parsed.type)) return false;
  const intent = physicalPointIntent(parsed.type);
  return !!decision && decision.intent === 'command' &&
    decision.action === intent.action && decision.target === intent.target && decision.value === null &&
    decision.relative === false && decision.clarification === null && Object.keys(decision).length === 6;
}

function resolve(items, ref, referenceName) {
  if (!ref || typeof ref !== 'object' || Array.isArray(ref)) throw new TypeError('Seletor de referência inválido');
  const selectorKeys = Object.keys(ref);
  const byId = selectorKeys.length === 1 && selectorKeys[0] === 'id' && Number.isSafeInteger(ref.id) && ref.id > 0;
  const byName = selectorKeys.length === 1 && selectorKeys[0] === 'name' && typeof ref.name === 'string' && ref.name.trim().length > 0 && ref.name.length <= 200;
  if (!byId && !byName) throw new TypeError('Seletor de referência inválido');
  const matches = items.filter(item => ref.id === undefined
    ? typeof (item.name ?? item.label) === 'string' && (item.name ?? item.label).normalize('NFC').toLocaleLowerCase('pt-BR') === ref.name.normalize('NFC').toLocaleLowerCase('pt-BR')
    : item.id === ref.id);
  if (matches.length !== 1) {
    const error = new Error('Referência ausente ou ambígua');
    error.code = matches.length ? 'reference_ambiguous' : 'reference_not_found'; error.reference = referenceName; error.matches = matches;
    throw error;
  }
  return matches[0];
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const entry of Object.values(value)) deepFreeze(entry);
    Object.freeze(value);
  }
  return value;
}

/** Resolve selected references in a read snapshot and retain their content revisions. */
export function reviewPhysicalPoint(registry, parsed) {
  if (!parsed || parsed.intent !== INTENT || !TYPES.has(parsed.type)) throw new TypeError('Ponto físico inválido');
  const requiredReference = REFERENCE_TYPES[parsed.type];
  if (requiredReference && !parsed.reference) throw new TypeError('Referência de ponto ausente');
  if (!requiredReference && parsed.reference !== undefined) throw new TypeError('Referência inesperada para o tipo de ponto');
  if (parsed.type === 'monitor_return' && !parsed.session) throw new TypeError('Sessão do retorno obrigatória');
  if (parsed.type !== 'monitor_return' && parsed.session !== undefined) throw new TypeError('Sessão inesperada para o tipo de ponto');
  const label = cleanText(parsed.label, 200, 'Etiqueta');
  const direction = DIRECTIONS[String(parsed.direction).toLocaleLowerCase('pt-BR')];
  if (!direction) throw new TypeError('Direção de ponto inválida');
  if (parsed.type === 'channel' && (!Number.isSafeInteger(parsed.channel) || parsed.channel < 1 || parsed.channel > 24)) throw new RangeError('Canal inválido');
  if (parsed.type !== 'channel' && parsed.channel !== undefined) throw new TypeError('Canal inesperado');
  return registry.withReadSnapshot(r => {
    const point = { type: parsed.type, label, direction, ...(parsed.type === 'channel' ? { channel: parsed.channel } : {}) };
    const references = {};
    const expectedRevisions = {};
    if (parsed.type === 'port' || parsed.type === 'snake_way') {
      const device = resolve(r.listPhysicalDevices().filter(item => parsed.type !== 'snake_way' || item.type === 'medusa'), parsed.reference, 'device');
      references.device = device; point.deviceId = device.id;
      expectedRevisions.device = physicalRevision('dispositivo', device);
    } else if (parsed.type === 'equipment') {
      const equipment = resolve(r.listEquipment(), parsed.reference, 'equipment');
      references.equipment = equipment; point.equipmentId = equipment.id;
      expectedRevisions.equipment = physicalRevision('equipamento', equipment);
    } else if (parsed.type === 'person') {
      const person = resolve(r.listPeople(), parsed.reference, 'person');
      references.person = person; point.personId = person.id;
      expectedRevisions.person = physicalRevision('pessoa', person);
    } else if (parsed.type === 'monitor_return') {
      const session = resolve(r.listSessions(), parsed.session, 'session');
      const returns = r.listMonitorReturns(session.id);
      const monitorReturn = parsed.reference.aux !== undefined
        ? resolve(returns.map(item => ({ ...item, name: `AUX ${item.aux}` })), { name: `AUX ${parsed.reference.aux}` }, 'monitorReturn')
        : resolve(returns, parsed.reference, 'monitorReturn');
      references.session = session; references.monitorReturn = monitorReturn;
      point.monitorReturnId = monitorReturn.id;
      expectedRevisions.sessionId = session.id;
      expectedRevisions.session = physicalRevision('sessao', session);
      expectedRevisions.monitorReturn = physicalRevision('retorno', monitorReturn);
    }
    const method = requiredReference ? 'revised' : 'legacy';
    return deepFreeze({ intent: INTENT, target: parsed.type, method, point, references, expectedRevisions });
  });
}

/** Dispatch to the exact reviewed method for references; legacy only for reference-free point types. */
export function dispatchPhysicalPoint(registry, review, { authorized } = {}) {
  if (authorized !== true) throw new Error('Operação não autorizada');
  if (!review || review.intent !== INTENT || !TYPES.has(review.target) || review.point?.type !== review.target) throw new TypeError('Revisão de ponto inválida');
  const requiredReference = REFERENCE_TYPES[review.target];
  if (requiredReference) {
    if (review.method !== 'revised' || !review.point || !review.expectedRevisions || Array.isArray(review.expectedRevisions)) throw new TypeError('Revisão transacional obrigatória');
    return registry.addSignalPointRevised(review.point, { expectedRevisions: review.expectedRevisions });
  }
  if (review.method !== 'legacy' || Object.keys(review.expectedRevisions ?? {}).length !== 0 || Object.keys(review.references ?? {}).length !== 0) {
    throw new TypeError('Tipo sem referência deve usar operação legada segura');
  }
  return registry.addSignalPoint(review.point);
}
