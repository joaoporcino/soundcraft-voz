import { randomUUID } from 'node:crypto';
import { registryContentRevision } from './registry.js';
import { soundcheckRevision } from './soundcheck-review.js';

export const GLOBAL_CORRECTION_INTENTS = Object.freeze({ PERSON: 'corrigir_pessoa_global', EQUIPMENT: 'corrigir_equipamento_global' });
const INTENTS = new Set(Object.values(GLOBAL_CORRECTION_INTENTS));
const mintedReviews = new WeakSet();
const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const safeText = value => typeof value === 'string' && Array.from(value).every(character => {
  const code = character.charCodeAt(0);
  return code > 31 && (code < 127 || code > 159);
});
const refPattern = '"[^"\\r\\n]{1,200}"|id\\s+[1-9]\\d*';

function phraseRef(value) {
  return value.startsWith('"') ? { kind: 'name', value: value.slice(1, -1).trim() } : { kind: 'id', value: Number(value.replace(/^id\s+/iu, '')) };
}

function parsePhrase(text) {
  if (typeof text !== 'string' || text.length > 1200) return null;
  const person = text.match(new RegExp(`^\\s*corrigir pessoa id ([1-9]\\d*) da sessão (${refPattern}) para nome "([^"\\r\\n]{1,200})"\\s*[.!]?\\s*$`, 'iu'));
  if (person) return { intent: GLOBAL_CORRECTION_INTENTS.PERSON, parameters: { id: Number(person[1]), session: phraseRef(person[2]), values: { name: person[3].trim() } } };
  const equipment = text.match(new RegExp(`^\\s*corrigir equipamento id ([1-9]\\d*) da sessão (${refPattern}) para nome "([^"\\r\\n]{1,200})" tipo "([^"\\r\\n]{1,200})" cor ("[^"\\r\\n]{1,200}"|desconhecido) sem fio (sim|não|desconhecido) cápsula ("[^"\\r\\n]{1,200}"|desconhecido) modelo ("[^"\\r\\n]{1,200}"|desconhecido)\\s*[.!]?\\s*$`, 'iu'));
  if (!equipment) return null;
  const optional = value => /^desconhecido$/iu.test(value) ? null : value.slice(1, -1).trim();
  return { intent: GLOBAL_CORRECTION_INTENTS.EQUIPMENT, parameters: { id: Number(equipment[1]), session: phraseRef(equipment[2]),
    values: { name: equipment[3].trim(), kind: equipment[4].trim(), color: optional(equipment[5]),
      wireless: /^desconhecido$/iu.test(equipment[6]) ? null : /^sim$/iu.test(equipment[6]),
      capsule: optional(equipment[7]), model: optional(equipment[8]) } } };
}

function validRef(value) {
  return exactKeys(value, ['kind', 'value']) && (value.kind === 'id' ? Number.isSafeInteger(value.value) && value.value > 0 :
    value.kind === 'name' && safeText(value.value) && value.value.trim() !== '' && value.value.length <= 200);
}

export function parseGlobalCorrectionAssist(input) {
  let value = input;
  if (typeof input === 'string') {
    if (input.length > 1200 || Array.from(input).some(c => c.charCodeAt(0) < 32 && !'\t\n\r'.includes(c))) return null;
    try { value = JSON.parse(input); } catch { value = parsePhrase(input); }
  }
  if (!exactKeys(value, ['intent', 'parameters']) || !INTENTS.has(value.intent) ||
      !exactKeys(value.parameters, ['id', 'session', 'values'])) return null;
  const { id, session, values } = value.parameters;
  if (!Number.isSafeInteger(id) || id < 1 || !validRef(session)) return null;
  if (value.intent === GLOBAL_CORRECTION_INTENTS.PERSON) {
    if (!exactKeys(values, ['name']) || !safeText(values.name) || !values.name.trim() || values.name.length > 200) return null;
  } else if (!exactKeys(values, ['name', 'kind', 'color', 'wireless', 'capsule', 'model']) ||
      ['name', 'kind'].some(key => !safeText(values[key]) || !values[key].trim() || values[key].length > 200) ||
      ['color', 'capsule', 'model'].some(key => values[key] !== null && (!safeText(values[key]) || !values[key].trim() || values[key].length > 200)) ||
      values.wireless !== null && typeof values.wireless !== 'boolean') return null;
  const frozenValues = Object.freeze({ ...values });
  return Object.freeze({ intent: value.intent, parameters: Object.freeze({ id, session: Object.freeze({ ...session }), values: frozenValues }) });
}

