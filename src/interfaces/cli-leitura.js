import { fork } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { comandosPiloto } from "./cli-piloto.js";

const WORKER_PATH = fileURLToPath(new URL("./cli-leitura-worker.js", import.meta.url));
const PRAZO_DESCONEXAO_MS = 500;
const GRACE_TERMINO_MS = 500;
const TAMANHO_MAXIMO_RESPOSTA = 65_536;

function enderecoValido(endereco) {
  return typeof endereco === "string" && endereco.length > 0 && endereco.length <= 253
    && endereco.trim() === endereco && !/[\s/@\\?#]/.test(endereco)
    && !/^[a-z][a-z\d+.-]*:\/\//i.test(endereco);
}

export function analisarArgumentos(argv) {
  if (!Array.isArray(argv) || argv[0] !== "observar") throw new TypeError("argumentos_invalidos");
  const valores = new Map();
  for (let i = 1; i < argv.length; i += 2) {
    const chave = argv[i];
    if (!["--endereco", "--canal", "--aux", "--prazo-ms"].includes(chave)
      || valores.has(chave) || typeof argv[i + 1] !== "string" || argv[i + 1].startsWith("--")) {
      throw new TypeError("argumentos_invalidos");
    }
    valores.set(chave, argv[i + 1]);
  }
  if (valores.size !== 4) throw new TypeError("argumentos_invalidos");
  const endereco = valores.get("--endereco");
  const canal = Number(valores.get("--canal"));
  const aux = Number(valores.get("--aux"));
  const prazoObservacaoMs = Number(valores.get("--prazo-ms"));
  if (!enderecoValido(endereco)
    || !/^(?:[1-9]|1\d|2[0-4])$/.test(valores.get("--canal"))
    || !/^(?:[1-9]|10)$/.test(valores.get("--aux"))
    || !/^(?:[0-9]+)$/.test(valores.get("--prazo-ms"))
    || !Number.isSafeInteger(prazoObservacaoMs) || prazoObservacaoMs < 250 || prazoObservacaoMs > 60_000) {
    throw new TypeError("argumentos_invalidos");
  }
  return {
    endereco,
    indiceCanal: canal - 1,
    indiceAux: aux - 1,
    prazoObservacaoMs,
    prazoDesconexaoMs: PRAZO_DESCONEXAO_MS,
    mesa: "cli-piloto",
  };
}

function ambienteFilho(ambiente) {
  const permitido = new Set(["PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP"]);
  return Object.fromEntries(Object.entries(ambiente).filter(([chave]) => permitido.has(chave.toUpperCase())));
}

function esperarFechamento(child, ms) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve(true);
    const timer = setTimeout(() => finalizar(false), ms);
    const aoFechar = () => finalizar(true);
    function finalizar(fechou) {
      clearTimeout(timer);
      child.off("close", aoFechar);
      resolve(fechou);
    }
    child.once("close", aoFechar);
  });
}

function envelopeFalha(motivo, encerramento = "incerto") {
  return { observacoes: null, status: null, encerramento, motivo };
}

function respostaValida(resposta) {
  if (!resposta || typeof resposta !== "object" || Array.isArray(resposta)
    || Object.keys(resposta).some((chave) => !["observacoes", "status", "encerramento", "motivo"].includes(chave))
    || !["confirmado", "incerto"].includes(resposta.encerramento)
    || !(resposta.status === null || (typeof resposta.status === "string" && resposta.status.length <= 32))
    || !(resposta.observacoes === null || (resposta.observacoes && typeof resposta.observacoes === "object"
      && !Array.isArray(resposta.observacoes)))) return null;
  const chavesObservacao = ["mute", "fader", "muteEnvio", "nivelEnvio"];
  if (resposta.encerramento === "confirmado" && (resposta.status !== "OPEN" || !resposta.observacoes
    || !chavesObservacao.every((chave) => Object.hasOwn(resposta.observacoes, chave)))) return null;
  if (resposta.observacoes && Object.keys(resposta.observacoes).some((chave) => !chavesObservacao.includes(chave))) return null;
  if (resposta.observacoes) {
    for (const observacao of Object.values(resposta.observacoes)) {
      if (!observacao || typeof observacao !== "object" || Array.isArray(observacao)
        || !["observado", "desconhecido", "desatualizado"].includes(observacao.situacao)
        || typeof observacao.campo !== "string" || observacao.campo.length > 32
        || !observacao.alvo || typeof observacao.alvo !== "object" || Array.isArray(observacao.alvo)
        || Object.keys(observacao.alvo).some((chave) => !["mesa", "canal", "saida"].includes(chave))
        || Object.values(observacao.alvo).some((valor) => typeof valor !== "string" || valor.length > 64)
        || Object.keys(observacao).some((chave) => !["alvo", "campo", "situacao", "valor", "unidade", "geracao", "recebidoEm"].includes(chave))) return null;
      if (observacao.situacao === "observado") {
        if (!(typeof observacao.valor === "boolean" || (typeof observacao.valor === "number" && Number.isFinite(observacao.valor)))
          || (observacao.unidade !== undefined && (typeof observacao.unidade !== "string" || observacao.unidade.length > 32))
          || (observacao.geracao !== undefined && (typeof observacao.geracao !== "string" || observacao.geracao.length > 128))
          || (observacao.recebidoEm !== undefined && !Number.isFinite(observacao.recebidoEm))) return null;
      }
    }
  }
  if (resposta.motivo !== undefined && (typeof resposta.motivo !== "string" || resposta.motivo.length > 64)) return null;
  const observacoes = resposta.observacoes && structuredClone(resposta.observacoes);
  if (observacoes) for (const observacao of Object.values(observacoes)) {
    if (observacao.situacao !== "observado") delete observacao.valor;
  }
  return {
    observacoes,
    status: resposta.status,
    encerramento: resposta.encerramento,
    ...(resposta.motivo ? { motivo: resposta.motivo } : {}),
  };
}

