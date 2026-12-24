import { randomUUID } from "node:crypto";
import { executarTesteVozPiloto } from "../aplicacao/casos-de-uso/voz/index.js";
import { iniciarCiclosDoPedido, registrarDesfechoPiloto } from "../aplicacao/casos-de-uso/voz/index.js";
import {
  executarPlanoDoLaco, interpretarPedidoNoLaco, resolverEntradaDaPessoa,
} from "../aplicacao/casos-de-uso/voz/index.js";
import { criarAcessoPeloEventoAtual } from "../aplicacao/casos-de-uso/acesso/index.js";
import { idEventoAtual } from "../aplicacao/casos-de-uso/eventos/index.js";
import { concessoesIniciais } from "../aplicacao/operacoes/perfis-iniciais.js";
import { CONTROLES_MESA } from "../dominio/mesa/controle-mesa.js";
import { alvoRestauracaoPiloto } from "../dominio/mesa/restauracao-retorno.js";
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
import { SAIDA_CANAL } from "../aplicacao/operacoes/executor-operacoes-mesa.js";
import { criarSessaoRetornoSimulado } from "./retorno-simulado.js";
import { executarComissionamentoEnvio, validarComissionamentoEnvio } from "./comissionamento-envio.js";

function prepararExecucaoSimulada({ config, nivelSimulado, vinculo }) {
  const sessao = criarSessaoRetornoSimulado({
    config, nivelSimulado,
    autorizarAjuste: (alvo) => alvo.pessoa === vinculo.id && alvo.aux === vinculo.aux_retorno,
  });
  return sessao?.executarVozSimulada;
}

/** Candidatos locais do piloto: as fontes como canais em uso, os AUX das pessoas e a principal. */
function candidatosDoPiloto({ mesa, pessoas, fontes }, vinculo, mesaId = mesa.endereco) {
  const aux = (numero) => alvoRestauracaoPiloto(mesa.endereco, { aux: numero }).saida;
  return {
    mesa: mesaId,
    proprio: aux(vinculo.aux_retorno),
    destinos: [
      ...[...new Set(pessoas.map(({ aux_retorno }) => aux_retorno))].map((numero) => ({
        id: aux(numero), rotulo: numero === vinculo.aux_retorno ? "meu retorno" : `retorno ${numero}`,
      })),
      { id: SAIDA_CANAL, rotulo: "master" },
    ],
    canais: fontes.map(({ canal, nomes }) => ({
      id: alvoRestauracaoPiloto(mesa.endereco, { canal }).canal, rotulo: nomes.join(" ou "), numero: canal,
    })),
  };
}

/** Envios e canais dos candidatos, na forma que os perfis iniciais recebem. */
function alvosDosPerfis({ mesa, destinos, canais }) {
  return {
    envios: destinos.filter(({ id }) => id !== SAIDA_CANAL)
      .flatMap(({ id: saida }) => canais.map(({ id: canal }) => ({ mesa, canal, saida }))),
    canais: canais.map(({ id: canal }) => ({ mesa, canal })),
  };
}

/**
 * O nome dito de playlist ou faixa é comparado com as listas que a mesa informa agora, só para quem tem a
 * permissão da operação. Sem permissão, leitura ou coincidência única, devolve `null`.
 */
async function comListasDaMesa(analise, { catalogo, processamentos, mesa }) {
  const { controle } = listaPendente(analise);
  if (!catalogo.some(({ id }) => id === CONTROLES_MESA[controle].operacao)) return null;
  const retrato = await processamentos.observarControles({ itens: [{ nome: controle, controle, alvo: { mesa } }] });
  const resolvida = resolverListas(analise, retrato.itens?.[controle]?.campos);
  return resolvida.incerto ? null : resolvida;
}

/** Os processamentos leem só o que não é oração de controle. */
const restoDosControles = (controle, texto) => (controle?.temControle ? controle.restante : texto);

/** Há, entre os controles ditos e os processamentos citados, operação que o evento padrão não aceita por voz. */
const pedeEvento = ({ controle, processamento }, exigemEvento) => [
  ...(controle?.intencoes.map((intencao) => CONTROLES_MESA[intencao.controle].operacao) ?? []),
  ...(processamento ? operacoesCitadas(processamento) : []),
].some((operacao) => exigemEvento.has(operacao));

/** Alvos de mesa da configuração do piloto, para os perfis de um evento criado por voz. */
export const alvosDosPerfisDoPiloto = (config) => alvosDosPerfis(candidatosDoPiloto(config, config.pessoas[0]));

/** Perfil de operador de mesa sobre os candidatos do piloto, somente em memória, para o evento padrão. */
function concessoesDoEventoPadrao(candidatos, contexto) {
  return concessoesIniciais({ contexto, ...alvosDosPerfis(candidatos) });
}

