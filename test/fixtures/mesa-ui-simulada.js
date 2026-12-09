import { appendFileSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { criarServidorWebSocketLocal } from "./servidor-websocket-local.js";

export const ESTADO_BASE = fileURLToPath(new URL("./mesa-ui-estado-base.json", import.meta.url));

const LIMITE_FRAME = 60_000;
const COMANDO = /^3:::(SETD|SETS)\^([A-Za-z0-9_.]+)\^(.*)$/s;

function numero(texto) {
  return /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(texto) ? Number(texto) : null;
}

function linha(chave, valor) {
  return typeof valor === "number" ? `SETD^${chave}^${valor}` : `SETS^${chave}^${valor}`;
}

/**
 * Mesa Ui simulada sobre WebSocket com estado plano `caminho -> valor`.
 * Dump inicial na conexão; SETD/SETS gravam no estado e são repassados aos outros clientes
 * (sem eco ao emissor, salvo `eco: true`). Hipótese de simulador, não contrato da mesa.
 *
 * Opções: estado (objeto ou caminho JSON), sobrescritas (chaves trocadas sobre o estado), eco, atrasoMs, derrubarAposComandos,
 * registro (caminho JSONL com cada frame), persistirEm (caminho JSON gravado a cada mudança).
 */
export function criarMesaUiSimulada({
  estado = ESTADO_BASE, sobrescritas = {}, eco = false, atrasoMs = 0, derrubarAposComandos = null,
  registro = null, persistirEm = null,
} = {}) {
  const bruto = typeof estado === "string" ? JSON.parse(readFileSync(estado, "utf8")) : estado;
  const valores = new Map(Object.entries({ ...bruto, ...sobrescritas }).filter(([, v]) => typeof v === "string" || typeof v === "number"));
  const peers = new Set();
  const comandos = [];
  let recebidos = 0;
  let derrubarApos = derrubarAposComandos;
  const ativo = Promise.withResolvers();

  const anotar = (direcao, peer, frame) => {
    if (registro) appendFileSync(registro, `${JSON.stringify({ t: new Date().toISOString(), direcao, peer: peer?.numero ?? null, frame })}\n`);
  };
  const enviar = (peer, linhas) => {
    anotar("saida", peer, `3:::${linhas.join("\n")}`);
    const emitir = () => peer.enviar(linhas);
    if (atrasoMs > 0) setTimeout(emitir, atrasoMs).unref();
    else emitir();
  };

  function salvar(caminho = persistirEm) {
    if (!caminho) return;
    const temporario = `${caminho}.tmp`;
    writeFileSync(temporario, JSON.stringify(Object.fromEntries(valores)));
    renameSync(temporario, caminho);
  }

  function gravar(chave, valor) {
    valores.set(chave, valor);
    salvar();
  }

  function despejar(peer) {
    const todas = [...valores].map(([c, v]) => linha(c, v));
    let lote = [];
    let tamanho = 0;
    for (const l of todas) {
      if (tamanho + l.length + 1 > LIMITE_FRAME && lote.length) {
        enviar(peer, lote);
        lote = [];
        tamanho = 0;
      }
      lote.push(l);
      tamanho += l.length + 1;
    }
    if (lote.length) enviar(peer, lote);
  }

  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      peers.add(peer);
      despejar(peer);
    },
    aoDesconectar: (peer) => peers.delete(peer),
    aoReceber(mensagem, peer) {
      anotar("entrada", peer, mensagem);
      if (mensagem === "3:::ALIVE") ativo.resolve();
      const partes = COMANDO.exec(mensagem);
      if (!partes) return;
      const [, tipo, chave, texto] = partes;
      const valor = tipo === "SETD" ? numero(texto) : texto;
      if (valor === null) return;
      comandos.push(mensagem);
      gravar(chave, valor);
      const repasse = [linha(chave, valor)];
      for (const outro of peers) if (eco || outro !== peer) enviar(outro, repasse);
      recebidos += 1;
      if (derrubarApos !== null && recebidos >= derrubarApos) {
        derrubarApos = null;
        peer.derrubar();
      }
    },
  });

  return {
    ws,
    comandos,
    /** Resolve quando algum cliente envia o primeiro ALIVE (conexão estabelecida). */
    ativo: ativo.promise,
    get clientes() { return peers.size; },
    ler: (chave) => valores.get(chave),
    snapshot: () => Object.fromEntries(valores),
    salvar,
    /** Mudança feita "por fora" (outra pessoa na mesa): grava e envia a todos os clientes. */
    alterar(chave, valor) {
      gravar(chave, valor);
      for (const peer of peers) enviar(peer, [linha(chave, valor)]);
    },
    derrubarClientes() { for (const peer of peers) peer.derrubar(); },
    listen: (opcoes) => ws.listen(opcoes),
    close: () => ws.close(),
  };
}
