import { spawn as iniciarProcesso } from "node:child_process";
import { fileURLToPath } from "node:url";

const PROCESSO = fileURLToPath(new URL("../../../scripts/captura-continua.py", import.meta.url));
const LIMITE_CONTROLE = 65_536;
const CABECALHO = 5;
const TIPO_CONTROLE = 0x4a;
const TIPO_BLOCO = 0x42;
const BYTES_POR_AMOSTRA = Object.freeze({ int16: 2, float32: 4 });
/** Folga para a rajada da fila e do pipe; acima disso, o driver não está entregando áudio de verdade. */
const MARGEM_DE_AUDIO_MS = 10_000;

const erroDe = (motivo) => Object.assign(new Error("captura_continua"), { motivo });

/** Separa quadros `tipo + uint32 LE + conteúdo`; devolve false na primeira violação. */
function criarLeitor(limiteDe, aoQuadro) {
  let pendente = Buffer.alloc(0);
  return (parte) => {
    pendente = pendente.length ? Buffer.concat([pendente, parte]) : parte;
    while (pendente.length >= CABECALHO) {
      const tipo = pendente[0];
      const tamanho = pendente.readUInt32LE(1);
      if (tamanho > limiteDe(tipo)) return false;
      if (pendente.length < CABECALHO + tamanho) break;
      const conteudo = pendente.subarray(CABECALHO, CABECALHO + tamanho);
      pendente = pendente.subarray(CABECALHO + tamanho);
      if (aoQuadro(tipo, conteudo) === false) return false;
    }
    return true;
  };
}

function lerControle(conteudo) {
  try {
    return JSON.parse(conteudo.toString("utf8"));
  } catch {
    return null;
  }
}

/**
 * Backend da porta de captura sobre o sounddevice, com um processo Python por descoberta e por fluxo.
 * Não escolhe dispositivo nem interpretador: o caminho do Python vem de quem compõe.
 */
export function criarBackendSounddevice({
  python, asio = false, script = PROCESSO, ambiente = process.env,
  prazoEncerramentoMs = 2000, prazoListagemMs = 15_000, spawn = iniciarProcesso,
  relogio = () => performance.now(),
} = {}) {
  if (typeof python !== "string" || !python.trim()) throw new TypeError("python_de_captura_invalido");

  function executar(args) {
    const processo = spawn(python, [script, ...args], {
      shell: false, windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
      env: { ...ambiente, ...(asio ? { SD_ENABLE_ASIO: "1" } : {}) },
    });
    // Escrever em um processo que já saiu não é falha nova: o `close` a informa.
    processo.stdin.on("error", () => {});
    return processo;
  }

  const matar = (processo) => processo.kill("SIGKILL");

  async function listar({ sinal } = {}) {
    if (sinal?.aborted) throw erroDe();
    return new Promise((resolver, rejeitar) => {
      let resposta;
      let processo;
      try {
        processo = executar(["--listar"]);
      } catch {
        return rejeitar(erroDe("backend_indisponivel"));
      }
      const interromper = () => matar(processo);
      const prazo = setTimeout(interromper, prazoListagemMs);
      sinal?.addEventListener("abort", interromper, { once: true });
      const concluir = (erro) => {
        clearTimeout(prazo);
        sinal?.removeEventListener("abort", interromper);
        if (erro) rejeitar(erro);
        else if (resposta?.tipo === "entradas") resolver(resposta.entradas);
        else rejeitar(erroDe(resposta?.motivo));
      };
      const receber = criarLeitor(() => LIMITE_CONTROLE, (tipo, conteudo) => {
        if (tipo !== TIPO_CONTROLE || resposta) return false;
        resposta = lerControle(conteudo);
        return resposta !== null;
      });
      processo.stdout.on("data", (parte) => { if (!receber(parte)) matar(processo); });
      processo.once("error", () => concluir(erroDe("backend_indisponivel")));
      processo.once("close", () => concluir());
    });
  }

  function abrir(pedido, { aoQuadros, aoFalha, sinal }) {
    return new Promise((resolver, rejeitar) => {
      if (sinal?.aborted) return rejeitar(erroDe());
      let processo;
      try {
        processo = executar(["--abrir", JSON.stringify(pedido)]);
      } catch {
        return rejeitar(erroDe("backend_indisponivel"));
      }
      const { canais, formato } = pedido;
      const limiteBloco = CABECALHO + formato.quadrosPorBloco * canais.length * BYTES_POR_AMOSTRA[formato.representacao];
      let aberta = false;
      let iniciada = false;
      let encerrando = false;
      let terminada = false;
      let motivo;
      let inicio;
      let audioMs = 0;
      const fechado = new Promise((concluir) => processo.once("close", () => concluir()));

      const cancelar = () => {
        encerrando = true;
        matar(processo);
        rejeitar(erroDe());
      };
      sinal?.addEventListener("abort", cancelar, { once: true });

      function terminar(causa) {
        if (terminada || encerrando) return;
        terminada = true;
        if (aberta) aoFalha(causa ?? "captura_interrompida");
        else rejeitar(erroDe(causa));
        sinal?.removeEventListener("abort", cancelar);
        matar(processo);
      }

      function fechar() {
        if (!encerrando) {
          encerrando = true;
          processo.stdin.end();
          const prazo = setTimeout(() => matar(processo), prazoEncerramentoMs);
          fechado.then(() => clearTimeout(prazo));
        }
        return fechado;
      }

      function iniciar() {
        if (iniciada || encerrando || terminada) return;
        iniciada = true;
        inicio = relogio();
        processo.stdin.write("iniciar\n");
      }

      const receber = criarLeitor((tipo) => (tipo === TIPO_BLOCO ? limiteBloco : LIMITE_CONTROLE), (tipo, conteudo) => {
        if (encerrando || terminada) return true;
        if (tipo === TIPO_BLOCO) {
          if (!iniciada || conteudo.length < CABECALHO) return false;
          audioMs += (formato.quadrosPorBloco * 1000) / formato.taxa;
          if (audioMs > 1.5 * (relogio() - inicio) + MARGEM_DE_AUDIO_MS) {
            terminar("audio_acima_do_tempo_real");
            return true;
          }
          aoQuadros({
            sequencia: conteudo.readUInt32LE(0), perda: conteudo[4] !== 0, dados: conteudo.subarray(CABECALHO),
          });
          return true;
        }
        const mensagem = tipo === TIPO_CONTROLE ? lerControle(conteudo) : null;
        if (mensagem?.tipo === "falha") {
          motivo = mensagem.motivo;
          return true;
        }
        if (mensagem?.tipo !== "aberta" || aberta) return false;
        aberta = true;
        sinal?.removeEventListener("abort", cancelar);
        resolver({ formato: mensagem.formato, iniciar, fechar });
        return true;
      });

      processo.stdout.on("data", (parte) => { if (!receber(parte)) terminar(); });
      processo.once("error", () => terminar("backend_indisponivel"));
      // `close` só ocorre depois de lida toda a saída.
      processo.once("close", () => terminar(motivo));
    });
  }

  return Object.freeze({ listar, abrir });
}