/**
 * Laço do harness para o teste de voz, selecionado quando entregue como `laco`. Mantém o desfazer de cada
 * pessoa enquanto existir. `mesa` é a porta em pontos; hoje somente simulada, sem travas de passo ou teto.
 * `passo` (PU-28), `confiancaMinima` e os limites (PU-30) vêm do chamador, sem valor padrão.
 * Com a porta `processamentos`, a pessoa também alcança gate, compressor, de-esser e equalizador de canal.
 * `mesaId` é o identificador da mesa nas concessões; sem ele vale o endereço da configuração.
 */
export function criarLacoVozPiloto({
  banco, mesa, processamentos, registrarUso, limiteBytes, maximoAcoes, passo, confiancaMinima, mesaId,
} = {}) {
  if (!banco || !mesa || typeof registrarUso !== "function"
    || !Number.isSafeInteger(limiteBytes) || limiteBytes < 1
    || !Number.isSafeInteger(maximoAcoes) || maximoAcoes < 1) {
    throw new TypeError("laco_de_voz_invalido");
  }
  const registros = criarCatalogoOperacoesMesa();
  const regras = Object.fromEntries(registros.filter(({ regra }) => regra).map(({ id, regra }) => [id, regra]));
  const exigemEvento = new Set(registros.filter(({ exposicao }) => exposicao.harness?.exigeEvento).map(({ id }) => id));
  const historico = new Map();

  return Object.freeze({
    async interpretar(
      { config, pessoa, texto, autorizarJev, prazoMs, sinal, pedidoId },
      { fetchImpl, obterCredencial },
    ) {
      // O ator é a pessoa vinculada à via, conferida pelo caso de uso antes da captura.
      const vinculo = config.pessoas.find(({ id }) => id === pessoa);
      const candidatos = candidatosDoPiloto(config, vinculo, mesaId);
      const doEvento = criarComposicaoOperacoesMesa({ banco, mesa, operador: vinculo.id });
      const operacoesMesa = Object.freeze({
        ...doEvento, historico,
        fabricaAcesso: criarAcessoPeloEventoAtual({
          eventoAtual: () => idEventoAtual(banco),
          acessoDoEvento: doEvento.fabricaAcesso,
          papeisNoEvento: (evento, ator) => (banco.pessoas.listarPessoas().some(({ id }) => id === ator)
            ? banco.eventos.papeisDaPessoaNoEvento(evento, ator) : []),
          concessoesPadrao: (contexto) => concessoesDoEventoPadrao(candidatos, contexto),
          etapaAtual: (evento) => banco.etapas.atual(evento),
          exigeEventoDefinido: (operacao) => exigemEvento.has(operacao),
        }),
      });
      // Os controles exigem a porta que os lê; sem ela o laço não os oferece.
      const controles = typeof processamentos?.observarControles === "function";
      const analisarControles = () => analisarPedidoControle(texto,
        { canais: candidatos.canais, proprio: vinculo.aux_retorno });
      // Recusa antes do provedor e de qualquer leitura da mesa.
      const dito = controles ? analisarControles() : undefined;
      const citado = processamentos && analisarPedidoProcessamento(restoDosControles(dito, texto));
      if (pedeEvento({ controle: dito, processamento: citado }, exigemEvento) && idEventoAtual(banco) === undefined) {
        return { estado: "recusado", motivo: "evento_nao_definido" };
      }

      // Só troca o motivo quando foi a etapa que negou o que a concessão permitia.
      const pelaEtapa = () => operacoesMesa.fabricaAcesso.recusaPelaEtapa();
      const acl = criarComposicaoContextoAcl({
        banco, operacoesMesa, eventoPadrao: true, processamentos: processamentos !== undefined, controles,
      });
      const consentimentoId = `autorizar-jev:${pedidoId}`;
      const porta = criarPortaInterpretacaoAcl({
        provedores: { jev: criarAdapterJevInterpretacao({
          passo, confiancaMinima,
          transportar: criarTransporteJev({
            fetchImpl, obterCredencial, endpoint: ENDPOINT, model: MODELO, maxBytes: limiteBytes,
          }),
        }) },
        autorizarEnvio: (envio) => autorizarJev === true && envio.pedidoId === pedidoId,
        revalidarContexto: acl.revalidar,
        registrarUso, limiteBytes, prazoMs,
      });
      const escolha = await interpretarPedidoNoLaco({ texto, sinal }, {
        projetar: (pedido) => acl.projetar({ pedido, ...candidatos }),
        async planejar(contexto) {
          let controle = controles ? analisarControles() : undefined;
          if (controle && listaPendente(controle)) {
            controle = await comListasDaMesa(controle, {
              catalogo: contexto.catalogo, processamentos, mesa: candidatos.mesa,
            });
            if (!controle) return { estado: "duvida" };
          }
          // As orações de controle têm conferência própria; os processamentos leem só o resto do pedido.
          const analise = processamentos && analisarPedidoProcessamento(restoDosControles(controle, texto));
          const ditos = {
            ...(analise?.ditos.length ? { valoresDitos: analise.ditos } : {}),
            ...(controle?.ditos.length ? { controlesDitos: controle.ditos } : {}),
          };
          const comValores = { ...contexto, projecao: { ...contexto.projecao, ...ditos } };
          const { dados, etapas } = criarEtapasInterpretacao(porta, {
            selecao: { id: "jev", revisao: MODELO }, consentimentoId, pedidoId, contexto: comValores, signal: sinal,
          });
          const plano = await planejarRetornoTexto(dados, etapas, maximoAcoes, regras);
          if (!analise || plano.estado !== "proposta") return plano;
          // Canais pelos mesmos IDs opacos do plano, inclusive os que a pessoa não alcança nos processamentos.
          const locais = new Map(candidatos.canais.map((canal) => [canal.id, canal]));
          const canais = Object.entries(contexto.mapa.canais).map(([id, local]) => ({ ...locais.get(local), id }));
          if (controle && !conferirPlanoControle({ analise: controle, acoes: plano.acoes, mapa: contexto.mapa })) {
            return { estado: "duvida" };
          }
          const acoes = plano.acoes.filter((acao) => !ehAcaoDeControle(acao));
          if (!conferirPlanoProcessamento({ analise, acoes, canais })) return { estado: "duvida" };
          return controle ? { ...plano, acoes: revelarNomes(controle, plano.acoes) } : plano;
        },
      });
      if (!escolha.comando) {
        return escolha.motivo === "nada_concedido" ? { ...escolha, ...pelaEtapa() } : escolha;
      }
      return { ...escolha, comando: {
        ...escolha.comando, pedidoId, consentimentoId, via: `usb-${vinculo.canal_usb}`, operacoesMesa, acl, pelaEtapa,
      } };
    },
    async executar({ operacoesMesa, acl, pelaEtapa, ...comando }, sinal) {
      const fila = criarComposicaoFilaHarness({
        operacoesMesa, processamentos,
        revalidarContexto: () => ({ valido: acl.revalidarEfeito(comando.contexto.revisoes) }),
      });
      const resultado = await executarPlanoDoLaco(
        { ...comando, provedor: "jev", geradoEm: new Date().toISOString(), sinal },
        {
          validar: preflightLoteProposto,
          despachar: (preflight, signal) => fila.executar({ preflight, signal }),
        },
      );
      return resultado.estado === "negado" ? { ...resultado, ...pelaEtapa?.() } : resultado;
    },
  });
}

