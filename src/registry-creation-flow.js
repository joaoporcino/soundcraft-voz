import { randomUUID } from 'node:crypto';
import { openRegistry } from './registry.js';
import { parseRegistryCreation, registryCreationPrompt, REGISTRY_CREATION_CONTEXT, validateRegistryCreationDecision } from './registry-creation.js';
import { parseTeamRelation, teamRelationPrompt, TEAM_RELATION_CONTEXT, validateTeamRelationDecision, reviewTeamRelation, dispatchTeamRelation } from './team-relation.js';
import { parsePhysicalProposal, physicalProposalPrompt, PHYSICAL_PROPOSAL_CONTEXT, validatePhysicalProposalDecision, reviewPhysicalProposal, dispatchPhysicalProposal } from './physical-proposal.js';
import { parseSoundcheckRelation, soundcheckRelationPrompt, SOUNDCHECK_RELATION_CONTEXT, validateSoundcheckRelationDecision, reviewSoundcheckRelation, dispatchSoundcheckRelation } from './soundcheck-relation.js';
import { parsePhysicalPointRequest, physicalPointPrompt, PHYSICAL_POINT_CONTEXT, validatePhysicalPointDecision, reviewPhysicalPoint, dispatchPhysicalPoint } from './physical-point-assist.js';
import { parseRegistryAssignmentAssist, reviewRegistryAssignmentAssist, dispatchRegistryAssignmentAssist } from './registry-assignment-assist.js';
import { parseSoundcheckCorrectionAssist, reviewSoundcheckCorrectionAssist, dispatchSoundcheckCorrectionAssist } from './soundcheck-correction-assist.js';
import { parseInputSourceAssist, inputSourceAssistPrompt, validateInputSourceDecision, reviewInputSourceAssist, dispatchInputSourceAssist } from './input-source-assist.js';
import { parseAuxConfigAssist, auxConfigAssistPrompt, validateAuxConfigDecision, reviewAuxConfigAssist, dispatchAuxConfigAssist } from './aux-config-assist.js';
import { parseGlobalCorrectionAssist, validateGlobalCorrectionDecision, reviewGlobalCorrectionAssist, dispatchGlobalCorrectionAssist } from './global-correction-assist.js';

