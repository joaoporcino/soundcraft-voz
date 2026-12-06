import { createInterface } from "node:readline";
import { once } from "node:events";
import { ajustarRetornoSimulado, criarSessaoRetornoSimulado } from "../aplicacao/ajustar-retorno-simulado.js";
import { carregarConfigPiloto } from "../integracoes/configuracao-piloto.js";

const opcoesSessao = ["--config", "--nivel-simulado"];
const opcoesAjuste = [...opcoesSessao, "--pessoa", "--fonte", "--nivel"];

function inteiro(valor, minimo, maximo) {
  if (!/^(?:0|[1-9]\d*)$/.test(valor ?? "")) return undefined;
  const numero = Number(valor);
  return numero >= minimo && numero <= maximo ? numero : undefined;
}

function lerOpcoes(argv, opcoes) {
  const valores = new Map();
  for (let i = 1; i < argv.length; i += 2) {
    const opcao = argv[i];
    const valor = argv[i + 1];
    if (!opcoes.includes(opcao) || valores.has(opcao) || typeof valor !== "string"
      || valor.trim() === "" || valor.startsWith("--")) return null;
    valores.set(opcao, valor);
  }
  return valores.size === opcoes.length ? valores : null;
}

function analisarAjuste(argv) {
  const valores = lerOpcoes(argv, opcoesAjuste);
  if (!valores) return null;
  const fonte = inteiro(valores.get("--fonte"), 1, 24);
  const nivel = inteiro(valores.get("--nivel"), 0, 100);
  const nivelSimulado = inteiro(valores.get("--nivel-simulado"), 0, 100);
  if ([fonte, nivel, nivelSimulado].includes(undefined)) return null;
  return { caminho: valores.get("--config"), pessoa: valores.get("--pessoa"), fonte, nivel, nivelSimulado };
}

function escrever(stdout, resultado) {
  stdout.write(`${JSON.stringify(resultado)}\n`);
}

async function executarCliSimulacao(argv, { stdout, sinalAbortar }) {
  const ajuste = analisarAjuste(argv);
  if (!ajuste) {
    escrever(stdout, { estado: "argumentos_invalidos" });
    return 2;
  }
  const { caminho, ...pedido } = ajuste;
  const config = await carregarConfigPiloto(caminho);
  let resultado;
  try {
    resultado = await ajustarRetornoSimulado({ ...pedido, config, sinal: sinalAbortar });
  } catch {
    resultado = { estado: "falha_execucao" };
  }
  escrever(stdout, resultado);
  return resultado.estado === "aplicado_simulado" ? 0 : 1;
}

async function executarCliSessao(argv, { stdin, stdout, sinalAbortar }) {
  const valores = lerOpcoes(argv, opcoesSessao);
  const nivelSimulado = inteiro(valores?.get("--nivel-simulado"), 0, 100);
  if (nivelSimulado === undefined) {
    escrever(stdout, { estado: "argumentos_invalidos" });
    return 2;
  }
  const config = await carregarConfigPiloto(valores.get("--config"));
  const sessao = criarSessaoRetornoSimulado({ config, nivelSimulado });
  if (!sessao) {
    escrever(stdout, { estado: "configuracao_invalida" });
    return 1;
  }
  if (sinalAbortar?.aborted) return 1;

  const linhas = createInterface({ input: stdin, crlfDelay: Infinity, terminal: false });
  const interromper = () => linhas.close();
  sinalAbortar?.addEventListener("abort", interromper, { once: true });
  let codigo = 0;
  try {
    for await (const linha of linhas) {
      if (sinalAbortar?.aborted) break;
      let comando;
      try { comando = JSON.parse(linha); } catch { comando = null; }
      const resultado = await sessao.executar(comando, sinalAbortar);
      escrever(stdout, resultado);
      if (!["aplicado_simulado", "observado"].includes(resultado.estado)) codigo = 1;
    }
  } catch {
    escrever(stdout, { estado: "falha_execucao" });
    codigo = 1;
  } finally {
    sinalAbortar?.removeEventListener("abort", interromper);
    linhas.close();
  }
  return sinalAbortar?.aborted ? 1 : codigo;
}

async function executarCliControle(argv, { stdin, stdout, sinalAbortar }) {
  const valores = lerOpcoes(argv, ["--config", "--prazo-ms"]);
  const prazoMs = inteiro(valores?.get("--prazo-ms"), 250, 60_000);
  if (prazoMs === undefined) {
    escrever(stdout, { estado: "argumentos_invalidos" });
    return 2;
  }
  const config = await carregarConfigPiloto(valores.get("--config"));
  if (sinalAbortar?.aborted) return 1;
  const { criarSessaoRetornoSoundcraft } = await import("../aplicacao/composicao-controle-retorno.js");
  const sessao = criarSessaoRetornoSoundcraft({ config, prazoMs });
  if (!sessao) {
    escrever(stdout, { estado: "configuracao_invalida" });
    return 1;
  }

  let codigo = 0;
  try {
    if (sinalAbortar?.aborted || !sessao.iniciar()) return 1;
    escrever(stdout, { estado: "sessao_iniciada" });
    const linhas = createInterface({ input: stdin, crlfDelay: Infinity, terminal: false });
    const interromper = () => linhas.close();
    const fechado = once(linhas, "close");
    let saida = Promise.resolve();
    // Capture a geração ao receber cada linha, inclusive se outro pedido ainda aguarda eco.
    linhas.on("line", (linha) => {
      let comando;
      try { comando = JSON.parse(linha); } catch { comando = null; }
      const trabalho = sessao.executar(comando, sinalAbortar).catch(() => ({ estado: "falha_execucao" }));
      saida = saida.then(async () => {
        const resultado = await trabalho;
        escrever(stdout, resultado);
        if (!["observado", "sem_alteracao"].includes(resultado.estado)) codigo = 1;
      });
    });
    sinalAbortar?.addEventListener("abort", interromper, { once: true });
    try { await fechado; }
    finally {
      sinalAbortar?.removeEventListener("abort", interromper);
      linhas.close();
      await saida;
    }
  } catch {
    escrever(stdout, { estado: "falha_execucao" });
    codigo = 1;
  } finally {
    const encerramento = await sessao.encerrar();
    escrever(stdout, { estado: "sessao_encerrada", encerramento });
    if (encerramento !== "confirmado") codigo = 1;
  }
  return sinalAbortar?.aborted ? 1 : codigo;
}

export const comandosPiloto = new Map([
  ["simular-ajuste", executarCliSimulacao],
  ["simular-sessao", executarCliSessao],
  ["controlar-retorno", executarCliControle],
]);
