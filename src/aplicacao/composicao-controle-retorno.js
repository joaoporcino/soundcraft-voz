import {
  bibliotecaControleCompativel, paresConfiguradosPiloto, validarConfigPiloto,
} from "../integracoes/configuracao-piloto.js";
import { criarControleRetornoSoundcraft } from "../integracoes/adapters/soundcraft-ui-controle-retorno.js";
import { criarSessaoRetorno } from "./casos-de-uso/mesa/sessao-retorno.js";

export function criarSessaoRetornoSoundcraft({ config, prazoMs, autorizarAjuste }) {
  if (!validarConfigPiloto(config) || !bibliotecaControleCompativel(config)
    || !Number.isSafeInteger(prazoMs) || prazoMs < 250 || prazoMs > 60_000) return null;
  const pares = paresConfiguradosPiloto(config).flatMap((pessoa) => pessoa.pares);
  const mesa = criarControleRetornoSoundcraft({ endereco: config.mesa.endereco, pares, prazoMs });
  const sessao = criarSessaoRetorno({ config, mesa, autorizarAjuste });
  return Object.freeze({
    executar: sessao.executar, iniciar: mesa.iniciar,
    aguardarObservacao: mesa.aguardarObservacao, encerrar: mesa.encerrar,
  });
}
