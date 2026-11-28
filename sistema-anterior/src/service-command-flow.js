import { createConversationState } from './conversation-state.js';
import { createModePolicy } from './mode-policy.js';
import { createVoiceOrchestrator } from './voice-orchestrator.js';
import { validateToolProposal } from './tool-validation.js';
import { pointsToDb, prepareRelativePoints, relativeObservationUnchanged } from './fader-scale.js';
import { randomUUID } from 'node:crypto';
import { setImmediate as yieldImmediate } from 'node:timers/promises';
import { createMixedRegistryAdapter } from './mixed-registry-adapter.js';
import { createMixedBatchCoordinator } from './mixed-batch-coordinator.js';
import { createMixedQueryAdapter } from './mixed-query-adapter.js';

const INPUT = 'principal';
const TERMINAL = Object.freeze({ type: 'terminal', authorized: true });

function asProposal(command) {
  return { intent: 'command', target: `canal ${command.channel}`,
    action: command.action === 'level' ? 'set_level' : command.action,
    value: command.action === 'level' ? command.db : null,
    relative: false, clarification: null };
}

/** Internal service flow; authorization at the HTTP boundary is mandatory. */
export function createServiceCommandFlow({ isConnected, sendCommand, getObservedFader = () => null,
  invalidateFader = () => {}, getInputContext = () => null, provider = null, registryPath = null,
  authorizeRegistry = () => false, mixedRegistryAdapter = null, mixedQueryAdapter = null, modeConfig = { passageInputs: [INPUT], masterInputId: null },
  now = () => globalThis.performance.now(), batchTtlMs = 120000 }) {
  if ([isConnected, sendCommand, getObservedFader, invalidateFader, getInputContext].some(callback => typeof callback !== 'function') ||
      typeof now !== 'function' || !Number.isSafeInteger(batchTtlMs) || batchTtlMs < 1) throw new TypeError('Mixer callbacks or batch limits invalid');
  const policy = createModePolicy(modeConfig);
  if (typeof authorizeRegistry !== 'function') throw new TypeError('authorizeRegistry must be a function');
  const registryAdapter = mixedRegistryAdapter ?? (typeof registryPath === 'string'
    ? createMixedRegistryAdapter({ registryPath }) : null);
  const queryAdapter = mixedQueryAdapter ?? (typeof registryPath === 'string'
    ? createMixedQueryAdapter({ registryPath }) : null);
  const orchestrator = createVoiceOrchestrator({ modePolicy: policy, provider, authorizeActivation: () => true,
    authorizeCommand: () => true, authorizeRegistry: (inputId, item) =>
      (item.family === 'registry_query' ? queryAdapter !== null : registryAdapter !== null) && authorizeRegistry(inputId, item) === true });
  const conversations = createConversationState();
  const knownInputs = new Set();
  const controlRevisions = new Map();
  const pendingBatches = new Map();
  const activeBatches = new Map();
  const mixedProposals = new Map();
  let mixedCoordinator;
  let closed = false;
  const controlKey = command => `${command.channel}:${command.action === 'mute' || command.action === 'unmute' ? 'mute' : 'level'}`;
  const advanceControl = command => controlRevisions.set(controlKey(command), (controlRevisions.get(controlKey(command)) ?? 0) + 1);
  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const item of Object.values(value)) freeze(item);
      Object.freeze(value);
    }
    return value;
  };
  function cancelBatches(inputId) {
    for (const [id, batch] of pendingBatches) if (inputId === undefined || batch.inputId === inputId) pendingBatches.delete(id);
    for (const active of activeBatches.values()) if (inputId === undefined || active.item.inputId === inputId) active.cancelled = true;
    for (const [id, item] of mixedProposals) if (inputId === undefined || item.inputId === inputId) {
      const result = mixedCoordinator?.cancel(id);
      if (result?.status === 'cancelled' || result?.status === 'not_found') mixedProposals.delete(id);
    }
  }
  function invalidate(inputId) {
    cancelBatches(inputId);
    if (inputId === undefined) {
      conversations.invalidateAll();
      for (const id of knownInputs) orchestrator.invalidate(id);
      return;
    }
    conversations.invalidate(inputId); orchestrator.invalidate(inputId);
  }
  policy.subscribe(invalidate);
  function connected() { try { return isConnected() === true; } catch { return false; } }
  function context(inputId) { try { return getInputContext(inputId); } catch { return false; } }
  function inputAllowed(inputId) { return policy.isInputAllowed(inputId) && context(inputId) !== false; }
  mixedCoordinator = createMixedBatchCoordinator({
    ttlMs: batchTtlMs,
    now,
    authorizeFamily: (family, detail) => family === 'registry_creation' || family === 'registry_query'
      ? (family === 'registry_creation' ? registryAdapter !== null : queryAdapter !== null) && authorizeRegistry(detail.item?.prepared?.inputId ?? detail.proposal?.context?.inputId,
        detail.item?.prepared?.authorizationItem) === true
      : family === 'mixer',
    revalidate: ({ proposal, item }) => {
      const state = mixedProposals.get(proposal.id);
      const prepared = item.prepared;
      const timestamp = now();
      if (!state || !Number.isFinite(timestamp) || state.expiresAt <= timestamp || !connected() || !policy.isInputAllowed(state.inputId) ||
          JSON.stringify(state.source) !== JSON.stringify(context(state.inputId)) ||
          !conversations.current(state.inputId, state.token) || provider?.getRevision?.() !== state.providerRevision) return false;
      if (item.family === 'mixer') {
        if ((controlRevisions.get(prepared.controlKey) ?? 0) !== prepared.revision) return false;
        if (prepared.relative && !relativeObservationUnchanged(prepared.relative, getObservedFader(prepared.command.channel))) return false;
      }
      return true;
    },
    execute: ({ proposal, item }) => {
      // The coordinator awaits callbacks between checks; repeat all mutable checks at the synchronous effect boundary.
      try {
        const state = mixedProposals.get(proposal.id), prepared = item.prepared;
        const timestamp = now();
        if (!state || closed || !Number.isFinite(timestamp) || state.expiresAt <= timestamp || !connected() || !policy.isInputAllowed(state.inputId) ||
            JSON.stringify(state.source) !== JSON.stringify(context(state.inputId)) ||
            !conversations.current(state.inputId, state.token) || provider?.getRevision?.() !== state.providerRevision) return { status: 'stale' };
        if (item.family === 'registry_creation' || item.family === 'registry_query') {
          const adapter = item.family === 'registry_creation' ? registryAdapter : queryAdapter;
          const review = item.family === 'registry_creation' ? state.review : state.queryReview;
          const registryItem = review?.items.find(entry => entry.id === prepared.itemId);
          if (!registryItem || authorizeRegistry(state.inputId, prepared.authorizationItem) !== true) return { status: 'denied' };
          const grant = adapter.authorize(review, prepared.itemId, { authorized: true });
          if (grant.status !== 'authorized') return { status: 'denied' };
          const finalTimestamp = now();
          if (!Number.isFinite(finalTimestamp) || finalTimestamp >= state.expiresAt || closed || !connected() ||
              !policy.isInputAllowed(state.inputId) || JSON.stringify(state.source) !== JSON.stringify(context(state.inputId)) ||
              !conversations.current(state.inputId, state.token) || provider?.getRevision?.() !== state.providerRevision) return { status: 'stale' };
          let dispatched;
          try { dispatched = adapter.dispatch(grant.capability, { authorized: true }); }
          catch { return { status: item.family === 'registry_query' ? 'failed' : 'unknown_delivery' }; }
          if (item.family === 'registry_query') return dispatched.status === 'ok'
            ? { status: 'queried', result: { target: dispatched.target, items: dispatched.items } }
            : { status: dispatched.status === 'stale' ? 'stale' : 'failed' };
          return dispatched.status === 'persisted' ? { status: 'committed', item: dispatched.item }
            : { status: dispatched.status === 'stale' ? 'stale' : 'unknown_delivery' };
        }
        const command = prepared.command;
        if ((controlRevisions.get(prepared.controlKey) ?? 0) !== prepared.revision ||
            (prepared.relative && !relativeObservationUnchanged(prepared.relative, getObservedFader(command.channel)))) return { status: 'stale' };
        if (command.action === 'level') {
          try { invalidateFader(command.channel); } catch { return { status: 'failed' }; }
        }
        // Last synchronous gate before the mixer call; no await is allowed between this and sendCommand.
        const finalTimestamp = now();
        if (!Number.isFinite(finalTimestamp) || finalTimestamp >= state.expiresAt || closed || !connected() || !policy.isInputAllowed(state.inputId) ||
            JSON.stringify(state.source) !== JSON.stringify(context(state.inputId)) ||
            !conversations.current(state.inputId, state.token) || provider?.getRevision?.() !== state.providerRevision ||
            (controlRevisions.get(prepared.controlKey) ?? 0) !== prepared.revision) return { status: 'stale' };
        advanceControl(command);
        try { sendCommand(command); return { status: 'sent_unverified' }; }
        catch { return { status: 'unknown_delivery' }; }
      } catch { return { status: 'stale' }; }
    },
    acquireLock: ({ id }) => {
      if (closed || activeBatches.size > 0) return null;
      activeBatches.set(id, { mixed: true, item: { inputId: mixedProposals.get(id)?.inputId }, cancelled: false });
      return () => activeBatches.delete(id);
    },
  });
  function setMode(mode) {
    return policy.setMode(mode, TERMINAL);
  }
  function configureMode(config) { return policy.configure(config, TERMINAL); }
  async function process({ inputId = INPUT, text, consentToProvider = false } = {}) {
    if (closed) return { status: 'cancelled' };
    if (typeof inputId !== 'string' || !inputId || inputId.length > 200 || typeof text !== 'string' || text.length > 4096 || typeof consentToProvider !== 'boolean') return { status: 'invalid-input' };
    const source = context(inputId);
    if (!policy.isInputAllowed(inputId) || source === false) return { status: 'blocked', reason: 'mode_or_input_not_allowed' };
    knownInputs.add(inputId);
    cancelBatches(inputId);
    const current = conversations.begin(inputId);
    if (!connected()) return { status: 'disconnected' };
    const revisionsAtInterpretation = new Map(controlRevisions);
    let providerRevisionAtStart;
    try { providerRevisionAtStart = consentToProvider === true && typeof provider?.getRevision === 'function' ? provider.getRevision() : undefined; }
    catch { providerRevisionAtStart = null; }
    const result = await orchestrator.process({ inputId, text, consentToProvider });
    if (!conversations.current(inputId, current) || !connected() || JSON.stringify(source) !== JSON.stringify(context(inputId))) return { status: 'cancelled' };
    if (result.status === 'batch-proposal') {
      const capturedAt = now();
      if (result.inputId !== inputId || result.source !== 'provider' || result.requiresConfirmation !== true || result.confirmed !== false ||
          !Array.isArray(result.proposals) || result.proposals.length < 2 || result.proposals.length > 4 ||
          typeof provider?.getRevision !== 'function' || providerRevisionAtStart === undefined || providerRevisionAtStart === null ||
          provider.getRevision() !== providerRevisionAtStart || !Number.isFinite(capturedAt)) {
        return { status: 'clarification', reason: 'invalid_batch_proposal', inputId };
      }
      const prepared = [], keys = new Set();
      try {
        for (const raw of result.proposals) {
          if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Number.isInteger(raw.channel) || raw.channel < 1 || raw.channel > 24) throw new Error('invalid');
          const allowedKeys = raw.action === 'mute' || raw.action === 'unmute' ? ['action', 'channel']
            : raw.action === 'level' ? ['action', 'channel', 'db'] : ['action', 'channel', 'points'];
          if (Object.keys(raw).some(key => !allowedKeys.includes(key)) || allowedKeys.some(key => !Object.hasOwn(raw, key))) throw new Error('invalid');
          let display, command;
          if (raw.action === 'points_absolute') {
            const db = pointsToDb(raw.points); display = { ...raw, db }; command = { action: 'level', channel: raw.channel, db };
          } else if (raw.action === 'points_relative') {
            const relative = prepareRelativePoints(raw.points, getObservedFader(raw.channel));
            display = { ...raw, previousPoints: relative.previous, targetPoints: relative.points, db: relative.db, observedAt: relative.observedAt };
            command = { action: 'level', channel: raw.channel, db: relative.db };
            prepared.push({ display, command, relative });
            const key = controlKey(command); if (keys.has(key)) throw new Error('duplicate'); keys.add(key);
            const validation = validateToolProposal(asProposal(command), { authorize: () => true });
            if (!validation.authorized) throw new Error('invalid');
            continue;
          } else if (raw.action === 'level') {
            display = { ...raw }; command = { action: 'level', channel: raw.channel, db: raw.db };
          } else if (raw.action === 'mute' || raw.action === 'unmute') {
            display = { ...raw }; command = { action: raw.action, channel: raw.channel };
          } else throw new Error('invalid');
          const key = controlKey(command); if (keys.has(key)) throw new Error('duplicate'); keys.add(key);
          const validation = validateToolProposal(asProposal(command), { authorize: () => true });
          if (!validation.authorized) throw new Error('invalid');
          prepared.push({ display, command: validation.command });
        }
      } catch {
        return { status: 'clarification', reason: 'batch_invalid_or_duplicate_control', inputId };
      }
      const expiresAt = capturedAt + batchTtlMs;
      if (!Number.isFinite(expiresAt)) return { status: 'clarification', reason: 'batch_invalid_or_duplicate_control', inputId };
      const id = randomUUID();
      const item = freeze({ id, inputId, source: globalThis.structuredClone(source), token: current,
        providerRevision: providerRevisionAtStart, expiresAt, actions: prepared.map(value => freeze(value)),
        revisions: Object.fromEntries([...keys].map(key => [key, revisionsAtInterpretation.get(key) ?? 0])) });
      pendingBatches.set(id, item);
      return { status: 'proposal', inputId, source: 'provider', batch: { actions: prepared.map(value => globalThis.structuredClone(value.display)) },
        id, requiresConfirmation: true, confirmed: false, mode: 'live', sourceContext: globalThis.structuredClone(source) };
    }
    if (result.status === 'mixed-batch-proposal') {
      const capturedAt = now();
      if (result.inputId !== inputId || result.source !== 'provider' || result.requiresConfirmation !== true ||
          result.confirmed !== false || !Array.isArray(result.items) || result.items.length < 2 || result.items.length > 4 ||
          typeof result.request !== 'string' || typeof provider?.getRevision !== 'function' || providerRevisionAtStart == null ||
          provider.getRevision() !== providerRevisionAtStart || !Number.isFinite(capturedAt)) {
        return { status: 'clarification', reason: 'invalid_mixed_batch_proposal', inputId };
      }
      const creationItems = result.items.filter(item => item.family === 'registry_creation');
      const queryItems = result.items.filter(item => item.family === 'registry_query');
      if ((creationItems.length && !registryAdapter) || (queryItems.length && !queryAdapter)) return { status: 'denied', reason: 'registry_unavailable', inputId };
      const registryReview = creationItems.length ? registryAdapter.prepare({ text: result.request }) : null;
      if (registryReview && registryReview.status !== 'review') return { status: 'clarification', reason: `registry_${registryReview.status}`, inputId };
      const queryReview = queryItems.length ? queryAdapter.prepare({ items: queryItems.map(item => ({ id: item.id, order: item.order,
        text: item.text, decision: { intent: 'query', target: item.query, action: 'none', value: null, relative: false, clarification: null } })) }) : null;
      if (queryReview && queryReview.status !== 'review') return { status: 'clarification', reason: queryReview.reason ?? `registry_${queryReview.status}`,
        ...(queryReview.reference ? { reference: queryReview.reference, matches: queryReview.matches } : {}), inputId };
      const reviews = new Map((registryReview?.review.items ?? []).map(item => [item.id, item]));
      const queryReviews = new Map((queryReview?.review.items ?? []).map(item => [item.id, item]));
      const actions = [], keys = new Set();
      try {
        for (const item of result.items) {
          if (item.family === 'registry_creation') {
            const reviewed = reviews.get(item.id);
            if (!reviewed || reviewed.order !== item.order || authorizeRegistry(inputId, item) !== true) throw new Error('unauthorized');
            actions.push({ family: item.family, prepared: { itemId: item.id, inputId,
              authorizationItem: item }, display: { action: 'create_registry', category: reviewed.creation.category,
              fields: globalThis.structuredClone(reviewed.creation), matches: globalThis.structuredClone(reviewed.matches) } });
          } else if (item.family === 'registry_query') {
            const reviewed = queryReviews.get(item.id);
            if (!reviewed || reviewed.order !== item.order || reviewed.target !== item.query || authorizeRegistry(inputId, item) !== true) throw new Error('unauthorized');
            actions.push({ family: item.family, prepared: { itemId: item.id, inputId, authorizationItem: item },
              display: { action: 'query_registry', target: reviewed.target, references: globalThis.structuredClone(reviewed.identities),
                ...(reviewed.color === undefined ? {} : { color: reviewed.color }) } });
          } else if (item.family === 'mixer') {
            const raw = item.candidate;
            const normalized = validateToolProposal(raw, { authorize: () => true }).command;
            let display, command, relative;
            if (normalized.action === 'points_absolute') {
              const db = pointsToDb(normalized.points); display = { action: normalized.action, channel: normalized.channel, points: normalized.points, db };
              command = { action: 'level', channel: display.channel, db };
            } else if (normalized.action === 'points_relative') {
              const channel = normalized.channel;
              relative = prepareRelativePoints(normalized.points, getObservedFader(channel));
              display = { action: normalized.action, channel, points: normalized.points, previousPoints: relative.previous,
                targetPoints: relative.points, db: relative.db, observedAt: relative.observedAt };
              command = { action: 'level', channel, db: relative.db };
            } else {
              const channel = normalized.channel;
              if (normalized.action === 'level') { display = { action: 'level', channel, db: normalized.db }; command = { action: 'level', channel, db: normalized.db }; }
              else { display = { action: normalized.action, channel }; command = { action: normalized.action, channel }; }
            }
            const key = controlKey(command);
            if (!Number.isInteger(command.channel) || keys.has(key)) throw new Error('duplicate_or_invalid_control');
            keys.add(key);
            command = validateToolProposal(asProposal(command), { authorize: () => true }).command;
            actions.push({ family: item.family, prepared: { command, relative, controlKey: key, revision: revisionsAtInterpretation.get(key) ?? 0 }, display });
          } else throw new Error('invalid_family');
        }
      } catch {
        return { status: 'clarification', reason: 'mixed_batch_review_failed', inputId };
      }
      const sourceSnapshot = globalThis.structuredClone(source);
      const tokenSnapshot = current;
      const providerRevision = providerRevisionAtStart;
      const revisions = Object.fromEntries([...keys].map(key => [key, revisionsAtInterpretation.get(key) ?? 0]));
      const preparedItems = actions.map((action, index) => ({ ...action, index,
        prepared: { ...action.prepared, inputId, context: sourceSnapshot, token: tokenSnapshot,
          providerRevision, controlRevision: action.prepared.controlKey ? action.prepared.revision : undefined } }));
      const proposal = mixedCoordinator.prepare({ items: preparedItems, context: { inputId, source: sourceSnapshot, token: tokenSnapshot,
        providerRevision, revisions, capturedAt, expiresAt: capturedAt + batchTtlMs } , providerRevision });
      if (proposal.status !== 'proposal') return { status: 'clarification', reason: 'mixed_batch_prepare_failed', inputId };
      mixedProposals.set(proposal.id, { inputId, source: sourceSnapshot, token: tokenSnapshot,
        providerRevision, revisions, expiresAt: capturedAt + batchTtlMs, review: registryReview?.review ?? null,
        queryReview: queryReview?.review ?? null });
      return { status: 'proposal', inputId, source: 'provider', mixedBatch: { actions: proposal.items }, id: proposal.id,
        requiresConfirmation: true, confirmed: false, mode: 'live', sourceContext: sourceSnapshot, expiresAt: proposal.expiresAt };
    }
    if (result.status !== 'proposal') return result;
    const providerRevision = result.source === 'provider' && typeof provider?.getRevision === 'function' ? provider.getRevision() : undefined;
    if (providerRevision === null) return { status: 'cancelled' };
    let command = result.proposal;
    let relative;
    let reviewed = command;
    try {
      if (command.action === 'points_absolute') {
        const db = pointsToDb(command.points);
        reviewed = { ...command, db };
        command = { action: 'level', channel: command.channel, db };
      } else if (command.action === 'points_relative') {
        relative = prepareRelativePoints(command.points, getObservedFader(command.channel));
        reviewed = { ...command, previousPoints: relative.previous, targetPoints: relative.points,
          db: relative.db, observedAt: relative.observedAt };
        command = { action: 'level', channel: command.channel, db: relative.db };
      }
    } catch {
      return { status: 'clarification', reason: 'fader_state_or_range_invalid',
        clarification: 'Não foi possível calcular o ajuste; confira o valor observado e os limites de 0 a 100.', inputId };
    }
    const controlRevision = revisionsAtInterpretation.get(controlKey(command)) ?? 0;
    const id = conversations.propose(inputId, command, current, { relative, source, providerRevision, controlRevision });
    if (!id) return { status: 'cancelled' };
    return { ...result, proposal: reviewed, id, mode: 'live', sourceContext: source };
  }
  async function confirmBatch(id, item) {
    const active = { item, cancelled: false };
    activeBatches.set(id, active);
    const results = [];
    let stopped = null;
    const skipped = reason => item.actions.slice(results.length).map((action, offset) => ({ index: results.length + offset, action: globalThis.structuredClone(action.display), status: 'skipped', reason }));
    try {
      for (let index = 0; index < item.actions.length; index += 1) {
        const action = item.actions[index], command = action.command;
        const timestamp = now();
        if (active.cancelled || closed) { stopped = 'cancelled'; break; }
        if (!Number.isFinite(timestamp) || timestamp >= item.expiresAt || !connected() || !policy.isInputAllowed(item.inputId) ||
            JSON.stringify(item.source) !== JSON.stringify(context(item.inputId)) || !conversations.current(item.inputId, item.token) ||
            provider?.getRevision?.() !== item.providerRevision) { stopped = 'stale'; break; }
        const key = controlKey(command);
        if ((controlRevisions.get(key) ?? 0) !== item.revisions[key]) { stopped = 'stale'; break; }
        if (action.relative && !relativeObservationUnchanged(action.relative, getObservedFader(command.channel))) { stopped = 'stale'; break; }
        let guarded;
        try { guarded = validateToolProposal(asProposal(command), { authorize: () => true }).command; }
        catch { stopped = 'stale'; break; }
        if (command.action === 'level') {
          try { invalidateFader(command.channel); } catch { stopped = 'failed'; break; }
        }
        if (active.cancelled || closed || !conversations.current(item.inputId, item.token) ||
            !connected() || !policy.isInputAllowed(item.inputId) || JSON.stringify(item.source) !== JSON.stringify(context(item.inputId)) ||
            provider?.getRevision?.() !== item.providerRevision || (controlRevisions.get(key) ?? 0) !== item.revisions[key]) { stopped = active.cancelled || closed ? 'cancelled' : 'stale'; break; }
        advanceControl(guarded); // A failed send can still have reached the mixer; never replay this control.
        try {
          sendCommand(guarded);
          results.push({ index, action: globalThis.structuredClone(action.display), status: 'sent_unverified', confirmed: false });
        } catch {
          results.push({ index, action: globalThis.structuredClone(action.display), status: 'unknown_delivery', confirmed: false });
          stopped = 'failed'; break;
        }
        if (index + 1 < item.actions.length) await yieldImmediate();
      }
      if (stopped) results.push(...skipped(stopped));
      if (!stopped && results.length === item.actions.length) return { status: 'batch-completed', confirmed: false, results };
      const attempted = results.some(value => value.status === 'sent_unverified' || value.status === 'unknown_delivery');
      return { status: stopped === 'cancelled' ? 'batch-cancelled' : stopped === 'stale' && !attempted ? 'batch-stale' : 'batch-partial', confirmed: false, results };
    } catch {
      results.push(...skipped('failed'));
      return { status: 'batch-partial', confirmed: false, results };
    } finally { activeBatches.delete(id); }
  }
  function confirm({ id } = {}) {
    if (closed) return { status: 'cancelled' };
    if (typeof id !== 'string') return { status: 'not-found' };
    // A batch owns the mixer dispatcher until it completes or is interrupted.
    // Keep another proposal pending for a later, explicit confirmation.
    if (activeBatches.size > 0) return { status: 'busy' };
    if (mixedProposals.has(id)) {
      return mixedCoordinator.confirm({ id }).then(result => {
        if (result.status !== 'busy') mixedProposals.delete(id);
        if (result.status === 'completed') return { ...result, status: 'batch-completed' };
        if (result.status === 'partial' && result.results?.length && result.results.every(item => item.status === 'skipped') &&
            result.results.every(item => item.reason === 'stale' || item.reason === 'expired')) return { ...result, status: 'batch-stale' };
        if (result.status === 'partial') return { ...result, status: 'batch-partial' };
        if (result.status === 'cancelled') return { ...result, status: 'batch-cancelled' };
        if (result.status === 'expired' || result.status === 'stale') return { ...result, status: 'batch-stale' };
        if (result.status === 'not_found') return { ...result, status: 'not-found' };
        if (result.status === 'unauthorized') return { ...result, status: 'denied' };
        if (result.status === 'failed') return { ...result, status: 'batch-partial' };
        return result;
      });
    }
    const batch = pendingBatches.get(id);
    if (batch) {
      pendingBatches.delete(id);
      return confirmBatch(id, batch);
    }
    const taken = conversations.take(id);
    if (taken.status !== 'ready') return { status: taken.status };
    const item = taken.item;
    const lockId = `single:${id}`;
    activeBatches.set(lockId, { item, cancelled: false, singular: true });
    try {
      if (!connected() || !policy.isInputAllowed(item.inputId) || JSON.stringify(item.source) !== JSON.stringify(context(item.inputId)) || !conversations.current(item.inputId, item.token)) return { status: 'denied' };
      if (item.providerRevision !== undefined && provider?.getRevision?.() !== item.providerRevision) return { status: 'denied' };
      if (item.controlRevision !== undefined && (controlRevisions.get(controlKey(item.command)) ?? 0) !== item.controlRevision) return { status: 'stale' };
      const { command } = validateToolProposal(asProposal(item.command), { authorize: () => true });
      if (!connected() || !policy.isInputAllowed(item.inputId) || JSON.stringify(item.source) !== JSON.stringify(context(item.inputId)) || !conversations.current(item.inputId, item.token)) return { status: 'denied' };
      if (item.relative && !relativeObservationUnchanged(item.relative, getObservedFader(command.channel))) {
        return { status: 'stale-observation', confirmed: false };
      }
      if (command.action === 'level') invalidateFader(command.channel);
      if (!conversations.markAttempt(item)) return { status: 'stale' };
      advanceControl(command);
      sendCommand(command);
      return { status: 'sent', command, delivery: 'unverified', confirmed: false };
    } catch {
      return { status: 'failed', confirmed: false };
    } finally { activeBatches.delete(lockId); }
  }
  function invalidateProposal(id) {
    if (mixedProposals.has(id)) {
      const proposal = mixedProposals.get(id);
      const result = mixedCoordinator.cancel(id);
      if (result.status === 'cancelled' || result.status === 'not_found') mixedProposals.delete(id);
      conversations.invalidate(proposal.inputId); orchestrator.invalidate(proposal.inputId);
      return proposal.inputId;
    }
    const pending = pendingBatches.get(id);
    if (pending) { pendingBatches.delete(id); conversations.invalidate(pending.inputId); orchestrator.invalidate(pending.inputId); return pending.inputId; }
    const active = activeBatches.get(id);
    if (active) { active.cancelled = true; conversations.invalidate(active.item.inputId); orchestrator.invalidate(active.item.inputId); return active.item.inputId; }
    const inputId = conversations.invalidateProposal(id); if (inputId !== null) orchestrator.invalidate(inputId); return inputId;
  }
  function shutdown() { closed = true; invalidate(); }
  return Object.freeze({ process, confirm, invalidate, invalidateProposal, shutdown, setMode, configureMode, inputAllowed, getInputContext: context, getStatus: () => policy.snapshot(), getGeneration: (inputId = INPUT) => conversations.version(inputId) });
}
