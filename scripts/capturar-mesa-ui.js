import { appendFileSync, closeSync, mkdirSync, openSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { ALIVE, escopoTraco, FORMATO_TRACO, LIMITE_MENSAGENS, MAX_BYTES_TRACO, projetarMensagem } from "./traco-mesa-ui.js";

const ESCRITA = /^(SETD|SETS)\^([A-Za-z0-9_.]+)\^(.+)$/s;
const NOME = /\.(name|prname)$/;

function aberto(ws) {
  return new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error("conexao_falhou")), { once: true });
  });
}

function mesmoValor(a, b) {
  const x = Number(a);
  const y = Number(b);
  return Number.isFinite(x) && Number.isFinite(y) ? x === y : a === b;
}

/**
 * Captura o tráfego bruto de uma Ui em JSONL. Somente leitura, exceto o ALIVE de manutenção da
 * conexão e, se `escrever` for dado, uma escrita reversível em um único caminho, com restauração
 * e conferência por um segundo cliente. Nomes (`*.name`) são mascarados salvo `bruto: true`.
 */
export async function capturarMesaUi({
  endereco, saida, duracaoMs = 60_000, aliveMs = 1_000, escrever = null, janelaMs = 1_500,
  silencioMs = 500, bruto = false, aoEvento = () => {},
}) {
  let escritaPedida = null;
  if (escrever !== null) {
    const partes = ESCRITA.exec(escrever);
    if (!partes) throw new TypeError("escrita_invalida");
    escritaPedida = { tipo: partes[1], chave: partes[2], valor: partes[3] };
  }
  if (saida) {
    mkdirSync(dirname(saida), { recursive: true });
    writeFileSync(saida, "");
  }

  const inicio = Date.now();
  const rotulos = new Map();
  const estado = new Map();
  const contagem = { texto: 0, binario: 0, naoDados: 0 };
  const prefixos = new Map();
  const alivesRecebidos = [];
  let ultimoQuadro = Date.now();
  let janelaEscrita = null;
  const eco = { A: false, B: false };
  const aberturas = {};

  const mascarar = (linha) => {
    const m = ESCRITA.exec(linha);
    if (bruto || !m || !NOME.test(m[2]) || m[3] === "") return linha;
    if (!rotulos.has(m[3])) rotulos.set(m[3], `nome-${rotulos.size + 1}`);
    return `${m[1]}^${m[2]}^${rotulos.get(m[3])}`;
  };
  const registrar = (cliente, direcao, tipo, frame) => {
    const registro = { ms: Date.now() - inicio, cliente, direcao, tipo, frame };
    if (saida) appendFileSync(saida, `${JSON.stringify(registro)}\n`);
    aoEvento(registro);
  };

  function receber(cliente, dados) {
    ultimoQuadro = Date.now();
    if (typeof dados !== "string") {
      contagem.binario += 1;
      registrar(cliente, "entrada", "binario", `${dados.byteLength ?? dados.size ?? "?"} bytes`);
      return;
    }
    contagem.texto += 1;
    if (!dados.startsWith("3:::")) {
      contagem.naoDados += 1;
      const p = dados.slice(0, 12);
      prefixos.set(p, (prefixos.get(p) ?? 0) + 1);
      registrar(cliente, "entrada", "texto", dados);
      return;
    }
    const corpo = dados.slice(4);
    if (corpo === "ALIVE") alivesRecebidos.push(Date.now() - inicio);
    registrar(cliente, "entrada", "texto", `3:::${corpo.split("\n").map(mascarar).join("\n")}`);
    for (const linha of corpo.split("\n")) {
      const m = ESCRITA.exec(linha);
      if (!m) continue;
      estado.set(m[2], m[3]);
      if (janelaEscrita && m[2] === janelaEscrita.chave && mesmoValor(m[3], janelaEscrita.valor)) eco[cliente] = true;
    }
  }

  async function conectar(cliente) {
    const ws = new WebSocket(`ws://${endereco}`);
    ws.addEventListener("message", (e) => receber(cliente, e.data));
    ws.addEventListener("close", (e) => registrar(cliente, "evento", "texto", `close code=${e.code}`));
    await aberto(ws);
    registrar(cliente, "evento", "texto", "open");
    const timer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send("3:::ALIVE");
        registrar(cliente, "saida", "texto", "3:::ALIVE");
      }
    }, aliveMs);
    aberturas[cliente] = { ws, timer };
    return ws;
  }

  const resultado = { escrita: null };
  try {
    const a = await conectar("A");
    if (escritaPedida) await conectar("B");

    if (escritaPedida) {
      while (Date.now() - ultimoQuadro < silencioMs || estado.size === 0) {
        if (Date.now() - inicio > 15_000) throw new Error("dump_nao_estabilizou");
        await esperar(50);
      }
      const original = estado.get(escritaPedida.chave);
      if (original === undefined) throw new Error("valor_inicial_desconhecido");
      const enviar = (valor) => {
        janelaEscrita = { chave: escritaPedida.chave, valor };
        eco.A = false;
        eco.B = false;
        const frame = `3:::${escritaPedida.tipo}^${escritaPedida.chave}^${valor}`;
        a.send(frame);
        registrar("A", "saida", "texto", frame);
        return esperar(janelaMs);
      };
      await enviar(escritaPedida.valor);
      const aplicada = { ecoAoEmissor: eco.A, repasseAoObservador: eco.B };
      await enviar(original);
      const restaurada = eco.A || eco.B;
      janelaEscrita = null;
      resultado.escrita = {
        chave: escritaPedida.chave, original, enviado: escritaPedida.valor, ...aplicada,
        restauracaoObservada: restaurada,
        restaurarManualmente: restaurada ? null : `${escritaPedida.tipo}^${escritaPedida.chave}^${original}`,
      };
    }
    const restante = duracaoMs - (Date.now() - inicio);
    if (restante > 0) await esperar(restante);
  } finally {
    for (const { ws, timer } of Object.values(aberturas)) {
      clearInterval(timer);
      try { ws.close(); } catch { /* já fechado */ }
    }
  }

  const intervalos = alivesRecebidos.slice(1).map((t, i) => t - alivesRecebidos[i]);
  return {
    duracaoMs: Date.now() - inicio,
    chaves: estado.size,
    mensagens: contagem,
    prefixosNaoDados: Object.fromEntries(prefixos),
    aliveDaMesaMs: intervalos.length ? Math.round(intervalos.reduce((s, v) => s + v, 0) / intervalos.length) : null,
    ...resultado,
  };
}

