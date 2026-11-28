import { parseCommand } from './commands.js';
import { createModePolicy } from './mode-policy.js';
import { createVoiceActivation } from './voice-activation.js';
import { validateToolProposal } from './tool-validation.js';
import { AmbiguousFaderScaleError, parseFaderPoints } from './fader-scale.js';
import { parseMixerBatch } from './mixer-batch-contract.js';
import { parseMixedBatch, projectMixedBatchForProvider } from './mixed-batch-contract.js';

function localProposal(command) {
  if (command.action === 'points_absolute' || command.action === 'points_relative') {
    return { intent: 'command', target: `canal ${command.channel}`,
      action: command.action === 'points_absolute' ? 'set_points' : 'adjust_points',
      value: command.points, relative: command.action === 'points_relative', clarification: null };
  }
  return {
    intent: 'command',
    target: `canal ${command.channel}`,
    action: command.action === 'level' ? 'set_level' : command.action,
    value: command.action === 'level' ? command.db : null,
    relative: false,
    clarification: null,
  };
}

function parseErrorIsUnknownCommand(error) {
  return error instanceof Error && error.message.startsWith('Comando não reconhecido.');
}

function hasUnsegmentedActionCue(text) {
  // A strict batch parse has already failed. Do not give the single-action LLM
  // path a chance to silently discard the rest of a compound utterance.
  const withoutPolitePrefix = text.replace(/^\s*por favor,\s*/iu, '');
  const verbs = /\b(?:mutar|muta|mute|silenciar|silencia|silencie|desmutar|desmuta|desmute|ligar|ligue|desligar|desligue|aumentar|aumente|aumenta|reduzir|reduza|diminuir|diminua|diminui|abaixar|abaixe|abaixa|subir|suba|ajustar|ajuste|definir|colocar|coloque)\b/giu;
  return /(?:\s+e(?:\s+depois)?\s+|;|,(?=\s)|\b(?:depois|tamb[eé]m|ent[aã]o|mas|por[eé]m|contudo|todavia|n[aã]o|nunca|jamais|nem)\b|\b(?:em seguida|al[eé]m disso|bem como)\b|[.!?]\s+\p{L})/iu.test(withoutPolitePrefix) ||
    [...withoutPolitePrefix.matchAll(/\bcanal\b/giu)].length > 1 || [...withoutPolitePrefix.matchAll(verbs)].length > 1;
}

function sameCommand(left, right) {
  return left.action === right.action && left.channel === right.channel &&
    (left.db ?? null) === (right.db ?? null) && (left.points ?? null) === (right.points ?? null);
}

/**
 * Coordinates textual activation and interpretation into a proposal only.
 * It deliberately has no mixer transport and never executes a command.
 */
