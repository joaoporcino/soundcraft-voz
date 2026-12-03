import { ajustarRetornoSimulado } from "../aplicacao/ajustar-retorno-simulado.js";
import { carregarConfigPiloto } from "../integracoes/configuracao-piloto.js";

const opcoes = ["--config", "--pessoa", "--fonte", "--nivel", "--nivel-simulado"];

function inteiro(valor, minimo, maximo) {
  if (!/^(?:0|[1-9]\d*)$/.test(valor ?? "")) return undefined;
  const numero = Number(valor);
  return numero >= minimo && numero <= maximo ? numero : undefined;
}

function analisarAjuste(argv) {
  const valores = new Map();
  for (let i = 1; i < argv.length; i += 2) {
    const opcao = argv[i];
    const valor = argv[i + 1];
    if (!opcoes.includes(opcao) || valores.has(opcao) || typeof valor !== "string"
      || valor.trim() === "" || valor.startsWith("--")) return null;
    valores.set(opcao, valor);
  }
  if (valores.size !== opcoes.length) return null;

  const fonte = inteiro(valores.get("--fonte"), 1, 24);
  const nivel = inteiro(valores.get("--nivel"), 0, 100);
  const nivelSimulado = inteiro(valores.get("--nivel-simulado"), 0, 100);
  if ([fonte, nivel, nivelSimulado].includes(undefined)) return null;
  return { caminho: valores.get("--config"), pessoa: valores.get("--pessoa"), fonte, nivel, nivelSimulado };
}

async function executarCliSimulacao(argv, { stdout, sinalAbortar }) {
  const ajuste = analisarAjuste(argv);
  if (!ajuste) {
    stdout.write(`${JSON.stringify({ estado: "argumentos_invalidos" })}\n`);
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
  stdout.write(`${JSON.stringify(resultado)}\n`);
  return resultado.estado === "aplicado_simulado" ? 0 : 1;
}

export const comandosPiloto = new Map([["simular-ajuste", executarCliSimulacao]]);
