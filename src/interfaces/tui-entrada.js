import { segredosDoExecutavel } from "../composicao/segredos.js";
import { criarComposicaoTerminal } from "../composicao/terminal.js";
import { criarComposicaoPortasMesa } from "../composicao/portas-mesa.js";
import { criarFachadaOperacoes } from "./dispatch-operacoes.js";
import { criarFronteiraTui } from "./tui/fronteira.js";
import { criarCatalogoVozResidente } from "../aplicacao/operacoes/catalogo-voz-residente.js";
import { criarConferenciaPatch } from "../composicao/conferencia-patch.js";
import { iniciarObservacaoEmProcesso } from "./observacao-mesa-processo.js";
import { ambienteDaSessao, anunciarConferencia, LIMIAR_CONFLITANTE } from "./cli-voz-residente.js";
import { criarObservacaoInstalador } from "../composicao/instalador-observacao.js";

/** A mesma escuta da CLI, com eventos entregues diretamente ao terminal. */
export async function executarEscutaTui({ mesa, cadastro, ensaio, encerramento, gravar, "gravar-minutos": gravarMinutos, "limiar-dbfs": limiarDbfs,
  "limiar-automatico": limiarAutomatico, "perfil-audio": perfilAudio, "filtro-detector": filtroDetector }, {
  publicar, apresentarConfirmacao, perguntarAlvo, ambiente, fetchJev, sinalAbortar, registro, cadastros, vozResidente, segredos, terminal, instalacao, conferenciaPatch,
}) {
  if (limiarAutomatico && limiarDbfs !== undefined) {
    publicar(LIMIAR_CONFLITANTE);
    return LIMIAR_CONFLITANTE;
  }
  const { escutarMicrofones } = await import("../composicao/voz-residente.js");
  // A escuta usa a conferência que o terminal já mantém.
  let desobservar;
  const aoEvento = (evento) => {
    const recebido = publicar(evento);
    if (evento.tipo === "escutando" && !ensaio) desobservar ??= conferenciaPatch?.observar(anunciarConferencia(publicar));
    return recebido;
  };
  try {
    const resultado = await escutarMicrofones({ mesa, cadastro, ensaio, encerramento, gravar, gravarMinutos, sinal: sinalAbortar }, {
      ...vozResidente, banco: cadastros, ambiente: ambienteDaSessao(ambiente, { limiarDbfs, limiarAutomatico, perfilAudio, filtroDetector }), fetchImpl: fetchJev, registro, segredos, terminal,
      caminhoBanco: instalacao.caminhoPadrao, aoEvento, aoEtapa: publicar, apresentarConfirmacao, perguntarAlvo,
    });
    desobservar?.();
    publicar(resultado);
    return resultado;
  } finally { desobservar?.(); }
}

const USO = "Uso: soundcraft tui\n\nAbre o terminal administrativo. Usa SOUNDCRAFT_BANCO, como a CLI, e age como administrador.\n"
  + "NO_COLOR desliga as cores; INK_SCREEN_READER=true pede texto linear para leitor de tela.\n";

/**
 * Porta das telas sobre a composição comum, com os mesmos pontos de mesa da CLI. As portas de mesa só
 * conectam quando uma operação as usa, e `encerrar` fecha as conexões.
 */
export function comporPortaTerminal({ ambiente, segredos, registrosAdicionais = [], prazoObservacaoMs, prazoConfirmacaoMs,
  iniciarObservacaoPatch = iniciarObservacaoEmProcesso }) {
  const { registros, ator, contexto, cadastros, operacoesMesa } = criarComposicaoTerminal({ ambiente, segredos });
  const conexoes = {
    consultarConexao: (mesa) => cadastros.conexaoMesa.consultar(mesa), prazoObservacaoMs, prazoConfirmacaoMs,
  };
  const { processamentos, mesaOperacoes, encerrar } = criarComposicaoPortasMesa(conexoes);
  const conferenciaPatch = criarConferenciaPatch({ banco: cadastros, terminal: contexto.terminal, iniciarFonte: iniciarObservacaoPatch });
  const porta = criarFronteiraTui({
    fachada: criarFachadaOperacoes([...registros, ...criarCatalogoVozResidente({ escutar: executarEscutaTui })
      .filter(({ id }) => id === "voz_escutar"), ...registrosAdicionais]),
    ator, observacaoInstalador: criarObservacaoInstalador({ banco: cadastros, terminal: contexto.terminal }),
    contexto: {
      ...contexto, conferenciaPatch, mostrarFrase: true, ambiente, segredos, processamentos, mesaOperacoes, fabricaAcesso: operacoesMesa.fabricaAcesso,
      historicoAjustes: operacoesMesa.historico,
    },
  });
  return Object.freeze({ porta, conferenciaPatch, async encerrar() {
    try { await porta.pararVoz(); } finally {
      try { await porta.encerrarObservacaoInstalador(); } finally {
        try { await conferenciaPatch.encerrar(); } finally { await encerrar(); }
      }
    }
  } });
}

/** Entrada de `soundcraft tui`. Devolve o código de saída: 0 encerrado, 1 sem terminal interativo, 2 uso. */
export async function iniciarTui(argv, {
  stdin = process.stdin, stdout = process.stdout, stderr = process.stderr, ambiente = process.env,
} = {}) {
  if (argv.length === 1 && ["--help", "-h"].includes(argv[0])) {
    stdout.write(USO);
    return 0;
  }
  if (argv.length) {
    stderr.write("O comando tui não aceita argumentos. Use soundcraft tui --help.\n");
    return 2;
  }
  if (!stdin.isTTY || !stdout.isTTY) {
    stderr.write("O terminal administrativo exige um terminal interativo (TTY) na entrada e na saída. "
      + "Para scripts e redirecionamentos, use a CLI: soundcraft --help.\n");
    return 1;
  }
  const { porta, conferenciaPatch, encerrar } = comporPortaTerminal({ ambiente, segredos: segredosDoExecutavel() });
  // React e Ink só são carregados quando há terminal; os demais comandos da CLI não dependem deles.
  // A carga leva alguns segundos, por isso o aviso antes dela.
  stdout.write("Carregando o terminal administrativo…\n");
  const [{ render }, { createElement }, { Aplicativo }] = await Promise.all([
    import("ink"), import("react"), import("./tui/aplicativo.js"),
  ]);
  // O Ink 8 não lê NO_COLOR; no modo de leitor de tela o texto fica linear e na tela comum.
  const cor = !ambiente.NO_COLOR;
  const linear = ambiente.INK_SCREEN_READER === "true";
  const instancia = render(createElement(Aplicativo, { porta, cor, linear }), {
    stdin, stdout, stderr, exitOnCtrlC: false,
    // O TTY já foi conferido: sem isto, o Ink trata CI como não interativo e só escreve ao sair.
    interactive: true, alternateScreen: !linear, isScreenReaderEnabled: linear,
  });
  porta.definirEsperaRender(async () => {
    if (stdout.destroyed || !stdout.writable) return false;
    try { await instancia.waitUntilRenderFlush(); return !stdout.destroyed && stdout.writable; } catch { return false; }
  });
  conferenciaPatch.iniciar();
  try {
    await instancia.waitUntilExit();
  } finally {
    await encerrar();
  }
  return 0;
}
