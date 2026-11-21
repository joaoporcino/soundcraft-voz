const TYPES = Object.freeze({ pessoa: 'pessoa', equipamento: 'equipamento', sessao: 'sessao', grupo: 'grupo', papel: 'papel', dispositivo: 'dispositivo' });
export const REGISTRY_CREATION_CONTEXT = 'Interprete como proposta de criação de cadastro. Retorne intent command, action create_registry, target exatamente pessoa, equipamento, sessao, grupo, papel ou dispositivo, value null, relative false e clarification null. Em dúvida use clarify.';

export function parseRegistryCreation(text) {
  if (typeof text !== 'string' || text.length > 1000 || Array.from(text).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  const extendedEquipment = text.trim().match(/^\s*(?:por favor[, ]+)?(?:cadastrar|criar|adicionar) equipamento "([^"\r\n]{1,200})" tipo "([^"\r\n]{1,200})" cor (?:"([^"\r\n]{1,200})"|(desconhecida|desconhecido)) sem-fio (sim|n[aã]o|desconhecido) c[aá]psula (?:"([^"\r\n]{1,200})"|(desconhecida|desconhecido)) modelo (?:"([^"\r\n]{1,200})"|(desconhecido|desconhecida))\s*$/iu);
  if (extendedEquipment) {
    const [, rawName, rawKind, color, unknownColor, wireless, capsule, unknownCapsule, model, unknownModel] = extendedEquipment;
    const name = rawName.trim(), kind = rawKind.trim();
    const cleanValue = value => value?.trim();
    if (!name || !kind || (color !== undefined && !cleanValue(color)) || (capsule !== undefined && !cleanValue(capsule)) ||
        (model !== undefined && !cleanValue(model))) return null;
    return { category: 'equipamento', name, kind, color: cleanValue(color) ?? (unknownColor ? null : undefined),
      wireless: /^sim$/iu.test(wireless) ? true : /^n[aã]o$/iu.test(wireless) ? false : null,
      capsule: cleanValue(capsule) ?? (unknownCapsule ? null : undefined),
      model: cleanValue(model) ?? (unknownModel ? null : undefined) };
  }
  const match = text.trim().match(/^(?:por favor[, ]+)?(?:cadastrar|criar|adicionar) (pessoa|equipamento|sess[aã]o|grupo|papel|dispositivo f[ií]sico) "([^"\r\n]{1,200})"(?: tipo (?:"([^"\r\n]{1,200})"|(mesa|medusa|outro)))?\s*$/iu);
  if (!match) return null;
  const raw = match[1].normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase();
  const category = raw === 'dispositivo fisico' ? 'dispositivo' : raw;
  const name = match[2].trim();
  const kind = match[3]?.trim();
  const deviceType = match[4]?.toLowerCase();
  if (!Object.hasOwn(TYPES, category) || !name || (category === 'equipamento' ? !kind || deviceType !== undefined
    : category === 'dispositivo' ? !deviceType || kind !== undefined : kind !== undefined || deviceType !== undefined)) return null;
  return { category, name, ...(kind === undefined ? {} : { kind }), ...(deviceType === undefined ? {} : { deviceType }) };
}

export function registryCreationPrompt(category) {
  if (!Object.hasOwn(TYPES, category)) throw new Error('invalid_category');
  return `criar cadastro ${category}`;
}

export function parseRegistryCreationIntent(text) {
  const match = typeof text === 'string' ? text.match(/^criar cadastro (pessoa|equipamento|sessao|grupo|papel|dispositivo)$/u) : null;
  return match?.[1] ?? null;
}

export function validateRegistryCreationDecision(creation, decision) {
  return !!creation && !!decision && decision.intent === 'command' && decision.action === 'create_registry' &&
    decision.target === creation.category && decision.value === null && decision.relative === false && decision.clarification === null &&
    Object.keys(decision).length === 6;
}
