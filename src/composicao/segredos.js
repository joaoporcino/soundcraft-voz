import { ehTerminalLocal } from "../aplicacao/casos-de-uso/acesso/index.js";
import { consultarCredencialJev, guardarCredencialJev } from "../aplicacao/casos-de-uso/instalacao/index.js";
import { criarCofreWindows } from "../integracoes/adapters/cofre-windows.js";

export function segredosDoExecutavel(criarCofre = criarCofreWindows) {
  if (process.env.NODE_TEST_CONTEXT || process.env.CI) return undefined;
  return criarCofre();
}

export const temCredencialJevNoAmbiente = (ambiente) => Object.hasOwn(ambiente, "TYPESAFE_API_KEY");
export const lerCredencialJevDoAmbiente = (ambiente) => ambiente.TYPESAFE_API_KEY;

export function obterCredencialJev({ ambiente, segredos }) {
  const chave = segredos ? segredos.ler("jev") : null;
  return chave === null ? lerCredencialJevDoAmbiente(ambiente) : chave;
}

export function comporCredencialJev({ ambiente, segredos }) {
  return {
    consultarCredencialJev: () => consultarCredencialJev(segredos, temCredencialJevNoAmbiente(ambiente)),
    migrarCredencialJev: (terminal) => ehTerminalLocal(terminal)
      ? guardarCredencialJev(segredos, undefined, () => lerCredencialJevDoAmbiente(ambiente)) : "acesso_negado",
    guardarCredencialJev: (terminal, valor) => ehTerminalLocal(terminal)
      ? guardarCredencialJev(segredos, valor) : "acesso_negado",
  };
}
