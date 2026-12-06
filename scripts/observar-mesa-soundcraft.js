import { pathToFileURL } from "node:url";
import { criarFonteObservacoesCanalSoundcraft } from "../src/integracoes/adapters/soundcraft-ui-observacoes.js";
import { criarProjecaoObservacoesMesa } from "../src/integracoes/projecao-observacoes-mesa.js";

const INDICE_VALIDO = /^(?:0|[1-9]\d?)$/;
const PRAZO_MINIMO_MS = 250;
const PRAZO_MAXIMO_MS = 60_000;

function validarEntrada({ endereco, indice, prazoMs }) {
  if (typeof endereco !== "string" || endereco.trim() === "" || /[\s/@?#]/.test(endereco)) {
    throw new TypeError("endereco_invalido");
  }
  if (typeof indice !== "string" && typeof indice !== "number") throw new TypeError("indice_invalido");
  if (!INDICE_VALIDO.test(String(indice)) || Number(indice) > 23) throw new TypeError("indice_invalido");
  if (!Number.isSafeInteger(prazoMs) || prazoMs < PRAZO_MINIMO_MS || prazoMs > PRAZO_MAXIMO_MS) {
    throw new TypeError("prazo_invalido");
  }
  return { endereco, indice: Number(indice), prazoMs };
}

function validarIndices({ endereco, indice, indices, prazoMs }) {
  if (indices === undefined) return [validarEntrada({ endereco, indice, prazoMs }).indice];
  if (indice !== undefined || !Array.isArray(indices) || indices.length === 0 || indices.length > 24) {
    throw new TypeError("indices_invalidos");
  }
  const validados = Array.from(indices, (item) => validarEntrada({ endereco, indice: item, prazoMs }).indice);
  if (new Set(validados).size !== validados.length) throw new TypeError("indices_invalidos");
  return validados;
}

/** Executa observação limitada. As funções de rede são sempre fornecidas pelo chamador. */
export async function observarMesaSoundcraft({ endereco, indice, indices, prazoMs, conn, abrir, fechar, agora = Date.now }) {
  const selecionados = validarIndices({ endereco, indice, indices, prazoMs });
  if (!conn || typeof abrir !== "function" || typeof fechar !== "function" || typeof agora !== "function") {
    throw new TypeError("dependencias_invalidas");
  }

  const alvosPorIndice = Object.fromEntries(selecionados.map((item) => [item, {
    mesa: "soundcraft-ui", canal: `indice-${item}`,
  }]));
  const projecaoBase = criarProjecaoObservacoesMesa();
  const ultimasPorCampo = new Map();
  const projecao = {
    abrirGeracao: (geracao) => projecaoBase.abrirGeracao(geracao),
    desconectar: (geracao) => projecaoBase.desconectar(geracao),
    receberMute(entradaMute) {
      const aceito = projecaoBase.receberMute(entradaMute);
      if (aceito) ultimasPorCampo.set(`${entradaMute.alvo.canal}:mute`, {
        valor: entradaMute.valor, recebidoEm: entradaMute.recebidoEm,
      });
      return aceito;
    },
    receberFader(entradaFader) {
      const aceito = projecaoBase.receberFader(entradaFader);
      if (aceito) ultimasPorCampo.set(`${entradaFader.alvo.canal}:fader`, {
        valor: entradaFader.valor, unidade: entradaFader.unidade, recebidoEm: entradaFader.recebidoEm,
      });
      return aceito;
    },
    consultar: (...args) => projecaoBase.consultar(...args),
  };
  let sequencia = 0;
  const ponte = criarFonteObservacoesCanalSoundcraft({
    conn,
    projecao,
    alvosPorIndice,
    gerarGeracao: () => `diagnostico-${++sequencia}`,
    agora,
  });
  let timer;
  let timerFechamento;
  let falhaAbertura = false;
  let estadoTransporte = "nao_aberto";
  let abriu = false;
  let assinaturaStatus;
  let fechamento = "nao_iniciado";
  try {
    assinaturaStatus = conn.status$.subscribe({
      next(evento) {
        if (evento?.type === "OPEN") { estadoTransporte = "aberto"; abriu = true; }
        else if (evento?.type === "ERROR") estadoTransporte = "erro";
        else if (evento?.type === "CLOSE" && estadoTransporte !== "erro") estadoTransporte = "desconectado";
      },
      error() { estadoTransporte = "erro"; },
      complete() { if (estadoTransporte === "aberto") estadoTransporte = "desconectado"; },
    });
    if (!ponte.iniciar()) throw new Error("fonte_indisponivel");
    const conexao = Promise.resolve().then(() => abrir(endereco));
    conexao.catch(() => { falhaAbertura = true; });
    await new Promise((resolve) => { timer = setTimeout(resolve, prazoMs); });
  } finally {
    clearTimeout(timer);
    ponte.parar();
    try { assinaturaStatus?.unsubscribe(); } catch { estadoTransporte = "erro"; }
    try {
      fechamento = await Promise.race([
        Promise.resolve().then(() => fechar()).then(() => "fechado", () => "rejeitado"),
        new Promise((resolve) => { timerFechamento = setTimeout(() => resolve("prazo_esgotado"), 500); }),
      ]);
      if (fechamento !== "fechado") fechamento = "incerto";
    } catch { fechamento = "incerto"; }
    clearTimeout(timerFechamento);
  }
  const observacoes = selecionados.flatMap((item) => ["mute", "fader"].map((campo) => {
    const alvo = alvosPorIndice[item];
    const registro = projecao.consultar(alvo, campo);
    const leitura = ultimasPorCampo.get(`${alvo.canal}:${campo}`);
    return {
      indice: item,
      campo,
      situacao: registro.situacao,
      ...(leitura ? {
        ultimaObservacao: {
          valor: leitura.valor,
          ...(leitura.unidade ? { unidade: leitura.unidade } : {}),
          recebidoEm: leitura.recebidoEm,
        },
      } : {}),
    };
  }));
  const resultado = falhaAbertura ? "falha_conexao"
    : !abriu ? "conexao_nao_aberta"
      : estadoTransporte === "erro" ? "transporte_com_erro"
        : estadoTransporte === "desconectado" ? "transporte_desconectado"
          : fechamento !== "fechado" ? "fechamento_incerto"
            : "prazo_encerrado";
  return { resultado, transporte: estadoTransporte, fechamento, observacoes };
}

function argumentosCli(argv) {
  const valores = {};
  for (let i = 0; i < argv.length; i += 1) {
    const nome = argv[i];
    if (!["--endereco", "--indice", "--indices", "--prazo-ms"].includes(nome) || valores[nome]) {
      throw new TypeError("argumentos_invalidos");
    }
    valores[nome] = argv[++i];
    if (!valores[nome]) throw new TypeError("argumentos_invalidos");
  }
  if (Object.keys(valores).length !== 3) throw new TypeError("argumentos_invalidos");
  return {
    endereco: valores["--endereco"],
    indice: valores["--indice"],
    indices: valores["--indices"]?.split(","),
    prazoMs: Number(valores["--prazo-ms"]),
  };
}

async function principal(argv) {
  const parametros = argumentosCli(argv);
  validarIndices(parametros);
  const { conectarSomenteParaObservacao } = await import("../src/integracoes/adapters/soundcraft-ui-diagnostico-rede.js");
  const resultado = await conectarSomenteParaObservacao(parametros);
  process.stdout.write(`${JSON.stringify(resultado)}\n`);
  process.exitCode = codigoSaidaDiagnostico(resultado?.resultado);
}

export function codigoSaidaDiagnostico(resultado) {
  return resultado === "prazo_encerrado" ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal(process.argv.slice(2)).catch((erro) => {
    process.stderr.write(`${erro instanceof TypeError ? erro.message : "diagnostico_falhou"}\n`);
    process.exitCode = 1;
  });
}
