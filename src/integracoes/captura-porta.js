import { randomUUID } from "node:crypto";

const BYTES_POR_AMOSTRA = Object.freeze({ int16: 2, float32: 4 });
const MOTIVOS_DO_BACKEND = new Set([
  "backend_indisponivel", "dispositivo_ausente", "permissao_negada", "sobrecarga_de_captura",
  "desconexao", "captura_interrompida", "audio_acima_do_tempo_real", "falha_dispositivo_audio",
]);
const inteiroEntre = (valor, minimo, maximo) => Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo;
const texto = (valor) => typeof valor === "string" && valor.trim() !== "";
const recusado = (motivo) => ({ estado: "recusado", motivo });
const falha = (motivo) => ({ estado: "falha", motivo });
const motivoDoBackend = (motivo, padrao) => MOTIVOS_DO_BACKEND.has(motivo) ? motivo : padrao;

/** Devolve uma cópia do pedido válido ou o motivo da recusa, sem consultar o backend. */
function conferirPedido(pedido) {
  const { entrada, canais, formato } = pedido ?? {};
  if (!texto(entrada)) return { motivo: "entrada_invalida" };
  if (!Array.isArray(canais) || !canais.length || !canais.every((via) => inteiroEntre(via, 1, 64))
    || new Set(canais).size !== canais.length) return { motivo: "canais_invalidos" };
  const { taxa, representacao, quadrosPorBloco } = formato ?? {};
  if (!inteiroEntre(taxa, 8_000, 192_000) || !Object.hasOwn(BYTES_POR_AMOSTRA, representacao)
    || !inteiroEntre(quadrosPorBloco, 1, taxa)) return { motivo: "formato_invalido" };
  return { entrada, canais: [...canais], formato: { taxa, representacao, quadrosPorBloco } };
}

function copiarEntrada(entrada) {
  const { identificador, nome = null, api = null, canais = null, taxas = null, padrao } = entrada ?? {};
  if (!texto(identificador) || (nome !== null && typeof nome !== "string") || (api !== null && typeof api !== "string")
    || (canais !== null && !inteiroEntre(canais, 1, Number.MAX_SAFE_INTEGER))
    || (taxas !== null && !(Array.isArray(taxas) && taxas.every((taxa) => inteiroEntre(taxa, 1, Number.MAX_SAFE_INTEGER))))) {
    return null;
  }
  return { identificador, nome, api, canais, taxas: taxas && [...taxas], ...(padrao === true && { padrao }) };
}

/** Separa o PCM intercalado em uma cópia por via pedida. */
function separarVias(dados, vias, bytes) {
  const origem = Buffer.from(dados.buffer, dados.byteOffset, dados.byteLength);
  const quadros = dados.byteLength / (vias * bytes);
  return Array.from({ length: vias }, (_, posicao) => {
    const destino = Buffer.alloc(quadros * bytes);
    for (let quadro = 0; quadro < quadros; quadro += 1) {
      const inicio = (quadro * vias + posicao) * bytes;
      origem.copy(destino, quadro * bytes, inicio, inicio + bytes);
    }
    return destino;
  });
}

async function liberar(fluxo) {
  try {
    await fluxo?.fechar();
    return true;
  } catch {
    return false;
  }
}

