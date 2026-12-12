import { randomUUID } from "node:crypto";
import { validarConfigPiloto } from "../dominio/instalacao/configuracao-piloto.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { criarSessaoParakeet as criarSessaoParakeetLocal } from "../integracoes/adapters/parakeet-local.js";
import { criarFaderSimulado } from "../integracoes/fader-simulada.js";
import { resolverEscopoEnvioSoundcraft } from "../integracoes/adapters/soundcraft-ui-escopo-envio.js";
import {
  ajustarRetornoSimulado as ajustar, alvoEnvio, envioInicial, GERACAO,
} from "./casos-de-uso/mesa/ajustar-retorno-simulado.js";
import { criarSessaoRetorno, nivelPilotoValido } from "./casos-de-uso/mesa/sessao-retorno.js";
import { registrarDesfechoPiloto } from "./casos-de-uso/voz/registrar-desfecho-piloto.js";
import { registrarPedidoSimulado } from "./casos-de-uso/voz/registrar-pedido-simulado.js";
import { escolherComandoPessoaJev } from "./composicao-escolha-comando-jev.js";
import { criarSessaoRetornoSoundcraftSimulada } from "./composicao-controle-retorno.js";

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

function comporPilotoVoz({ config, autorizarAjuste, fetchImpl, registrar, motorTranscricao, gravarHistorico, criarAcessoRestauracao, nivelSimulado }, {
  sessao: sessaoInjetada, jevLocal = false, fonteCaptura,
} = {}) {
  if (typeof fetchImpl !== "function" || typeof autorizarAjuste !== "function" || (typeof registrar !== "function" && typeof gravarHistorico !== "function")) {
    throw new TypeError("simulacao_exige_provedor_autorizador_e_registro");
  }
  const configuracao = structuredClone(config);
  const sessao = sessaoInjetada ?? criarSessaoRetornoSimulado({ config: configuracao, nivelSimulado, autorizarAjuste, criarAcessoRestauracao });
  if (!sessao) return null;
  const transcritor = motorTranscricao === undefined ? null : criarTranscritorLocal({ motor: motorTranscricao });

  async function executarFrase({ pessoa, texto, autorizarJev, prazoMs, sinal }, anotar, pedidoId) {
    const escolha = await escolherComandoPessoaJev({
      config: configuracao, pessoa, texto, autorizarJev, prazoMs, sinal,
    }, { fetchImpl, obterCredencial: async () => "simulacao", local: jevLocal });
    anotar("interpretacao", escolha);
    const comando = escolha.comando;
    if (!comando) return { resultado: escolha };
    const resultado = await sessao.executarVozSimulada(comando, sinal, pedidoId);
    anotar("execucao", resultado);
    return { comando, resultado };
  }

  async function executarComRegistro(pessoa, executar, evento) {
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
      data, comando, resultado, ciclos, pedidoId, origem: "simulacao", pessoa: pessoaRegistrada, evento,
    }, gravarHistorico);
    if (!registrar) return persistido;
    return registrarPedidoSimulado({
      data, duracaoMs: performance.now() - inicio, comando, resultado: persistido, pessoa: pessoaRegistrada,
    }, registrar);
  }

  function processarAudio({ audio, solicitacao, consentimento, ...pedido }, evento) {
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
    }, evento);
  }

  return Object.freeze({
    processarFrase: (pedido) => executarComRegistro(pedido.pessoa, (anotar, pedidoId) => executarFrase(pedido, anotar, pedidoId)),
    processarAudio: (pedido) => processarAudio(pedido),
    ...(fonteCaptura && { processarCaptura({ trecho, consentimento, autorizarJev, prazoMs, sinal } = {}) {
      const origem = fonteCaptura.consumir(trecho);
      if (origem.estado !== "capturado") return executarComRegistro(undefined, async () => ({ resultado: origem }));
      const sinalVigente = sinal ? AbortSignal.any([origem.sinal, sinal]) : origem.sinal;
      return processarAudio({
        pessoa: origem.pessoa, audio: origem.audio, solicitacao: origem.solicitacao,
        consentimento, autorizarJev, prazoMs, sinal: sinalVigente,
      }, origem.evento);
    } }),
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
  let iniciarPromise;
  let encerrarPromise;
  let iniciado = false;
  let encerrado = false;
  const estadoNaoDisponivel = () => ({ estado: encerrado ? "sessao_encerrada" : "sessao_nao_iniciada" });
  return Object.freeze({
    iniciar() {
      if (encerrado) return Promise.resolve({ estado: "falha", motivo: "sessao_encerrada" });
      iniciarPromise ??= (async () => {
        const carga = await transcricao.iniciar();
        if (carga?.estado !== "pronto") return carga;
        if (encerrado) return { estado: "falha", motivo: "sessao_encerrada" };
        if (!sessaoMesa.iniciar()) return { estado: "falha", motivo: "conexao_indisponivel" };
        iniciado = true;
        return carga;
      })();
      return iniciarPromise;
    },
    aguardarObservacao(pedido) {
      return !iniciado || encerrado
        ? Promise.resolve(estadoNaoDisponivel()) : sessaoMesa.aguardarObservacao(pedido);
    },
    processarAudio(pedido) {
      return iniciado && !encerrado ? piloto.processarAudio(pedido) : Promise.resolve(estadoNaoDisponivel());
    },
    processarCaptura(pedido) {
      if (!iniciado || encerrado) return Promise.resolve(estadoNaoDisponivel());
      return piloto.processarCaptura?.(pedido)
        ?? Promise.resolve({ estado: "recusado", motivo: "captura_indisponivel" });
    },
    restaurar(pessoa, sinal) {
      return iniciado && !encerrado ? piloto.restaurar(pessoa, sinal) : Promise.resolve(estadoNaoDisponivel());
    },
    consultar(pedido, sinal) {
      return iniciado && !encerrado ? piloto.consultar(pedido, sinal) : Promise.resolve(estadoNaoDisponivel());
    },
    encerrar() {
      if (encerrarPromise) return encerrarPromise;
      encerrado = true;
      encerrarPromise = (async () => {
        const [resultadoTranscricao, resultadoMesa] = await Promise.allSettled([
          transcricao.encerrar(), sessaoMesa.encerrar(),
        ]);
        return {
          transcricao: resultadoTranscricao.status === "fulfilled" ? resultadoTranscricao.value : "incerto",
          mesa: !iniciado ? "nao_iniciada" : resultadoMesa.status === "fulfilled" ? resultadoMesa.value : "incerto",
        };
      })();
      return encerrarPromise;
    },
  });
}
