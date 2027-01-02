import { comporAcessoPessoa } from "./acesso-pessoa.js";
import { randomUUID } from "node:crypto";
import {
  executarPlanoDoLaco, executarTesteVozPiloto, iniciarCiclosDoPedido, interpretarPedidoPiloto,
  registrarDesfechoPiloto, resolverEntradaDaPessoa,
} from "../aplicacao/casos-de-uso/voz/index.js";
import { planejarRetornoTexto } from "../harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../harness/porta-interpretacao-acl.js";
import {
  analisarPedidoControle, conferirPlanoControle, ehAcaoDeControle, listaPendente, resolverListas, revelarNomes,
} from "../harness/valores-controle.js";
import {
  analisarPedidoProcessamento, conferirPlanoProcessamento,
} from "../harness/valores-processamento.js";
import { observarInterprete } from "../harness/observar-interpretacao.js";
import { conferirPlanoNivel } from "../harness/valores-nivel.js";
import { alvosAmbiguos, comApelido } from "../harness/alvo-ambiguo.js";
import { preflightLoteProposto } from "../harness/preflight-lote-proposto.js";
import { criarAdapterJevInterpretacao } from "../integracoes/adapters/jev-interpretacao.js";
import { criarTransporteJev } from "../integracoes/adapters/jev-transporte.js";
import {
  capturarTrechoUsb, indiceDaDescoberta, parametrosCapturaUsbValidos,
} from "../integracoes/adapters/captura-usb-trecho.js";
import { criarSessaoParakeet } from "../integracoes/adapters/parakeet-local.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { lerConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { ENDPOINT, escolherComandoPessoaJev, MODELO } from "./escolha-comando-jev.js";
import { criarCatalogoOperacoesMesa } from "../aplicacao/operacoes/catalogo-operacoes-mesa.js";
import { criarComposicaoFilaHarness } from "../aplicacao/operacoes/fila-harness.js";
import { criarSessaoRetornoSimulado } from "./retorno-simulado.js";
import { executarComissionamentoEnvio, validarComissionamentoEnvio } from "./comissionamento-envio.js";

function prepararExecucaoSimulada({ config, nivelSimulado, autorizarAjuste }) {
  return criarSessaoRetornoSimulado({ config, nivelSimulado, autorizarAjuste })?.executarVozSimulada;
}

const harness = {
  analisarPedidoControle, conferirPlanoControle, ehAcaoDeControle, listaPendente, resolverListas, revelarNomes,
  analisarPedidoProcessamento, conferirPlanoNivel, conferirPlanoProcessamento, alvosAmbiguos, comApelido,
};

/**
 * Laço do harness para o teste de voz, selecionado quando entregue como `laco`. Mantém o desfazer de cada
 * pessoa enquanto existir. `mesa` é a porta em pontos; hoje somente simulada. `limitesNivel` traz o máximo e o passo
 * por saída, da instalação.
 * `passo` (PU-28) e `confiancaMinima` (PU-30) vêm do chamador, sem valor padrão.
 * Com a porta `processamentos`, a pessoa também alcança gate, compressor, de-esser e equalizador de canal.
 * `mesaId` é o identificador da mesa nas concessões; sem ele vale o endereço da configuração.
 * `historico` guarda o último ajuste de cada pessoa; quem carrega cue por outro laço o recebe do chamador.
 */
export function criarLacoVozPiloto({
  banco, mesa, processamentos, registrarUso, limiteBytes, passo, confiancaMinima, mesaId,
  historico = new Map(), limitesNivel,
} = {}) {
  if (!banco || !mesa || typeof registrarUso !== "function"
    || !Number.isSafeInteger(limiteBytes) || limiteBytes < 1) {
    throw new TypeError("laco_de_voz_invalido");
  }
  const registros = criarCatalogoOperacoesMesa();
  const regras = Object.fromEntries(registros.filter(({ regra }) => regra).map(({ id, regra }) => [id, regra]));
  function montarContexto({ operador, controles, consentimentoId, autorizarEnvio }, pedido, transporte) {
    const { prazoMs, sinal, pedidoId } = pedido;
    const { fetchImpl, obterCredencial } = transporte;
    const { operacoesMesa, acl } = comporAcessoPessoa({
      banco, mesa, operador, historico, processamentos: processamentos !== undefined, controles,
      conferirOrigem: pedido.conferirOrigem, conferirEntrada: pedido.conferirEntrada,
    });
    const porta = criarPortaInterpretacaoAcl({
      provedores: { jev: observarInterprete(criarAdapterJevInterpretacao({
        passo, confiancaMinima,
        transportar: criarTransporteJev({
          fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: limiteBytes,
        }),
      }), pedido.medicao) },
      autorizarEnvio,
      revalidarContexto: acl.revalidar,
      async registrarUso(uso) {
        pedido.medicao?.chamada(uso);
        await registrarUso(uso);
      },
      limiteBytes, prazoMs,
    });
    return {
      operacoesMesa, acl, projetar: acl.projetar, pelaEtapa: operacoesMesa.fabricaAcesso.motivoDaRecusa,
      planejar(comValores) {
        const { dados, etapas } = criarEtapasInterpretacao(porta, {
          selecao: { id: "jev", revisao: MODELO }, consentimentoId, pedidoId, contexto: comValores, signal: sinal,
        });
        return planejarRetornoTexto(dados, etapas, undefined, regras);
      },
    };
  }

  return Object.freeze({
    interpretar(pedido, transporte) {
      return interpretarPedidoPiloto({ ...pedido, mesaId }, {
        banco, processamentos, harness, passo,
        montarContexto: (opcoes) => montarContexto(opcoes, pedido, transporte),
      });
    },
    executar({ operacoesMesa, acl, ...comando }, sinal, _pedidoId, confirmar) {
      const fila = criarComposicaoFilaHarness({
        operacoesMesa: { ...operacoesMesa, fabricaAcesso: () => operacoesMesa.fabricaAcesso(comando.contexto.revisoes) },
        processamentos, limitesNivel, confirmar,
        revalidarContexto: () => ({ valido: acl.revalidarEfeito(comando.contexto.revisoes) }),
        continuarNegados: true,
      });
      return executarPlanoDoLaco(
        { ...comando, provedor: "jev", geradoEm: new Date().toISOString(), sinal },
        {
          validar: preflightLoteProposto,
          despachar: (preflight, signal) => fila.executar({ preflight, signal }),
        },
      );
    },
  });
}

