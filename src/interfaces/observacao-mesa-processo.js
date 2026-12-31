import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

const WORKER = fileURLToPath(new URL("./cli-observacao-continua-worker.js", import.meta.url));
const PRAZO_PRONTO_MS = 6000;
const PRAZO_SAIDA_MS = 1200;

function esperar(fim, prazo) {
  let timer;
  return Promise.race([fim, new Promise((resolver) => { timer = setTimeout(resolver, prazo); })])
    .finally(() => clearTimeout(timer));
}

/**
 * Observação contínua em processo próprio, para que uma mesa desligada não segure o encerramento de quem observa.
 */
export function iniciarObservacaoEmProcesso({ publicar, aoFalhar, forkProcess = fork }) {
  return (conexao) => {
    const fim = Promise.withResolvers();
    let pronto = false;
    let fechando = false;
    let encerrou = false;
    let avisou = false;
    const falhar = () => {
      if (fechando || avisou) return;
      avisou = true;
      aoFalhar();
    };
    const processo = forkProcess(WORKER, [], { execArgv: [], stdio: ["ignore", "ignore", "ignore", "ipc"] });
    const prazo = setTimeout(() => { falhar(); processo.kill(); }, PRAZO_PRONTO_MS);
    processo.once("error", () => { clearTimeout(prazo); falhar(); fim.resolve(); });
    processo.once("close", () => { encerrou = true; clearTimeout(prazo); falhar(); fim.resolve(); });
    processo.on("message", (evento) => {
      if (fechando || avisou) return;
      if (evento?.tipo === "pronto" && !pronto) {
        pronto = true;
        clearTimeout(prazo);
        processo.send({ tipo: "iniciar", conexao }, (erro) => { if (erro) falhar(); });
      } else if (pronto) publicar(evento);
    });
    return async () => {
      fechando = true;
      clearTimeout(prazo);
      if (encerrou) return;
      if (processo.connected) processo.send({ tipo: "parar" }, () => {});
      await esperar(fim.promise, PRAZO_SAIDA_MS);
      if (encerrou) return;
      processo.kill();
      await esperar(fim.promise, PRAZO_SAIDA_MS);
    };
  };
}
