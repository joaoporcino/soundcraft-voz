function dependenciasValidas({ conn, composicao, prazoObservacaoMs, prazoDesconexaoMs }) {
  return conn && typeof conn.connect === "function" && typeof conn.disconnect === "function"
    && conn.status$ && typeof conn.status$.subscribe === "function"
    && composicao && typeof composicao.iniciar === "function" && typeof composicao.parar === "function"
    && ["consultarMute", "consultarFader"]
      .every((metodo) => typeof composicao[metodo] === "function")
    && Number.isSafeInteger(prazoObservacaoMs) && prazoObservacaoMs >= 0 && prazoObservacaoMs <= 2_147_483_647
    && Number.isSafeInteger(prazoDesconexaoMs) && prazoDesconexaoMs >= 0 && prazoDesconexaoMs <= 2_147_483_647;
}

function esperarEventoOuPrazo(evento, ms) {
  let timer;
  return Promise.race([
    evento.then(() => "evento"),
    new Promise((resolve) => { timer = setTimeout(() => resolve("prazo"), ms); }),
  ]).finally(() => clearTimeout(timer));
}

function consultarCopiado(composicao, metodo) {
  if (typeof composicao[metodo] !== "function") {
    return { situacao: "desconhecido", motivo: "aux_nao_configurado" };
  }
  try { return structuredClone(composicao[metodo]()); }
  catch { return { situacao: "desconhecido", motivo: "falha_leitura" }; }
}

function invalidarConsulta(observacoes) {
  for (const observacao of Object.values(observacoes)) {
    if (observacao?.situacao === "observado") {
      observacao.situacao = "desatualizado";
      delete observacao.valor;
      delete observacao.unidade;
      delete observacao.geracao;
      delete observacao.recebidoEm;
    }
  }
}

/** Executa uma única consulta observacional; nunca cria transporte nem emite controles. */
export async function consultarMesaLimitada({ conn, composicao, prazoObservacaoMs, prazoDesconexaoMs }) {
  if (!dependenciasValidas({ conn, composicao, prazoObservacaoMs, prazoDesconexaoMs })) {
    throw new TypeError("dependencias_invalidas");
  }

  let ultimoStatus = null;
  let erroStatus = null;
  let statusSequencia = 0;
  let assinatura;
  let connectResolvida = false;
  let connectErro = null;
  let resolverMudanca;
  let mudancaStatus = new Promise((resolve) => { resolverMudanca = resolve; });
  const notificar = () => { resolverMudanca(); mudancaStatus = new Promise((resolve) => { resolverMudanca = resolve; }); };
  const resultadoBase = { observacoes: null, conexao: null, encerramento: "incerto", motivo: null };

  function aoStatus(evento) {
    ultimoStatus = evento?.type ?? "STATUS_INVALIDO";
    statusSequencia += 1;
    notificar();
  }

  try {
    try {
      assinatura = conn.status$.subscribe({
        next: aoStatus,
        error(erro) { erroStatus = erro ?? new Error("status_stream_erro"); notificar(); },
        complete() { erroStatus = new Error("status_stream_encerrado"); notificar(); },
      });
    } catch (erro) {
      erroStatus = erro;
    }
    if (erroStatus || !assinatura || typeof assinatura.unsubscribe !== "function") {
      resultadoBase.motivo = "status_indisponivel";
      return resultadoBase;
    }
    let leituraIniciada = false;
    try { leituraIniciada = composicao.iniciar() === true; }
    catch { leituraIniciada = false; }
    if (!leituraIniciada) {
      resultadoBase.motivo = "leitura_nao_iniciada";
      return resultadoBase;
    }

    // Chamada única, depois que status e projeções já estão assinados.
    let promessaConnect;
    try { promessaConnect = Promise.resolve(conn.connect()); }
    catch (erro) { promessaConnect = Promise.reject(erro); }
    promessaConnect.then(() => { connectResolvida = true; notificar(); }, (erro) => {
      connectErro = erro ?? new Error("connect_rejeitado"); notificar();
    });

    const inicio = Date.now();
    while (Date.now() - inicio < prazoObservacaoMs) {
      if (erroStatus || connectErro) break;
      const restante = prazoObservacaoMs - (Date.now() - inicio);
      await esperarEventoOuPrazo(mudancaStatus, restante);
      // A janela é de observação, mesmo se connect() resolver sem emitir OPEN.
    }

    const sequenciaAntesDaLeitura = statusSequencia;
    const statusAntesDaLeitura = ultimoStatus;
    resultadoBase.observacoes = {
      mute: consultarCopiado(composicao, "consultarMute"),
      fader: consultarCopiado(composicao, "consultarFader"),
      muteEnvio: consultarCopiado(composicao, "consultarMuteEnvio"),
      nivelEnvio: consultarCopiado(composicao, "consultarNivelEnvio"),
    };
    if (statusAntesDaLeitura !== "OPEN" || statusSequencia !== sequenciaAntesDaLeitura
      || ultimoStatus !== statusAntesDaLeitura || erroStatus) {
      invalidarConsulta(resultadoBase.observacoes);
    }
    resultadoBase.conexao = ultimoStatus;

    if (erroStatus) resultadoBase.motivo = "status_stream_encerrado";
    else if (connectErro) resultadoBase.motivo = "connect_rejeitado";
    else if (ultimoStatus !== "OPEN") {
      resultadoBase.motivo = connectResolvida && ultimoStatus === null
        ? "connect_resolvida_sem_status"
        : statusSequencia > 0 && ultimoStatus !== "OPENING" ? "status_alterado" : "prazo_sem_open";
    } else {
      const sequenciaOpen = statusSequencia;
      let desconexao;
      try { desconexao = Promise.resolve(conn.disconnect()); }
      catch (erro) { desconexao = Promise.reject(erro ?? new Error("disconnect_rejeitado")); }
      let desconexaoErro = null;
      desconexao.catch((erro) => { desconexaoErro = erro ?? new Error("disconnect_rejeitado"); notificar(); });
      const inicioDesconexao = Date.now();
      while ((ultimoStatus === "OPEN" || ultimoStatus === "CLOSING") && !erroStatus && !desconexaoErro
        && Date.now() - inicioDesconexao < prazoDesconexaoMs) {
        const restante = prazoDesconexaoMs - (Date.now() - inicioDesconexao);
        await esperarEventoOuPrazo(mudancaStatus, restante);
      }
      if (erroStatus) resultadoBase.motivo = "status_stream_encerrado";
      else if (desconexaoErro) resultadoBase.motivo = "disconnect_rejeitado";
      else if (statusSequencia !== sequenciaOpen && ultimoStatus === "CLOSE") {
        resultadoBase.encerramento = "confirmado";
        resultadoBase.motivo = connectResolvida ? null : "connect_pendente";
        if (!connectResolvida) resultadoBase.encerramento = "incerto";
      } else resultadoBase.motivo = ultimoStatus !== "OPEN" ? "status_alterado" : "prazo_desconexao";
    }
    return resultadoBase;
  } finally {
    try { composicao.parar(); } finally { assinatura?.unsubscribe(); }
  }
}