function destinoTraco(endereco, autorizado) {
  if (typeof endereco !== "string" || !/^(?:[\w.-]+|\[[\da-f:]+\])(?::\d{1,5})?$/i.test(endereco)) {
    throw new Error("endereco_traco_invalido");
  }
  let url;
  try { url = new URL("ws://" + endereco); } catch { throw new Error("endereco_traco_invalido"); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local && autorizado !== true) throw new Error("captura_fisica_exige_autorizacao");
  return { url, origem: local ? "simulada" : "conexao_observada" };
}

async function observarTraco({ url, duracaoMs, aliveMs, permitida, gravar }) {
  const inicio = performance.now();
  const ms = () => Math.round((performance.now() - inicio) * 1000) / 1000;
  const ws = new WebSocket(url);
  ws.binaryType = "arraybuffer";
  const encerramento = Promise.withResolvers();
  const mensagens = { entrada: { texto: 0, binario: 0 }, saida: { texto: 0, binario: 0 } };
  let total = 0;
  let retidas = 0;
  let aberturaMs = null;
  let fechamentoConfirmado = false;
  let codigoFechamento = null;
  let motivo;
  let prazoFechamento;
  let timerAlive;
  const prazo = setTimeout(() => terminar("janela"), Math.max(1, duracaoMs - ms()));

  function terminar(causa) {
    if (motivo) return;
    motivo = causa;
    clearTimeout(prazo);
    clearInterval(timerAlive);
    gravar({ ms: ms(), evento: "fim", motivo });
    if (codigoFechamento !== null) encerramento.resolve();
    else {
      prazoFechamento = setTimeout(encerramento.resolve, 1000);
      if (ws.readyState < WebSocket.CLOSING) ws.close();
    }
  }

  function registrar(direcao, dados) {
    if (motivo) return false;
    const tempo = ms();
    if (tempo >= duracaoMs) {
      terminar("janela");
      return false;
    }
    const mensagem = projetarMensagem(dados, permitida);
    if (total >= LIMITE_MENSAGENS || !gravar({ ms: tempo, direcao, ...mensagem }, true)) {
      terminar("limite");
      return false;
    }
    total += 1;
    mensagens[direcao][mensagem.tipo] += 1;
    if (direcao === "entrada" && mensagem.linhasRetidas) retidas += 1;
    return true;
  }

  const ouvintes = new AbortController();
  const opcoes = { signal: ouvintes.signal };
  ws.addEventListener("open", () => {
    if (motivo) return;
    aberturaMs = ms();
    if (aberturaMs >= duracaoMs) {
      aberturaMs = null;
      terminar("janela");
      return;
    }
    gravar({ ms: aberturaMs, evento: "abertura" });
    timerAlive = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN && registrar("saida", ALIVE)) ws.send(ALIVE);
    }, aliveMs);
  }, opcoes);
  ws.addEventListener("message", (e) => registrar("entrada", e.data), opcoes);
  ws.addEventListener("error", () => terminar("falha_transporte"), opcoes);
  ws.addEventListener("close", (e) => {
    fechamentoConfirmado = e.wasClean;
    codigoFechamento = e.code;
    terminar("fechamento_remoto");
    gravar({ ms: ms(), evento: "fechamento", codigo: e.code });
    clearTimeout(prazoFechamento);
    encerramento.resolve();
  }, opcoes);

  await encerramento.promise;
  ouvintes.abort();
  return { aberturaMs, fechamentoConfirmado, codigoFechamento, motivo, mensagens, retidas };
}