/** Porta comum de captura: uma execução por instância, sem escolher dispositivo nem tratar o áudio. */
export function criarCapturadorAudio({ backend } = {}) {
  if (typeof backend?.abrir !== "function") throw new TypeError("backend_de_captura_invalido");
  const liberacoes = new Map();
  let estado = "inativa";
  let atual;

  async function listarEntradas({ sinal } = {}) {
    if (typeof backend.listar !== "function") return falha("descoberta_nao_suportada");
    try {
      const observadas = await backend.listar({ sinal });
      const entradas = Array.isArray(observadas) ? observadas.map(copiarEntrada) : [null];
      return entradas.includes(null) ? falha("descoberta_invalida") : { estado: "ok", entradas };
    } catch (erro) {
      return falha(motivoDoBackend(erro?.motivo, "falha_descoberta"));
    }
  }

  function finalizar(sessao, estadoFinal, motivo) {
    if (sessao.fim) return;
    const entregava = sessao.capturando;
    sessao.fim = { estado: estadoFinal, motivo };
    estado = estadoFinal;
    sessao.sinal?.removeEventListener("abort", sessao.cancelar);
    sessao.controle.abort();
    const liberacao = liberar(sessao.fluxo).then((liberado) => {
      if (atual === sessao) atual = undefined;
      if (!liberado && !atual) estado = "falhou";
      return liberado;
    });
    liberacoes.set(sessao.execucao, liberacao);
    if (entregava) {
      try { sessao.aoEncerrar?.({ execucao: sessao.execucao, estado: estadoFinal, motivo }); } catch { /* já encerrada */ }
    }
  }

  function receber(sessao, { sequencia, perda, dados } = {}) {
    if (sessao.fim || !sessao.capturando) return;
    const { canais, formato } = sessao;
    const bytes = BYTES_POR_AMOSTRA[formato.representacao];
    if (perda || sequencia !== sessao.sequencia + 1) {
      return finalizar(sessao, "interrompida", "descontinuidade_de_captura");
    }
    if (!(dados instanceof Uint8Array) || dados.byteLength !== formato.quadrosPorBloco * canais.length * bytes) {
      return finalizar(sessao, "interrompida", "bloco_de_captura_incompleto");
    }
    sessao.sequencia = sequencia;
    const blocos = separarVias(dados, canais.length, bytes);
    const falharConsumidor = () => finalizar(sessao, "interrompida", "falha_consumidor");
    for (const [posicao, canal] of canais.entries()) {
      if (sessao.fim) return;
      try {
        const retorno = sessao.aoBloco(Object.freeze({
          execucao: sessao.execucao, sequencia, canal, dados: blocos[posicao],
        }));
        retorno?.then?.(undefined, falharConsumidor);
      } catch {
        falharConsumidor();
      }
    }
  }

  async function abrir(sessao, pedido) {
    const descoberta = await listarEntradas({ sinal: sessao.controle.signal });
    if (sessao.fim) return;
    if (descoberta.estado !== "ok") return descoberta;
    const candidatas = descoberta.entradas.filter(({ identificador }) => identificador === pedido.entrada);
    if (!candidatas.length) return recusado("entrada_nao_encontrada");
    if (candidatas.length > 1) return recusado("entrada_ambigua");
    const [entrada] = candidatas;
    if (entrada.canais === null) return recusado("canais_desconhecidos");
    if (pedido.canais.some((via) => via > entrada.canais)) return recusado("canal_fora_da_faixa");
    if (entrada.taxas && !entrada.taxas.includes(pedido.formato.taxa)) return recusado("formato_nao_suportado");

    try {
      const fluxo = await backend.abrir(
        { entrada: entrada.identificador, canais: [...pedido.canais], formato: { ...pedido.formato } },
        {
          aoQuadros: (quadros) => receber(sessao, quadros),
          aoFalha: (motivo) => finalizar(sessao, sessao.capturando ? "interrompida" : "falhou",
            motivoDoBackend(motivo, "falha_dispositivo_audio")),
          sinal: sessao.controle.signal,
        },
      );
      // Abertura concluída depois do cancelamento ou da falha: nada é entregue.
      if (sessao.fim) {
        if (!await liberar(fluxo) && !atual) estado = "falhou";
        return;
      }
      sessao.fluxo = fluxo;
      const negociado = fluxo?.formato;
      if (typeof fluxo?.iniciar !== "function" || typeof fluxo.fechar !== "function") {
        return falha("falha_abertura");
      }
      if (negociado?.taxa !== pedido.formato.taxa || negociado.representacao !== pedido.formato.representacao
        || negociado.quadrosPorBloco !== pedido.formato.quadrosPorBloco || negociado.canais !== pedido.canais.length) {
        return falha("formato_negociado_divergente");
      }
      sessao.capturando = true;
      estado = "capturando";
      fluxo.iniciar();
    } catch (erro) {
      return falha(motivoDoBackend(erro?.motivo, "falha_abertura"));
    }
  }

  async function iniciarCaptura(pedido, { aoBloco, aoEncerrar, sinal } = {}) {
    if (typeof aoBloco !== "function") return recusado("consumidor_invalido");
    const conferido = conferirPedido(pedido);
    if (conferido.motivo) return recusado(conferido.motivo);
    if (sinal?.aborted) return { estado: "cancelado" };
    if (atual) return recusado("captura_em_andamento");

    const anterior = estado;
    const sessao = atual = {
      execucao: randomUUID(), controle: new AbortController(), sequencia: 0, capturando: false,
      canais: conferido.canais, formato: conferido.formato, aoBloco, aoEncerrar, sinal,
    };
    sessao.cancelar = () => finalizar(sessao, "encerrada", "cancelada");
    estado = "iniciando";
    const interrompida = new Promise((resolver) => sessao.controle.signal.addEventListener("abort", resolver, { once: true }));
    sinal?.addEventListener("abort", sessao.cancelar, { once: true });

    const problema = await Promise.race([abrir(sessao, conferido), interrompida.then(() => undefined)]);
    if (sessao.fim) {
      // O início só responde depois de liberar o que abriu.
      await liberacoes.get(sessao.execucao);
      return sessao.fim.estado === "encerrada" ? { estado: "cancelado" } : falha(sessao.fim.motivo);
    }
    if (problema) {
      // Recusa não abre fluxo nem cria execução.
      if (problema.estado === "recusado") {
        sinal?.removeEventListener("abort", sessao.cancelar);
        atual = undefined;
        estado = anterior;
      } else {
        finalizar(sessao, "falhou", problema.motivo);
        await liberacoes.get(sessao.execucao);
      }
      return problema;
    }
    return {
      estado: "capturando", execucao: sessao.execucao,
      formato: { ...sessao.formato, canais: [...sessao.canais], organizacao: "separada" },
    };
  }

  async function encerrarCaptura(execucao) {
    if (atual && atual.execucao === execucao) finalizar(atual, "encerrada", "solicitado");
    const liberacao = liberacoes.get(execucao);
    if (!liberacao) return recusado("execucao_desconhecida");
    return await liberacao ? { estado: "encerrada" } : falha("falha_ao_liberar");
  }

  return Object.freeze({ listarEntradas, iniciarCaptura, encerrarCaptura, estado: () => estado });
}
