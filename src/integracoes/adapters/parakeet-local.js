import { spawn as spawnProcess } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PERFIS_AUDIO_PARAKEET } from "../../dominio/voz/configuracao-servico-voz.js";

export { PERFIS_AUDIO_PARAKEET };

export const LIMITE_AUDIO_PARAKEET = 3 * 1024 * 1024;
const WORKER = fileURLToPath(new URL("./parakeet-worker.py", import.meta.url));
const LIMITE_SAIDA = 16 * 1024;
const VARIAVEIS_AMBIENTE = new Set([
  "PATH", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "TEMP", "TMP", "TMPDIR",
  "USERPROFILE", "PROGRAMDATA", "LOCALAPPDATA", "PYTHONPATH",
]);
const falha = (motivo) => ({ estado: "falha", motivo });
const MOTIVOS = new Set([
  "audio_invalido", "motor_indisponivel", "modelo_ausente", "modelo_invalido",
  "prazo_excedido", "falha_execucao", "perfil_audio_invalido",
]);

function ambienteOffline() {
  const ambiente = Object.fromEntries(Object.entries(process.env).filter(([nome]) =>
    VARIAVEIS_AMBIENTE.has(nome.toUpperCase())));
  return {
    ...ambiente,
    HF_HUB_OFFLINE: "1",
    HF_HUB_DISABLE_TELEMETRY: "1",
    PYTHONNOUSERSITE: "1",
    OMP_NUM_THREADS: "4",
    MKL_NUM_THREADS: "4",
    OPENBLAS_NUM_THREADS: "4",
  };
}

function validarPrazo(valor, padrao, nome) {
  if (valor === undefined) return padrao;
  if (!Number.isSafeInteger(valor) || valor <= 0) throw new TypeError(`${nome} deve ser inteiro positivo`);
  return valor;
}

