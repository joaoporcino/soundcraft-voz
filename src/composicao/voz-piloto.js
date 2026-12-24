import { randomUUID } from "node:crypto";
import {
  executarPlanoDoLaco, executarTesteVozPiloto, iniciarCiclosDoPedido, interpretarPedidoPiloto,
  registrarDesfechoPiloto, resolverEntradaDaPessoa,
} from "../aplicacao/casos-de-uso/voz/index.js";
import { criarAcessoPeloEventoAtual } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";
import { concessoesIniciais } from "../aplicacao/operacoes/perfis-iniciais.js";
import { planejarRetornoTexto } from "../harness/planejar-retorno-texto.js";
import { criarEtapasInterpretacao, criarPortaInterpretacaoAcl } from "../harness/porta-interpretacao-acl.js";
import {
  analisarPedidoControle, conferirPlanoControle, ehAcaoDeControle, listaPendente, resolverListas, revelarNomes,
} from "../harness/valores-controle.js";
import {
  analisarPedidoProcessamento, conferirPlanoProcessamento, operacoesCitadas,
} from "../harness/valores-processamento.js";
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
import { criarComposicaoContextoAcl } from "../aplicacao/operacoes/contexto-acl.js";
import { criarComposicaoFilaHarness } from "../aplicacao/operacoes/fila-harness.js";
import { criarComposicaoOperacoesMesa } from "../aplicacao/operacoes/acesso-operacoes-mesa.js";
import { criarSessaoRetornoSimulado } from "./retorno-simulado.js";
import { executarComissionamentoEnvio, validarComissionamentoEnvio } from "./comissionamento-envio.js";

function prepararExecucaoSimulada({ config, nivelSimulado, autorizarAjuste }) {
  return criarSessaoRetornoSimulado({ config, nivelSimulado, autorizarAjuste })?.executarVozSimulada;
}

const harness = {
  analisarPedidoControle, conferirPlanoControle, ehAcaoDeControle, listaPendente, resolverListas, revelarNomes,
  analisarPedidoProcessamento, conferirPlanoProcessamento, operacoesCitadas,
};

/**
 * Laço do harness para o teste de voz, selecionado quando entregue como `laco`. Mantém o desfazer de cada
 * pessoa enquanto existir. `mesa` é a porta em pontos; hoje somente simulada, sem travas de passo ou teto.
 * `passo` (PU-28), `confiancaMinima` e os limites (PU-30) vêm do chamador, sem valor padrão.
 * Com a porta `processamentos`, a pessoa também alcança gate, compressor, de-esser e equalizador de canal.
 * `mesaId` é o identificador da mesa nas concessões; sem ele vale o endereço da configuração.
 * `historico` guarda o último ajuste de cada pessoa; quem carrega cue por outro laço o recebe do chamador.
 */
export function criarLacoVozPiloto({
  banco, mesa, processamentos, registrarUso, limiteBytes, maximoAcoes, passo, confiancaMinima, mesaId,
  historico = new Map(),
} = {}) {
  if (!banco || !mesa || typeof registrarUso !== "function"
    || !Number.isSafeInteger(limiteBytes) || limiteBytes < 1
    || !Number.isSafeInteger(maximoAcoes) || maximoAcoes < 1) {
    throw new TypeError("laco_de_voz_invalido");
  }
  const registros = criarCatalogoOperacoesMesa();
  const regras = Object.fromEntries(registros.filter(({ regra }) => regra).map(({ id, regra }) => [id, regra]));
  const exigemEvento = new Set(registros.filter(({ exposicao }) => exposicao.harness?.exigeEvento).map(({ id }) => id));
  const eventoAtual = () => idEventoAtual(banco);

  function montarContexto({ operador, controles, consentimentoId, concessoesPadrao, autorizarEnvio, papeisNoEvento }, pedido, transporte) {
    const { prazoMs, sinal, pedidoId } = pedido;
    const { fetchImpl, obterCredencial } = transporte;
    const doEvento = criarComposicaoOperacoesMesa({ banco, mesa, operador });
    const operacoesMesa = Object.freeze({
      ...doEvento, historico,
      fabricaAcesso: criarAcessoPeloEventoAtual({
        eventoAtual,
        acessoDoEvento: doEvento.fabricaAcesso,
        papeisNoEvento,
        concessoesPadrao,
        etapaAtual: (evento) => banco.etapas.atual(evento),
        nomeDoPerfil: (id) => banco.pessoas.consultarPapel(id)?.nome ?? id,
        exigeEventoDefinido: (operacao) => exigemEvento.has(operacao),
      }),
    });
    const acl = criarComposicaoContextoAcl({
      banco, operacoesMesa, eventoPadrao: true, processamentos: processamentos !== undefined, controles,
    });
    const porta = criarPortaInterpretacaoAcl({
      provedores: { jev: criarAdapterJevInterpretacao({
        passo, confiancaMinima,
        transportar: criarTransporteJev({
          fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: limiteBytes,
        }),
      }) },
      autorizarEnvio,
      revalidarContexto: acl.revalidar,
      registrarUso, limiteBytes, prazoMs,
    });
    return {
      operacoesMesa, acl, projetar: acl.projetar, pelaEtapa: operacoesMesa.fabricaAcesso.recusaPelaEtapa,
      planejar(comValores) {
        const { dados, etapas } = criarEtapasInterpretacao(porta, {
          selecao: { id: "jev", revisao: MODELO }, consentimentoId, pedidoId, contexto: comValores, signal: sinal,
        });
        return planejarRetornoTexto(dados, etapas, maximoAcoes, regras);
      },
    };
  }

  return Object.freeze({
    interpretar(pedido, transporte) {
      return interpretarPedidoPiloto({ ...pedido, mesaId }, {
        eventoAtual, exigemEvento, processamentos, harness, concessoesIniciais,
        listarPessoas: () => banco.pessoas.listarPessoas(),
        papeisDaPessoaNoEvento: (evento, ator) => banco.eventos.papeisDaPessoaNoEvento(evento, ator),
        montarContexto: (opcoes) => montarContexto(opcoes, pedido, transporte),
      });
    },
    executar({ operacoesMesa, acl, ...comando }, sinal) {
      const fila = criarComposicaoFilaHarness({
        operacoesMesa, processamentos,
        revalidarContexto: () => ({ valido: acl.revalidarEfeito(comando.contexto.revisoes) }),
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
