import { physicalRevision } from './physical-review.js';

const kinds = Object.freeze({ física: 'physical', fisica: 'physical', interna: 'internal', patch: 'patch' });
const reference = name => `(?:"(?<${name}Name>[^"\\r\\n]{1,200})"|id (?<${name}Id>[1-9]\\d*))`;
const proposalPattern = new RegExp(`^propor ligação (?<kind>física|fisica|interna|patch) na sessão ${reference('session')} da origem ${reference('from')} para destino (?:(?<unknown>desconhecido)|${reference('to')})$`, 'iu');

function parseReference(groups, name) {
  if (groups[`${name}Name`] !== undefined) {
    const value = groups[`${name}Name`].trim();
    return value ? { name: value } : null;
  }
  const id = Number(groups[`${name}Id`]);
  return Number.isSafeInteger(id) && id > 0 ? { id } : null;
}

/** Parse the literal parameters locally; no model supplied value can replace them. */
export function parsePhysicalProposal(text) {
  if (typeof text !== 'string' || text.length > 2000 || Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  const match = text.trim().match(proposalPattern);
  if (!match) return null;
  const session = parseReference(match.groups, 'session');
  const from = parseReference(match.groups, 'from');
  const to = match.groups.unknown ? null : parseReference(match.groups, 'to');
  const kind = kinds[match.groups.kind.toLocaleLowerCase('pt-BR')];
  return session && from && (to || match.groups.unknown) && kind ? { kind, references: { session, from, ...(to ? { to } : {}) }, unknownDestination: !to } : null;
}

export function physicalProposalPrompt(kind) {
  if (!Object.values(kinds).includes(kind)) throw new Error('invalid_target');
  return `propor ligação física ${kind}`;
}

export const PHYSICAL_PROPOSAL_CONTEXT = 'Classifique a intenção de propor uma ligação física. Responda intent command, action propose_physical_link, target igual ao tipo canônico, value null, relative false e clarification null. Não inclua referências, IDs, nomes, parâmetros nem autorização. Em dúvida use clarify.';

export function validatePhysicalProposalDecision(kind, decision) {
  return !!decision && decision.intent === 'command' && decision.action === 'propose_physical_link' && decision.target === kind &&
    decision.value === null && decision.relative === false && decision.clarification === null && Object.keys(decision).length === 6;
}

function resolve(items, ref, referenceName) {
  const matches = items.filter(item => ref.id === undefined
    ? (item.name ?? item.label).normalize('NFC').toLocaleLowerCase('pt-BR') === ref.name.normalize('NFC').toLocaleLowerCase('pt-BR')
    : item.id === ref.id);
  if (matches.length !== 1) {
    const error = new Error('Referência ausente ou ambígua');
    error.code = matches.length ? 'reference_ambiguous' : 'reference_not_found'; error.reference = referenceName; error.matches = matches;
    throw error;
  }
  return matches[0];
}

/** Read and tokenize the exact session/point/return context shown to the operator. */
export function reviewPhysicalProposal(registry, parsed) {
  if (!parsed || !Object.values(kinds).includes(parsed.kind)) throw new Error('invalid_target');
  return registry.withReadSnapshot(r => {
    const session = resolve(r.listSessions(), parsed.references.session, 'session');
    const points = r.listSignalPoints();
    const from = resolve(points, parsed.references.from, 'fromPoint');
    const to = parsed.unknownDestination ? null : resolve(points, parsed.references.to, 'toPoint');
    const pointRevision = point => physicalRevision('ponto', point);
    const returnRevision = point => {
      if (!point || point.type !== 'monitor_return') return 'desconhecido';
      const item = r.listMonitorReturns(session.id).find(value => value.id === point.monitorReturnId);
      if (!item) { const error = new Error('Retorno não encontrado'); error.code = 'reference_not_found'; error.reference = 'return'; throw error; }
      return physicalRevision('retorno', item);
    };
    const expectedRevisions = {
      session: physicalRevision('sessao', session), fromPoint: pointRevision(from),
      toPoint: to ? pointRevision(to) : 'desconhecido', fromReturn: returnRevision(from), toReturn: returnRevision(to),
    };
    return { target: parsed.kind, records: { session, from, to }, unknownDestination: !to, expectedRevisions };
  });
}

export function dispatchPhysicalProposal(registry, review, { authorized } = {}) {
  if (authorized !== true) throw new Error('Operação não autorizada');
  return registry.proposeSignalLinkRevised({ sessionId: review.records.session.id,
    fromPointId: review.records.from.id, toPointId: review.records.to?.id ?? null, kind: review.target },
  { expectedRevisions: review.expectedRevisions });
}
