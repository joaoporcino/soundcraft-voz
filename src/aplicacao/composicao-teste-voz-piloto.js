import { randomUUID } from "node:crypto";
import { capturarTrechoUsb, parametrosCapturaUsbValidos } from "../integracoes/adapters/captura-usb-trecho.js";
import { criarSessaoParakeet } from "../integracoes/adapters/parakeet-local.js";
import { criarTranscritorLocal } from "../integracoes/transcricao-porta.js";
import { lerConfigPiloto } from "../integracoes/configuracao-piloto.js";
import { escolherComandoPessoaJev } from "./composicao-escolha-comando-jev.js";
import { criarSessaoRetornoSimulado } from "./composicao-retorno-simulado.js";

const recusado = (motivo) => ({ estado: "recusado", motivo });

export async function testarVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, python, pythonCaptura = python, modelo,
  prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal,
}, { fetchImpl, obterCredencial, avisarInicio, criarSessao = criarSessaoParakeet, capturarAudio } = {}) {
  if (autorizarLocal !== true) return recusado("consentimento_local_obrigatorio");
  if (autorizarJev !== true) return recusado("provedor_nao_autorizado");
  if (sinal?.aborted) return { estado: "cancelado" };

  const { config, ...falhaConfig } = await lerConfigPiloto(arquivo);
  if (!config) return falhaConfig;
  const vinculo = config.pessoas.find(({ id }) => id === pessoa);
  if (!vinculo || vinculo.canal_microfone === undefined || vinculo.canal_usb === undefined) {
    return recusado("vinculo_microfone_usb_ausente");
  }
  const { canal_microfone, canal_usb, aux_retorno } = vinculo;
  const captura = { pythonCaptura, dispositivo, api, canal: canal_usb, taxa, duracao };
  if (![python, modelo].every((valor) => typeof valor === "string" && valor.trim())
    || !parametrosCapturaUsbValidos(captura)) return recusado("configuracao_captura_ou_modelo_invalida");
  if (duracao > config.travas.duracao_maxima_fala_ms) return recusado("duracao_acima_do_limite");
  const credencial = await obterCredencial?.();
  if (typeof credencial !== "string" || !credencial.trim()) return recusado("credencial_jev_ausente");

  const retorno = criarSessaoRetornoSimulado({
    config, nivelSimulado, autorizarAjuste: (alvo) => alvo.pessoa === pessoa && alvo.aux === aux_retorno,
  });
  if (!retorno) return { estado: "configuracao_invalida" };
  if (sinal?.aborted) return { estado: "cancelado" };
  const parakeet = criarSessao({ python, modelo });
  let encerramento;
  const encerrar = () => encerramento ??= parakeet.encerrar();
  const encerrarAoCancelar = () => { void encerrar().catch(() => {}); };
  sinal?.addEventListener("abort", encerrarAoCancelar, { once: true });
  try {
    const carga = await parakeet.iniciar();
    if (sinal?.aborted) return { estado: "cancelado" };
    if (carga.estado !== "pronto") return carga;
    const trecho = await capturarTrechoUsb(captura, { capturarAudio, avisarInicio, sinal });
    if (trecho.estado !== "capturado") return trecho;
    const { estado, texto, motivo } = await criarTranscritorLocal({ motor: parakeet.motor }).transcrever({
      audio: trecho.audio, solicitacao: randomUUID(), consentimento: autorizarLocal, signal: sinal,
    });
    const origem = { canal_microfone, canal_usb, aux_retorno };
    if (estado !== "transcrito") return { estado, ...(motivo && { motivo }), origem };
    const { comando, estado: estadoEscolha } = await escolherComandoPessoaJev({
      config, pessoa, texto, autorizarJev, prazoMs, sinal,
    }, { fetchImpl, obterCredencial: () => credencial });
    if (!comando) return { estado: estadoEscolha, origem };

    const resultado = await retorno.executarVozSimulada(comando, sinal);
    return { ...resultado, origem };
  } finally {
    sinal?.removeEventListener("abort", encerrarAoCancelar);
    await encerrar();
  }
}
