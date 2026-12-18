import { randomUUID } from "node:crypto";
import { executarTesteVozPiloto } from "./casos-de-uso/voz/testar-voz-piloto.js";
import { iniciarCiclosDoPedido, registrarDesfechoPiloto } from "./casos-de-uso/voz/registrar-desfecho-piloto.js";
import { capturarTrechoUsb, parametrosCapturaUsbValidos } from "../integracoes/adapters/captura-usb-trecho.js";
import { criarSessaoParakeet } from "../integracoes/adapters/parakeet-local.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { lerConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { escolherComandoPessoaJev } from "./composicao-escolha-comando-jev.js";
import { criarSessaoRetornoSimulado } from "./composicao-retorno-simulado.js";

export async function testarVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, python, pythonCaptura = python, modelo,
  prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal,
}, { fetchImpl, obterCredencial, avisarInicio, criarSessao = criarSessaoParakeet, capturarAudio, gravarHistorico } = {}) {
  const historico = gravarHistorico && iniciarCiclosDoPedido(randomUUID());
  const pedidoId = historico?.pedidoId;
  let pessoaVinculada;
  let comandoEscolhido;
  const resultado = await executarTesteVozPiloto({
    arquivo, pessoa, dispositivo, api, taxa, duracao, prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal, pedidoId,
  }, {
    lerConfig: lerConfigPiloto,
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
      return (pedido) => escolherComandoPessoaJev(pedido, { fetchImpl, obterCredencial: () => credencial });
    },
    criarRetorno: criarSessaoRetornoSimulado,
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
