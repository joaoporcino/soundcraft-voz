import { parseCommand } from './commands.js';
import { parseFaderPoints } from './fader-scale.js';
import { parseExplicitMixer } from './mixer-explicit.js';
import { parseRegistryCreation } from './registry-creation.js';
import { parseRegistryQuery, parseReferencedRegistryQuery, parseSignalPathQuery } from './registry-query.js';
import { parseEquipmentFilterQuery } from './equipment-filter-query.js';
import { validateToolProposal } from './tool-validation.js';
import { parseTeamRelation } from './team-relation.js';

export const MAX_MIXED_BATCH = 4;
const parsedBatches = new WeakSet();
const safeProjections = new WeakSet();
const NEGATION = /\b(?:n[aã]o|nunca|jamais|nem|sem)\b/iu;

function scan(text) {
  const separators = [];
  let quoted = false, quoteCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '"') { quoted = !quoted; quoteCount += 1; continue; }
    if (quoted) continue;
    if (/\s/u.test(text[i])) {
      const match = text.slice(i).match(/^\s+e(?:\s+depois)?\s+/iu);
      if (match) { separators.push({ start: i, end: i + match[0].length }); i += match[0].length - 1; }
    }
  }
  return { separators, malformedQuotes: quoted || quoteCount % 2 !== 0 };
}

function parseMixer(text) {
  let candidate;
  const explicit = parseExplicitMixer(text);
  if (explicit) candidate = explicit;
  else {
    const parsed = parseFaderPoints(text) ?? parseCommand(text);
    if (parsed.action.startsWith('points_') && !/\bpontos?\b/iu.test(text)) return null;
    if (parsed.action === 'level' && !/\b(?:db|decib[eé]is)\b/iu.test(text)) return null;
    candidate = { intent: 'command', target: `canal ${parsed.channel}`,
      action: parsed.action === 'level' ? 'set_level' : parsed.action === 'points_absolute' ? 'set_points'
        : parsed.action === 'points_relative' ? 'adjust_points' : parsed.action,
      value: parsed.action === 'level' ? parsed.db : parsed.action.startsWith('points_') ? parsed.points : null,
      relative: parsed.action === 'points_relative', clarification: null };
  }
  validateToolProposal(candidate, { authorize: () => true });
  return candidate;
}

function parseClause(text) {
  const mixer = (() => { try { return parseMixer(text); } catch { return null; } })();
  if (mixer) {
    const channel = Number(mixer.target.match(/^canal (\d+)$/u)?.[1]);
    return { family: 'mixer', candidate: mixer, control: `${channel}:${['mute', 'unmute'].includes(mixer.action) ? 'mute' : 'fader'}` };
  }
  const creation = parseRegistryCreation(text);
  if (creation) return { family: 'registry_creation', candidate: creation, category: creation.category };
  const teamRelation = parseTeamRelation(text);
  if (teamRelation) return { family: 'team_relation', candidate: teamRelation, target: teamRelation.target };
  const filter = parseEquipmentFilterQuery(text);
  if (filter) return { family: 'registry_query', candidate: { target: filter.target, filter: filter.color }, query: filter.target };
  const reference = parseSignalPathQuery(text) ?? parseReferencedRegistryQuery(text);
  if (reference) return { family: 'registry_query', candidate: reference, query: reference.target };
  const query = parseRegistryQuery(text);
  if (query) return { family: 'registry_query', candidate: { target: query }, query };
  return null;
}

function partitions(text, separators, from = 0, start = 0, parts = []) {
  if (parts.length >= MAX_MIXED_BATCH - 1) return [];
  const found = [];
  for (let index = from; index < separators.length; index += 1) {
    const separator = separators[index];
    const clause = text.slice(start, separator.start).trim();
    const parsed = clause && parseClause(clause);
    if (!parsed) continue;
    const next = [...parts, { text: clause, ...parsed }];
    const remaining = text.slice(separator.end).trim();
    const last = remaining && parseClause(remaining);
    if (last && next.length >= 1) found.push([...next, { text: remaining, ...last }]);
    if (next.length < MAX_MIXED_BATCH - 1) found.push(...partitions(text, separators, index + 1, separator.end, next));
  }
  return found;
}

function validItems(items) {
  if (items.length < 2 || items.length > MAX_MIXED_BATCH) return false;
  const controls = new Set(), categories = new Set(), queries = new Set(), teamTargets = new Set();
  if (new Set(items.map(item => item.family)).size < 2) return false;
  for (const item of items) {
    if (item.family === 'mixer') {
      if (controls.has(item.control)) return false;
      controls.add(item.control);
    } else if (item.family === 'registry_creation') {
      if (categories.has(item.category)) return false;
      categories.add(item.category);
    } else if (item.family === 'registry_query') {
      if (queries.has(item.query)) return false;
      queries.add(item.query);
    } else if (item.family === 'team_relation') {
      if (teamTargets.has(item.target)) return false;
      teamTargets.add(item.target);
    }
  }
  return true;
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** Recognizes a complete 2–4 item utterance. Returns null on any uncertainty. */
export function parseMixedBatch(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 3000 ||
      Array.from(text).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  const normalizedText = text.trim();
  const { separators, malformedQuotes } = scan(normalizedText);
  if (malformedQuotes || NEGATION.test(text.replace(/"[^"\r\n]*"/gu, ''))) return null;
  const candidates = partitions(normalizedText, separators).filter(validItems);
  if (candidates.length !== 1) return null;
  const batch = deepFreeze(candidates[0].map((item, index) => ({ id: `acao${index + 1}`, order: index,
    family: item.family, text: item.text, candidate: item.candidate,
    ...(item.family === 'registry_query' ? { query: item.query } : {}) })));
  parsedBatches.add(batch);
  return batch;
}

/** Safe provider projection: registry names and field values never leave the process. */
export function projectMixedBatchForProvider(items) {
  if (!Array.isArray(items) || !parsedBatches.has(items) || items.length < 2 || items.length > MAX_MIXED_BATCH) return null;
  const projection = deepFreeze(items.map(item => item.family === 'registry_creation'
    ? { id: item.id, order: item.order, family: item.family,
      intent: { action: 'create_registry', target: item.candidate.category } }
    : item.family === 'registry_query' ? { id: item.id, order: item.order, family: item.family,
      intent: { action: 'query_registry', target: item.query } }
    : item.family === 'team_relation' ? { id: item.id, order: item.order, family: item.family,
      intent: { action: 'manage_team', target: item.target } }
    : item.family === 'mixer' ? { id: item.id, order: item.order, family: item.family,
      intent: { action: item.candidate.action, target: item.candidate.target,
        value: item.candidate.value, relative: item.candidate.relative } } : null));
  safeProjections.add(projection);
  return projection;
}

/** Indicates whether a value is the immutable provider projection from this module. */
export function isSafeMixedBatchProjection(value) {
  return Array.isArray(value) && safeProjections.has(value);
}
