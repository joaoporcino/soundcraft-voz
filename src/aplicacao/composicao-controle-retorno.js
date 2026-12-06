import { validarConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { criarControleRetornoSoundcraft } from "../integracoes/adapters/soundcraft-ui-controle-retorno.js";
import { criarSessaoRetorno } from "./sessao-retorno.js";

export function criarSessaoRetornoSoundcraft({ config, prazoMs }) {
  if (!validarConfigPiloto(config) || config.mesa.biblioteca !== "fork-fixado"
    || !Number.isSafeInteger(prazoMs) || prazoMs < 250 || prazoMs > 60_000) return null;
  const pares = config.pessoas.flatMap(({ aux_retorno }) =>
    config.fontes.map(({ canal }) => ({ canal, aux: aux_retorno })));
  const mesa = criarControleRetornoSoundcraft({ endereco: config.mesa.endereco, pares, prazoMs });
  const sessao = criarSessaoRetorno({ config, mesa });
  return Object.freeze({ executar: sessao.executar, iniciar: mesa.iniciar, encerrar: mesa.encerrar });
}
