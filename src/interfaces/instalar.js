import { emitKeypressEvents } from "node:readline";
import { comandoLocal, prepararNode } from "../composicao/inicio-instalador.js";

async function confirmar() {
  const { stdin, stdout } = process;
  stdout.write("Enter: instalar bibliotecas com npm ci · Esc: cancelar\n");
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  try {
    return await new Promise((resolve) => {
      stdin.on("keypress", function receber(_texto, tecla) {
        if (!["return", "escape"].includes(tecla.name) && !(tecla.ctrl && tecla.name === "c")) return;
        stdin.off("keypress", receber);
        resolve(tecla.name === "return");
      });
    });
  } finally {
    stdin.setRawMode(false);
    stdin.pause();
  }
}

async function iniciar() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return "Abra instalar.cmd em um terminal interativo.";
  const erro = await prepararNode({ confirmar });
  if (erro) return erro;
  const [{ render }, { createElement }, { Assistente }, { comporPortaTerminal }, { segredosDoExecutavel }, { criarInstalador }] =
    await Promise.all([
      import("ink"), import("react"), import("./tui/assistente.js"), import("./tui-entrada.js"),
      import("../composicao/segredos.js"), import("../composicao/instalador.js"),
    ]);
  const ambiente = process.env;
  const { porta, encerrar } = comporPortaTerminal({ ambiente, segredos: segredosDoExecutavel() });
  try {
    const instalador = criarInstalador({ porta });
    const linear = ambiente.INK_SCREEN_READER === "true";
    const app = render(createElement(Assistente, { porta, instalador, comando: comandoLocal(), cor: !ambiente.NO_COLOR, linear }),
      { interactive: true, isScreenReaderEnabled: linear, exitOnCtrlC: false });
    await app.waitUntilExit();
  } finally {
    await encerrar();
  }
}

const erro = await iniciar().catch(() => "Não foi possível abrir o assistente. Confira a instalação e tente novamente.");
if (erro) {
  process.stderr.write(erro + "\n");
  process.exitCode = 1;
}
