/**
 * Porta analisadorEspectral sobre um worker Python local, um processo por medição.
 * Contrato: docs/especificacoes/integracoes/analisador-espectral.md
 */
import { spawn as spawnProcess } from "node:child_process";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

export const LIMITE_SAIDA_ANALISE = 8 * 1024 * 1024;
const WORKER = fileURLToPath(new URL("./analisador-espectral-worker.py", import.meta.url));
const TAXAS_HZ = [44100, 48000];
const DURACAO_MINIMA_S = { espectro: 1, quadros: 1.5 };
const VARIAVEIS_AMBIENTE = new Set([
  "PATH", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "TEMP", "TMP", "TMPDIR",
  "USERPROFILE", "PROGRAMDATA", "LOCALAPPDATA", "PYTHONPATH",
]);
const MOTIVOS = new Set(["wav_invalido", "arquivo_inacessivel", "motor_indisponivel", "falha_execucao"]);
const falha = (motivo) => ({ estado: "falha", motivo });

function ambienteRestrito() {
  const ambiente = Object.fromEntries(Object.entries(process.env).filter(([nome]) =>
    VARIAVEIS_AMBIENTE.has(nome.toUpperCase())));
  return { ...ambiente, PYTHONNOUSERSITE: "1" };
}

function pedidoValido(modo, { arquivo, taxaHz, canal, duracaoS, signal }) {
  return typeof arquivo === "string" && isAbsolute(arquivo) && !/^[\\/]{2}/.test(arquivo)
    && TAXAS_HZ.includes(taxaHz)
    && Number.isSafeInteger(canal) && canal >= 1 && canal <= 32
    && Number.isFinite(duracaoS) && duracaoS >= DURACAO_MINIMA_S[modo] && duracaoS <= 120
    && (signal === undefined || signal instanceof AbortSignal);
}

const chaves = (valor, ...esperadas) => valor !== null && typeof valor === "object"
  && Object.keys(valor).sort().join(",") === esperadas.sort().join(",");

function medicaoValida(medicao) {
  return chaves(medicao, "resolucaoPorOitava", "duracaoAtivaS", "bandas")
    && Number.isInteger(medicao.resolucaoPorOitava)
    && Number.isFinite(medicao.duracaoAtivaS) && medicao.duracaoAtivaS > 0
    && Array.isArray(medicao.bandas) && medicao.bandas.length > 1
    && medicao.bandas.every((banda) => chaves(banda, "frequenciaHz", "nivelDb")
      && Number.isFinite(banda.frequenciaHz) && (banda.nivelDb === null || Number.isFinite(banda.nivelDb)));
}

function quadrosValidos({ resolucaoPorOitava, frequenciasHz, quadros }) {
  return Number.isInteger(resolucaoPorOitava)
    && Array.isArray(frequenciasHz) && frequenciasHz.length > 1 && frequenciasHz.every(Number.isFinite)
    && Array.isArray(quadros) && quadros.length > 0
    && quadros.every((quadro) => chaves(quadro, "instanteS", "niveisDb") && Number.isFinite(quadro.instanteS)
      && Array.isArray(quadro.niveisDb) && quadro.niveisDb.length === frequenciasHz.length
      && quadro.niveisDb.every(Number.isFinite));
}

/** Aceita só os formatos do contrato; qualquer outra saída é falha de execução. */
function interpretar(modo, saida) {
  let valor;
  try { valor = JSON.parse(saida.toString("utf8")); } catch { return falha("falha_execucao"); }
  if (chaves(valor, "estado") && ["curto", "silencioso"].includes(valor.estado)) return valor;
  if (chaves(valor, "estado", "motivo") && valor.estado === "falha" && MOTIVOS.has(valor.motivo)) return valor;
  if (valor?.estado !== "medido") return falha("falha_execucao");
  const valido = modo === "espectro"
    ? chaves(valor, "estado", "medicao") && medicaoValida(valor.medicao)
    : chaves(valor, "estado", "resolucaoPorOitava", "frequenciasHz", "quadros") && quadrosValidos(valor);
  return valido ? valor : falha("falha_execucao");
}

export function criarAnalisadorEspectral({ python, prazoMs = 30_000, spawn = spawnProcess, workerPath = WORKER } = {}) {
  if (typeof python !== "string" || !python.trim()) throw new TypeError("python obrigatório");
  if (!Number.isSafeInteger(prazoMs) || prazoMs <= 0) throw new TypeError("prazoMs deve ser inteiro positivo");

  async function medir(modo, pedido = {}) {
    if (!pedidoValido(modo, pedido)) return { estado: "entrada_invalida" };
    const { arquivo, taxaHz, canal, duracaoS, signal } = pedido;
    if (signal?.aborted) return { estado: "cancelado" };
    const falhaDeInicio = (erro) => falha(["ENOENT", "EACCES"].includes(erro?.code) ? "motor_indisponivel" : "falha_execucao");

    let processo;
    try {
      processo = spawn(python, [workerPath], {
        env: ambienteRestrito(), windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
      });
    } catch (erro) {
      return falhaDeInicio(erro);
    }

    return new Promise((concluir) => {
      const partes = [];
      let tamanho = 0;
      let interrupcao;
      const interromper = (resultado) => {
        if (interrupcao) return;
        interrupcao = resultado;
        try { processo.kill("SIGKILL"); } catch { /* processo já finalizado */ }
      };
      const cancelar = () => interromper({ estado: "cancelado" });
      const timer = setTimeout(() => interromper(falha("prazo_excedido")), prazoMs);
      signal?.addEventListener("abort", cancelar, { once: true });

      processo.stdout.on("data", (parte) => {
        tamanho += parte.length;
        if (tamanho > LIMITE_SAIDA_ANALISE) interromper(falha("falha_execucao"));
        else partes.push(parte);
      });
      // Um processo que fecha a entrada antes da escrita é tratado no encerramento.
      processo.stdin.on("error", () => {});
      processo.on("error", (erro) => { interrupcao ??= falhaDeInicio(erro); });
      // Só responde depois de o processo fechar, para não deixar worker órfão.
      processo.once("close", (codigo) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", cancelar);
        if (interrupcao) concluir(interrupcao);
        else concluir(codigo === 0 ? interpretar(modo, Buffer.concat(partes)) : falha("falha_execucao"));
      });
      processo.stdin.end(JSON.stringify({ modo, arquivo, taxaHz, canal, duracaoS }));
    });
  }

  return Object.freeze({
    medirEspectro: (pedido) => medir("espectro", pedido),
    medirQuadros: (pedido) => medir("quadros", pedido),
  });
}