export function createVoiceOrchestrator({
  modePolicy = createModePolicy(),
  parseLocal = parseCommand,
  provider = null,
  authorizeActivation,
  authorizeCommand,
  authorizeRegistry,
  now,
  windowMs,
} = {}) {
  if (!modePolicy || typeof modePolicy.isInputAllowed !== 'function') {
    throw new TypeError('modePolicy.isInputAllowed must be a function');
  }
  if (typeof parseLocal !== 'function') throw new TypeError('parseLocal must be a function');

  const authorize = typeof authorizeActivation === 'function'
    ? authorizeActivation
    : () => true;
  const activationMachine = createVoiceActivation({
    authorize: (inputId) => {
      try {
        return modePolicy.isInputAllowed(inputId) === true && authorize(inputId) === true;
      } catch {
        return false;
      }
    },
    ...(now === undefined ? {} : { now }),
    ...(windowMs === undefined ? {} : { windowMs }),
  });
  const generations = new Map();
  let policyGeneration = 0;
  function invalidate(inputId) {
    activationMachine.clear(inputId);
    generations.set(inputId, (generations.get(inputId) ?? 0) + 1);
  }
  modePolicy.subscribe?.(() => {
    policyGeneration += 1;
    activationMachine.clearAll();
  });

  function allowed(inputId) {
    try {
      return modePolicy.isInputAllowed(inputId) === true;
    } catch {
      return false;
    }
  }

  function activationAuthorized(inputId) {
    try {
      return authorize(inputId) === true;
    } catch {
      return false;
    }
  }

  function registryAuthorized(inputId, item) {
    try {
      return typeof authorizeRegistry === 'function' && authorizeRegistry(inputId, item) === true;
    } catch {
      return false;
    }
  }

  async function process({ inputId, text, consentToProvider = false } = {}) {
    // This gate precedes activation, the local parser, and every provider call.
    if (!allowed(inputId)) {
      // The activation machine is owned here and uses this same mode policy;
      // its denied transition clears any stale follow-up for this input.
      if (typeof inputId === 'string' && inputId.trim() && typeof text === 'string') {
        activationMachine.processText(inputId, text);
        invalidate(inputId);
      }
      return { status: 'blocked', reason: 'mode_or_input_not_allowed' };
    }
    if (typeof inputId !== 'string' || inputId.trim() === '') {
      return { status: 'invalid-input', reason: 'input_id_required' };
    }
    if (typeof text !== 'string') return { status: 'invalid-input', reason: 'text_required' };
    if (!activationAuthorized(inputId)) { invalidate(inputId); return { status: 'denied', inputId }; }

    if (/^cancelar[.!?\s]*$/iu.test(text.trim())) {
      const result = activationMachine.processText(inputId, text);
      invalidate(inputId);
      return { status: result.status === 'cancelled' ? 'cancelled' : 'inactive', inputId };
    }

    let activationResult;
    try {
      activationResult = activationMachine.processText(inputId, text);
    } catch {
      return { status: 'rejected', reason: 'activation_failed' };
    }
    if (activationResult.status !== 'request') {
      return { status: activationResult.status, inputId, ...(activationResult.expiresAt === undefined ? {} : { expiresAt: activationResult.expiresAt }) };
    }

    const generation = (generations.get(inputId) ?? 0) + 1;
    generations.set(inputId, generation);
    const currentPolicyGeneration = policyGeneration;
    const mixed = parseMixedBatch(activationResult.request);

    if (mixed) {
      const projection = projectMixedBatchForProvider(mixed);
      if (!projection || !provider || typeof provider.interpretMixedBatch !== 'function') {
        return { status: 'unavailable', reason: 'provider_mixed_batch_unavailable', inputId };
      }
      if (typeof provider.status === 'function') {
        try {
          if (provider.status().available !== true) return { status: 'unavailable', reason: 'provider_unavailable', inputId };
        } catch { return { status: 'unavailable', reason: 'provider_unavailable', inputId }; }
      }
      if (consentToProvider !== true) return { status: 'consent-required', inputId };

      const authorizeItems = () => {
        for (const item of mixed) {
          if (item.family === 'registry_creation' || item.family === 'registry_query') {
            if (!registryAuthorized(inputId, item)) return { status: 'denied', reason: 'registry_not_authorized' };
          } else {
            try {
              validateToolProposal(item.candidate, { authorize: authorizeCommand });
            } catch (error) {
              return { status: error?.code === 'not_authorized' || error?.code === 'authorization_failed' ? 'denied' : 'clarification',
                reason: error?.code ?? 'mixed_batch_invalid_command' };
            }
          }
        }
        return null;
      };
      const authorizationFailure = authorizeItems();
      if (authorizationFailure) return { ...authorizationFailure, inputId };

      let interpreted;
      try {
        interpreted = await provider.interpretMixedBatch({ text: activationResult.request, consent: true });
      } catch {
        return { status: 'interpretation-failed', inputId };
      }

      if (!allowed(inputId)) return { status: 'blocked', reason: 'mode_or_input_not_allowed', inputId };
      if (!activationAuthorized(inputId)) return { status: 'denied', inputId };
      if (generations.get(inputId) !== generation || policyGeneration !== currentPolicyGeneration) {
        return { status: 'cancelled', inputId };
      }
      const reauthorizationFailure = authorizeItems();
      if (reauthorizationFailure) return { ...reauthorizationFailure, inputId };
      if (!Array.isArray(interpreted) || interpreted.length !== projection.length) {
        return { status: 'clarification', reason: 'mixed_batch_response_mismatch', inputId };
      }
      const intentKeys = intent => Object.keys(intent ?? {}).sort();
      for (let index = 0; index < projection.length; index += 1) {
        const expected = projection[index], actual = interpreted[index];
        if (!actual || typeof actual !== 'object' || Array.isArray(actual) ||
            Object.keys(actual).length !== 5 ||
            actual.id !== expected.id || actual.order !== expected.order || actual.family !== expected.family ||
            typeof actual.confidence !== 'number' || !Number.isFinite(actual.confidence) || actual.confidence < 0.8 || actual.confidence > 1 ||
            !actual.intent || typeof actual.intent !== 'object' || Array.isArray(actual.intent) ||
            intentKeys(actual.intent).join('\0') !== intentKeys(expected.intent).join('\0') ||
            intentKeys(expected.intent).some(key => actual.intent[key] !== expected.intent[key])) {
          return { status: 'clarification', reason: 'mixed_batch_provider_disagreement', inputId };
        }
      }
      return { status: 'mixed-batch-proposal', inputId, source: 'provider', items: mixed, request: activationResult.request,
        requiresConfirmation: true, confirmed: false };
    }

    const batch = parseMixerBatch(activationResult.request);

    if (batch) {
      if (!provider || typeof provider.interpretBatch !== 'function') {
        return { status: 'unavailable', reason: 'provider_batch_unavailable', inputId };
      }
      if (typeof provider.status === 'function') {
        try {
          if (provider.status().available !== true) return { status: 'unavailable', reason: 'provider_unavailable', inputId };
        } catch { return { status: 'unavailable', reason: 'provider_unavailable', inputId }; }
      }
      if (consentToProvider !== true) return { status: 'consent-required', inputId };

      let interpreted;
      try {
        interpreted = await provider.interpretBatch({ text: activationResult.request, consent: true });
      } catch {
        return { status: 'interpretation-failed', inputId };
      }

      if (!allowed(inputId)) return { status: 'blocked', reason: 'mode_or_input_not_allowed', inputId };
      if (!activationAuthorized(inputId)) return { status: 'denied', inputId };
      if (generations.get(inputId) !== generation || policyGeneration !== currentPolicyGeneration) {
        return { status: 'cancelled', inputId };
      }
      if (!Array.isArray(interpreted) || interpreted.length !== batch.length) {
        return { status: 'clarification', reason: 'batch_response_mismatch', inputId };
      }

      const proposals = [];
      for (let index = 0; index < batch.length; index += 1) {
        const local = batch[index];
        let expected, validation;
        try {
          expected = validateToolProposal(local.candidate, { authorize: () => true }).command;
          validation = validateToolProposal(interpreted[index], { authorize: authorizeCommand });
        } catch (error) {
          return { status: error?.code === 'not_authorized' || error?.code === 'authorization_failed' ? 'denied' : 'clarification',
            reason: error?.code ?? 'batch_invalid_proposal', inputId };
        }
        if (!sameCommand(validation.command, expected)) {
          return { status: 'clarification', reason: 'batch_provider_disagreement', inputId };
        }
        proposals.push(validation.command);
      }
      return { status: 'batch-proposal', inputId, source: 'provider', proposals,
        requiresConfirmation: true, confirmed: false };
    }

    let proposal;
    let source = 'local';
    try {
      proposal = localProposal(parseFaderPoints(activationResult.request) ?? parseLocal(activationResult.request));
    } catch (error) {
      if (error instanceof AmbiguousFaderScaleError) {
        return { status: 'clarification', reason: 'ambiguous_fader_scale', clarification: 'O valor zero é em pontos ou dB?', inputId };
      }
      if (!parseErrorIsUnknownCommand(error)) {
        return { status: 'clarification', reason: 'local_command_invalid', inputId };
      }
      if (hasUnsegmentedActionCue(activationResult.request)) {
        return { status: 'clarification', reason: 'batch_segmentation_incomplete', inputId };
      }
      if (!provider || typeof provider.interpret !== 'function') {
        return { status: 'unavailable', reason: 'local_command_unrecognized', inputId };
      }
      if (typeof provider.status === 'function') {
        try {
          if (provider.status().available !== true) return { status: 'unavailable', reason: 'provider_unavailable', inputId };
        } catch { return { status: 'unavailable', reason: 'provider_unavailable', inputId }; }
      }
      if (consentToProvider !== true) {
        return { status: 'consent-required', inputId };
      }
      try {
        proposal = await provider.interpret({ text: activationResult.request, consent: true });
        source = 'provider';
      } catch {
        return { status: 'interpretation-failed', inputId };
      }
    }

    if (!allowed(inputId)) return { status: 'blocked', reason: 'mode_or_input_not_allowed' };
    if (source === 'provider' && !activationAuthorized(inputId)) return { status: 'denied', inputId };
    if (generations.get(inputId) !== generation || policyGeneration !== currentPolicyGeneration) {
      return { status: 'cancelled', inputId };
    }

    if (source === 'provider' && proposal?.intent === 'clarify' && typeof proposal.clarification === 'string') {
      return { status: 'clarification', reason: 'provider_requested_clarification', clarification: proposal.clarification, inputId };
    }

    let validation;
    try {
      validation = validateToolProposal(proposal, {
        authorize: authorizeCommand,
      });
    } catch (error) {
      return {
        status: error?.code === 'ambiguous_proposal' ? 'clarification' : 'rejected',
        reason: error?.code ?? 'invalid_proposal',
        inputId,
      };
    }

    return {
      status: 'proposal',
      inputId,
      source,
      proposal: validation.command,
      mode: validation.mode,
      requiresConfirmation: true,
      confirmed: false,
    };
  }

  return Object.freeze({ process, invalidate });
}
