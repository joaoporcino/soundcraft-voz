// Extrai somente parâmetros numéricos de uma lista explícita e restrita.
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const PATH = /^(?:i\.(?:[0-9]|1[0-9]|2[0-3])\.(?:mix|mute|eq\.(?:b[1-5]\.(?:freq|gain|q)|hpf\.(?:freq|slope)|lpf\.(?:freq|slope)|bypass)|gate\.(?:depth|bypass|enabled|hold|release|attack|thresh)|dyn\.(?:ratio|gain|threshold|bypass|outgain|release|attack|softknee|hold)|(?:aux|fx)\.(?:[0-9]|[1-9][0-9])\.(?:value|pan|postproc|mute|post))|m\.(?:mix|mute)|a\.(?:[0-9]|[1-9][0-9])\.(?:mix|mute))$/;

export function extractSafeParameterObservations(payload, { channel } = {}) {
  if (typeof payload !== 'string' || payload.length > 1_000_000 || !payload.startsWith('3:::')) return [];
  const paths = [];
  for (const line of payload.slice(4).split('\n')) {
    const match = /^SETD\^([a-z0-9_.]+)\^([^\r\n^]+)\r?$/i.exec(line);
    if (!match || !PATH.test(match[1]) || !NUMBER.test(match[2]) || !Number.isFinite(Number(match[2]))) continue;
    if (channel !== undefined && match[1].startsWith('i.') && !match[1].startsWith(`i.${channel - 1}.`)) continue;
    paths.push({ path: match[1], value: Number(match[2]) });
  }
  return paths;
}

export function extractSafeParameterPaths(payload, options) {
  return extractSafeParameterObservations(payload, options).map(observation => observation.path);
}
