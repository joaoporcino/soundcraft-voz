import { soundcheckRevision } from './soundcheck-review.js';

const types = Object.freeze({
  vinculo: { list: 'listAssignments', confirm: 'confirmAssignment', reject: null, revoke: null },
  retorno: { list: 'listMonitorAssignments', confirm: 'confirmMonitorAssignment', reject: 'rejectMonitorAssignment', revoke: 'revokeMonitorAssignment' },
  ligacao: { list: 'listSignalLinks', confirm: 'confirmSignalLink', reject: 'rejectSignalLink', revoke: 'revokeSignalLink' },
  voz: { list: 'listVoiceProposals', confirm: 'confirmVoiceProposal', reject: 'rejectVoiceProposal', revoke: null },
});

const canonical = new Set(Object.keys(types).flatMap(type => ['confirmar', 'rejeitar', 'revogar']
  .filter(action => types[type][action === 'confirmar' ? 'confirm' : action === 'rejeitar' ? 'reject' : 'revoke'])
  .map(action => `${action}_${type}`)));

function resolveSession(registry, reference) {
  const byId = typeof reference === 'number';
  if (byId) {
    const id = Number(reference);
    if (!Number.isSafeInteger(id)) throw new TypeError('ID de sessão inválido');
    const session = registry.listSessions().find(item => item.id === id);
    if (!session) { const error = new Error('Sessão não encontrada'); error.code = 'session_not_found'; throw error; }
    return session;
  }
  if (typeof reference !== 'string' || !reference.trim()) throw new TypeError('Informe ID ou nome exato da sessão');
  const name = reference.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
  const matches = registry.listSessions().filter(item => item.name.normalize('NFC').toLocaleLowerCase('pt-BR') === name);
  if (matches.length !== 1) {
    const error = new Error(matches.length ? 'Nome de sessão ambíguo; use o ID' : 'Sessão não encontrada');
    error.code = matches.length ? 'session_ambiguous' : 'session_not_found';
    error.reference = 'session'; error.matches = matches;
    throw error;
  }
  return matches[0];
}

/** Canonical intent labels constrain any interpreter to one reviewed operation. */
export function parseSoundcheckRelationIntent(text) {
  return typeof text === 'string' && canonical.has(text) ? text : null;
}