/** Administrative capability and client lifecycle must be checked by the caller. */
export function createRegistryCreationFlow({ provider, registryPath, now = () => globalThis.performance.now(), ttlMs = 120000 } = {}) {
  if (!provider || typeof registryPath !== 'string' || typeof now !== 'function' || !Number.isSafeInteger(ttlMs) || ttlMs < 1) throw new TypeError('Configuração inválida');
  let generation = 0, pending = null;
  function invalidate() { generation += 1; pending = null; }
  function cancel(id) {
    if (id !== undefined && (!pending || pending.id !== id)) return { status: 'not-found' };
    invalidate(); return { status: 'cancelled' };
  }
  async function propose({ text, consent, authorize, isActive = () => true } = {}) {
    invalidate();
    const current = generation;
    const parsed = parseRegistryCreation(text);
    const team = parsed ? null : parseTeamRelation(text);
    const physical = parsed || team ? null : parsePhysicalProposal(text);
    const soundcheck = parsed || team || physical ? null : parseSoundcheckRelation(text);
    const point = parsed || team || physical || soundcheck ? null : parsePhysicalPointRequest(text);
    const assignment = parsed || team || physical || soundcheck || point ? null : parseRegistryAssignmentAssist(text);
    const correction = parsed || team || physical || soundcheck || point || assignment ? null : parseSoundcheckCorrectionAssist(text);
    const inputSource = parsed || team || physical || soundcheck || point || assignment || correction ? null : parseInputSourceAssist(text);
    const auxConfig = parsed || team || physical || soundcheck || point || assignment || correction || inputSource ? null : parseAuxConfigAssist(text);
    const globalCorrection = parsed || team || physical || soundcheck || point || assignment || correction || inputSource || auxConfig ? null : parseGlobalCorrectionAssist(text);
    if (!parsed && !team && !physical && !soundcheck && !point && !assignment && !correction && !inputSource && !auxConfig && !globalCorrection) return { status: 'clarification', reason: 'invalid_parameters' };
    const creation = parsed ? Object.freeze(parsed) : null;
    if (typeof authorize !== 'function' || authorize() !== true) return { status: 'denied' };
    if (consent !== true) return { status: 'consent-required' };
    if (provider.status?.().available !== true || typeof provider.getRevision !== 'function') return { status: 'unavailable' };
    const revision = provider.getRevision();
    if (revision === null) return { status: 'unavailable' };
    try {
      const decision = await provider.interpret({ text: team ? teamRelationPrompt(team.target) : physical ? physicalProposalPrompt(physical.kind)
        : soundcheck ? soundcheckRelationPrompt(soundcheck.intent) : point ? physicalPointPrompt(point.type)
          : assignment ? `gerenciar atribuição ${assignment.intent}` : correction ? `corrigir passagem ${correction.intent}`
            : inputSource ? `gerenciar entrada ${inputSource.intent}` : auxConfig ? 'configurar quantidade aux'
              : globalCorrection ? `corrigir cadastro global ${globalCorrection.intent}` : registryCreationPrompt(creation.category),
      context: team ? TEAM_RELATION_CONTEXT : physical ? PHYSICAL_PROPOSAL_CONTEXT : soundcheck ? SOUNDCHECK_RELATION_CONTEXT : point ? PHYSICAL_POINT_CONTEXT
        : assignment ? 'Retorne intent command, action manage_assignment, target igual à intenção canônica, value null, relative false e clarification null; em dúvida use clarify.'
          : correction ? 'Retorne intent command, action correct_soundcheck, target igual à intenção canônica, value null, relative false e clarification null; em dúvida use clarify.'
            : inputSource ? inputSourceAssistPrompt(inputSource.intent) : auxConfig ? auxConfigAssistPrompt()
              : globalCorrection ? `Retorne intent command, action ${globalCorrection.intent}, target global_registry, value null, relative false e clarification null. Em dúvida use clarify.` : REGISTRY_CREATION_CONTEXT, consent: true });
      if (current !== generation || !isActive() || authorize() !== true || provider.getRevision() !== revision) return { status: 'cancelled' };
      const valid = team ? validateTeamRelationDecision(team.target, decision) : physical ? validatePhysicalProposalDecision(physical.kind, decision)
        : soundcheck ? validateSoundcheckRelationDecision(soundcheck.intent, decision) : point ? validatePhysicalPointDecision(point, decision)
          : assignment || correction ? !!decision && decision.intent === 'command' && decision.action === (assignment ? 'manage_assignment' : 'correct_soundcheck') && decision.target === (assignment ?? correction).intent && decision.value === null && decision.relative === false && decision.clarification === null && Object.keys(decision).length === 6
            : inputSource ? validateInputSourceDecision(inputSource, decision) : auxConfig ? validateAuxConfigDecision(decision)
              : globalCorrection ? validateGlobalCorrectionDecision(globalCorrection, decision) : validateRegistryCreationDecision(creation, decision);
      if (!valid) return { status: 'clarification', reason: 'provider_disagreement' };
      const registry = openRegistry(registryPath, { readOnly: true });
      let review;
      try { review = team ? reviewTeamRelation(registry, team) : physical ? reviewPhysicalProposal(registry, physical)
        : soundcheck ? reviewSoundcheckRelation(registry, soundcheck) : point ? reviewPhysicalPoint(registry, point)
          : assignment ? reviewRegistryAssignmentAssist(registry, assignment) : correction ? reviewSoundcheckCorrectionAssist(registry, correction)
            : inputSource ? reviewInputSourceAssist(registry, inputSource) : auxConfig ? reviewAuxConfigAssist(registry, auxConfig)
              : globalCorrection ? reviewGlobalCorrectionAssist(registry, globalCorrection) : registry.reviewRegistryCreation(creation); } finally { registry.close(); }
      if (current !== generation || !isActive() || authorize() !== true || provider.getRevision() !== revision) return { status: 'cancelled' };
      const timestamp = now();
      if (!Number.isFinite(timestamp)) return { status: 'failed' };
      pending = { id: randomUUID(), creation, teamReview: team ? review : null, physicalReview: physical ? review : null,
        soundcheckReview: soundcheck ? review : null, pointReview: point ? review : null, assignmentReview: assignment ? review : null, correctionReview: correction ? review : null, inputSourceReview: inputSource ? review : null, auxConfigReview: auxConfig ? review : null, globalCorrectionReview: globalCorrection ? review : null, origin: soundcheck?.origin, revision: review.revision, providerRevision: revision, expiresAt: timestamp + ttlMs, generation: current };
      const operation = team || physical || soundcheck || point || assignment || correction || inputSource || auxConfig || globalCorrection ? { ...globalThis.structuredClone(review), ...(soundcheck?.origin ? { origin: soundcheck.origin } : {}),
        ...(soundcheck || correction ? { limitation: 'A revisão cobre o registro e referências protegidas pelo domínio, não necessariamente todos os dados relacionados ou o nome da sessão; não comprova o estado físico.' }
          : auxConfig ? { limitation: 'Esta quantidade é cadastrada, não verifica ou altera a capacidade física da mesa.' } : {}) } : null;
      return { status: 'proposal', id: pending.id, ...(operation ? { operation } : { creation: { ...creation }, matches: review.matches }), validForMs: ttlMs, requiresConfirmation: true };
    } catch (error) {
      return ['reference_ambiguous', 'reference_not_found', 'relation_not_found', 'soundcheck_item_not_found', 'input_already_bound', 'session_ambiguous', 'session_not_found'].includes(error?.code)
        ? { status: 'clarification', reason: error.code, ...(error.reference ? { reference: error.reference, matches: error.matches } : {}) } : { status: 'failed' };
    }
  }
  function confirm({ id, authorize } = {}) {
    if (typeof id !== 'string' || !pending || pending.id !== id) return { status: 'not-found' };
    const item = pending;
    pending = null;
    try {
      const timestamp = now();
      if (typeof authorize !== 'function' || authorize() !== true || item.generation !== generation || provider.getRevision() !== item.providerRevision ||
          !Number.isFinite(timestamp) || timestamp >= item.expiresAt) return { status: 'denied' };
      const registry = openRegistry(registryPath, { requireExisting: true });
      try { return item.teamReview ? { status: 'updated', target: item.teamReview.target, item: dispatchTeamRelation(registry, item.teamReview) }
        : item.physicalReview ? { status: 'proposed', item: dispatchPhysicalProposal(registry, item.physicalReview, { authorized: true }) }
          : item.soundcheckReview ? { status: 'updated', target: item.soundcheckReview.intent, item: dispatchSoundcheckRelation(registry, item.soundcheckReview, { authorized: true, origin: item.origin }) }
          : item.pointReview ? { status: 'created', target: item.pointReview.target, item: dispatchPhysicalPoint(registry, item.pointReview, { authorized: true }) }
          : item.assignmentReview ? { status: item.assignmentReview.intent === 'cadastrar_retorno' ? 'created' : 'proposed', target: item.assignmentReview.intent, item: dispatchRegistryAssignmentAssist(registry, item.assignmentReview, { allowed: true, scope: 'registry-assignment-assist', reviewId: item.assignmentReview.id }) }
          : item.correctionReview ? { status: 'updated', target: item.correctionReview.intent, item: dispatchSoundcheckCorrectionAssist(registry, item.correctionReview, { authorized: true, scope: 'soundcheck-correction-assist', reviewId: item.correctionReview.id }) }
          : item.inputSourceReview ? { status: 'updated', target: item.inputSourceReview.intent, item: dispatchInputSourceAssist(registry, item.inputSourceReview, { allowed: true, scope: 'input-source-assist', review: item.inputSourceReview }) }
          : item.auxConfigReview ? { status: 'updated', target: item.auxConfigReview.intent, item: dispatchAuxConfigAssist(registry, item.auxConfigReview, { allowed: true, scope: 'aux-config-assist', review: item.auxConfigReview }) }
          : item.globalCorrectionReview ? { status: 'updated', target: item.globalCorrectionReview.intent, item: dispatchGlobalCorrectionAssist(registry, item.globalCorrectionReview, { authorized: true, scope: 'global-correction-assist', reviewId: item.globalCorrectionReview.id }) }
        : { status: 'created', category: item.creation.category, item: registry.createRegistryReviewed(item.creation, item.revision) }; }
      finally { registry.close(); }
    } catch (error) { return { status: ['stale_registry_revision', 'stale_team_revision', 'stale_physical_revision', 'stale_soundcheck_revision'].includes(error?.code) ? 'stale' : 'failed' }; }
  }
  return Object.freeze({ propose, confirm, cancel, invalidate });
}
