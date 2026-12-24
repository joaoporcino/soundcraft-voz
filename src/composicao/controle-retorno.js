import {
  bibliotecaControleCompativel, paresConfiguradosPiloto, validarConfigPiloto,
} from "../integracoes/configuracao-piloto.js";
import { criarControleRetornoSoundcraft } from "../integracoes/adapters/soundcraft-ui-controle-retorno.js";
import { avaliarCapacidadeMesa } from "../integracoes/avaliar-capacidade-mesa.js";
import { resolverCapacidadeMesa } from "../integracoes/capacidade-mesa.js";
import { criarSessaoRetorno } from "../aplicacao/casos-de-uso/mesa/index.js";

function comporSessao({ config, prazoMs, autorizarAjuste, criarAcessoRestauracao, nivelEnvioSuportado, vozSimulada = false }) {
  if (!validarConfigPiloto(config) || !bibliotecaControleCompativel(config)
    || !Number.isSafeInteger(prazoMs) || prazoMs < 250 || prazoMs > 60_000) return null;
  const pares = paresConfiguradosPiloto(config).flatMap((pessoa) => pessoa.pares);
  const mesa = criarControleRetornoSoundcraft({ endereco: config.mesa.endereco, pares, prazoMs, nivelEnvioSuportado });
  const sessao = criarSessaoRetorno({ config, mesa, autorizarAjuste, criarAcessoRestauracao });
  return Object.freeze({
    executar: sessao.executar, ...(vozSimulada ? { executarVozSimulada: sessao.executarVozSimulada } : {}), iniciar: mesa.iniciar,
    aguardarObservacao: mesa.aguardarObservacao, encerrar: mesa.encerrar,
  });
}

export function criarSessaoRetornoSoundcraft({ config, prazoMs, autorizarAjuste }) {
  return comporSessao({ config, prazoMs, autorizarAjuste });
}

export function criarSessaoRetornoSupervisionada({ config, prazoMs, criarAcessoRestauracao }) {
  // A fonte de capacidade da mesa identificada ainda depende da PU-01.
  return comporSessao({ config, prazoMs, criarAcessoRestauracao, nivelEnvioSuportado: () => false });
}

function aceitaNivelLinear(restricoes, valor) {
  const { unidade, minimo, maximo } = restricoes;
  return Object.keys(restricoes).length === 3 && unidade === "linear"
    && Number.isFinite(minimo) && Number.isFinite(maximo)
    && 0 <= minimo && minimo <= valor && valor <= maximo && maximo <= 1;
}

export function criarSessaoRetornoSoundcraftSimulada({ config, prazoMs, autorizarAjuste, criarAcessoRestauracao, consultarCapacidades, verificarEvidencias }) {
  if (!validarConfigPiloto(config)) return null;
  const endereco = config.mesa.endereco;
  const porta = /^127\.0\.0\.1:([1-9]\d{0,4})$/.exec(endereco)?.[1];
  if (!porta || Number(porta) > 65535) return null;

  function nivelEnvioSuportado({ canal, aux, geracao, valor }) {
    const consulta = resolverCapacidadeMesa({
      capacidades: consultarCapacidades?.({ canal, aux, geracao }) ?? [],
      mesa: { tipo: "modelo.equipamento_mesa", id: endereco, escopo: "simulacao" },
      recurso: `envio:${canal}:${aux}`,
      operacao: { id: "nivel_envio", direcao: "escrita" },
      contextoAvaliacao: { adapter: "soundcraft-ui-fork", geracao },
    });
    const avaliacao = avaliarCapacidadeMesa(consulta, { verificarEvidencias });
    return avaliacao.estado === "candidata" && aceitaNivelLinear(consulta.capacidade.restricoes, valor);
  }

  return comporSessao({ config, prazoMs, autorizarAjuste, criarAcessoRestauracao, nivelEnvioSuportado, vozSimulada: true });
}
