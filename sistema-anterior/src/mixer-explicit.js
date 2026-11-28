// A conservative grammar supplies all parameters and independently checks the chosen action.
export function parseExplicitMixer(text) {
  const normalized = text.trim().toLowerCase().replace(/[.!?]+$/u, '').trim();
  const db = normalized.match(/^(?:por favor[, ]+)?(?:definir|ajustar) (?:o )?canal (\d{1,2}) (?:para|em) (-?\d+(?:[.,]\d+)?)\s*db$/u);
  if (db) {
    const channel = Number(db[1]), value = Number(db[2].replace(',', '.'));
    if (channel < 1 || channel > 24 || !Number.isFinite(value) || value < -60 || value > 0) return null;
    return { intent: 'command', target: `canal ${channel}`, action: 'set_level', value, relative: false, clarification: null };
  }
  const relative = normalized.match(/^(?:por favor[, ]+)?(aumentar|aumente|diminuir|diminua|reduzir|reduza) (?:o )?canal (\d{1,2}) em (\d{1,3}) pontos?$/u);
  if (relative) {
    const channel = Number(relative[2]), amount = Number(relative[3]);
    if (channel < 1 || channel > 24 || amount < 1 || amount > 100) return null;
    const value = ['diminuir', 'diminua', 'reduzir', 'reduza'].includes(relative[1]) ? -amount : amount;
    return { intent: 'command', target: `canal ${channel}`, action: 'adjust_points', value, relative: true, clarification: null };
  }
  const match = normalized.match(/^(?:por favor[, ]+)?(desligar|desligue|ligar|ligue|silenciar|silencie|mutar|mute|desmutar|desmute|definir|ajustar) (?:o |a )?canal (\d{1,2})(?: (?:para|em) (\d{1,3}) pontos?)?$/u);
  if (!match) return null;
  const channel = Number(match[2]), points = match[3] === undefined ? null : Number(match[3]);
  const verb = match[1];
  const action = ['desligar', 'desligue', 'silenciar', 'silencie', 'mutar', 'mute'].includes(verb) ? 'mute'
    : ['ligar', 'ligue', 'desmutar', 'desmute'].includes(verb) ? 'unmute' : 'set_points';
  if (channel < 1 || channel > 24 || (action === 'set_points' ? points === null || points > 100 : points !== null)) return null;
  return { intent: 'command', target: `canal ${channel}`, action, value: points, relative: false, clarification: null };
}
