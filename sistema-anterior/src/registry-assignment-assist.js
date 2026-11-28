import { randomUUID } from 'node:crypto';
import { registryContentRevision } from './registry.js';
import { soundcheckRevision } from './soundcheck-review.js';

export const REGISTRY_ASSIGNMENT_INTENTS = Object.freeze({
  SOURCE: 'propor_vinculo_fonte',
  RETURN: 'propor_vinculo_retorno',
  CREATE_RETURN: 'cadastrar_retorno',
});

const INTENTS = new Set(Object.values(REGISTRY_ASSIGNMENT_INTENTS));

function exactKeys(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).sort().join(',') === [...keys].sort().join(',');
}

function validReference(value) {
  return (typeof value === 'string' && value.trim().length > 0 && value.length <= 200) ||
    (Number.isSafeInteger(value) && value > 0) ||
    (exactKeys(value, ['kind', 'value']) && ['name', 'id'].includes(value.kind) &&
      (value.kind === 'name' ? typeof value.value === 'string' && value.value.trim().length > 0 && value.value.length <= 200 : Number.isSafeInteger(value.value) && value.value > 0));
}

function phraseRef(match) {
  return match.startsWith('"') ? { kind: 'name', value: match.slice(1, -1).replace(/\\"/gu, '"') } :
    { kind: 'id', value: Number(match.replace(/^id\s+/iu, '')) };
}

/** Strict single-action phrasing. References are quoted names or explicit `id N`; no inference is performed. */
function parsePhrase(text) {
  if (typeof text !== 'string' || text.length > 1000) return null;
  const ref = '"(?:[^"\\\\]|\\\\.){1,200}"|id\\s+[1-9]\\d*';
  let m = text.match(new RegExp(`^\\s*propor vínculo de fonte na sessão (${ref}) para pessoa (${ref}), equipamento (${ref}), canal (desconhecido|[1-9]\\d*)\\s*[.!]?\\s*$`, 'iu'));
  if (m) return { intent: REGISTRY_ASSIGNMENT_INTENTS.SOURCE, parameters: { session: phraseRef(m[1]), person: phraseRef(m[2]), equipment: phraseRef(m[3]), channel: /^desconhecido$/iu.test(m[4]) ? null : Number(m[4]) } };
  m = text.match(new RegExp(`^\\s*propor vínculo de retorno na sessão (${ref}) para pessoa (${ref}), retorno (${ref})\\s*[.!]?\\s*$`, 'iu'));
  if (m) return { intent: REGISTRY_ASSIGNMENT_INTENTS.RETURN, parameters: { session: phraseRef(m[1]), person: phraseRef(m[2]), return: phraseRef(m[3]) } };
  m = text.match(new RegExp(`^\\s*cadastrar retorno na sessão (${ref}), AUX ([1-9]\\d*)\\s*[.!]?\\s*$`, 'iu'));
  if (m) return { intent: REGISTRY_ASSIGNMENT_INTENTS.CREATE_RETURN, parameters: { session: phraseRef(m[1]), aux: Number(m[2]) } };
  return null;
}

/** Parse the provider-independent, JSON-shaped proposal contract. Free-form prose is not executable. */
export function parseRegistryAssignmentAssist(input) {
  let value = input;
  if (typeof input === 'string') {
    try { value = JSON.parse(input); } catch { value = parsePhrase(input); }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || !INTENTS.has(value.intent) || !value.parameters || typeof value.parameters !== 'object') return null;
  const p = value.parameters;
  if (value.intent === REGISTRY_ASSIGNMENT_INTENTS.SOURCE && exactKeys(p, ['session', 'person', 'equipment', 'channel']) &&
      validReference(p.session) && validReference(p.person) && validReference(p.equipment) &&
      (p.channel === null || (Number.isInteger(p.channel) && p.channel >= 1 && p.channel <= 24))) {
    return Object.freeze({ intent: value.intent, parameters: Object.freeze({ ...p }) });
  }
  if (value.intent === REGISTRY_ASSIGNMENT_INTENTS.RETURN && exactKeys(p, ['session', 'person', 'return']) &&
      validReference(p.session) && validReference(p.person) && validReference(p.return)) {
    return Object.freeze({ intent: value.intent, parameters: Object.freeze({ ...p }) });
  }
  if (value.intent === REGISTRY_ASSIGNMENT_INTENTS.CREATE_RETURN && exactKeys(p, ['session', 'aux']) &&
      validReference(p.session) && Number.isSafeInteger(p.aux) && p.aux > 0) {
    return Object.freeze({ intent: value.intent, parameters: Object.freeze({ ...p }) });
  }
  return null;
}

export function canonicalRegistryAssignmentIntent(value) {
  const parsed = parseRegistryAssignmentAssist(value);
  return parsed?.intent ?? null;
}

export function validateRegistryAssignmentAssist(value) {
  const parsed = parseRegistryAssignmentAssist(value);
  return parsed ? { valid: true, proposal: parsed } : { valid: false, reason: 'Proposta inválida ou parâmetros explícitos ausentes' };
}

function norm(value) { return String(value).normalize('NFC').trim().toLocaleLowerCase('pt-BR'); }
function referenceError(code, label, reference, matches) {
  const error = new Error(`${label} ${code === 'reference_ambiguous' ? 'ambíguo' : 'não encontrado'}`);
  error.code = code; error.reference = reference; error.matches = matches;
  return error;
}
function resolve(items, ref, label) {
  let found;
  if (typeof ref === 'number' || ref?.kind === 'id') {
    const id = typeof ref === 'number' ? ref : ref.value;
    found = items.filter(item => item.id === id);
  } else {
    const name = ref?.kind === 'name' ? ref.value : ref;
    found = items.filter(item => typeof item.name === 'string' && norm(item.name) === norm(name));
  }
  const publicMatches = found.map(item => ({ id: item.id, name: item.name ?? `AUX ${item.aux}`, aux: item.aux }));
  if (found.length !== 1) throw referenceError(found.length ? 'reference_ambiguous' : 'reference_not_found', label, ref, publicMatches);
  return found[0];
}

function requireReadRegistry(registry) {
  if (!registry || typeof registry.withReadSnapshot !== 'function') throw new TypeError('Cadastro somente leitura obrigatório para revisão');
}

/** Resolves every reference locally and captures the exact revisions used by the reviewed domain calls. */
export function reviewRegistryAssignmentAssist(registry, proposal) {
  requireReadRegistry(registry);
  const parsed = parseRegistryAssignmentAssist(proposal);
  if (!parsed) throw new TypeError('Proposta inválida');
  return registry.withReadSnapshot(snapshot => {
    const p = parsed.parameters;
    const session = resolve(snapshot.listSessions(), p.session, 'Sessão');
    const base = { id: randomUUID(), intent: parsed.intent, parameters: parsed.parameters, session,
      expectedSessionRevision: soundcheckRevision('sessao', session) };
    if (parsed.intent === REGISTRY_ASSIGNMENT_INTENTS.SOURCE) {
      const person = resolve(snapshot.listPeople(), p.person, 'Pessoa');
      const equipment = resolve(snapshot.listEquipment(), p.equipment, 'Equipamento');
      return Object.freeze({ ...base, person, equipment, channel: p.channel,
        expectedReferences: Object.freeze({ sessao: base.expectedSessionRevision, pessoa: soundcheckRevision('pessoa', person), equipamento: soundcheckRevision('equipamento', equipment) }) });
    }
    if (parsed.intent === REGISTRY_ASSIGNMENT_INTENTS.RETURN) {
      const person = resolve(snapshot.listPeople(), p.person, 'Pessoa');
      const returns = snapshot.listMonitorReturns(session.id);
      let monitorReturn;
      const returnName = p.return?.kind === 'name' ? p.return.value : typeof p.return === 'string' ? p.return : '';
      if (/^aux\s+[1-9]\d*$/iu.test(returnName.trim())) {
        const aux = Number(returnName.trim().match(/[1-9]\d*/u)[0]);
        const found = returns.filter(item => item.aux === aux);
        if (found.length !== 1) throw referenceError(found.length ? 'reference_ambiguous' : 'reference_not_found', 'Retorno', p.return, found);
        [monitorReturn] = found;
      } else monitorReturn = resolve(returns, p.return, 'Retorno');
      return Object.freeze({ ...base, person, monitorReturn,
        expectedPersonRevision: soundcheckRevision('pessoa', person),
        expectedReturnRevision: registryContentRevision('retorno-cadastro', monitorReturn) });
    }
    const config = snapshot.getAuxConfig();
    if (!config || config.auxCount === null) throw new Error('Quantidade de AUX não configurada');
    return Object.freeze({ ...base, aux: p.aux, config,
      expectedConfigRevision: registryContentRevision('aux-config', config) });
  });
}

/** Dispatch is deliberately typed and requires a caller-issued authorization bound to this review. */
export function dispatchRegistryAssignmentAssist(registry, review, authorization) {
  if (!review || typeof review !== 'object' || typeof review.id !== 'string' || !authorization ||
      authorization.allowed !== true || authorization.reviewId !== review.id || authorization.scope !== 'registry-assignment-assist') {
    throw new Error('Autorização explícita para esta revisão obrigatória');
  }
  if (review.intent === REGISTRY_ASSIGNMENT_INTENTS.SOURCE) {
    return registry.proposeAssignment({ sessionId: review.session.id, personId: review.person.id,
      equipmentId: review.equipment.id, channel: review.channel, expectedReferences: review.expectedReferences });
  }
  if (review.intent === REGISTRY_ASSIGNMENT_INTENTS.RETURN) {
    return registry.proposeMonitorAssignmentReviewed({ sessionId: review.session.id, personId: review.person.id,
      returnId: review.monitorReturn.id, expectedSessionRevision: review.expectedSessionRevision,
      expectedPersonRevision: review.expectedPersonRevision, expectedReturnRevision: review.expectedReturnRevision });
  }
  if (review.intent === REGISTRY_ASSIGNMENT_INTENTS.CREATE_RETURN) {
    return registry.addMonitorReturnReviewed({ sessionId: review.session.id, aux: review.aux,
      expectedSessionRevision: review.expectedSessionRevision, expectedConfigRevision: review.expectedConfigRevision });
  }
  throw new Error('Intenção de revisão não suportada');
}
