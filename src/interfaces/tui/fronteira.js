/**
 * Porta das telas: `listar()` devolve a projeção "tui" do catálogo comum e `despachar()` usa a fachada.
 * O operador e as dependências vêm da composição, separados dos parâmetros coletados na tela.
 * `carregamentoDeTela` marca a consulta feita para montar a tela, que não conta como pedido (calendario.md).
 */
import { linhaConferenciaPatch } from "./conferencia-patch-texto.js";
import { linhaDaEtapa, linhaDaGravacao } from "./gravacao-texto.js";

const textoSeguro = (valor) => String(valor ?? "").replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, " ");

function linhaVoz(evento) {
  if (evento.tipo === "confirmacao_solicitada") {
    const parametros = Object.entries(evento.parametros ?? {}).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ");
    return textoSeguro(`Via ${evento.via ?? "?"}: confirme ${evento.posicao} ${evento.operacao} ${parametros}. Diga confirmo ou cancelo.`);
  }
  if (evento.tipo === "patch_mesa") return textoSeguro(linhaConferenciaPatch(evento));
  if (evento.tipo === "etapa") return textoSeguro(linhaDaEtapa(evento));
  if (evento.tipo === "gravacao_encerrada") return textoSeguro(linhaDaGravacao(evento));
  if (evento.tipo === "pedido_entendido") return textoSeguro(`Pedido de ${evento.pessoa ?? "entrada"}: ${evento.pedido}`);
  if (evento.tipo === "pedido") {
    const acoes = (evento.acoes ?? []).map((a) => `${a.posicao}. ${a.operacao ?? a.operacao_id}: ${a.resultado ?? a.estado}${a.motivo ? ` (${a.motivo})` : ""}`);
    const pendentes = (evento.pendentes ?? []).map((a) => `${a.posicao}. ${a.operacao ?? a.operacao_id}: pendente${a.motivo ? ` (${a.motivo})` : ""}`);
    return textoSeguro([evento.tipo, evento.pessoa, evento.estado, evento.motivo, ...acoes, ...pendentes].filter(Boolean).join(" · "));
  }
  return textoSeguro([evento.tipo ?? evento.estado, evento.pessoa, evento.microfone, evento.motivo].filter(Boolean).join(" · "));
}