export function parseSoundcheckRelation(text) {
  if (typeof text !== 'string' || text.length > 2000 || Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  const match = text.trim().match(/^(?:por favor[, ]+)?(confirmar|rejeitar|revogar) (v[ií]nculo|retorno|liga[cç][aã]o|voz) id ([1-9]\d*) da sess[aã]o (?:"([^"\r\n]{1,200})"|id ([1-9]\d*))(?: origem "([^"\r\n]{1,200})")?\s*$/iu);
  if (!match) return null;
  const intent = `${match[1].toLowerCase()}_${match[2].normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase()}`;
  const id = Number(match[3]), session = match[4] === undefined ? Number(match[5]) : match[4].trim(), origin = match[6]?.trim();
  if (!parseSoundcheckRelationIntent(intent) || !Number.isSafeInteger(id) || (typeof session === 'number' && !Number.isSafeInteger(session)) || !session ||
      (intent === 'confirmar_ligacao' ? !origin : origin !== undefined)) return null;
  return { intent, session, id, ...(origin === undefined ? {} : { origin }) };
}

export function soundcheckRelationPrompt(intent) {
  if (!parseSoundcheckRelationIntent(intent)) throw new Error('invalid_intent');
  return `revisar passagem ${intent}`;
}

export const SOUNDCHECK_RELATION_CONTEXT = 'Revisão de passagem. Selecione somente a intenção canônica fornecida. Retorne intent command, action review_soundcheck, target igual à intenção canônica, value null, relative false e clarification null. Não conceda autorização; em dúvida use clarify.';

export function validateSoundcheckRelationDecision(intent, decision) {
  return !!parseSoundcheckRelationIntent(intent) && !!decision && decision.intent === 'command' &&
    decision.action === 'review_soundcheck' && decision.target === intent && decision.value === null &&
    decision.relative === false && decision.clarification === null && Object.keys(decision).length === 6;
}

/** Read-only review of a specific registry item. ID and session are always explicit. */
export function reviewSoundcheckRelation(registry, { intent, session, id } = {}) {
  if (!parseSoundcheckRelationIntent(intent)) throw new Error('invalid_intent');
  if (!Number.isSafeInteger(Number(id)) || Number(id) < 1 || String(id) !== String(Number(id))) throw new TypeError('ID do item deve ser explícito');
  const [action, type] = intent.split('_');
  return registry.withReadSnapshot(r => {
    const selectedSession = resolveSession(r, session);
    const item = r[types[type].list](selectedSession.id).find(value => value.id === Number(id));
    const requiredStatus = action === 'revogar' ? 'confirmado' : 'proposto';
    if (!item || item.sessionId !== selectedSession.id || item.status !== requiredStatus) {
      const error = new Error('Item não encontrado no estado esperado para esta sessão'); error.code = 'relation_not_found'; throw error;
    }
    const context = { session: selectedSession };
    if (type === 'vinculo' || type === 'retorno') {
      context.person = r.listPeople().find(value => value.id === item.personId) ?? null;
      if (type === 'vinculo') context.equipment = r.listEquipment().find(value => value.id === item.equipmentId) ?? null;
      else context.return = r.listMonitorReturns(selectedSession.id).find(value => value.id === item.returnId) ?? null;
    } else if (type === 'ligacao') {
      const points = r.listSignalPoints();
      context.from = points.find(value => value.id === item.fromPointId) ?? null;
      context.to = item.toPointId === null ? null : points.find(value => value.id === item.toPointId) ?? null;
    } else {
      context.person = item.personId === null ? null : r.listPeople().find(value => value.id === item.personId) ?? null;
      context.equipment = item.equipmentId === null ? null : r.listEquipment().find(value => value.id === item.equipmentId) ?? null;
    }
    return { intent, action, type, id: item.id, session: selectedSession, item,
      expectedRevision: soundcheckRevision(type, item), context };
  });
}

/** Domain dispatch; caller authorization is required and voice domain authorization is preserved. */
export function dispatchSoundcheckRelation(registry, review, { authorized, origin } = {}) {
  if (authorized !== true) throw new Error('Operação não autorizada');
  if (!review || !parseSoundcheckRelationIntent(review.intent) || review.id !== review.item?.id ||
      review.type !== review.intent.split('_')[1] || review.action !== review.intent.split('_')[0]) throw new Error('Revisão inválida');
  if (review.action === 'confirmar' && review.type === 'ligacao') {
    if (typeof origin !== 'string' || !origin.trim()) throw new Error('Origem explícita obrigatória para ligação');
    return registry.confirmSignalLink(review.id, { origin: origin.trim(), expectedRevision: review.expectedRevision });
  }
  const options = { expectedRevision: review.expectedRevision };
  if (review.type === 'voz') options.authorized = true;
  switch (review.intent) {
    case 'confirmar_vinculo': return registry.confirmAssignment(review.id, options);
    case 'confirmar_retorno': return registry.confirmMonitorAssignment(review.id, options);
    case 'rejeitar_retorno': return registry.rejectMonitorAssignment(review.id, options);
    case 'revogar_retorno': return registry.revokeMonitorAssignment(review.id, options);
    case 'rejeitar_ligacao': return registry.rejectSignalLink(review.id, options);
    case 'revogar_ligacao': return registry.revokeSignalLink(review.id, options);
    case 'confirmar_voz': return registry.confirmVoiceProposal(review.id, options);
    case 'rejeitar_voz': return registry.rejectVoiceProposal(review.id, options);
    default: throw new Error('Operação não disponível para este tipo');
  }
}