/** Supervisão exposta para testes; produção fixa fork e worker no entrypoint. */
export async function supervisionarLeitura(params, {
  forkProcess = fork,
  workerPath = WORKER_PATH,
  ambiente = process.env,
  prazoMs = params.prazoObservacaoMs + 3000,
  sinalAbortar,
} = {}) {
  let child;
  try {
    child = forkProcess(workerPath, [], {
      cwd: process.cwd(),
      env: ambienteFilho(ambiente),
      shell: false,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
      serialization: "json",
    });
  } catch {
    return { resultado: envelopeFalha("falha_ao_iniciar_processo"), codigo: 1 };
  }

  return new Promise((resolve) => {
    let resposta;
    let bytesResposta = 0;
    let erroProcesso = false;
    let duplicada = false;
    let resolvido = false;
    let terminando = false;
    let temporizador;
    let abortListener;
    const limpar = () => {
      clearTimeout(temporizador);
      if (sinalAbortar && abortListener) sinalAbortar.removeEventListener("abort", abortListener);
    };
    const concluir = (resultado, codigo) => {
      if (resolvido) return;
      resolvido = true;
      limpar();
      resolve({ resultado, codigo });
    };
    const terminarAposPrazo = async (motivo) => {
      if (resolvido || terminando) return;
      terminando = true;
      try { child.kill("SIGTERM"); } catch { /* encerramento pode já estar em curso */ }
      const fechouGracioso = await esperarFechamento(child, GRACE_TERMINO_MS);
      if (!fechouGracioso) {
        try { child.kill("SIGKILL"); } catch { /* estado final continua incerto */ }
        await esperarFechamento(child, GRACE_TERMINO_MS);
      }
      concluir(envelopeFalha(motivo), 1);
    };
    const iniciarPrazo = (motivo) => { void terminarAposPrazo(motivo); };

    child.on("message", (mensagem, handle) => {
      if (handle !== undefined) { duplicada = true; return; }
      let serializado;
      try { serializado = JSON.stringify(mensagem); } catch { duplicada = true; return; }
      bytesResposta += Buffer.byteLength(serializado ?? "");
      if (bytesResposta > TAMANHO_MAXIMO_RESPOSTA || resposta !== undefined) duplicada = true;
      else resposta = mensagem;
    });
    child.once("error", () => { erroProcesso = true; });
    child.once("close", (codigoSaida) => {
      if (resolvido || terminando) return;
      if (erroProcesso) return concluir(envelopeFalha("erro_no_processo"), 1);
      if (duplicada) return concluir(envelopeFalha("resposta_ipc_invalida"), 1);
      if (resposta === undefined) return concluir(envelopeFalha("processo_sem_resposta"), 1);
      if (codigoSaida !== 0) return concluir(envelopeFalha("processo_falhou"), 1);
      const respostaSegura = respostaValida(resposta);
      if (!respostaSegura || !Object.hasOwn(resposta, "observacoes") || !Object.hasOwn(resposta, "status")) {
        return concluir(envelopeFalha("resposta_ipc_invalida"), 1);
      }
      if (respostaSegura.encerramento !== "confirmado") return concluir(respostaSegura, 1);
      concluir(respostaSegura, 0);
    });
    if (sinalAbortar) {
      abortListener = () => iniciarPrazo("interrompido");
      if (sinalAbortar.aborted) abortListener();
      else sinalAbortar.addEventListener("abort", abortListener, { once: true });
    }
    temporizador = setTimeout(() => iniciarPrazo("prazo_supervisao"), prazoMs);
    if (resolvido) { limpar(); return; }
    try { child.send(params); } catch { void terminarAposPrazo("falha_ipc"); }
  });
}

function falhaResultado(motivo) {
  return envelopeFalha(motivo);
}

export async function executarCli(argv, {
  stdin = process.stdin,
  stdout = process.stdout,
  forkProcess = fork,
  workerPath = WORKER_PATH,
  ambiente = process.env,
  sinalAbortar,
} = {}) {
  const comando = Array.isArray(argv) ? comandosPiloto.get(argv[0]) : undefined;
  if (comando) return comando(argv, { stdin, stdout, sinalAbortar });
  let resultado;
  let codigo = 1;
  try {
    const params = analisarArgumentos(argv);
    ({ resultado, codigo } = await supervisionarLeitura(params, {
      forkProcess, workerPath, ambiente, sinalAbortar,
    }));
    resultado = {
      ...resultado,
      alvo: {
        mesa: params.mesa,
        endereco: params.endereco,
        canal: params.indiceCanal + 1,
        aux: params.indiceAux + 1,
      },
    };
  } catch {
    resultado = falhaResultado("argumentos_invalidos");
  }
  stdout.write(`${JSON.stringify(resultado)}\n`);
  return codigo;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const argv = process.argv.slice(2);
  const abortar = new AbortController();
  const abortarPorSinal = () => abortar.abort();
  process.once("SIGINT", abortarPorSinal);
  process.once("SIGTERM", abortarPorSinal);
  executarCli(argv, { sinalAbortar: abortar.signal })
    .then((codigo) => {
      process.exitCode = codigo;
      // O processo de controle possui o fork. Confirma a saída antes de eliminar
      // temporizadores de reconexão que o fork pode conservar após prazo incerto.
      if (argv[0] === "controlar-retorno") process.stdout.write("", () => process.exit(codigo));
    })
    .finally(() => {
      process.removeListener("SIGINT", abortarPorSinal);
      process.removeListener("SIGTERM", abortarPorSinal);
    });
}