/** Cria uma sessão persistente local; cada timeout/abort invalida o worker. */
export function criarSessaoParakeet({
  python, modelo, prazoCargaMs = 60_000, prazoMs = 5_000,
  spawn = spawnProcess, workerPath = WORKER, perfilAudio = "original",
} = {}) {
  if (typeof python !== "string" || !python.trim()) throw new TypeError("python obrigatório");
  if (typeof modelo !== "string" || !modelo.trim()) throw new TypeError("modelo obrigatório");
  if (!PERFIS_AUDIO_PARAKEET.includes(perfilAudio)) throw new TypeError("perfilAudio inválido");
  prazoCargaMs = validarPrazo(prazoCargaMs, 60_000, "prazoCargaMs");
  prazoMs = validarPrazo(prazoMs, 5_000, "prazoMs");

  const pastaModelo = resolve(modelo);
  let processo;
  let processoFechado = Promise.resolve();
  let estado = "novo";
  let inicializacao;
  let encerramento;
  let ativa = false;
  let saida = Buffer.alloc(0);
  let esperarLinha;
  let erroLinha;
  let encerrarStdin = false;
  let timerCarga;

  function invalidar() {
    if (estado === "fechado") return;
    estado = "invalido";
    if (timerCarga) clearTimeout(timerCarga);
    timerCarga = undefined;
    erroLinha?.(new Error("sessao_invalida"));
    esperarLinha = undefined;
    erroLinha = undefined;
    if (processo && processo.exitCode === null && processo.signalCode === null) {
      try { processo.kill("SIGKILL"); } catch { /* processo já finalizado */ }
    }
  }

  function lidarLinha(linha) {
    if (linha.length > LIMITE_SAIDA) {
      erroLinha?.(new Error("saida_excessiva"));
      return;
    }
    let valor;
    try { valor = JSON.parse(linha.toString("utf8")); }
    catch { erroLinha?.(new Error("saida_invalida")); return; }
    if (esperarLinha) {
      const resolver = esperarLinha;
      esperarLinha = undefined;
      erroLinha = undefined;
      resolver(valor);
    }
  }

  function obterLinha() {
    return new Promise((resolveLinha, rejectLinha) => {
      esperarLinha = resolveLinha;
      erroLinha = rejectLinha;
      const p = processo;
      if (!p || p.exitCode !== null || p.signalCode !== null) rejectLinha(new Error("processo_encerrado"));
    });
  }

  function receber(dados) {
    saida = Buffer.concat([saida, dados]);
    if (saida.length > LIMITE_SAIDA && !saida.includes(0x0a)) {
      erroLinha?.(new Error("saida_excessiva"));
      invalidar();
      return;
    }
    let posicao;
    while ((posicao = saida.indexOf(0x0a)) >= 0) {
      const linha = saida.subarray(0, posicao);
      saida = saida.subarray(posicao + 1);
      lidarLinha(linha);
    }
    if (saida.length > LIMITE_SAIDA) {
      erroLinha?.(new Error("saida_excessiva"));
      invalidar();
    }
  }

  function iniciar() {
    if (estado === "pronto") return Promise.resolve({ estado: "pronto" });
    if (estado === "iniciando" && inicializacao) return inicializacao;
    if (estado !== "novo") return Promise.resolve(falha("motor_indisponivel"));
    estado = "iniciando";
    inicializacao = new Promise((concluir) => {
      let finalizado = false;
      const finalizar = (resultado) => {
        if (finalizado) return;
        finalizado = true;
        clearTimeout(timerCarga);
        timerCarga = undefined;
        concluir(resultado);
      };
      try {
        const argumentos = perfilAudio === "original" ? [workerPath, pastaModelo] : [workerPath, pastaModelo, perfilAudio];
        processo = spawn(python, argumentos, {
          env: ambienteOffline(), windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
        });
      } catch (erro) {
        estado = "invalido";
        return finalizar(falha(["ENOENT", "EACCES"].includes(erro?.code) ? "motor_indisponivel" : "falha_execucao"));
      }
      processoFechado = new Promise((resolver) => processo.once("close", resolver));
      processo.stdout.on("data", receber);
      processo.stdin.on("error", (erro) => {
        erroLinha?.(erro);
        invalidar();
      });
      processo.on("error", (erro) => {
        erroLinha?.(erro);
        estado = "invalido";
        finalizar(falha(["ENOENT", "EACCES"].includes(erro?.code) ? "motor_indisponivel" : "falha_execucao"));
      });
      processo.on("close", () => {
        const haviaLinhaPendente = Boolean(esperarLinha);
        erroLinha?.(new Error("processo_encerrado"));
        if (estado !== "fechado") estado = "invalido";
        if (haviaLinhaPendente) finalizar(falha("motor_indisponivel"));
      });
      timerCarga = setTimeout(() => {
        invalidar();
        finalizar(falha("prazo_excedido"));
      }, prazoCargaMs);
      obterLinha().then((resposta) => {
        const chaves = resposta && typeof resposta === "object" ? Object.keys(resposta).sort() : [];
        if (resposta?.estado === "pronto" && chaves.join(",") === "estado" && estado === "iniciando") {
          estado = "pronto";
          finalizar({ estado: "pronto" });
        } else {
          const motivo = resposta?.estado === "falha" && chaves.join(",") === "estado,motivo"
            && MOTIVOS.has(resposta.motivo) ? resposta.motivo : "falha_execucao";
          estado = "invalido";
          finalizar(falha(motivo));
          invalidar();
        }
      }, () => {
        estado = "invalido";
        finalizar(falha("motor_indisponivel"));
        invalidar();
      });
    });
    return inicializacao;
  }

  function terminarProcesso() {
    if (!processo) return Promise.resolve();
    const p = processo;
    if (p.exitCode !== null || p.signalCode !== null) return processoFechado;
    return new Promise((resolveTermino) => {
      let concluido = false;
      const finalizar = () => {
        if (concluido) return;
        concluido = true;
        clearTimeout(timer);
        resolveTermino();
      };
      const timer = setTimeout(() => {
        try { p.kill("SIGKILL"); } catch { /* processo já finalizado */ }
        processoFechado.then(finalizar);
      }, 250);
      processoFechado.then(finalizar);
      if (!encerrarStdin) {
        encerrarStdin = true;
        try { p.stdin.end(); } catch { try { p.kill("SIGKILL"); } catch { /* já finalizado */ } }
      }
    });
  }

  async function encerrar() {
    if (encerramento) return encerramento;
    encerramento = (async () => {
      estado = "fechado";
      if (timerCarga) clearTimeout(timerCarga);
      timerCarga = undefined;
      erroLinha?.(new Error("sessao_fechada"));
      esperarLinha = undefined;
      erroLinha = undefined;
      const finalizado = terminarProcesso();
      await Promise.allSettled([inicializacao, finalizado].filter(Boolean));
    })();
    return encerramento;
  }

  async function motor({ audio, signal } = {}) {
    if (estado !== "pronto") return falha("motor_indisponivel");
    if (ativa) return falha("motor_indisponivel");
    if (!(audio instanceof Uint8Array) || audio.byteLength === 0 || audio.byteLength > LIMITE_AUDIO_PARAKEET) {
      return falha("audio_invalido");
    }
    try {
      if (signal?.aborted) return falha("falha_execucao");
    } catch {
      return falha("falha_execucao");
    }
    ativa = true;
    let cancelar;
    const cancelado = new Promise((resolver) => {
      if (!signal) return;
      cancelar = () => resolver({ abortado: true });
      try {
        signal.addEventListener("abort", cancelar, { once: true });
        if (signal.aborted) cancelar();
      } catch {
        resolver({ falhou: true });
      }
    });
    let timer;
    const timeout = new Promise((resolver) => { timer = setTimeout(() => resolver({ expirado: true }), prazoMs); });
    const resposta = (async () => {
      try {
        const dados = Buffer.from(audio);
        const prefixo = Buffer.allocUnsafe(4);
        prefixo.writeUInt32LE(dados.length);
        const aguardada = obterLinha().then(valor => ({ valor }), () => ({ falhou: true }));
        processo.stdin.write(prefixo);
        processo.stdin.write(dados);
        return await aguardada;
      } catch { return { falhou: true }; }
    })();
    let resultado;
    try {
      resultado = await Promise.race([resposta, timeout, cancelado]);
    } catch {
      resultado = { falhou: true };
    } finally {
      clearTimeout(timer);
      if (cancelar) {
        try { signal.removeEventListener("abort", cancelar); } catch { /* sinal externo inválido */ }
      }
    }
    ativa = false;
    if (resultado?.abortado || resultado?.expirado) {
      invalidar();
      return falha(resultado.abortado ? "falha_execucao" : "prazo_excedido");
    }
    if (estado === "fechado") return falha("motor_indisponivel");
    if (resultado?.falhou) {
      invalidar();
      return falha("falha_execucao");
    }
    if (estado !== "pronto") return falha("motor_indisponivel");
    const valor = resultado?.valor;
    const chaves = valor && typeof valor === "object" ? Object.keys(valor).sort() : [];
    if (valor?.estado === "transcrito" && chaves.join(",") === "estado,texto"
      && typeof valor.texto === "string" && valor.texto.trim()) return { estado: "transcrito", texto: valor.texto };
    if (valor?.estado === "sem_fala" && chaves.join(",") === "estado") return { estado: "sem_fala" };
    if (valor?.estado === "falha" && chaves.join(",") === "estado,motivo"
      && MOTIVOS.has(valor.motivo)) {
      if (valor.motivo !== "audio_invalido") invalidar();
      return falha(valor.motivo);
    }
    invalidar();
    return falha("falha_execucao");
  }

  return Object.freeze({ iniciar, motor, encerrar });
}