export function canonicalGlobalCorrectionIntent(input) { return parseGlobalCorrectionAssist(input)?.intent ?? null; }

export function validateGlobalCorrectionDecision(input, decision) {
  const parsed = parseGlobalCorrectionAssist(input);
  return !!parsed && !!decision && decision.intent === 'command' && decision.action === parsed.intent &&
    decision.target === 'global_registry' && decision.value === null && decision.relative === false &&
    decision.clarification === null && Object.keys(decision).length === 6;
}

function normalized(value) { return value.normalize('NFC').trim().toLocaleLowerCase('pt-BR'); }
function resolve(items, ref, label) {
  const matches = items.filter(item => ref.kind === 'id' ? item.id === ref.value : normalized(item.name) === normalized(ref.value));
  if (matches.length !== 1) {
    const error = new Error(`${label} ${matches.length ? 'ambígua' : 'não encontrada'}`);
    error.code = matches.length ? 'reference_ambiguous' : 'reference_not_found';
    error.reference = label; error.matches = matches.map(({ id, name }) => ({ id, name })); throw error;
  }
  return matches[0];
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(deepFreeze); Object.freeze(value); }
  return value;
}

export function reviewGlobalCorrectionAssist(registry, input) {
  if (!registry || typeof registry.withReadSnapshot !== 'function') throw new TypeError('Cadastro local com snapshot de leitura obrigatório');
  const parsed = parseGlobalCorrectionAssist(input);
  if (!parsed) throw new TypeError('Correção global inválida');
  return registry.withReadSnapshot(snapshot => {
    const session = resolve(snapshot.listSessions(), parsed.parameters.session, 'Sessão');
    const category = parsed.intent === GLOBAL_CORRECTION_INTENTS.PERSON ? 'pessoa' : 'equipamento';
    const items = category === 'pessoa' ? snapshot.listPeople() : snapshot.listEquipment();
    const item = items.find(candidate => candidate.id === parsed.parameters.id);
    if (!item) throw Object.assign(new Error(`${category} não encontrado`), { code: 'reference_not_found', reference: category, matches: [] });
    const review = { id: randomUUID(), intent: parsed.intent, category, session: { id: session.id, name: session.name },
      item: { ...item }, values: { ...parsed.parameters.values }, expectedRevision: soundcheckRevision(category, item),
      expectedSession: { id: session.id, revision: registryContentRevision('sessao', session) },
      scope: 'global', effect: 'A correção altera o cadastro global e pode afetar todas as sessões que o referenciam.' };
    deepFreeze(review); mintedReviews.add(review); return review;
  });
}

export function dispatchGlobalCorrectionAssist(registry, review, authorization) {
  if (!registry || !review || !mintedReviews.has(review) || !INTENTS.has(review.intent) ||
      authorization?.authorized !== true || authorization.scope !== 'global-correction-assist' || authorization.reviewId !== review.id) {
    throw new Error('Autorização explícita para esta revisão obrigatória');
  }
  if (review.scope !== 'global' || !review.session?.id || review.category !== (review.intent === GLOBAL_CORRECTION_INTENTS.PERSON ? 'pessoa' : 'equipamento')) throw new TypeError('Revisão inválida');
  if (review.category === 'pessoa') return registry.correctPerson(review.item.id, { name: review.values.name, expectedRevision: review.expectedRevision,
    expectedSession: review.expectedSession });
  return registry.correctEquipment(review.item.id, { ...review.values, expectedRevision: review.expectedRevision, expectedSession: review.expectedSession });
}
