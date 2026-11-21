import { parseCommand } from './commands.js';
import { parseFaderPoints } from './fader-scale.js';
import { parseExplicitMixer } from './mixer-explicit.js';
import { validateToolProposal } from './tool-validation.js';

export const MAX_MIXER_BATCH = 4;

function localCandidate(text) {
  const explicit = parseExplicitMixer(text);
  if (explicit) return explicit;
  const command = parseFaderPoints(text) ?? parseCommand(text);
  if (command.action.startsWith('points_') && !/\bpontos?\b/iu.test(text)) throw new Error('unit_required');
  if (command.action === 'level' && !/\b(?:db|decib[eé]is)\b/iu.test(text)) throw new Error('unit_required');
  const action = command.action === 'level' ? 'set_level' : command.action === 'points_absolute' ? 'set_points'
    : command.action === 'points_relative' ? 'adjust_points' : command.action;
  return { intent: 'command', target: `canal ${command.channel}`, action,
    value: command.action === 'level' ? command.db : command.action.startsWith('points_') ? command.points : null,
    relative: command.action === 'points_relative', clarification: null };
}

/** Pure, closed grammar. Rejects the entire request if any clause is not recognized. */
export function parseMixerBatch(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 2000 ||
      Array.from(text).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return null;
  const parts = text.trim().split(/\s+e(?:\s+depois)?\s+/iu);
  if (parts.length < 2 || parts.length > MAX_MIXER_BATCH) return null;
  const seen = new Set();
  try {
    return Object.freeze(parts.map((part, index) => {
      const candidate = localCandidate(part.trim());
      const { command } = validateToolProposal(candidate, { authorize: () => true });
      const key = `${command.channel}:${['mute', 'unmute'].includes(command.action) ? 'mute' : 'fader'}`;
      if (seen.has(key)) throw new Error('repeated_control');
      seen.add(key);
      return Object.freeze({ id: `acao${index}`, text: part.trim(), candidate: Object.freeze({ ...candidate }) });
    }));
  } catch { return null; }
}
