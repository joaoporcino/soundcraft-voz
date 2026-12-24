import { mesmoDispositivo } from "../../../dominio/voz/vinculo-entrada-computador.js";

const recusado = (motivo) => ({ estado: "recusado", motivo });

/** Dispositivo e API informados na invocação; a via e o canal da mesa são os do arquivo do piloto. */
function entradaInformada(config, pessoa, { dispositivo, api }) {
  const vinculo = config.pessoas.find(({ id }) => id === pessoa);
  if (!vinculo || vinculo.canal_microfone === undefined || vinculo.canal_usb === undefined) {
    return { recusa: recusado("vinculo_microfone_usb_ausente") };
  }
  const { canal_microfone, canal_usb, aux_retorno } = vinculo;
  return {
    config, vinculo, captura: { dispositivo, api, canal: canal_usb },
    origem: { canal_microfone, canal_usb, aux_retorno },
  };
}

/**
 * Entrada do vínculo salvo. A configuração devolvida leva para a pessoa a via e o canal da mesa do vínculo,
 * para interpretação, execução e autoria partirem da mesma fonte.
 */
async function entradaVinculada(config, pessoa, resolverEntrada) {
  const declarada = config.pessoas.find(({ id }) => id === pessoa);
  if (!declarada) return { recusa: recusado("pessoa_fora_do_piloto") };
  const resolvida = await resolverEntrada({
    pessoa, declarado: { via: declarada.canal_usb, canalMesa: declarada.canal_microfone },
  });
  if (resolvida.estado !== "disponivel") return { recusa: resolvida };
  const { dispositivo, api, via, canalMesa } = resolvida.vinculo;
  const canalDeclarado = canalMesa === undefined ? {} : { canal_microfone: canalMesa };
  const vinculo = { ...declarada, ...canalDeclarado, canal_usb: via };
  return {
    config: { ...config, pessoas: config.pessoas.map((item) => (item === declarada ? vinculo : item)) },
    vinculo, salvo: resolvida.vinculo, aberta: resolvida.captura,
    captura: { ...resolvida.captura, canal: via },
    origem: { vinculo: "entrada_computador", dispositivo, api, via, ...canalDeclarado, aux_retorno: declarada.aux_retorno },
  };
}

/** A captura precisa ter aberto o índice descoberto, com o nome e a API do vínculo. */
const abriuAEsperada = (origem, { salvo, aberta }) => String(origem.indice) === aberta.dispositivo
  && mesmoDispositivo(salvo, { dispositivo: origem.nome, api: origem.api });

export async function executarTesteVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal, pedidoId,
}, {
  lerConfig, validarPreparacao, prepararEscolha, prepararExecucao, criarTranscricao, capturar, resolverEntrada,
  aoVincularPessoa, aoConcluirEtapa,
}) {
  if (autorizarLocal !== true) return recusado("consentimento_local_obrigatorio");
  if (autorizarJev !== true) return recusado("provedor_nao_autorizado");
  if (sinal?.aborted) return { estado: "cancelado" };

  const informado = dispositivo !== undefined && api !== undefined;
  if (!informado && (dispositivo !== undefined || api !== undefined)) return recusado("informe_dispositivo_e_api_ou_nenhum");

  const { config: lida, ...falhaConfig } = await lerConfig(arquivo);
  if (!lida) return falhaConfig;
  let entrada = informado ? entradaInformada(lida, pessoa, { dispositivo, api })
    : await entradaVinculada(lida, pessoa, resolverEntrada);
  if (entrada.recusa) return entrada.recusa;
  const { config, vinculo } = entrada;
  aoVincularPessoa?.(vinculo.id);
  let captura = { ...entrada.captura, taxa, duracao };
  if (!validarPreparacao(captura)) return recusado("configuracao_captura_ou_modelo_invalida");
  if (duracao > config.travas.duracao_maxima_fala_ms) return recusado("duracao_acima_do_limite");
  const escolherComando = await prepararEscolha();
  if (!escolherComando) return recusado("credencial_jev_ausente");

  const executar = prepararExecucao({ config, nivelSimulado, vinculo });
  if (!executar) return { estado: "configuracao_invalida" };
  if (sinal?.aborted) return { estado: "cancelado" };
  const transcricao = criarTranscricao();
  let encerramento;
  const encerrar = () => encerramento ??= transcricao.encerrar();
  const encerrarAoCancelar = () => { void encerrar().catch(() => {}); };
  sinal?.addEventListener("abort", encerrarAoCancelar, { once: true });
  try {
    const carga = await transcricao.iniciar();
    if (sinal?.aborted) return { estado: "cancelado" };
    if (carga.estado !== "pronto") return carga;
    if (!informado) {
      // A carga do modelo demora: índice, situação e vínculo são conferidos de novo antes de abrir o áudio.
      const agora = await entradaVinculada(lida, pessoa, resolverEntrada);
      if (agora.recusa) return agora.recusa;
      if (JSON.stringify(agora.salvo) !== JSON.stringify(entrada.salvo)) return recusado("entrada_computador_alterada");
      if (sinal?.aborted) return { estado: "cancelado" };
      entrada = agora;
      captura = { ...entrada.captura, taxa, duracao };
    }
    const trecho = await capturar(captura, sinal);
    if (trecho.estado !== "capturado") return trecho;
    if (!informado && !abriuAEsperada(trecho.origem, entrada)) return recusado("entrada_computador_trocada_na_captura");
    const { estado, texto, motivo } = await transcricao.transcrever({
      audio: trecho.audio, consentimento: autorizarLocal, signal: sinal,
    });
    aoConcluirEtapa?.("transcricao", { estado, motivo });
    const { origem } = entrada;
    if (estado !== "transcrito") return { estado, ...(motivo && { motivo }), origem };
    const { comando, estado: estadoEscolha, motivo: motivoEscolha, explicacao } = await escolherComando({
      config, pessoa, texto, autorizarJev, prazoMs, sinal,
    });
    aoConcluirEtapa?.("interpretacao", { estado: estadoEscolha, motivo: motivoEscolha, comando });
    if (!comando) {
      return { estado: estadoEscolha, ...(motivoEscolha && { motivo: motivoEscolha }), ...(explicacao && { explicacao }), origem };
    }

    const resultado = await executar(comando, sinal, pedidoId);
    aoConcluirEtapa?.("execucao", resultado);
    return { ...resultado, origem };
  } finally {
    sinal?.removeEventListener("abort", encerrarAoCancelar);
    await encerrar();
  }
}
