import { appendFileSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { carregarReproducao } from "../../scripts/traco-mesa-ui.js";
import { criarServidorWebSocketLocal } from "./servidor-websocket-local.js";

export const ESTADO_BASE = fileURLToPath(new URL("./mesa-ui-estado-base.json", import.meta.url));

const LIMITE_FRAME = 60_000;
const COMANDO = /^3:::(SETD|SETS)\^([A-Za-z0-9_.]+)\^(.*)$/s;

/** Resposta a um pedido de lista, ou `null`. */
function responderLista(listas, mensagem) {
  const [tipo, nome] = mensagem.slice(4).split("^");
  const shows = listas.shows ?? {};
  const playlists = listas.playlists ?? {};
  if (tipo === "SHOWLIST") return ["SHOWLIST", ...Object.keys(shows)];
  if (tipo === "SNAPSHOTLIST") return [tipo, nome, ...shows[nome]?.snapshots ?? []];
  if (tipo === "CUELIST") return [tipo, nome, ...shows[nome]?.cues ?? []];
  if (tipo === "MEDIA_GET_PLISTS") return ["PLISTS", ...Object.keys(playlists)];
  if (tipo === "MEDIA_GET_PLIST_TRACKS") return ["PLIST_TRACKS", nome, ...playlists[nome] ?? []];
  return null;
}

/** Estado que um comando de ação deixa na mesa, pelo que o fork lê depois dele; `null` se não é ação. */
function efeitoDaAcao(mensagem, valores) {
  const [tipo, primeiro, segundo] = mensagem.slice(4).split("^");
  const alternar = chave => ({ [chave]: valores.get(chave) === 1 ? 0 : 1 });
  const transporte = {
    MEDIA_PLAY: ["var.currentState", 2], MEDIA_PAUSE: ["var.currentState", 3], MEDIA_STOP: ["var.currentState", 0],
    MTK_PLAY: ["var.mtk.currentState", 2], MTK_PAUSE: ["var.mtk.currentState", 1],
    MTK_STOP: ["var.mtk.currentState", 0],
  }[tipo];
  if (transporte) return { [transporte[0]]: transporte[1] };
  if (tipo === "RECTOGGLE") return alternar("var.isRecording");
  if (tipo === "MTK_REC_TOGGLE") return alternar("var.mtk.rec.currentState");
  if (tipo === "MEDIA_SWITCH_PLIST") return { "var.currentPlaylist": primeiro };
  if (tipo === "MEDIA_SWITCH_TRACK") return { "var.currentPlaylist": primeiro, "var.currentTrack": segundo };
  if (tipo === "LOADSNAPSHOT") return { "var.currentShow": primeiro, "var.currentSnapshot": segundo };
  if (tipo === "LOADCUE") return { "var.currentShow": primeiro, "var.currentCue": segundo };
  return null;
}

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
 * `listas` responde os pedidos de shows e playlists; os comandos de ação mudam o estado e avisam todos os
 * clientes. São formatos do fork, não conferidos na mesa.
 * Opções: estado (objeto ou caminho JSON), sobrescritas (chaves trocadas sobre o estado), eco, atrasoMs, derrubarAposComandos, semRepasse (grava o comando sem repassá-lo, e o cliente não o confirma),
 * registro (caminho JSONL com cada frame), persistirEm (caminho JSON gravado a cada mudança).
 */
export function criarMesaUiSimulada({
  estado = ESTADO_BASE, sobrescritas = {}, eco = false, atrasoMs = 0, derrubarAposComandos = null,
  registro = null, persistirEm = null, traco = null, listas = null, semRepasse = false, reterAcoes = false,
} = {}) {
  const roteiro = traco === null ? null : carregarReproducao(traco);
  if (roteiro && (eco || atrasoMs !== 0 || derrubarAposComandos !== null || registro || persistirEm || reterAcoes
    || estado !== ESTADO_BASE || Object.keys(sobrescritas).length)) throw new Error("opcoes_incompativeis_com_traco");
  const bruto = roteiro ? {} : typeof estado === "string" ? JSON.parse(readFileSync(estado, "utf8")) : estado;
  const valores = new Map(Object.entries({ ...bruto, ...sobrescritas }).filter(([, v]) => typeof v === "string" || typeof v === "number"));
  const peers = new Set();
  const reproducoes = new Map();
  const comandos = [];
  const acoesRetidas = [];
  let recebidos = 0;
  let conectados = 0;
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
    if (!caminho || roteiro) return;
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

  function reproduzir(peer) {
    const inicio = performance.now();
    let indice = 0;
    function emitir() {
      while (indice < roteiro.length) {
        const { ms, linhas } = roteiro[indice];
        const restante = ms - (performance.now() - inicio);
        if (restante > 0) {
          reproducoes.set(peer, setTimeout(emitir, Math.ceil(restante)).unref());
          return;
        }
        enviar(peer, linhas);
        indice += 1;
      }
      reproducoes.delete(peer);
    }
    emitir();
  }

  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      peers.add(peer);
      conectados += 1;
      if (roteiro) reproduzir(peer);
      else despejar(peer);
    },
    aoDesconectar(peer) {
      peers.delete(peer);
      clearTimeout(reproducoes.get(peer));
      reproducoes.delete(peer);
    },
    aoReceber(mensagem, peer) {
      anotar("entrada", peer, mensagem);
      if (mensagem === "3:::ALIVE") ativo.resolve();
      if (roteiro) return;
      const lista = listas && responderLista(listas, mensagem);
      if (lista) {
        enviar(peer, [lista.join("^")]);
        return;
      }
      const efeito = efeitoDaAcao(mensagem, valores);
      if (efeito) {
        comandos.push(mensagem);
        for (const [chave, valor] of Object.entries(efeito)) gravar(chave, valor);
        const linhas = Object.entries(efeito).map(([chave, valor]) => linha(chave, valor));
        for (const outro of peers) if (!semRepasse) {
          if (reterAcoes) acoesRetidas.push(() => enviar(outro, linhas));
          else enviar(outro, linhas);
        }
        return;
      }
      const partes = COMANDO.exec(mensagem);
      if (!partes) return;
      const [, tipo, chave, texto] = partes;
      const valor = tipo === "SETD" ? numero(texto) : texto;
      if (valor === null) return;
      comandos.push(mensagem);
      gravar(chave, valor);
      const repasse = [linha(chave, valor)];
      for (const outro of peers) if (!semRepasse && (eco || outro !== peer)) enviar(outro, repasse);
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
    liberarAcoes() { for (const liberar of acoesRetidas.splice(0)) liberar(); },
    /** Resolve quando algum cliente envia o primeiro ALIVE (conexão estabelecida). */
    ativo: ativo.promise,
    get clientes() { return peers.size; },
    /** Conexões já aceitas, inclusive as encerradas. */
    get conexoes() { return conectados; },
    ler: (chave) => valores.get(chave),
    snapshot: () => Object.fromEntries(valores),
    salvar,
    /** Mudança feita "por fora" (outra pessoa na mesa): grava e envia a todos os clientes. */
    alterar(chave, valor) {
      if (roteiro) throw new Error("traco_somente_reproducao");
      gravar(chave, valor);
      for (const peer of peers) enviar(peer, [linha(chave, valor)]);
    },
    derrubarClientes() { for (const peer of peers) peer.derrubar(); },
    listen({ porta, host = "127.0.0.1" } = {}) {
      if (roteiro && host !== "127.0.0.1") throw new Error("traco_exige_loopback");
      return ws.listen({ porta, host });
    },
    close: () => ws.close(),
  };
}
