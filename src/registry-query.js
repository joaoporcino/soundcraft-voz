// The input grammar and the dispatcher are both closed allowlists; neither
// provider output nor names from the database become executable method names.
import { parseSoundcheckCommand } from './soundcheck-cli.js';

const QUERIES = Object.freeze({
  pessoas: ['pessoas', 'pessoas cadastradas'],
  equipamentos: ['equipamentos', 'equipamentos cadastrados'],
  sessoes: ['sessoes', 'sessoes cadastradas'],
  grupos: ['grupos', 'grupos cadastrados'],
  papeis: ['papeis', 'papeis cadastrados'],
  pontos: ['pontos fisicos', 'pontos fisicos cadastrados'],
  dispositivos: ['dispositivos fisicos', 'dispositivos fisicos cadastrados'],
  aux: ['configuracao aux', 'quantidade de aux'],
});

const REFERENCED = Object.freeze({
  'mostrar formacao': ['formacao', 'sessao'], 'listar vinculos': ['vinculos', 'sessao'],
  'listar retornos': ['retornos', 'sessao'], 'listar vinculos de retorno': ['vinculos_retorno', 'sessao'],
  'listar entradas de fonte': ['entradas_fonte', 'sessao'], 'listar ligacoes': ['ligacoes', 'sessao'],
  'listar propostas de voz': ['propostas_voz', 'sessao'], 'mostrar passagem': ['passagem', 'sessao'],
  'listar integrantes': ['integrantes', 'grupo'],
});
const REFERENCED_TARGETS = Object.freeze([...new Set(Object.values(REFERENCED).map(([target]) => target)), 'caminho']);
export const REGISTRY_QUERY_CONTEXT = 'Consultas locais possíveis: pessoas, equipamentos, sessoes, grupos, papeis, pontos, dispositivos, aux, formacao, vinculos, retornos, vinculos_retorno, entradas_fonte, ligacoes, propostas_voz, passagem, integrantes e caminho. Para consulta use intent query, target exatamente um destes identificadores, action none, value null, relative false e clarification null. Em dúvida peça esclarecimento.';

function normalized(value) {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/gu, '').replace(/\s+/gu, ' ');
}

export function parseReferencedRegistryQuery(text) {
  if (typeof text !== 'string' || text.length > 2000 || Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  const match = text.trim().match(/^(?:por favor[, ]+)?(.+?) (?:da|do) (sess[aã]o|grupo) (?:"([^"\r\n]{1,200})"|id ([1-9]\d*))\s*$/iu);
  if (!match) return null;
  const rule = REFERENCED[normalized(match[1])];
  const kind = normalized(match[2]);
  if (!rule || kind !== rule[1]) return null;
  const name = match[3]?.trim();
  const id = match[4] === undefined ? undefined : Number(match[4]);
  if (name !== undefined ? !name : !Number.isSafeInteger(id)) return null;
  return { target: rule[0], kind, ...(name === undefined ? { id } : { name }) };
}

export function parseSignalPathQuery(text) {
  if (typeof text !== 'string' || text.length > 2000 || Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  const match = text.trim().match(/^(?:por favor[, ]+)?consultar caminho do ponto (?:"([^"\r\n]{1,200})"|id ([1-9]\d*)) na sess[aã]o (?:"([^"\r\n]{1,200})"|id ([1-9]\d*))\s*$/iu);
  if (!match) return null;
  const ref = (name, value) => {
    if (name !== undefined) return name.trim() ? { name: name.trim() } : null;
    const id = Number(value);
    return Number.isSafeInteger(id) ? { id } : null;
  };
  const point = ref(match[1], match[2]), session = ref(match[3], match[4]);
  return point && session ? { target: 'caminho', point, session } : null;
}

export function referencedQueryPrompt(target) {
  if (!REFERENCED_TARGETS.includes(target)) throw new Error('invalid_query');
  return `consultar cadastro ${target}`;
}

export function parseRegistryQuery(text) {
  if (typeof text !== 'string' || text.length > 2000) return null;
  const value = text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/gu, '')
    .replace(/[.!?]+$/u, '').replace(/\s+/gu, ' ');
  const match = value.match(/^(?:por favor[, ]+)?(?:listar|liste|mostrar|mostre) (?:os |as )?(.+)$/u);
  if (!match) return null;
  return Object.entries(QUERIES).find(([, names]) => names.includes(match[1]))?.[0] ?? null;
}

export function parseRegistryQueryIntent(text) {
  if (typeof text !== 'string') return null;
  const canonical = text.match(/^consultar cadastro ([a-z_]+)$/u);
  return canonical && (REFERENCED_TARGETS.includes(canonical[1]) || Object.hasOwn(QUERIES, canonical[1])) ? canonical[1] : parseRegistryQuery(text);
}

export function dispatchRegistryQuery({ text, decision, registry, authorize }) {
  const reference = parseSignalPathQuery(text) ?? parseReferencedRegistryQuery(text);
  const target = reference?.target ?? parseRegistryQuery(text);
  if (typeof authorize !== 'function' || authorize(target) !== true) throw new Error('not_authorized');
  if (!target || !decision || decision.intent !== 'query' || decision.target !== target ||
      decision.action !== 'none' || decision.value !== null || decision.relative !== false || decision.clarification !== null ||
      Object.keys(decision).length !== 6) throw new Error('invalid_query');
  if (reference) return registry.withReadSnapshot(r => {
    const resolve = (kind, value) => {
      const items = kind === 'sessao' ? r.listSessions() : kind === 'grupo' ? r.listTeams() : r.listSignalPoints();
      const candidates = items.filter(item => value.id === undefined
        ? (kind === 'ponto' ? item.label : item.name).normalize('NFC').toLocaleLowerCase('pt-BR') === value.name.normalize('NFC').toLocaleLowerCase('pt-BR')
        : item.id === value.id);
      if (candidates.length !== 1) {
        const error = new Error('Referência ausente ou ambígua');
        error.code = candidates.length ? 'reference_ambiguous' : 'reference_not_found';
        error.reference = kind;
        error.matches = candidates;
        throw error;
      }
      return candidates[0].id;
    };
    if (target === 'caminho') {
      const sessionId = resolve('sessao', reference.session), startPointId = resolve('ponto', reference.point);
      return r.traceSignalPath({ sessionId, startPointId });
    }
    const id = resolve(reference.kind, reference);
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
  });
  switch (target) {
    case 'pessoas': return registry.listPeople();
    case 'equipamentos': return registry.listEquipment();
    case 'sessoes': return registry.listSessions();
    case 'grupos': return registry.listTeams();
    case 'papeis': return registry.listRoles();
    case 'pontos': return registry.listSignalPoints();
    case 'dispositivos': return registry.listPhysicalDevices();
    case 'aux': return registry.getAuxConfig();
    default: throw new Error('invalid_query');
  }
}