export async function comissionarVozPiloto({ alvo, ...voz }, deps) {
  const validacao = validarComissionamentoEnvio(alvo, deps);
  if (validacao.estado === "recusado") return validacao;
  return testarVozPiloto(voz, {
    ...deps, gravarHistorico: undefined, laco: undefined,
    prepararExecucao({ config, vinculo }) {
      if (vinculo.canal_microfone !== alvo.canal || vinculo.aux_retorno !== alvo.aux
        || config.fontes.length !== 1 || config.fontes[0].canal !== alvo.canal
        || config.travas.passo !== 1 || config.travas.passo_maximo !== 1 || config.travas.teto !== 1) return null;
      return (comando, sinal) => {
        if (sinal?.aborted) return { estado: "cancelado" };
        if (comando.intencao !== "aumentar" || comando.pessoa !== vinculo.id || comando.fonte !== alvo.canal) {
          return { estado: "recusado", motivo: "escolha_fora_do_comissionamento" };
        }
        return executarComissionamentoEnvio({ ...alvo, sinal }, deps);
      };
    },
  });
}

/** Traduz a entrada resolvida para o capturador de trecho, que abre pelo índice da descoberta com ASIO. */
async function resolverEntradaParaCaptura(pedido, portas) {
  const resolvida = await resolverEntradaDaPessoa(pedido, portas);
  if (resolvida.estado !== "disponivel") return resolvida;
  const dispositivo = indiceDaDescoberta(resolvida.entrada.identificador);
  if (dispositivo === undefined) return { estado: "recusado", motivo: "entrada_computador_nao_verificado" };
  return { ...resolvida, captura: { dispositivo, api: resolvida.entrada.api, habilitarAsio: true } };
}

export async function testarVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, python, pythonCaptura = python, modelo,
  prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal,
}, { fetchImpl, obterCredencial, avisarInicio, criarSessao = criarSessaoParakeet, capturarAudio, gravarHistorico, prepararExecucao = prepararExecucaoSimulada, laco, entradaVinculada = {} } = {}) {
  const historico = gravarHistorico && iniciarCiclosDoPedido(randomUUID());
  const pedidoId = historico?.pedidoId;
  const pedidoNoLaco = laco && (pedidoId ?? randomUUID());
  let pessoaVinculada;
  let comandoEscolhido;
  const resultado = await executarTesteVozPiloto({
    arquivo, pessoa, dispositivo, api, taxa, duracao, prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal, pedidoId,
  }, {
    lerConfig: lerConfigPiloto,
    resolverEntrada: (pedido) => resolverEntradaParaCaptura(pedido, entradaVinculada),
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
