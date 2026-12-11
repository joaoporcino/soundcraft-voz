import { randomUUID } from "node:crypto";
import { validarConfigPiloto } from "../dominio/instalacao/configuracao-piloto.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { criarFaderSimulado } from "../integracoes/fader-simulada.js";
import { resolverEscopoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-escopo-envio.js";
import {
  ajustarRetornoSimulado as ajustar, alvoEnvio, envioInicial, GERACAO,
} from "./casos-de-uso/mesa/ajustar-retorno-simulado.js";
import { criarSessaoRetorno, nivelPilotoValido } from "./casos-de-uso/mesa/sessao-retorno.js";
import { registrarDesfechoPiloto } from "./casos-de-uso/voz/registrar-desfecho-piloto.js";
import { registrarPedidoSimulado } from "./casos-de-uso/voz/registrar-pedido-simulado.js";
import { escolherComandoPessoaJev } from "./composicao-escolha-comando-jev.js";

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

export function criarSessaoRetornoSimulado({ config, nivelSimulado, agora = () => performance.now(), autorizarAjuste, criarAcessoRestauracao } = {}) {
  if (!validarConfigPiloto(config) || !nivelPilotoValido(nivelSimulado)) return null;
  const configuracao = structuredClone(config);
  const mesa = criarFaderSimulado(configuracao.pessoas.flatMap(({ aux_retorno }) =>
    configuracao.fontes.map(({ canal }) => envioInicial(canal, aux_retorno, nivelSimulado))));
  return criarSessaoRetorno({ config: configuracao, agora, autorizarAjuste, criarAcessoRestauracao, mesa: {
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

export function criarPilotoVozSimulado({ config, nivelSimulado, autorizarAjuste, fetchImpl, registrar, motorTranscricao, gravarHistorico, criarAcessoRestauracao }) {
  if (typeof fetchImpl !== "function" || typeof autorizarAjuste !== "function" || (typeof registrar !== "function" && typeof gravarHistorico !== "function")) {
    throw new TypeError("simulacao_exige_provedor_autorizador_e_registro");
  }
  const configuracao = structuredClone(config);
  const sessao = criarSessaoRetornoSimulado({ config: configuracao, nivelSimulado, autorizarAjuste, criarAcessoRestauracao });
  if (!sessao) return null;
  const transcritor = motorTranscricao === undefined ? null : criarTranscritorLocal({ motor: motorTranscricao });

  async function executarFrase({ pessoa, texto, autorizarJev, prazoMs, sinal }, anotar, pedidoId) {
    const escolha = await escolherComandoPessoaJev({
      config: configuracao, pessoa, texto, autorizarJev, prazoMs, sinal,
    }, { fetchImpl, obterCredencial: async () => "simulacao" });
    anotar("interpretacao", escolha);
    const comando = escolha.comando;
    if (!comando) return { resultado: escolha };
    const resultado = await sessao.executarVozSimulada(comando, sinal, pedidoId);
    anotar("execucao", resultado);
    return { comando, resultado };
  }

  async function executarComRegistro(pessoa, executar) {
    const data = new Date().toISOString();
    const inicio = performance.now();
    const ciclos = [{ etapa: "entrada", instante: data, resultado: "recebido" }];
    let ultimo = inicio;
    const anotar = (etapa, { estado, motivo }) => {
      const agora = performance.now();
      ciclos.push({ etapa, instante: new Date().toISOString(), resultado: estado, motivo, duracao_ms: agora - ultimo });
      ultimo = agora;
    };
    const pedidoId = randomUUID();
    const { comando, resultado } = await executar(anotar, pedidoId);
    const pessoaRegistrada = configuracao.pessoas.some(({ id }) => id === pessoa) ? pessoa : undefined;
    const persistido = await registrarDesfechoPiloto({
      data, comando, resultado, ciclos, pedidoId, origem: "simulacao", pessoa: pessoaRegistrada,
    }, gravarHistorico);
    if (!registrar) return persistido;
    return registrarPedidoSimulado({
      data, duracaoMs: performance.now() - inicio, comando, resultado: persistido, pessoa: pessoaRegistrada,
    }, registrar);
  }

  return Object.freeze({
    processarFrase: (pedido) => executarComRegistro(pedido.pessoa, (anotar, pedidoId) => executarFrase(pedido, anotar, pedidoId)),
    processarAudio({ audio, solicitacao, consentimento, ...pedido }) {
      return executarComRegistro(pedido.pessoa, async (anotar, pedidoId) => {
        if (!transcritor) {
          const resultado = { estado: "motor_indisponivel" };
          anotar("transcricao", resultado);
          return { resultado };
        }
        const resposta = await transcritor.transcrever({ audio, solicitacao, consentimento, signal: pedido.sinal });
        const { estado, motivo, texto } = resposta;
        anotar("transcricao", resposta);
        if (estado !== "transcrito") return { resultado: motivo ? { estado, motivo } : { estado } };
        return executarFrase({ ...pedido, texto }, anotar, pedidoId);
      });
    },
    restaurar(pessoa, sinal) {
      return executarComRegistro(undefined, async (anotar, pedidoId) => {
        const comando = { acao: "restaurar", pessoa };
        const resultado = await sessao.executar(comando, sinal, pedidoId);
        anotar("execucao", resultado);
        return { comando, resultado };
      });
    },
    consultar: (pedido, sinal) => sessao.executar({ ...pedido, acao: "consultar" }, sinal),
  });
}
