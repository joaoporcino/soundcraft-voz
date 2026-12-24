import { randomUUID } from "node:crypto";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { criarSessaoParakeet as criarSessaoParakeetLocal } from "../integracoes/adapters/parakeet-local.js";
import { criarFaderSimulado } from "../integracoes/fader-simulada.js";
import { resolverEscopoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-escopo-envio.js";
import { ajustarRetornoSimulado as ajustar, criarSessaoSobreMesaSimulada, envioInicial, GERACAO } from "../aplicacao/casos-de-uso/mesa/index.js";
import { criarRoteiroRetornoSimulado, criarSessaoPilotoVoz } from "../aplicacao/casos-de-uso/voz/index.js";
import { escolherComandoPessoaJev } from "./escolha-comando-jev.js";
import { criarSessaoRetornoSoundcraftSimulada } from "./controle-retorno.js";

function resolverEscopoSimulado(fonte, aux, topologia = {
  canais: [{ indice: fonte, geracao: GERACAO, stereoIndex: -1 }],
  auxs: [{ indice: aux, geracao: GERACAO, stereoIndex: -1, matrix: 0 }],
}) {
  return resolverEscopoEnvioSoundcraft({
    geracaoAtiva: GERACAO,
    numeroCanal: fonte,
    numeroAux: aux,
    limites: { maxCanal: 24, maxAux: 10 },
    observacoes: topologia,
  });
}

export async function ajustarRetornoSimulado({ topologia, mesa, ...pedido } = {}) {
  return ajustar(pedido, {
    resolverEscopo: (fonte, aux) => resolverEscopoSimulado(fonte, aux, topologia),
    prepararMesa: (fonte, aux, nivel) => mesa === undefined
      ? criarFaderSimulado([envioInicial(fonte, aux, nivel)]) : mesa,
  });
}

export function criarSessaoRetornoSimulado(dependencias) {
  return criarSessaoSobreMesaSimulada(dependencias, { prepararMesa: criarFaderSimulado, ajustar: ajustarRetornoSimulado });
}

function comporPilotoVoz({ config, autorizarAjuste, fetchImpl, registrar, motorTranscricao, gravarHistorico, criarAcessoRestauracao, nivelSimulado }, {
  sessao: sessaoInjetada, jevLocal = false, fonteCaptura,
} = {}) {
  return criarRoteiroRetornoSimulado({ config, autorizarAjuste, registrar, gravarHistorico }, {
    criarSessao: (configuracao) => sessaoInjetada
      ?? criarSessaoRetornoSimulado({ config: configuracao, nivelSimulado, autorizarAjuste, criarAcessoRestauracao }),
    criarTranscritor: () => motorTranscricao === undefined ? null : criarTranscritorLocal({ motor: motorTranscricao }),
    interpretar: typeof fetchImpl !== "function" ? undefined : (pedido) => escolherComandoPessoaJev(
      pedido, { fetchImpl, obterCredencial: async () => "simulacao", local: jevLocal }),
    novoPedidoId: randomUUID,
    fonteCaptura,
  });
}

export function criarPilotoVozSimulado({ sessao: _sessao, ...dependencias }) {
  return comporPilotoVoz(dependencias);
}

/** Compõe Parakeet local, controle Soundcraft em loopback e o pipeline Jev/registro já usado pelo piloto. */
export function criarPilotoVozParakeetSimulado({
  config, python, modelo, prazoCargaMs, prazoTranscricaoMs, prazoMesaMs,
  autorizarAjuste, criarAcessoRestauracao, consultarCapacidades,
  verificarEvidencias, fetchImpl, gravarHistorico,
}, { criarSessaoParakeet, fonteCaptura } = {}) {
  const criarSessao = criarSessaoParakeet ?? criarSessaoParakeetLocal;
  const sessaoMesa = criarSessaoRetornoSoundcraftSimulada({
    config, prazoMs: prazoMesaMs, autorizarAjuste, criarAcessoRestauracao,
    consultarCapacidades, verificarEvidencias,
  });
  if (!sessaoMesa) return null;
  const transcricao = criarSessao({ python, modelo, prazoCargaMs, prazoMs: prazoTranscricaoMs });
  if (!transcricao || typeof transcricao.iniciar !== "function"
    || typeof transcricao.motor !== "function" || typeof transcricao.encerrar !== "function") {
    throw new TypeError("sessao_parakeet_invalida");
  }
  const piloto = comporPilotoVoz({
    config, autorizarAjuste, fetchImpl, gravarHistorico, criarAcessoRestauracao,
    motorTranscricao: transcricao.motor,
  }, { sessao: sessaoMesa, jevLocal: true, fonteCaptura });
  if (!piloto) return null;
  return criarSessaoPilotoVoz({ transcricao, mesa: sessaoMesa, roteiro: piloto });
}
