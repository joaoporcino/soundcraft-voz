import * as fc from "fast-check";

/** Semente fixa: a suíte repete as mesmas entradas. A rodada diária troca a semente para procurar casos novos. */
const SEMENTE = Number(process.env.SOUNDCRAFT_SEMENTE_TESTES) || 20270101;

/** A falha traz a semente e a menor entrada que a reproduz. */
export const paraToda = (...args) => {
  const regra = args.pop();
  return fc.assert(fc.asyncProperty(...args, async (...valores) => { await regra(...valores); }), { numRuns: 300, seed: SEMENTE });
};
