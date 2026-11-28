export const AUX_CONFIG_INTENT = 'set_aux_config';
export const AUX_CONFIG_TARGET = 'aux_config';

const phrasePattern = /^definir quantidade de aux para (?<auxCount>[1-9]\d{0,15})[.!]?$/iu;

function exactKeys(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).sort().join(',') === [...keys].sort().join(',');
}

function validCount(value) {
  return Number.isSafeInteger(value) && value > 0;
}

/** Parse only an explicit, complete local request; no provider supplied values are used. */
export function parseAuxConfigAssist(input) {
  let value = input;
  if (typeof input === 'string') {
    if (input.length > 1000 || Array.from(input).some(c => c.charCodeAt(0) < 32 && c !== '\t' && c !== '\n' && c !== '\r')) return null;
    try { value = JSON.parse(input); } catch {
      const match = input.trim().match(phrasePattern);
      if (!match) return null;
      const auxCount = Number(match.groups.auxCount);
      return validCount(auxCount) ? Object.freeze({ intent: AUX_CONFIG_INTENT, parameters: Object.freeze({ auxCount }) }) : null;
    }
  }
  if (!exactKeys(value, ['intent', 'parameters']) || value.intent !== AUX_CONFIG_INTENT ||
      !exactKeys(value.parameters, ['auxCount']) || !validCount(value.parameters.auxCount)) return null;
  return Object.freeze({ intent: AUX_CONFIG_INTENT, parameters: Object.freeze({ auxCount: value.parameters.auxCount }) });
}

/** Return only the fixed intent to a provider; requested quantity remains local. */
export function auxConfigAssistPrompt() {
  return `Classifique como ${AUX_CONFIG_INTENT}. Retorne somente intent command, action ${AUX_CONFIG_INTENT}, target ${AUX_CONFIG_TARGET}, value null, relative false e clarification null. Não forneça nem altere quantidade AUX, configuração, máximo cadastrado ou revisão; esses dados vêm do pedido explícito e do cadastro local. Em dúvida, use clarify.`;
}

export function validateAuxConfigDecision(decision) {
  return !!decision && typeof decision === 'object' && !Array.isArray(decision) &&
    Object.keys(decision).sort().join(',') === 'action,clarification,intent,relative,target,value' &&
    decision.intent === 'command' && decision.action === AUX_CONFIG_INTENT && decision.target === AUX_CONFIG_TARGET &&
    decision.value === null && decision.relative === false && decision.clarification === null;
}

/** Read-only review of the explicit request and the exact configuration/max shown to the operator. */
export function reviewAuxConfigAssist(registry, input) {
  const parsed = parseAuxConfigAssist(input);
  if (!parsed) throw new TypeError('Pedido de quantidade AUX inválido');
  if (!registry || typeof registry.reviewAuxConfig !== 'function') throw new TypeError('Revisão local de AUX obrigatória');
  const snapshot = registry.reviewAuxConfig();
  if (!snapshot || !snapshot.config || !Number.isSafeInteger(snapshot.config.auxCount) && snapshot.config.auxCount !== null ||
      !['configurado', 'nao_configurado', 'legado'].includes(snapshot.config.source) ||
      (snapshot.maxAux !== null && (!Number.isSafeInteger(snapshot.maxAux) || snapshot.maxAux <= 0)) ||
      typeof snapshot.expectedConfigRevision !== 'string' || !snapshot.expectedConfigRevision) {
    throw new TypeError('Revisão local de AUX inválida');
  }
  return Object.freeze({ intent: AUX_CONFIG_INTENT, auxCount: parsed.parameters.auxCount,
    config: Object.freeze({ ...snapshot.config }), maxAux: snapshot.maxAux,
    expectedConfigRevision: snapshot.expectedConfigRevision });
}

/** Require authorization bound to this exact review and call only the reviewed registry method. */
export function dispatchAuxConfigAssist(registry, review, authorization) {
  if (!review || review.intent !== AUX_CONFIG_INTENT || !validCount(review.auxCount) ||
      !review.config || !Object.hasOwn(review, 'maxAux') || typeof review.expectedConfigRevision !== 'string' ||
      !authorization || authorization.allowed !== true || authorization.scope !== 'aux-config-assist' || authorization.review !== review) {
    throw new Error('Autorização explícita para esta revisão obrigatória');
  }
  if (!registry || typeof registry.setAuxConfigReviewed !== 'function') throw new TypeError('Configuração revisada de AUX obrigatória');
  return registry.setAuxConfigReviewed({ auxCount: review.auxCount,
    expectedConfigRevision: review.expectedConfigRevision, expectedMaxAux: review.maxAux });
}
