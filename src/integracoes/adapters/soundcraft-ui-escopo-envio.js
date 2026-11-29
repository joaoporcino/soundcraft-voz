// Resolve, without contacting the mixer, every channel→AUX pair that the
// Soundcraft facade may affect for one active connection generation.

function plainRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function ownData(value, keys) {
  if (!plainRecord(value)) return null;
  try {
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const actual = Reflect.ownKeys(descriptors);
    if (actual.length !== keys.length || !keys.every(key => actual.includes(key))) return null;
    const result = {};
    for (const key of keys) {
      const descriptor = descriptors[key];
      if (!descriptor.enumerable || !("value" in descriptor)) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function integer(value) {
  return Number.isSafeInteger(value) && value >= 1;
}

function readObservations(value, kind, generation, limit) {
  if (!Array.isArray(value)) return null;
  let descriptors;
  try { descriptors = Object.getOwnPropertyDescriptors(value); } catch { return null; }
  const length = descriptors.length?.value;
  if (!Number.isSafeInteger(length) || length < 0 || length > limit
    || Reflect.ownKeys(descriptors).length !== length + 1) return null;
  const result = new Map();
  for (let i = 0; i < length; i += 1) {
    const descriptor = descriptors[String(i)];
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    const item = descriptor.value;
    const keys = kind === "canal"
      ? ["indice", "geracao", "stereoIndex"]
      : ["indice", "geracao", "stereoIndex", "matrix"];
    const fields = ownData(item, keys);
    if (!fields || !integer(fields.indice) || fields.indice > limit
      || fields.geracao !== generation
      || ![-1, 0, 1].includes(fields.stereoIndex)
      || (kind === "aux" && fields.matrix !== 0)) return null;
    if (result.has(fields.indice)) return null;
    result.set(fields.indice, fields);
  }
  return result;
}

function linkedIndex(indice, stereoIndex) {
  if (stereoIndex === 0) return indice + 1;
  if (stereoIndex === 1) return indice - 1;
  return undefined;
}

/**
 * Contract:
 *   resolverEscopoEnvioSoundcraft({
 *     geracaoAtiva: string (non-empty),
 *     numeroCanal: integer 1-based,
 *     numeroAux: integer 1-based,
 *     limites: { maxCanal: integer, maxAux: integer },
 *     observacoes: {
 *       canais: [{ indice, geracao, stereoIndex }],
 *       auxs: [{ indice, geracao, stereoIndex, matrix }]
 *     }
 *   })
 *
 * The returned `pares` are the complete fan-out of the facade: each item is
 * `{ canal, aux }`, with the requested indices first. No authorization, transport
 * confirmation, global state, or network access is performed here.
 */
export function resolverEscopoEnvioSoundcraft(argumentos) {
  try { return resolverEscopo(argumentos); } catch { return null; }
}

function resolverEscopo(argumentos) {
  const root = ownData(argumentos, [
    "geracaoAtiva", "numeroCanal", "numeroAux", "limites", "observacoes",
  ]);
  if (!root || typeof root.geracaoAtiva !== "string" || root.geracaoAtiva.trim() === "") {
    return null;
  }
  const limites = ownData(root.limites, ["maxCanal", "maxAux"]);
  if (!limites || !integer(limites.maxCanal) || !integer(limites.maxAux)
    || !integer(root.numeroCanal) || !integer(root.numeroAux)
    || root.numeroCanal > limites.maxCanal || root.numeroAux > limites.maxAux) return null;
  const obs = ownData(root.observacoes, ["canais", "auxs"]);
  if (!obs) return null;
  const canais = readObservations(obs.canais, "canal", root.geracaoAtiva, limites.maxCanal);
  const auxs = readObservations(obs.auxs, "aux", root.geracaoAtiva, limites.maxAux);
  if (!canais || !auxs || !canais.has(root.numeroCanal) || !auxs.has(root.numeroAux)) return null;

  const canalIndices = [root.numeroCanal];
  const auxIndices = [root.numeroAux];
  const canalPartner = linkedIndex(root.numeroCanal, canais.get(root.numeroCanal).stereoIndex);
  const auxPartner = linkedIndex(root.numeroAux, auxs.get(root.numeroAux).stereoIndex);
  if (canalPartner !== undefined) canalIndices.push(canalPartner);
  if (auxPartner !== undefined) auxIndices.push(auxPartner);
  for (const indice of canalIndices) {
    const observation = canais.get(indice);
    if (!observation || (indice !== root.numeroCanal
      && linkedIndex(indice, observation.stereoIndex) !== root.numeroCanal)) return null;
  }
  for (const indice of auxIndices) {
    const observation = auxs.get(indice);
    if (!observation || observation.matrix !== 0 || (indice !== root.numeroAux
      && linkedIndex(indice, observation.stereoIndex) !== root.numeroAux)) return null;
  }
  const pares = canalIndices.flatMap(canal => auxIndices.map(aux => ({ canal, aux })));
  return { geracao: root.geracaoAtiva, canal: root.numeroCanal, aux: root.numeroAux, pares };
}
