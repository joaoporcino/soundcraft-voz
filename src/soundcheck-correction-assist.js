import { randomUUID } from 'node:crypto';
import { soundcheckRevision } from './soundcheck-review.js';

export const SOUNDCHECK_CORRECTION_INTENTS = Object.freeze({
  SOURCE: 'corrigir_vinculo',
  VOICE: 'corrigir_voz',
  REPLACE_SOURCE: 'substituir_vinculo',
});
const INTENTS = new Set(Object.values(SOUNDCHECK_CORRECTION_INTENTS));
const keysEqual = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === [...keys].sort().join(',');
const refValid = value => Number.isSafeInteger(value) && value > 0 || typeof value === 'string' && value.trim() !== '' && value.length <= 200 ||
  keysEqual(value, ['kind', 'value']) && (value.kind === 'id' && Number.isSafeInteger(value.value) && value.value > 0 || value.kind === 'name' && typeof value.value === 'string' && value.value.trim() !== '' && value.value.length <= 200);
function asRef(token) { return token.startsWith('"') ? { kind: 'name', value: token.slice(1, -1) } : { kind: 'id', value: Number(token.replace(/^id\s+/iu, '')) }; }

function parsePhrase(text) {
  if (typeof text !== 'string' || text.length > 1200) return null;
  const ref = '"[^"\r\n]{1,200}"|id\\s+[1-9]\\d*';
  const pattern = new RegExp(`^\\s*(corrigir vínculo|corrigir voz|substituir vínculo) id ([1-9]\\d*) da sessão (${ref}) para pessoa (${ref}|desconhecido) equipamento (${ref}|desconhecido) canal (desconhecido|[1-9]\\d*)\\s*[.!]?\\s*$`, 'iu');
  const m = text.match(pattern);
  if (!m) return null;
  const intent = m[1].toLocaleLowerCase('pt-BR') === 'corrigir voz' ? SOUNDCHECK_CORRECTION_INTENTS.VOICE :
    m[1].toLocaleLowerCase('pt-BR') === 'substituir vínculo' ? SOUNDCHECK_CORRECTION_INTENTS.REPLACE_SOURCE : SOUNDCHECK_CORRECTION_INTENTS.SOURCE;
  const isUnknown = token => /^desconhecido$/iu.test(token);
  if (intent !== SOUNDCHECK_CORRECTION_INTENTS.VOICE && (isUnknown(m[4]) || isUnknown(m[5]))) return null;
  return { intent, parameters: { id: Number(m[2]), session: asRef(m[3]), person: isUnknown(m[4]) ? null : asRef(m[4]),
    equipment: isUnknown(m[5]) ? null : asRef(m[5]), channel: isUnknown(m[6]) ? null : Number(m[6]) } };
}

/** Closed proposal parser: object/JSON contracts or one complete, explicit sentence. */
export function parseSoundcheckCorrectionAssist(input) {
  let value = input;
  if (typeof input === 'string') {
    try { value = JSON.parse(input); } catch { value = parsePhrase(input); }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !INTENTS.has(value.intent) || !keysEqual(value.parameters, ['id', 'session', 'person', 'equipment', 'channel'])) return null;
  const p = value.parameters;
  if (!Number.isSafeInteger(p.id) || p.id < 1 || !refValid(p.session)) return null;
  const voice = value.intent === SOUNDCHECK_CORRECTION_INTENTS.VOICE;
  if (!voice && (p.person === null || p.equipment === null)) return null;
  if ((p.person !== null && !refValid(p.person)) || (p.equipment !== null && !refValid(p.equipment)) ||
      (p.channel !== null && (!Number.isInteger(p.channel) || p.channel < 1 || p.channel > 24))) return null;
  return Object.freeze({ intent: value.intent, parameters: Object.freeze({ ...p }) });
}

export function validateSoundcheckCorrectionAssist(value) {
  const proposal = parseSoundcheckCorrectionAssist(value);
  return proposal ? { valid: true, proposal } : { valid: false, reason: 'Proposta fechada incompleta ou inválida' };
}

function normalized(value) { return String(value).normalize('NFC').trim().toLocaleLowerCase('pt-BR'); }
function resolve(items, ref, label) {
  let matches;
  if (typeof ref === 'number' || ref?.kind === 'id') matches = items.filter(item => item.id === (typeof ref === 'number' ? ref : ref.value));
  else { const name = ref?.kind === 'name' ? ref.value : ref; matches = items.filter(item => typeof item.name === 'string' && normalized(item.name) === normalized(name)); }
  if (matches.length !== 1) {
    const error = new Error(`${label} ${matches.length ? 'ambíguo' : 'não encontrado'}`);
    error.code = matches.length ? 'reference_ambiguous' : 'reference_not_found'; error.reference = ref;
    error.matches = matches.map(item => ({ id: item.id, name: item.name })); throw error;
  }
  return matches[0];
}

