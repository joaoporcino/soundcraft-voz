import { bibliotecaControleCompativel, paresConfiguradosPiloto } from "../integracoes/configuracao-piloto.js";
import { criarControleRetornoSoundcraft } from "../integracoes/adapters/soundcraft-ui-controle-retorno.js";
import { avaliarCapacidadeMesa } from "../integracoes/avaliar-capacidade-mesa.js";
import { resolverCapacidadeMesa } from "../integracoes/capacidade-mesa.js";
import { criarConferenciaNivelSimulado, criarSessaoControleRetorno } from "../aplicacao/casos-de-uso/mesa/index.js";

function comporSessao(dependencias) {
  const { config, prazoMs } = dependencias;
  return criarSessaoControleRetorno(dependencias, {
    bibliotecaCompativel: bibliotecaControleCompativel,
    criarMesa: ({ nivelEnvioSuportado }) => criarControleRetornoSoundcraft({
      endereco: config.mesa.endereco, pares: paresConfiguradosPiloto(config).flatMap((pessoa) => pessoa.pares),
      prazoMs, nivelEnvioSuportado,
    }),
  });
}

export function criarSessaoRetornoSoundcraft({ config, prazoMs, autorizarAjuste }) {
  return comporSessao({ config, prazoMs, autorizarAjuste });
}

export function criarSessaoRetornoSupervisionada({ config, prazoMs, criarAcessoRestauracao }) {
  return comporSessao({ config, prazoMs, criarAcessoRestauracao, supervisionada: true });
}

export function criarSessaoRetornoSoundcraftSimulada({ config, prazoMs, autorizarAjuste, criarAcessoRestauracao, consultarCapacidades, verificarEvidencias }) {
  const nivelEnvioSuportado = criarConferenciaNivelSimulado({ config, adapter: "soundcraft-ui-fork" }, {
    consultarCapacidades,
    resolverCapacidade: resolverCapacidadeMesa,
    avaliarCapacidade: (consulta) => avaliarCapacidadeMesa(consulta, { verificarEvidencias }),
  });
  if (!nivelEnvioSuportado) return null;
  return comporSessao({ config, prazoMs, autorizarAjuste, criarAcessoRestauracao, nivelEnvioSuportado, vozSimulada: true });
}
