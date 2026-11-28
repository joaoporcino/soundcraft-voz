import { teamSessionRevision } from './team-session-review.js';

const ref = name => `(?:"(?<${name}Name>[^"\\r\\n]{1,200})"|id (?<${name}Id>[1-9]\\d*))`;
const patterns = [
  { family: 'team_member', expression: `(?<verb>adicionar|remover) integrante ${ref('person')} (?<prep>ao|do) grupo ${ref('team')}`, refs: ['person', 'team'] },
  { family: 'team_role', expression: `(?<verb>adicionar|remover) fun[cç][aã]o ${ref('role')} (?<prep>ao|do) integrante ${ref('person')} do grupo ${ref('team')}`, refs: ['role', 'person', 'team'] },
  { family: 'session_team', expression: `(?<verb>adicionar|remover) grupo ${ref('team')} (?<prep>à|a|da) sess[aã]o ${ref('session')}`, refs: ['team', 'session'] },
  { family: 'session_member', expression: `(?<verb>adicionar|remover) participante ${ref('person')} (?<prep>ao|do) grupo ${ref('team')} na sess[aã]o ${ref('session')}`, refs: ['person', 'team', 'session'] },
  { family: 'session_role', expression: `(?<verb>adicionar|remover) papel ${ref('role')} (?<prep>ao|do) participante ${ref('person')} do grupo ${ref('team')} na sess[aã]o ${ref('session')}`, refs: ['role', 'person', 'team', 'session'] },
].map(spec => ({ ...spec, regex: new RegExp(`^(?:por favor[, ]+)?${spec.expression}\\s*$`, 'iu') }));

export const TEAM_RELATION_CONTEXT = 'Proposta de relação de equipe. Retorne intent command, action manage_team, target igual à intenção canônica, value null, relative false e clarification null. Não conceda autorização. Em dúvida use clarify.';

export function parseTeamRelation(text) {
  if (typeof text !== 'string' || text.length > 2000 || Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  for (const spec of patterns) {
    const match = text.trim().match(spec.regex);
    if (!match) continue;
    const g = match.groups, add = g.verb.toLowerCase() === 'adicionar', prep = g.prep.toLowerCase();
    if (add ? !['ao', 'à', 'a'].includes(prep) : !['do', 'da'].includes(prep)) return null;
    const references = {};
    for (const key of spec.refs) {
      if (g[`${key}Name`] !== undefined) {
        const name = g[`${key}Name`].trim(); if (!name) return null;
        references[key] = { name };
      } else {
        const id = Number(g[`${key}Id`]); if (!Number.isSafeInteger(id) || id < 1) return null;
        references[key] = { id };
      }
    }
    return { target: `${spec.family}_${add ? 'add' : 'remove'}`, references };
  }
  return null;
}

export function parseTeamRelationIntent(text) {
  const match = typeof text === 'string' ? text.match(/^alterar equipe (team_member|team_role|session_team|session_member|session_role)_(add|remove)$/u) : null;
  return match ? `${match[1]}_${match[2]}` : null;
}

export function teamRelationPrompt(target) {
  const text = `alterar equipe ${target}`;
  if (!parseTeamRelationIntent(text)) throw new Error('invalid_target');
  return text;
}

export function validateTeamRelationDecision(target, d) {
  return !!d && d.intent === 'command' && d.action === 'manage_team' && d.target === target && d.value === null &&
    d.relative === false && d.clarification === null && Object.keys(d).length === 6;
}

export function reviewTeamRelation(registry, parsed) {
  if (!parseTeamRelationIntent(`alterar equipe ${parsed?.target}`)) throw new Error('invalid_target');
  return registry.withReadSnapshot(r => {
    const resolve = (kind, value) => {
      const items = kind === 'person' ? r.listPeople() : kind === 'team' ? r.listTeams() : kind === 'session' ? r.listSessions() : r.listRoles();
      const matches = items.filter(item => value.id === undefined
        ? item.name.normalize('NFC').toLocaleLowerCase('pt-BR') === value.name.normalize('NFC').toLocaleLowerCase('pt-BR') : item.id === value.id);
      if (matches.length !== 1) {
        const error = new Error('Referência ausente ou ambígua');
        error.code = matches.length ? 'reference_ambiguous' : 'reference_not_found'; error.reference = kind; error.matches = matches; throw error;
      }
      return matches[0];
    };
    const records = Object.fromEntries(Object.entries(parsed.references).map(([kind, value]) => [kind, resolve(kind, value)]));
    const { team, person, role, session } = records;
    const add = parsed.target.endsWith('_add');
    const member = person && team && parsed.target !== 'team_member_add' ? r.listTeamMembers(team.id).find(m => m.personId === person.id) : undefined;
    const formation = session ? r.listSessionFormation(session.id) : undefined;
    const formationTeam = formation?.find(item => item.id === team.id);
    const participant = formationTeam?.members.find(item => item.id === person?.id);
    let context, operation;
    if (parsed.target.startsWith('team_member_')) { operation = `team-member:${add ? 'add' : 'remove'}`; context = add ? { team, person } : { team, member }; }
    else if (parsed.target.startsWith('team_role_')) { operation = `team-role:${add ? 'add' : 'remove'}`; context = { team, member, role }; }
    else if (parsed.target.startsWith('session_team_')) { operation = `session-team:${add ? 'add' : 'remove'}`; context = { session, team: add ? team : formationTeam, formation }; }
    else if (parsed.target.startsWith('session_member_')) { operation = `session-member:${add ? 'add' : 'remove'}`; context = { session, team: formationTeam, member, formation }; }
    else { operation = `session-role:${add ? 'add' : 'remove'}`; context = { session, team: formationTeam, participant, role, formation }; }
    if (Object.values(context).some(value => value === undefined)) { const error = new Error('Relação necessária ausente'); error.code = 'relation_not_found'; throw error; }
    return { target: parsed.target, records, context, expectedRevision: teamSessionRevision(operation, context) };
  });
}

export function dispatchTeamRelation(registry, review) {
  const { target, records, expectedRevision } = review;
  const args = { ...(records.session ? { sessionId: records.session.id } : {}), teamId: records.team.id,
    ...(records.person ? { personId: records.person.id } : {}), ...(records.role ? { roleId: records.role.id } : {}), expectedRevision };
  switch (target) {
    case 'team_member_add': return registry.addTeamMemberReviewed(args);
    case 'team_member_remove': return registry.removeTeamMemberReviewed(args);
    case 'team_role_add': return registry.addTeamMemberRoleReviewed(args);
    case 'team_role_remove': return registry.removeTeamMemberRoleReviewed(args);
    case 'session_team_add': return registry.addSessionTeamReviewed(args);
    case 'session_team_remove': return registry.removeSessionTeamReviewed(args);
    case 'session_member_add': return registry.addSessionMemberReviewed(args);
    case 'session_member_remove': return registry.removeSessionMemberReviewed(args);
    case 'session_role_add': return registry.addSessionRoleReviewed(args);
    case 'session_role_remove': return registry.removeSessionRoleReviewed(args);
    default: throw new Error('invalid_target');
  }
}
