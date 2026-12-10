import { validarConfigPiloto } from "../dominio/instalacao/configuracao-piloto.js";
import { criarFaderSimulado } from "../integracoes/fader-simulada.js";
import { resolverEscopoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-escopo-envio.js";
import {
  ajustarRetornoSimulado as ajustar, alvoEnvio, envioInicial, GERACAO,
} from "./casos-de-uso/mesa/ajustar-retorno-simulado.js";
import { criarSessaoRetorno, nivelPilotoValido } from "./casos-de-uso/mesa/sessao-retorno.js";

function escopoUnico(fonte, aux, topologia = {
  canais: [{ indice: fonte, geracao: GERACAO, stereoIndex: -1 }],
  auxs: [{ indice: aux, geracao: GERACAO, stereoIndex: -1, matrix: 0 }],
}) {
  const escopo = resolverEscopoEnvioSoundcraft({
    geracaoAtiva: GERACAO,
    numeroCanal: fonte,
    numeroAux: aux,
    limites: { maxCanal: 24, maxAux: 10 },
    observacoes: topologia,
  });
  const par = escopo?.pares[0];
  return escopo?.pares.length === 1 && par.canal === fonte && par.aux === aux;
}

export async function ajustarRetornoSimulado({ topologia, mesa, ...pedido } = {}) {
  return ajustar(pedido, {
    escopoUnico: (fonte, aux) => escopoUnico(fonte, aux, topologia),
    prepararMesa: (fonte, aux, nivel) => mesa === undefined
      ? criarFaderSimulado([envioInicial(fonte, aux, nivel)]) : mesa,
  });
}

export function criarSessaoRetornoSimulado({ config, nivelSimulado, agora = () => performance.now() } = {}) {
  if (!validarConfigPiloto(config) || !nivelPilotoValido(nivelSimulado)) return null;
  const configuracao = structuredClone(config);
  const mesa = criarFaderSimulado(configuracao.pessoas.flatMap(({ aux_retorno }) =>
    configuracao.fontes.map(({ canal }) => envioInicial(canal, aux_retorno, nivelSimulado))));
  return criarSessaoRetorno({ config: configuracao, agora, mesa: {
    geracaoAtual: () => GERACAO,
    observar({ canal, aux }) {
      const { nivel, revisao } = mesa.consultarParaTeste(alvoEnvio(canal, aux));
      return { estado: "observado", valor: nivel.valor / 100, revisao };
    },
    async aplicar({ destino, valor, observado, sinal }) {
      const { pessoa, canal, aux } = destino;
      const resultado = await ajustarRetornoSimulado({
        config: configuracao, mesa, sinal, nivelSimulado, pessoa, fonte: canal,
        nivel: Math.round(valor * 100), revisaoEsperada: observado.revisao,
      });
      return resultado.estado === "aplicado_simulado"
        ? { estado: resultado.estado, revisao: mesa.consultarParaTeste(alvoEnvio(canal, aux)).revisao }
        : resultado;
    },
  } });
}
