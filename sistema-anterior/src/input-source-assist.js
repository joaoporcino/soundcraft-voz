import { registryContentRevision } from './registry.js';
import { soundcheckRevision } from './soundcheck-review.js';

export const INPUT_SOURCE_INTENTS = Object.freeze({ BIND: 'bind_input_source', UNBIND: 'unbind_input_source' });
const INTENTS = new Set(Object.values(INPUT_SOURCE_INTENTS));
const refPattern = '"(?<sessionName>[^"\\r\\n]{1,200})"|id (?<sessionId>[1-9]\\d*)';
const phrasePatterns = [
  [INPUT_SOURCE_INTENTS.BIND, new RegExp(`^associar entrada "(?<inputId>[^"\\r\\n]{1,200})" na sessão (?:${refPattern}) ao vínculo confirmado id (?<assignmentId>[1-9]\\d*)[.!]?$`, 'iu')],
  [INPUT_SOURCE_INTENTS.UNBIND, new RegExp(`^remover entrada "(?<inputId>[^"\\r\\n]{1,200})" da sessão (?:${refPattern}) do vínculo confirmado id (?<assignmentId>[1-9]\\d*)[.!]?$`, 'iu')],
];

function exactKeys(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).sort().join(',') === [...keys].sort().join(',');
}

function validSessionRef(value) {
  return exactKeys(value, ['kind', 'value']) && (value.kind === 'name'
    ? typeof value.value === 'string' && value.value.trim().length > 0 && value.value.length <= 200
    : value.kind === 'id' && Number.isSafeInteger(value.value) && value.value > 0);
}

function phraseRef(groups) {
  if (groups.sessionName !== undefined) return { kind: 'name', value: groups.sessionName.trim() };
  const id = Number(groups.sessionId);
  return Number.isSafeInteger(id) && id > 0 ? { kind: 'id', value: id } : null;
}

function parsePhrase(text) {
  for (const [intent, pattern] of phrasePatterns) {
    const match = text.trim().match(pattern);
    if (!match) continue;
    const { groups } = match;
    const inputId = groups.inputId;
    const session = phraseRef(groups);
    const assignmentId = Number(groups.assignmentId);
    if (!inputId?.trim() || !session || !Number.isSafeInteger(assignmentId) || assignmentId <= 0) return null;
    return { intent, parameters: { inputId, session, assignmentId } };
  }
  return null;
}

/** Closed local parser: no fuzzy parsing or inferred IDs. */
export function parseInputSourceAssist(input) {
  let value = input;
  if (typeof input === 'string') {
    if (input.length > 1000 || Array.from(input).some(c => c.charCodeAt(0) < 32 && c !== '\t' && c !== '\n' && c !== '\r')) return null;
    try { value = JSON.parse(input); } catch { value = parsePhrase(input); }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !INTENTS.has(value.intent) ||
      !exactKeys(value.parameters, ['inputId', 'session', 'assignmentId'])) return null;
  const { inputId, session, assignmentId } = value.parameters;
  if (typeof inputId !== 'string' || !inputId.trim() || inputId !== inputId.trim() || inputId.length > 200 ||
      Array.from(inputId).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) ||
      !validSessionRef(session) || !Number.isSafeInteger(assignmentId) || assignmentId <= 0) return null;
  return Object.freeze({ intent: value.intent, parameters: Object.freeze({ inputId, session: Object.freeze({ ...session }), assignmentId }) });
}

export function canonicalInputSourceIntent(input) {
  return parseInputSourceAssist(input)?.intent ?? null;
}

export function inputSourceAssistPrompt(intent) {
  if (!INTENTS.has(intent)) throw new TypeError('Intenção de entrada-fonte inválida');
  return `Classifique como ${intent}. Retorne somente intent command, action ${intent}, target input_source, value null, relative false e clarification null. Não crie nem altere inputId, sessão, ID do vínculo, revisão ou identidade da associação; esses parâmetros devem vir do pedido explícito e do cadastro local. Em dúvida, use clarify.`;
}

export function validateInputSourceDecision(input, decision) {
  const parsed = parseInputSourceAssist(input);
  return !!parsed && !!decision && decision.intent === 'command' && decision.action === parsed.intent &&
    decision.target === 'input_source' && decision.value === null && decision.relative === false &&
    decision.clarification === null && Object.keys(decision).length === 6;
}

