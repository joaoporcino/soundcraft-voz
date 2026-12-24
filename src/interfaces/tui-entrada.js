import { criarComposicaoTerminal } from "../aplicacao/composicao-terminal.js";
import { criarComposicaoMesaOperacoes } from "../composicao/mesa-operacoes.js";
import { criarComposicaoProcessamentos } from "../composicao/processamentos.js";
import { criarFachadaOperacoes } from "./dispatch-operacoes.js";
import { criarFronteiraTui } from "./tui/fronteira.js";

const USO = "Uso: soundcraft tui\n\nAbre o terminal administrativo. Usa SOUNDCRAFT_BANCO, como a CLI, e age como administrador.\n"
  + "NO_COLOR desliga as cores; INK_SCREEN_READER=true pede texto linear para leitor de tela.\n";

/**
 * Porta das telas sobre a composição comum, com os mesmos pontos de mesa da CLI. As portas de mesa só
 * conectam quando uma operação as usa, e `encerrar` fecha as conexões.
 */
export function comporPortaTerminal({ ambiente, registrosAdicionais = [], prazoObservacaoMs, prazoConfirmacaoMs }) {
  const { registros, ator, contexto, cadastros, operacoesMesa } = criarComposicaoTerminal({ ambiente });
  const conexoes = {
    consultarConexao: (mesa) => cadastros.conexaoMesa.consultar(mesa), prazoObservacaoMs, prazoConfirmacaoMs,
  };
  const processamentos = criarComposicaoProcessamentos(conexoes);
  const mesaOperacoes = criarComposicaoMesaOperacoes(conexoes);
  const porta = criarFronteiraTui({
    fachada: criarFachadaOperacoes([...registros, ...registrosAdicionais]),
    ator,
    contexto: {
      ...contexto, processamentos, mesaOperacoes, fabricaAcesso: operacoesMesa.fabricaAcesso,
      historicoAjustes: operacoesMesa.historico,
    },
  });
  const encerrar = async () => { await Promise.all([processamentos.encerrar(), mesaOperacoes.encerrar()]); };
  return Object.freeze({ porta, encerrar });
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
  const { porta, encerrar } = comporPortaTerminal({ ambiente });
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
  try {
    await instancia.waitUntilExit();
  } finally {
    await encerrar();
  }
  return 0;
}
