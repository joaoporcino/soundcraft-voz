import { limitesDeVozDoAmbiente } from "./voz-cadastro.js";
import { comporCredencialJev } from "./segredos.js";
import { descreverServicoVoz } from "../dominio/voz/configuracao-servico-voz.js";

export function configuracaoEfetivaServicoVoz({ servico, ambiente, segredos, credencialJev }) {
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
    credencialJev: credencialJev ?? comporCredencialJev({ ambiente, segredos }).consultarCredencialJev().credencialJev,
  };
}

export function consultarServicoEfetivo({ servico, ambiente, segredos }) {
  const credencial = comporCredencialJev({ ambiente, segredos }).consultarCredencialJev();
  const configuracao = configuracaoEfetivaServicoVoz({ servico, ambiente, ...credencial });
  const { python, modelo, confiancaMinima, maximoAcoes, passo, limiaresNoul, credencialJev } = configuracao;
  const efetiva = {
    transcricao: { adapter: servico.transcricao.adapter, python, modelo },
    interpretacao: { adapter: servico.interpretacao.adapter, confiancaMinima, maximoAcoes, passo,
      limiarSim: limiaresNoul.sim, limiarNao: limiaresNoul.nao },
  };
  return { configuracao, descricao: { ...descreverServicoVoz(servico, credencialJev, efetiva), efetiva, ...credencial } };
}
