import {
  bibliotecaControleCompativel, lerConfigPiloto,
} from "../integracoes/configuracao-piloto.js";
import { executarNivelEnvio } from "../aplicacao/operacoes/nivel-envio-retorno.js";
import { criarSessaoRetornoSoundcraft } from "./controle-retorno.js";

const portasDaSessao = () => ({
  configPiloto: { bibliotecaControleCompativel, lerConfigPiloto },
  criarSessaoRetorno: criarSessaoRetornoSoundcraft,
});

/** Executor de `nivel_envio` com a leitura da configuração e a sessão de controle ligadas. */
export function criarExecutorNivelEnvio() {
  const portas = portasDaSessao();
  return (parametros, contexto) => executarNivelEnvio(parametros, contexto, portas);
}

/** Interpretação de retorno por texto; a localização da sessão supervisionada vem do ambiente. */
export function criarInterpretadorRetornoTexto({ ambiente, ...dependencias }) {
  return async (pedido) => {
    const [{ executarRetornoTextoAcl }, { criarEtapasJevRetorno, interpretarJevRetornoTexto }, { criarTransporteJev }] =
      await Promise.all([
        import("../aplicacao/operacoes/retorno-texto-acl.js"),
        import("../integracoes/adapters/jev-retorno-texto.js"),
        import("../integracoes/adapters/jev-transporte.js"),
      ]);
    return executarRetornoTextoAcl({ ...pedido, arquivoSessao: ambiente.SOUNDCRAFT_SESSAO_RETORNO }, {
      ...dependencias, ...portasDaSessao(),
      jev: { criarTransporteJev, criarEtapasJevRetorno, interpretarJevRetornoTexto },
    });
  };
}