export function comissionarVozPiloto({ alvo, ...voz }, deps) {
  return testarVozPiloto(voz, {
    ...deps, gravarHistorico: undefined, laco: undefined,
    comissionamento: {
      alvo,
      validar: () => validarComissionamentoEnvio(alvo, deps),
      executar: (pedido) => executarComissionamentoEnvio(pedido, deps),
    },
  });
}

export async function testarVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, python, pythonCaptura = python, modelo,
  prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal,
}, {
  fetchImpl, obterCredencial, avisarInicio, criarSessao = criarSessaoParakeet, capturarAudio, gravarHistorico,
  prepararExecucao = prepararExecucaoSimulada, comissionamento, laco, entradaVinculada = {},
} = {}) {
  const historico = gravarHistorico && iniciarCiclosDoPedido(randomUUID());
  const pedidoId = historico?.pedidoId;
  const pedidoNoLaco = laco && (pedidoId ?? randomUUID());
  let pessoaVinculada;
  let comandoEscolhido;
  const resultado = await executarTesteVozPiloto({
    arquivo, pessoa, dispositivo, api, taxa, duracao, prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal, pedidoId,
  }, {
    lerConfig: lerConfigPiloto,
    resolverEntrada: (pedido) => resolverEntradaDaPessoa(pedido, entradaVinculada),
    indiceDaDescoberta, comissionamento,
    aoVincularPessoa(id) { pessoaVinculada = id; },
    aoConcluirEtapa(etapa, dados) {
      if (etapa === "interpretacao") comandoEscolhido = dados.comando;
      historico?.anotar(etapa, dados);
    },
    validarPreparacao(captura) {
      return [python, modelo].every((valor) => typeof valor === "string" && valor.trim())
        && parametrosCapturaUsbValidos({ pythonCaptura, ...captura });
    },
    async prepararEscolha() {
      const credencial = await obterCredencial?.();
      if (typeof credencial !== "string" || !credencial.trim()) return null;
      const transporte = { fetchImpl, obterCredencial: () => credencial };
      return laco ? (pedido) => laco.interpretar({ ...pedido, pedidoId: pedidoNoLaco }, transporte)
        : (pedido) => escolherComandoPessoaJev(pedido, transporte);
    },
    prepararExecucao: laco ? () => laco.executar : prepararExecucao,
    criarTranscricao() {
      const sessao = criarSessao({ python, modelo });
      return {
        iniciar: () => sessao.iniciar(),
        encerrar: () => sessao.encerrar(),
        transcrever(pedido) {
          return criarTranscritorLocal({ motor: sessao.motor }).transcrever({ ...pedido, solicitacao: pedidoId ?? randomUUID() });
        },
      };
    },
    capturar: (captura, sinalCaptura) => capturarTrechoUsb({ pythonCaptura, ...captura }, {
      capturarAudio, avisarInicio, sinal: sinalCaptura,
    }),
  }).catch((erro) => {
    if (!historico) throw erro;
    return { estado: "falha_execucao" };
  });
  if (!historico) return resultado;
  const persistido = await registrarDesfechoPiloto({
    data: historico.data, ciclos: historico.ciclos, origem: "simulacao",
    pessoa: pessoaVinculada, comando: comandoEscolhido, pedidoId, resultado,
  }, gravarHistorico);
  return { ...persistido, pedido_id: pedidoId };
}
