/**
 * Porta das telas: `listar()` devolve a projeção "tui" do catálogo comum e `despachar()` usa a fachada.
 * O operador e as dependências vêm da composição, separados dos parâmetros coletados na tela.
 * `carregamentoDeTela` marca a consulta feita para montar a tela, que não conta como pedido (calendario.md).
 */
import { linhasDoEvento, ondeCorrigir } from "./escuta-texto.js";
import { linhaDaGravacao } from "./gravacao-texto.js";

const MAXIMO_DE_EVENTOS = 200;

export function criarFronteiraTui({ fachada, ator, contexto, observacaoInstalador }) {
  const observadores = new Set();
  let apresentadorConfirmacao;
  let apresentadorPergunta;
  let esperarRender;
  let eventos = [];
  // Quantas linhas já saíram da janela: mantém a posição de leitura do painel quando a lista anda.
  let descartadas = 0;
  let nomes = new Map();
  let recusa;
  let desfecho;
  let abriu = false;
  let emEnsaio = false;
  let estadoVoz = "parado";
  let controle;
  let emCurso;
  let acompanhar = true;
  let gravacao;
  let descricoes;
  function descrever(id) {
    descricoes ??= new Map(fachada.listar?.("tui").map((operacao) => [operacao.id, operacao.descricao]));
    return descricoes.get(id);
  }
  const linhasDos = (lista) => lista.flatMap((evento) => linhasDoEvento(evento, { nomes, descrever }));
  function guardar(evento) {
    const ultimo = eventos.at(-1);
    if (evento.tipo === "descarte" && ultimo?.tipo === "descarte" && ultimo.motivo === evento.motivo) {
      eventos = [...eventos.slice(0, -1), { ...ultimo, vezes: (ultimo.vezes ?? 1) + 1 }];
      return;
    }
    if (eventos.length === MAXIMO_DE_EVENTOS) {
      descartadas += linhasDos(eventos.slice(0, 1)).length;
      eventos = eventos.slice(1);
    }
    eventos = [...eventos, evento];
  }
  const retrato = () => ({ estado: estadoVoz, linhas: linhasDos(eventos), descartadas, ...(recusa && { recusa }), ...(desfecho && { desfecho }), ...(emEnsaio && { ensaio: true }),
    ...(gravacao && { gravacao: linhaDaGravacao(gravacao) }) });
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
    try { linhasDos([evento]); } catch { return false; }
    if (evento.tipo === "escutando") abriu = true;
    guardar(evento.tipo === undefined ? { ...evento, abriu } : evento);
    if (evento.tipo === "pedido") desfecho = { via: evento.via };
    // O resultado final da escuta vem sem tipo; o que não é encerramento pedido diz o que corrigir.
    if (evento.tipo === undefined && evento.estado !== "cancelado") recusa = { preencherEm: ondeCorrigir(evento), ...(!abriu && { semAbrir: true }) };
    if (evento.tipo === "escutando" && estadoVoz !== "parando") estadoVoz = "escutando";
    const confirmacao = evento.tipo === "confirmacao_solicitada";
    if (confirmacao) guardar({ tipo: "Confirmação indisponível nesta tela; ação recusada." });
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
    iniciarVoz({ cadastro = false, ensaio = false, encerramento = "automatico", "limiar-dbfs": limiarDbfs, "limiar-automatico": limiarAutomatico,
      "perfil-audio": perfilAudio, "filtro-detector": filtroDetector, gravar, "gravar-minutos": gravarMinutos } = {}) {
      if (emCurso) return false;
      controle = new AbortController();
      eventos = [];
      descartadas = 0;
      recusa = undefined;
      desfecho = undefined;
      abriu = false;
      emEnsaio = ensaio;
      estadoVoz = "iniciando";
      notificar();
      const sinalAbortar = controle.signal;
      emCurso = Promise.resolve().then(() => fachada.despachar("tui", {
        ator, operacao: "voz_escutar", parametros: { cadastro, encerramento, ...(ensaio && { ensaio }),
          ...(limiarDbfs !== undefined && { "limiar-dbfs": limiarDbfs }),
          ...(limiarAutomatico !== undefined && { "limiar-automatico": limiarAutomatico }),
          ...(perfilAudio !== undefined && { "perfil-audio": perfilAudio }),
          ...(filtroDetector !== undefined && { "filtro-detector": filtroDetector }),
          ...(gravar !== undefined && { gravar }), ...(gravarMinutos !== undefined && { "gravar-minutos": gravarMinutos }) },
      }, { ...contexto, sinalAbortar, publicar: publicarVoz, apresentarConfirmacao, perguntarAlvo })).then((resposta) => {
        if (resposta.estado !== "executado") publicarVoz({ estado: "recusado", motivo: resposta.estado });
        estadoVoz = resposta.estado === "executado" && resposta.resultado?.estado === "cancelado" ? "parado" : "encerrado";
      }, () => { publicarVoz({ estado: "falha", motivo: "falha_execucao" }); estadoVoz = "encerrado"; })
        .finally(() => { emCurso = undefined; controle = undefined; gravacao = undefined; notificar(); });
      return true;
    },
    pararVoz,
    /** Nomes do cadastro para a tela; os eventos só trazem o identificador. */
    nomearPessoasVoz(pessoas) {
      nomes = new Map(pessoas.map(({ id, nome }) => [id, nome]));
      notificar();
    },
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
    consultarCadastroInstalador: () => contexto.instalacao.ler(),
    criarCadastroInstalador: async () => await contexto.autorizarInstalacao?.(contexto.terminal) === true
      ? contexto.instalacao.criarInicial() : { estado: "recusado", motivo: "acesso_negado" },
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
