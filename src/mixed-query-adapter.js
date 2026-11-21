import { randomUUID } from 'node:crypto';
import { openRegistry } from './registry.js';
import { parseRegistryQuery, parseReferencedRegistryQuery, parseSignalPathQuery } from './registry-query.js';
import { parseEquipmentFilterQuery } from './equipment-filter-query.js';
import { parseSoundcheckCommand } from './soundcheck-cli.js';

const FIELDS = ['action', 'clarification', 'intent', 'relative', 'target', 'value'];
function validDecision(value, target) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value), descriptors = Object.getOwnPropertyDescriptors(value);
  if ((proto !== Object.prototype && proto !== null) || Object.keys(descriptors).sort().join(',') !== FIELDS.join(',')) return false;
  if (Object.values(descriptors).some(d => !Object.hasOwn(d, 'value'))) return false;
  const d = Object.fromEntries(Object.entries(descriptors).map(([k, v]) => [k, v.value]));
  return d.intent === 'query' && d.target === target && d.action === 'none' && d.value === null && d.relative === false && d.clarification === null;
}
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function resolve(r, kind, ref) {
  const list = kind === 'sessao' ? r.listSessions() : kind === 'grupo' ? r.listTeams() : r.listSignalPoints();
  const rows = list.filter(x => ref.id === undefined
    ? (kind === 'ponto' ? x.label : x.name).normalize('NFC').toLocaleLowerCase('pt-BR') === ref.name.normalize('NFC').toLocaleLowerCase('pt-BR')
    : x.id === ref.id);
  if (rows.length !== 1) { const e = new Error(rows.length ? 'reference_ambiguous' : 'reference_not_found'); e.code = e.message; e.reference = kind; e.matches = rows; throw e; }
  return { kind, id: rows[0].id, name: kind === 'ponto' ? rows[0].label : rows[0].name };
}
function read(r, entry, ids) {
  const { target, ref } = entry;
  if (target === 'equipamentos' && entry.color !== undefined) return r.listEquipment({ color: entry.color });
  if (target === 'caminho') return r.traceSignalPath({ sessionId: ids.session.id, startPointId: ids.point.id });
  if (!ref) {
    switch (target) {
      case 'pessoas': return r.listPeople();
      case 'equipamentos': return r.listEquipment();
      case 'sessoes': return r.listSessions();
      case 'grupos': return r.listTeams();
      case 'papeis': return r.listRoles();
      case 'pontos': return r.listSignalPoints();
      case 'dispositivos': return r.listPhysicalDevices();
      case 'aux': return r.getAuxConfig();
      default: throw new Error('invalid_query');
    }
  }
  const id = ids.ref.id;
  switch (target) {
    case 'formacao': return r.listSessionFormation(id);
    case 'vinculos': return r.listAssignments(id);
    case 'retornos': return r.listMonitorReturns(id);
    case 'vinculos_retorno': return r.listMonitorAssignments(id);
    case 'entradas_fonte': return r.listInputSources(id);
    case 'ligacoes': return r.listSignalLinks(id);
    case 'propostas_voz': return r.listVoiceProposals(id);
    case 'passagem': return parseSoundcheckCommand(['passagem', 'mostrar', String(id)])(r);
    case 'integrantes': return r.listTeamMembers(id);
    default: throw new Error('invalid_query');
  }
}
function parse(item) {
  if (!item || typeof item !== 'object' || typeof item.text !== 'string') throw new TypeError('invalid_query');
  const filter = parseEquipmentFilterQuery(item.text);
  const path = parseSignalPathQuery(item.text);
  const ref = path ? null : parseReferencedRegistryQuery(item.text);
  const target = filter?.target ?? path?.target ?? ref?.target ?? parseRegistryQuery(item.text);
  if (!target || !validDecision(item.decision, target)) throw new Error('invalid_query');
  return { id: item.id, order: item.order, text: item.text, target,
    ...(filter ? { color: filter.color } : {}),
    ...(path ? { path } : ref ? { ref } : {}) };
}
function identities(r, entry) {
  if (entry.path) return { session: resolve(r, 'sessao', entry.path.session), point: resolve(r, 'ponto', entry.path.point) };
  if (entry.ref) return { ref: resolve(r, entry.ref.kind, entry.ref) };
  return {};
}

/** Read-only review and one-shot execution for existing registry queries in a batch. */
export function createMixedQueryAdapter({ registryPath, open = openRegistry } = {}) {
  if (typeof registryPath !== 'string' || !registryPath) throw new TypeError('registryPath_required');
  const states = new WeakMap(), grants = new WeakMap();
  function prepare({ items } = {}) {
    if (!Array.isArray(items) || items.length < 1 || items.length > 4) return { status: 'invalid-batch' };
    let parsed;
    try {
      parsed = items.map(parse);
      if (parsed.some(x => x.id === undefined) || new Set(parsed.map(x => x.id)).size !== parsed.length) return { status: 'invalid-batch' };
      let db = open(registryPath, { readOnly: true, requireExisting: true });
      try {
        const reviewed = db.withReadSnapshot(() => parsed.map(entry => ({ ...entry, identities: identities(db, entry) })));
        const review = freeze({ id: randomUUID(), items: reviewed });
        states.set(review, { items: reviewed, used: new Set() });
        return { status: 'review', review };
      } finally { db.close(); }
    } catch (error) { return error?.code === 'reference_ambiguous' || error?.code === 'reference_not_found'
      ? { status: 'clarification', reason: error.code, reference: error.reference, matches: error.matches }
      : { status: 'failed' }; }
  }
  function authorize(review, itemId, { authorized } = {}) {
    const state = review && states.get(review);
    if (!state || authorized !== true) return { status: 'denied' };
    const entry = state.items.find(x => x.id === itemId);
    if (!entry || state.used.has(itemId)) return { status: 'not-found' };
    const capability = Object.freeze(Object.create(null)); grants.set(capability, { state, entry, used: false });
    return { status: 'authorized', capability };
  }
  function dispatch(capability, { authorized } = {}) {
    const grant = capability && grants.get(capability);
    if (!grant || grant.used || grant.state.used.has(grant.entry.id) || authorized !== true) return { status: 'denied' };
    grant.used = true; grant.state.used.add(grant.entry.id);
    let db;
    try {
      db = open(registryPath, { readOnly: true, requireExisting: true });
      const result = db.withReadSnapshot(() => {
        const current = identities(db, grant.entry);
        if (JSON.stringify(current) !== JSON.stringify(grant.entry.identities)) { const e = new Error('stale'); e.code = 'stale'; throw e; }
        return read(db, grant.entry, current);
      });
      return { status: 'ok', itemId: grant.entry.id, target: grant.entry.target, items: result };
    } catch (error) {
      if (error?.code === 'reference_ambiguous' || error?.code === 'reference_not_found') return { status: 'stale', itemId: grant.entry.id, reason: error.code };
      return { status: error?.code === 'stale' ? 'stale' : 'failed', itemId: grant.entry.id };
    } finally { db?.close(); }
  }
  return Object.freeze({ prepare, authorize, dispatch });
}
