import { randomUUID } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { criarFonteTopologiaSoundcraft } from "./soundcraft-ui-topologia.js";

// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#conexões-compartilhadas

// Mensagens que só pedem dados à mesa; o resto é comando.
const SO_LEITURA = /^3:::(ALIVE$|SHOWLIST$|SNAPSHOTLIST\^|CUELIST\^|MEDIA_GET_PLISTS$|MEDIA_GET_PLIST_TRACKS\^)/;
const semTransporte = quadro => quadro.replace(/^3:::/, "");

/**
 * O fork enfileira o que não pode enviar e reenviaria ao reconectar. Este socket só deixa passar um
 * comando esperado, durante a própria emissão; todo o resto é descartado, então não há reenvio.
 */
function criarSocketRestrito(conferirConexao) {
  let ativo;
  let esperados = null;
  class SocketRestrito extends WebSocket {
    constructor(...args) {
      super(...args);
      ativo = this;
    }

    send(quadro) {
      if (!quadro.startsWith("3:::") || SO_LEITURA.test(quadro)) return super.send(quadro);
      if (this === ativo && this.readyState === WebSocket.OPEN && esperados?.has(semTransporte(quadro))) {
        if (conferirConexao && !conferirConexao()) return;
        esperados.delete(semTransporte(quadro));
        super.send(quadro);
      }
    }
  }
  return {
    construtor: SocketRestrito,
    aberto: () => ativo?.readyState === WebSocket.OPEN,
    /** `acao` é síncrona. Devolve os comandos permitidos que não chegaram a sair. */
    emitir(comandos, acao) {
      if (esperados) throw new Error("emissao_em_andamento");
      const restantes = new Set(comandos.map(semTransporte));
      esperados = restantes;
      try { acao(); return restantes; }
      finally { esperados = null; }
    },
  };
}

/** Listas da mesa, pela mesma chave que o fork usa: o tipo e, nas listas por item, o nome do dono. */
function guardarLista(listas, mensagem) {
  const [tipo, ...partes] = mensagem.split("^");
  if (tipo === "SHOWLIST" || tipo === "PLISTS") listas.set(tipo, partes.filter(Boolean));
  if (["SNAPSHOTLIST", "CUELIST", "PLIST_TRACKS"].includes(tipo) && partes[0]) {
    listas.set(`${tipo}^${partes[0]}`, partes.slice(1).filter(Boolean));
  }
}

/** Chaves com emissão em andamento; quem as toma as devolve juntas, ao fim da confirmação. */
function criarReservas() {
  const ocupadas = new Set();
  return () => {
    const minhas = new Set();
    return {
      tomar(chaves) {
        if (chaves.some(chave => ocupadas.has(chave) && !minhas.has(chave))) return false;
        for (const chave of chaves) { ocupadas.add(chave); minhas.add(chave); }
        return true;
      },
      liberar() {
        for (const chave of minhas) ocupadas.delete(chave);
        minhas.clear();
      },
    };
  };
}

/**
 * Duas conexões: uma escreve e a outra só lê. O retrato guarda só o que a mesa envia à conexão de
 * leitura, desde antes de conectar, para servir também à porta que chegar depois.
 */
function criarConexao(endereco, conferirConexao) {
  const socket = criarSocketRestrito(conferirConexao);
  const escritor = new SoundcraftUI({ targetIP: endereco, webSocketCtor: socket.construtor });
  // Sem emissão liberada, o socket da leitura só deixa passar pedidos de dados.
  const leitor = new SoundcraftUI({ targetIP: endereco, webSocketCtor: criarSocketRestrito().construtor });
  const valores = new Map();
  const textos = new Map();
  const listas = new Map();
  let geracao = 0;
  let sequencia = 0;
  let estadoEscritor = {};
  let iniciada = false;
  const topologia = criarFonteTopologiaSoundcraft({
    status$: leitor.conn.status$, inbound$: leitor.conn.inbound$, gerarGeracao: randomUUID,
    limites: { maxCanal: 24, maxAux: 10 },
  });
  topologia.iniciar();
  const assinaturas = [
    leitor.conn.status$.subscribe(({ type }) => {
      if (type !== "OPEN") { valores.clear(); textos.clear(); listas.clear(); geracao += 1; }
    }),
    leitor.conn.inbound$.subscribe(mensagem => {
      guardarLista(listas, mensagem);
      const texto = /^SETS\^([^^]+)\^(.*)$/.exec(mensagem);
      if (texto) { sequencia += 1; textos.set(texto[1], { valor: texto[2], sequencia }); return; }
      const partes = /^SETD\^([^^]+)\^(.*)$/.exec(mensagem);
      if (!partes) return;
      const valor = partes[2].trim() === "" ? NaN : Number(partes[2]);
      sequencia += 1;
      if (Number.isFinite(valor)) valores.set(partes[1], { valor, sequencia });
      else valores.delete(partes[1]);
    }),
    escritor.store.state$.subscribe(estado => { estadoEscritor = estado; }),
  ];

  return Object.freeze({
    leitor, escritor, valores, textos, listas, topologia,
    emitir: socket.emitir,
    reserva: criarReservas(),
    geracao: () => geracao,
    sequencia: () => sequencia,
    estadoEscritor: () => estadoEscritor,
    conectada: () => leitor.conn.status === "OPEN" && escritor.conn.status === "OPEN" && socket.aberto(),
    iniciar() {
      if (iniciada) return;
      iniciada = true;
      for (const ui of [leitor, escritor]) ui.conn.connect().catch(() => {});
    },
    async aguardar(condicao, prazoMs) {
      const limite = performance.now() + prazoMs;
      while (!condicao()) {
        if (performance.now() >= limite) return false;
        await esperar(5);
      }
      return true;
    },
    async encerrar() {
      topologia.parar();
      for (const assinatura of assinaturas) assinatura.unsubscribe();
      if (iniciada) await Promise.allSettled([leitor.conn.disconnect(), escritor.conn.disconnect()]);
    },
  });
}

/** Conexões que nunca deixam sair um comando, nem durante uma emissão. */
export const criarConexoesSomenteLeitura = () => criarConexoesSoundcraft(() => false);

/** Registro de um par de conexões por endereço; o par fecha quando o último uso é solto. */
export function criarConexoesSoundcraft(conferirConexao) {
  const abertas = new Map();
  return Object.freeze({
    usar(endereco) {
      let entrada = abertas.get(endereco);
      if (!entrada) {
        entrada = { conexao: criarConexao(endereco, conferirConexao), usos: 0 };
        abertas.set(endereco, entrada);
      }
      entrada.usos += 1;
      let solto = false;
      return Object.freeze({
        conexao: entrada.conexao,
        async soltar() {
          if (solto) return;
          solto = true;
          entrada.usos -= 1;
          if (entrada.usos) return;
          abertas.delete(endereco);
          await entrada.conexao.encerrar();
        },
      });
    },
  });
}