export function reviewSoundcheckCorrectionAssist(registry, input) {
  if (!registry || typeof registry.withReadSnapshot !== 'function') throw new TypeError('Cadastro somente leitura obrigatório');
  const parsed = parseSoundcheckCorrectionAssist(input);
  if (!parsed) throw new TypeError('Proposta inválida');
  return registry.withReadSnapshot(snapshot => {
    const p = parsed.parameters, session = resolve(snapshot.listSessions(), p.session, 'Sessão');
    const type = parsed.intent === SOUNDCHECK_CORRECTION_INTENTS.VOICE ? 'voz' : 'vinculo';
    const items = type === 'voz' ? snapshot.listVoiceProposals(session.id) : snapshot.listAssignments(session.id);
    const item = items.find(candidate => candidate.id === p.id);
    const expectedStatus = parsed.intent === SOUNDCHECK_CORRECTION_INTENTS.REPLACE_SOURCE ? 'confirmado' : 'proposto';
    if (!item || item.status !== expectedStatus) {
      const error = new Error('Vínculo ou proposta fora do estado esperado para esta sessão'); error.code = 'soundcheck_item_not_found'; throw error;
    }
    const person = p.person === null ? null : resolve(snapshot.listPeople(), p.person, 'Pessoa');
    const equipment = p.equipment === null ? null : resolve(snapshot.listEquipment(), p.equipment, 'Equipamento');
    const references = Object.freeze({ pessoa: person ? soundcheckRevision('pessoa', person) : null,
      equipamento: equipment ? soundcheckRevision('equipamento', equipment) : null });
    const inputs = parsed.intent === SOUNDCHECK_CORRECTION_INTENTS.REPLACE_SOURCE
      ? snapshot.listInputSources(session.id).filter(row => row.assignmentId === item.id).map(({ inputId, bindingId }) => ({ inputId, bindingId })) : null;
    const review = { id: randomUUID(), intent: parsed.intent, type, session, item,
      expectedRevision: soundcheckRevision(parsed.intent === SOUNDCHECK_CORRECTION_INTENTS.REPLACE_SOURCE ? 'substituicao' : type,
        parsed.intent === SOUNDCHECK_CORRECTION_INTENTS.REPLACE_SOURCE ? { ...item, entradasAssociadas: inputs } : item),
      person, equipment, channel: p.channel, expectedReferences: references };
    if (parsed.intent === SOUNDCHECK_CORRECTION_INTENTS.REPLACE_SOURCE) {
      review.entradasAssociadas = inputs;
    }
    return Object.freeze(review);
  });
}

/** Dispatches only a review minted by this API and bound to explicit authorization. */
export function dispatchSoundcheckCorrectionAssist(registry, review, authorization) {
  if (!registry || !review || !INTENTS.has(review.intent) || typeof review.id !== 'string' ||
      authorization?.authorized !== true || authorization.reviewId !== review.id || authorization.scope !== 'soundcheck-correction-assist') throw new Error('Autorização explícita para esta revisão obrigatória');
  const options = { personId: review.person?.id ?? null, equipmentId: review.equipment?.id ?? null,
    channel: review.channel, expectedRevision: review.expectedRevision, expectedReferences: review.expectedReferences, sessionId: review.session.id };
  if (review.intent === SOUNDCHECK_CORRECTION_INTENTS.SOURCE) {
    if (review.type !== 'vinculo' || review.item?.status !== 'proposto') throw new Error('Revisão inválida');
    return registry.editAssignment(review.item.id, options);
  }
  if (review.intent === SOUNDCHECK_CORRECTION_INTENTS.VOICE) {
    if (review.type !== 'voz' || review.item?.status !== 'proposto') throw new Error('Revisão inválida');
    return registry.editVoiceProposal(review.item.id, { ...options, authorized: true });
  }
  if (review.type !== 'vinculo' || review.item?.status !== 'confirmado' || !Array.isArray(review.entradasAssociadas)) throw new Error('Revisão inválida');
  return registry.replaceConfirmedAssignmentReviewed(review.item.id, { ...options, sessionId: review.session.id });
}