export function criarFronteiraTui({ fachada, ator, contexto, observacaoInstalador }) {
  const observadores = new Set();
  let apresentadorConfirmacao;
  let apresentadorPergunta;
  let esperarRender;
  let linhas = [];
  let estadoVoz = "parado";
  let controle;
  let emCurso;
  let acompanhar = true;
  let gravacao;
  const retrato = () => ({ estado: estadoVoz, linhas: [...linhas], ...(gravacao && { gravacao: linhaDaGravacao(gravacao) }) });
  function notificar() {
    for (const observar of observadores) {
      try { observar(retrato()); } catch { /* observador indisponível */ }
    }
  }
  function publicarVoz(evento) {
    if (evento.tipo === "etapa" && !acompanhar) return true;
    if (evento.tipo === "gravacao") {
      // Repetida a cada minuto: atualiza o aviso fixo do painel, sem entrar na lista.
      gravacao = evento;
      notificar();
      return true;
    }
    if (evento.tipo === "gravacao_encerrada") gravacao = undefined;
    let linha;
    try { linha = linhaVoz(evento); } catch { return false; }
    if (linha) linhas = [...linhas.slice(-199), linha];
    if (evento.tipo === "escutando" && estadoVoz !== "parando") estadoVoz = "escutando";
    const confirmacao = evento.tipo === "confirmacao_solicitada";
    if (confirmacao) linhas = [...linhas.slice(-199), "Confirmação indisponível nesta tela; ação recusada."];
    notificar();
    // Atualizar o estado React não comprova que o desafio chegou ao terminal. Recusa até haver a porta de apresentação.
    return !confirmacao;
  }
  async function apresentarConfirmacao(evento, { sinal }) {
    if (!apresentadorConfirmacao || sinal?.aborted) return false;
    try {
      const resposta = await apresentadorConfirmacao(evento, { sinal });
      return resposta?.exibido === true && typeof resposta.vigente === "function" ? resposta : false;
    } catch { return false; }
  }
  /** Só o painel aberto pergunta; sem ele o pedido termina em dúvida. */
  async function perguntarAlvo(evento, { sinal }) {
    if (!apresentadorPergunta || sinal.aborted) return undefined;
    return apresentadorPergunta(evento, { sinal });
  }
  async function pararVoz() {
    if (!emCurso) return;
    estadoVoz = "parando";
    notificar();
    controle.abort();
    await emCurso;
  }
  return Object.freeze({
    definirEsperaRender(esperar) { esperarRender = esperar; },
    aguardarRenderVoz: () => esperarRender?.() ?? Promise.resolve(false),
    apresentarConfirmacaoVoz(apresentar) {
      apresentadorConfirmacao = apresentar;
      return () => { if (apresentadorConfirmacao === apresentar) apresentadorConfirmacao = undefined; };
    },
    apresentarPerguntaVoz(apresentar) {
      apresentadorPergunta = apresentar;
      return () => { if (apresentadorPergunta === apresentar) apresentadorPergunta = undefined; };
    },
    observarVoz(observar) {
      observadores.add(observar);
      observar(retrato());
      return () => observadores.delete(observar);
    },
    iniciarVoz({ cadastro = false, encerramento = "automatico", "limiar-dbfs": limiarDbfs, "limiar-automatico": limiarAutomatico,
      "perfil-audio": perfilAudio, "filtro-detector": filtroDetector, gravar, "gravar-minutos": gravarMinutos } = {}) {
      if (emCurso) return false;
      controle = new AbortController();
      linhas = [];
      estadoVoz = "iniciando";
      notificar();
      const sinalAbortar = controle.signal;
      emCurso = Promise.resolve().then(() => fachada.despachar("tui", {
        ator, operacao: "voz_escutar", parametros: { cadastro, encerramento,
          ...(limiarDbfs !== undefined && { "limiar-dbfs": limiarDbfs }),
          ...(limiarAutomatico !== undefined && { "limiar-automatico": limiarAutomatico }),
          ...(perfilAudio !== undefined && { "perfil-audio": perfilAudio }),
          ...(filtroDetector !== undefined && { "filtro-detector": filtroDetector }),
          ...(gravar !== undefined && { gravar }), ...(gravarMinutos !== undefined && { "gravar-minutos": gravarMinutos }) },
      }, { ...contexto, sinalAbortar, publicar: publicarVoz, apresentarConfirmacao, perguntarAlvo })).then((resposta) => {
        if (resposta.estado !== "executado") publicarVoz({ tipo: "recusado", motivo: resposta.estado });
        estadoVoz = resposta.estado === "executado" && resposta.resultado?.estado === "cancelado" ? "parado" : "encerrado";
      }, () => { publicarVoz({ tipo: "falha", motivo: "falha_execucao" }); estadoVoz = "encerrado"; })
        .finally(() => { emCurso = undefined; controle = undefined; gravacao = undefined; notificar(); });
      return true;
    },
    pararVoz,
    /** Só apresentação: as etapas deixam de entrar na lista do painel. */
    acompanharVoz(ligado) { acompanhar = ligado; },
    iniciarObservacaoInstalador: (conexao) => observacaoInstalador?.iniciar(conexao) ?? { estado: "recusado", motivo: "observacao_indisponivel" },
    revisarPatchInstalador: () => observacaoInstalador?.revisar() ?? { estado: "recusado", motivo: "observacao_indisponivel" },
    confirmarPatchInstalador: (proposta) => observacaoInstalador?.confirmar(proposta) ?? { estado: "recusado", motivo: "observacao_indisponivel" },
    encerrarObservacaoInstalador: () => observacaoInstalador?.encerrar(),
    /** Sem conferência iniciada, nada é entregue ao observador. */
    observarPatch: (observar) => contexto.conferenciaPatch?.observar(observar) ?? (() => {}),
    reconferirPatch: () => contexto.conferenciaPatch?.reconferir(),
    revisarPatch: () => contexto.conferenciaPatch?.revisar() ?? { estado: "recusado", motivo: "observacao_indisponivel" },
    confirmarPatch: (proposta) => contexto.conferenciaPatch?.confirmar(proposta) ?? { estado: "recusado", motivo: "observacao_indisponivel" },
    autorizarInstalacao: () => contexto.autorizarInstalacao?.(contexto.terminal),
    migrarCredencialJev() {
      return contexto.migrarCredencialJev?.(contexto.terminal) ?? "cofre_indisponivel";
    },
    guardarCredencialJev(valor) {
      return contexto.guardarCredencialJev?.(contexto.terminal, valor) ?? "cofre_indisponivel";
    },
    listar: () => fachada.listar("tui"),
    async despachar(operacao, parametros = {}, { sinal, carregamentoDeTela = false } = {}) {
      let publicado;
      try {
        const resposta = await fachada.despachar("tui", { ator, operacao, parametros }, {
          ...contexto, carregamentoDeTela, sinalAbortar: sinal, publicar: (resultado) => { publicado = resultado; },
        });
        if (resposta.estado !== "executado") return resposta;
        // As operações de gestão publicam o resultado; as de mesa o devolvem.
        const resultado = publicado ?? (typeof resposta.resultado?.estado === "string"
          ? resposta.resultado : { estado: "falha" });
        // A composição explica a falha do arquivo de cadastro; a tela não conhece o armazenamento.
        const explicacao = contexto.instalacao?.explicarFalha(resultado, { diagnosticar: true });
        return explicacao ? { ...resultado, explicacao } : resultado;
      } catch {
        return { estado: "falha" };
      }
    },
  });
}
