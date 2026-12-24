import { limitesDeVozDoAmbiente } from "./voz-cadastro.js";
import { temCredencialJevNoAmbiente } from "./segredos.js";

export const presencaCredencialJev = (ambiente) => temCredencialJevNoAmbiente(ambiente) ? "presente" : "ausente";

export function configuracaoEfetivaServicoVoz({ servico, ambiente }) {
  const { transcricao, interpretacao } = servico;
  const limites = limitesDeVozDoAmbiente(ambiente);
  const valor = (nome, convertido, salvo) => Object.hasOwn(ambiente, nome) ? convertido : salvo;
  return {
    python: valor("SOUNDCRAFT_PYTHON", ambiente.SOUNDCRAFT_PYTHON?.trim() || undefined, transcricao.python),
    modelo: valor("SOUNDCRAFT_PARAKEET_MODELO", ambiente.SOUNDCRAFT_PARAKEET_MODELO?.trim() || undefined, transcricao.modelo),
    confiancaMinima: valor("SOUNDCRAFT_VOZ_CONFIANCA_MINIMA", limites.confiancaMinima, interpretacao.confiancaMinima),
    maximoAcoes: valor("SOUNDCRAFT_VOZ_MAXIMO_ACOES", limites.maximoAcoes, interpretacao.maximoAcoes),
    limiaresNoul: {
      sim: valor("SOUNDCRAFT_VOZ_NOUL_SIM", limites.limiaresNoul.sim, interpretacao.limiarSim),
      nao: valor("SOUNDCRAFT_VOZ_NOUL_NAO", limites.limiaresNoul.nao, interpretacao.limiarNao),
    },
    passo: interpretacao.passo,
    credencialJev: presencaCredencialJev(ambiente),
  };
}
