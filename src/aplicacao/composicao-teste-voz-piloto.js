import { randomUUID } from "node:crypto";
import { executarTesteVozPiloto } from "./casos-de-uso/voz/testar-voz-piloto.js";
import { capturarTrechoUsb, parametrosCapturaUsbValidos } from "../integracoes/adapters/captura-usb-trecho.js";
import { criarSessaoParakeet } from "../integracoes/adapters/parakeet-local.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { lerConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { escolherComandoPessoaJev } from "./composicao-escolha-comando-jev.js";
import { criarSessaoRetornoSimulado } from "./composicao-retorno-simulado.js";

export async function testarVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, python, pythonCaptura = python, modelo,
  prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal,
}, { fetchImpl, obterCredencial, avisarInicio, criarSessao = criarSessaoParakeet, capturarAudio } = {}) {
  return executarTesteVozPiloto({
    arquivo, pessoa, dispositivo, api, taxa, duracao, prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal,
  }, {
    lerConfig: lerConfigPiloto,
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
          return criarTranscritorLocal({ motor: sessao.motor }).transcrever({ ...pedido, solicitacao: randomUUID() });
        },
      };
    },
    capturar: (captura, sinalCaptura) => capturarTrechoUsb({ pythonCaptura, ...captura }, {
      capturarAudio, avisarInicio, sinal: sinalCaptura,
    }),
  });
}