export async function capturarTracoMesaUi({
  endereco, saida, duracaoMs = 20_000, aliveMs = 1000, canal = 20, aux = 10, autorizado = false,
}) {
  if (!saida || !Number.isInteger(duracaoMs) || duracaoMs < 1 || duracaoMs > 60_000
    || !Number.isInteger(aliveMs) || aliveMs < 1) throw new Error("janela_ou_saida_traco_invalida");
  const permitida = escopoTraco(canal, aux);
  const { url, origem } = destinoTraco(endereco, autorizado);
  mkdirSync(dirname(saida), { recursive: true });
  const arquivo = openSync(saida, "wx");
  const linhas = [];
  let bytes = 0;
  function gravar(registro, mensagem = false) {
    const linha = JSON.stringify(registro) + "\n";
    const novoTotal = bytes + Buffer.byteLength(linha);
    // Reserva espaço para o fim e o fechamento mesmo quando não couber outra mensagem.
    if (mensagem && novoTotal > MAX_BYTES_TRACO - 512) return false;
    linhas.push(linha);
    bytes = novoTotal;
    return true;
  }

  try {
    gravar({ formato: FORMATO_TRACO, origem, canal, aux });
    const resumo = await observarTraco({ url, duracaoMs, aliveMs, permitida, gravar });
    writeFileSync(arquivo, linhas.join(""));
    return { origem, ...resumo };
  } finally {
    closeSync(arquivo);
  }
}

async function principal() {
  const { values: o } = parseArgs({
    options: {
      endereco: { type: "string" },
      saida: { type: "string", default: `dados/capturas/captura-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl` },
      "duracao-s": { type: "string" },
      sanitizada: { type: "boolean", default: false },
      canal: { type: "string" },
      aux: { type: "string" },
      escrever: { type: "string" },
      autorizado: { type: "boolean", default: false },
      bruto: { type: "boolean", default: false },
    },
  });
  if (!o.endereco) throw new Error("Informe --endereco host[:porta]");
  if (o.sanitizada) {
    if (o.escrever !== undefined || o.bruto) throw new Error("--sanitizada recusa --escrever e --bruto");
    const resumo = await capturarTracoMesaUi({
      endereco: o.endereco, saida: o.saida, duracaoMs: Number(o["duracao-s"] ?? 20) * 1000,
      canal: Number(o.canal ?? 20), aux: Number(o.aux ?? 10), autorizado: o.autorizado,
    });
    console.log(JSON.stringify(resumo));
    if (!resumo.fechamentoConfirmado || resumo.aberturaMs === null || resumo.motivo !== "janela") process.exitCode = 1;
    return;
  }
  if (o.canal !== undefined || o.aux !== undefined) throw new Error("--canal e --aux exigem --sanitizada");
  if (o.escrever && !o.autorizado) {
    throw new Error("--escrever exige --autorizado (autorização explícita para esta execução, alvo e valor)");
  }
  console.log(`Capturando ${o.endereco} por ${o["duracao-s"] ?? 60} s em ${o.saida}${o.escrever ? ` (escrita: ${o.escrever})` : " (somente leitura)"}`);
  const resumo = await capturarMesaUi({
    endereco: o.endereco, saida: o.saida, duracaoMs: Number(o["duracao-s"] ?? 60) * 1000, escrever: o.escrever ?? null, bruto: o.bruto,
  });
  console.log(JSON.stringify(resumo, null, 2));
  if (resumo.escrita && !resumo.escrita.restauracaoObservada) {
    console.error(`ATENÇÃO: restauração não observada. Restaure manualmente: ${resumo.escrita.restaurarManualmente}`);
    process.exitCode = 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  principal().catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
  });
}