function norm(value) { return value.normalize('NFC').trim().toLocaleLowerCase('pt-BR'); }
function resolveSession(sessions, ref) {
  const matches = sessions.filter(item => ref.kind === 'id' ? item.id === ref.value : norm(item.name) === norm(ref.value));
  if (matches.length !== 1) {
    const error = new Error(matches.length ? 'Sessão ambígua' : 'Sessão não encontrada');
    error.code = matches.length ? 'reference_ambiguous' : 'reference_not_found';
    error.reference = 'session'; error.matches = matches.map(({ id, name }) => ({ id, name }));
    throw error;
  }
  return matches[0];
}

function freezeDeep(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freezeDeep(item);
    Object.freeze(value);
  }
  return value;
}

function requireSnapshot(registry) {
  if (!registry || typeof registry.withReadSnapshot !== 'function') throw new TypeError('Cadastro local com snapshot de leitura obrigatório');
}

/** Resolve explicit references locally and retain only fields covered by revisions. */
export function reviewInputSourceAssist(registry, input) {
  requireSnapshot(registry);
  const parsed = parseInputSourceAssist(input);
  if (!parsed) throw new TypeError('Pedido de entrada-fonte inválido');
  return registry.withReadSnapshot(snapshot => {
    const session = resolveSession(snapshot.listSessions(), parsed.parameters.session);
    const assignments = snapshot.listAssignments(session.id);
    const matches = assignments.filter(item => item.id === parsed.parameters.assignmentId && item.status === 'confirmado');
    if (matches.length !== 1) {
      const error = new Error('Vínculo confirmado não encontrado nesta sessão');
      error.code = 'reference_not_found'; error.reference = 'assignment'; error.matches = matches.map(({ id, personId, equipmentId, channel, status }) => ({ id, personId, equipmentId, channel, status }));
      throw error;
    }
    const assignment = matches[0];
    const records = snapshot.listInputSources(session.id).filter(item => item.inputId === parsed.parameters.inputId);
    let association = null;
    if (parsed.intent === INPUT_SOURCE_INTENTS.BIND) {
      if (records.length) throw Object.assign(new Error('Entrada já vinculada nesta sessão'), { code: 'input_already_bound' });
    } else {
      const found = records.filter(item => item.assignmentId === assignment.id);
      if (found.length !== 1) {
        const error = new Error(found.length ? 'Associação ambígua' : 'Associação não encontrada para esse vínculo');
        error.code = found.length ? 'reference_ambiguous' : 'reference_not_found'; error.reference = 'association';
        error.matches = records.map(({ inputId, assignmentId, bindingId }) => ({ inputId, assignmentId, bindingId }));
        throw error;
      }
      association = found[0];
    }
    return freezeDeep({ intent: parsed.intent, inputId: parsed.parameters.inputId,
      session: { id: session.id, name: session.name }, assignment: {
        id: assignment.id, sessionId: assignment.sessionId, personId: assignment.personId,
        equipmentId: assignment.equipmentId, channel: assignment.channel, status: assignment.status,
      }, association: association && { inputId: association.inputId, assignmentId: association.assignmentId, bindingId: association.bindingId },
      expectedSessionRevision: registryContentRevision('sessao', session),
      expectedAssignmentRevision: soundcheckRevision('vinculo', assignment) });
  });
}

/** Dispatch requires explicit caller authorization bound to this exact review object. */
export function dispatchInputSourceAssist(registry, review, authorization) {
  if (!review || !INTENTS.has(review.intent) || !authorization || authorization.allowed !== true ||
      authorization.scope !== 'input-source-assist' || authorization.review !== review) {
    throw new Error('Autorização explícita para esta revisão obrigatória');
  }
  if (review.intent === INPUT_SOURCE_INTENTS.BIND) {
    if (review.association !== null) throw new TypeError('Revisão de associação inválida');
    return registry.bindInputSourceReviewed({ sessionId: review.session.id, inputId: review.inputId,
      assignmentId: review.assignment.id, expectedSessionRevision: review.expectedSessionRevision,
      expectedAssignmentRevision: review.expectedAssignmentRevision });
  }
  if (!review.association || review.association.assignmentId !== review.assignment.id || review.association.inputId !== review.inputId) {
    throw new TypeError('Identidade revisada da associação obrigatória');
  }
  return registry.unbindInputSourceReviewed({ sessionId: review.session.id, inputId: review.inputId,
    expectedBindingId: review.association.bindingId, expectedSessionRevision: review.expectedSessionRevision,
    expectedAssignmentRevision: review.expectedAssignmentRevision });
}
