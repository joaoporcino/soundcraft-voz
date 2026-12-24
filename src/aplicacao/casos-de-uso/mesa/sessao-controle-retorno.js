/**
 * Sessão de controle do retorno sobre a mesa real ou de loopback: confere a configuração, a biblioteca e o
 * prazo, e define o que a sessão expõe. A mesa chega por porta, criada só depois das conferências.
 * Contrato: docs/especificacoes/aplicacao/casos/mesa/sessao-controle-retorno.md.
 */
import { validarConfigPiloto } from "../../../dominio/instalacao/configuracao-piloto.js";
import { criarSessaoRetorno } from "./sessao-retorno.js";

const PRAZO_MINIMO_MS = 250;
const PRAZO_MAXIMO_MS = 60_000;

export function criarSessaoControleRetorno({
  config, prazoMs, autorizarAjuste, criarAcessoRestauracao, nivelEnvioSuportado, supervisionada = false, vozSimulada = false,
}, { bibliotecaCompativel, criarMesa }) {
  if (!validarConfigPiloto(config) || !bibliotecaCompativel(config)
    || !Number.isSafeInteger(prazoMs) || prazoMs < PRAZO_MINIMO_MS || prazoMs > PRAZO_MAXIMO_MS) return null;
  // Na supervisionada, a fonte de capacidade da mesa identificada ainda depende da PU-01: nada é suportado.
  const mesa = criarMesa({ nivelEnvioSuportado: supervisionada ? () => false : nivelEnvioSuportado });
  const sessao = criarSessaoRetorno({ config, mesa, autorizarAjuste, criarAcessoRestauracao });
  return Object.freeze({
    executar: sessao.executar, ...(vozSimulada ? { executarVozSimulada: sessao.executarVozSimulada } : {}), iniciar: mesa.iniciar,
    aguardarObservacao: mesa.aguardarObservacao, encerrar: mesa.encerrar,
  });
}
