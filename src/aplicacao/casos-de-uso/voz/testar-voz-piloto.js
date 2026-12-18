const recusado = (motivo) => ({ estado: "recusado", motivo });

export async function executarTesteVozPiloto({
  arquivo, pessoa, dispositivo, api, taxa, duracao, prazoMs, nivelSimulado, autorizarLocal, autorizarJev, sinal, pedidoId,
}, { lerConfig, validarPreparacao, prepararEscolha, criarRetorno, criarTranscricao, capturar, aoVincularPessoa, aoConcluirEtapa }) {
  if (autorizarLocal !== true) return recusado("consentimento_local_obrigatorio");
  if (autorizarJev !== true) return recusado("provedor_nao_autorizado");
  if (sinal?.aborted) return { estado: "cancelado" };

  const { config, ...falhaConfig } = await lerConfig(arquivo);
  if (!config) return falhaConfig;
  const vinculo = config.pessoas.find(({ id }) => id === pessoa);
  if (!vinculo || vinculo.canal_microfone === undefined || vinculo.canal_usb === undefined) {
    return recusado("vinculo_microfone_usb_ausente");
  }
  aoVincularPessoa?.(vinculo.id);
  const { canal_microfone, canal_usb, aux_retorno } = vinculo;
  const captura = { dispositivo, api, canal: canal_usb, taxa, duracao };
  if (!validarPreparacao(captura)) return recusado("configuracao_captura_ou_modelo_invalida");
  if (duracao > config.travas.duracao_maxima_fala_ms) return recusado("duracao_acima_do_limite");
  const escolherComando = await prepararEscolha();
  if (!escolherComando) return recusado("credencial_jev_ausente");

  const retorno = criarRetorno({
    config, nivelSimulado, autorizarAjuste: (alvo) => alvo.pessoa === pessoa && alvo.aux === aux_retorno,
  });
  if (!retorno) return { estado: "configuracao_invalida" };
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
    const trecho = await capturar(captura, sinal);
    if (trecho.estado !== "capturado") return trecho;
    const { estado, texto, motivo } = await transcricao.transcrever({
      audio: trecho.audio, consentimento: autorizarLocal, signal: sinal,
    });
    aoConcluirEtapa?.("transcricao", { estado, motivo });
    const origem = { canal_microfone, canal_usb, aux_retorno };
    if (estado !== "transcrito") return { estado, ...(motivo && { motivo }), origem };
    const { comando, estado: estadoEscolha } = await escolherComando({ config, pessoa, texto, autorizarJev, prazoMs, sinal });
    aoConcluirEtapa?.("interpretacao", { estado: estadoEscolha, comando });
    if (!comando) return { estado: estadoEscolha, origem };

    const resultado = await retorno.executarVozSimulada(comando, sinal, pedidoId);
    aoConcluirEtapa?.("execucao", resultado);
    return { ...resultado, origem };
  } finally {
    sinal?.removeEventListener("abort", encerrarAoCancelar);
    await encerrar();
  }
}
