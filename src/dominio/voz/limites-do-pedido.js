/** Limites da instalação para os pedidos de voz. Contrato: docs/especificacoes/dominio/voz/configuracao-servico-voz.md#limites-dos-pedidos. */
const entre = (minimo, maximo) => (valor) => Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo;
const SAIDA_MASTER = "principal";
const EXCECAO = /^(\d{1,2})\s*=\s*(\d{1,3})(?:\s*\/\s*(\d{1,3}))?$/;
const nivel = entre(1, 100);

/** `3=80/15, 5=60`: auxiliar, nível máximo e, opcional, passo. Devolve um mapa por auxiliar ou `null`. */
export function lerExcecoes(texto) {
  if (typeof texto !== "string" || texto.length > 400) return null;
  const excecoes = new Map();
  for (const parte of texto.split(",")) {
    const [, aux, maximo, passo] = EXCECAO.exec(parte.trim()) ?? [];
    const numero = Number(aux);
    if (!entre(1, 99)(numero) || excecoes.has(numero) || !nivel(Number(maximo))
      || (passo !== undefined && !nivel(Number(passo)))) return null;
    excecoes.set(numero, { maximo: Number(maximo), ...(passo !== undefined && { passo: Number(passo) }) });
  }
  return excecoes;
}

export const CAMPOS_LIMITES = Object.freeze({
  nivelMaster: nivel, passoMaster: nivel, nivelAuxiliares: nivel, passoAuxiliares: nivel,
  excecoesAuxiliares: (texto) => lerExcecoes(texto) !== null,
  atrasoMaximoS: entre(3, 300), duracaoMaximaS: entre(10, 900), silencioMaximoS: entre(5, 300),
});

/** Ponto de partida para quem instala; os níveis só valem depois de gravados. */
export const LIMITES_SUGERIDOS = Object.freeze({
  nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10,
  atrasoMaximoS: 15, duracaoMaximaS: 120, silencioMaximoS: 20,
});

/** Os tempos sem valor gravado usam a sugestão. */
export function temposDoPedido(limites = {}) {
  const ms = (campo) => (limites[campo] ?? LIMITES_SUGERIDOS[campo]) * 1000;
  return { atrasoMaximoMs: ms("atrasoMaximoS"), duracaoMaximaMs: ms("duracaoMaximaS"), silencioMaximoMs: ms("silencioMaximoS") };
}

/** Nível máximo e passo da saída. A exceção vale para o auxiliar; o que ela não diz vem do grupo. */
export function limiteDaSaida(limites = {}, saida) {
  if (saida === SAIDA_MASTER) return { maximo: limites.nivelMaster, passo: limites.passoMaster };
  const numero = Number(/^aux-(\d+)$/.exec(saida)?.[1]);
  const grupo = { maximo: limites.nivelAuxiliares, passo: limites.passoAuxiliares };
  return { ...grupo, ...(limites.excecoesAuxiliares && lerExcecoes(limites.excecoesAuxiliares)?.get(numero)) };
}

// Em pontos, a mesma folga com que a porta deixa de reescrever a fração lida.
const FOLGA = 1e-7;

/**
 * O que o novo nível fere: `maximo` recusa e `passo` pede confirmação. Abaixar nunca fere o máximo, mesmo que o
 * canal já esteja acima dele. Sem o nível anterior, o passo não pode ser conferido e pede confirmação.
 */
export function limiteFerido({ maximo, passo }, { anterior, valor }) {
  const conhecido = Number.isFinite(anterior);
  if (maximo !== undefined && valor > maximo + FOLGA && !(conhecido && valor <= anterior + FOLGA)) return "maximo";
  return passo !== undefined && !(conhecido && Math.abs(valor - anterior) <= passo + FOLGA) ? "passo" : null;
}
