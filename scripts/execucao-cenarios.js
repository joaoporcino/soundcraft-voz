import { spawn } from "node:child_process";
import { constants } from "node:os";

const CONCORRENCIA_PADRAO = 4;
const WINDOWS = process.platform === "win32";
const SINAIS = ["SIGINT", "SIGTERM", "SIGHUP", ...(WINDOWS ? [] : ["SIGQUIT"])];

export function lerConcorrencia(valor = process.env.SOUNDCRAFT_ADERENCIA_CONCORRENCIA) {
  if (valor === undefined) return CONCORRENCIA_PADRAO;
  if (!/^[1-8]$/.test(valor)) throw new Error("SOUNDCRAFT_ADERENCIA_CONCORRENCIA exige um inteiro de 1 a 8");
  return Number(valor);
}

// No POSIX o executor lidera um grupo, que inclui o processo de teste e o que ele abriu.
// No Windows, encerrar o executor encerra em cascata os filhos não destacados de cada processo Node.
function encerrar(filho) {
  try {
    if (WINDOWS) filho.kill("SIGKILL");
    else process.kill(-filho.pid, "SIGKILL");
  } catch { /* o processo ou o grupo já terminou */ }
}

function iniciarProcesso(ativos, args, { cwd, env, prazoMs, maxBuffer }) {
  return new Promise((resolve) => {
    const filho = spawn(process.execPath, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], detached: !WINDOWS });
    if (filho.pid) ativos.add(filho);
    // Sem descritores disponíveis, o Node informa o erro sem criar os fluxos.
    const fluxos = [filho.stdout, filho.stderr].filter(Boolean);
    let causa;
    const interromper = (motivo) => {
      causa ??= motivo;
      encerrar(filho);
      for (const fluxo of fluxos) fluxo.destroy();
    };
    const prazo = setTimeout(() => interromper("prazo"), prazoMs);
    const saida = [];
    for (const fluxo of fluxos) {
      let bytes = 0;
      fluxo.on("data", (parte) => {
        bytes += parte.length;
        if (bytes > maxBuffer) interromper("volume");
        else if (fluxo === filho.stdout) saida.push(parte);
      });
    }
    const concluir = (status, sinal) => {
      clearTimeout(prazo);
      ativos.delete(filho);
      resolve({ iniciado: Boolean(filho.pid), causa, status, sinal, stdout: Buffer.concat(saida).toString("utf8") });
    };
    filho.on("error", () => {
      if (filho.pid) return;
      causa ??= "lancamento";
      concluir(null, null);
    });
    filho.on("exit", () => { if (!WINDOWS) encerrar(filho); });
    filho.on("close", concluir);
  });
}

/**
 * Executa os itens em faixas: os da mesma faixa rodam um por vez, na ordem recebida.
 * Os resultados voltam na ordem dos itens. Nenhum processo iniciado sobrevive à chamada.
 */
export async function executarEmFaixas(itens, { concorrencia, faixa, executar }) {
  const faixas = new Map();
  for (const [indice, item] of itens.entries()) {
    const chave = faixa(item);
    if (!faixas.has(chave)) faixas.set(chave, []);
    faixas.get(chave).push(indice);
  }
  const fila = [...faixas.values()].sort((a, b) => b.length - a.length);
  const resultados = new Array(itens.length);
  const ativos = new Set();
  const iniciar = (args, opcoes) => iniciarProcesso(ativos, args, opcoes);
  const encerrarTodos = () => { for (const filho of ativos) encerrar(filho); };
  const aoSinal = (sinal) => process.exit(128 + constants.signals[sinal]);
  const falhas = [];

  async function trabalhar() {
    while (fila.length && !falhas.length) {
      for (const indice of fila.shift()) {
        if (falhas.length) return;
        try {
          resultados[indice] = await executar(itens[indice], iniciar);
        } catch (erro) {
          falhas.push(erro);
          encerrarTodos();
        }
      }
    }
  }

  process.on("exit", encerrarTodos);
  for (const sinal of SINAIS) process.on(sinal, aoSinal);
  try {
    await Promise.all(Array.from({ length: Math.min(concorrencia, fila.length) }, trabalhar));
  } finally {
    process.off("exit", encerrarTodos);
    for (const sinal of SINAIS) process.off(sinal, aoSinal);
  }
  if (falhas.length) throw falhas[0];
  return resultados;
}
