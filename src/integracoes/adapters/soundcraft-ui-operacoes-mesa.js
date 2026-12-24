import { randomUUID } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { criarFonteTopologiaSoundcraft } from "./soundcraft-ui-topologia.js";

// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-operações-de-nível-e-mute

const ENTRADAS = 24;
const AUXES = 10;
const PRINCIPAL = "principal";
const UNIDADE = "pontos";

function numeroDe(id, prefixo, limite) {
  const numero = Number(new RegExp(`^${prefixo}-([1-9]\\d?)$`).exec(id ?? "")?.[1]);
  return numero <= limite ? numero : null;
}

/** Traduz o alvo do catálogo em índices e chaves da mesa; `null` quando não há correspondência. */
function destinoDe(alvo) {
  const canal = numeroDe(alvo?.canal, "canal", ENTRADAS);
  const envio = alvo?.saida !== PRINCIPAL;
  const aux = envio ? numeroDe(alvo?.saida, "aux", AUXES) : null;
  if (!canal || (envio && !aux)) return null;
  const prefixo = envio ? `i.${canal - 1}.aux.${aux - 1}` : `i.${canal - 1}`;
  return {
    canal, aux, envio,
    alvo: { mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida },
    chaveNivel: `${prefixo}.${envio ? "value" : "mix"}`,
    chaveMute: `${prefixo}.mute`,
  };
}

/**
 * O fork enfileira o que não pode enviar e reenviaria ao reconectar. Este socket não origina quadros: de
 * escrita, só deixa passar o da chave e valor esperados, durante a própria emissão; o resto é descartado.
 */
function criarSocketDeOperacoes() {
  let ativo;
  let esperado = null;
  class SocketDeOperacoes extends WebSocket {
    constructor(...args) {
      super(...args);
      ativo = this;
    }

    send(quadro) {
      if (!/^3:::SET[DS]\^/.test(quadro)) return super.send(quadro);
      const pedido = quadro.slice(quadro.indexOf("^") + 1);
      if (this === ativo && this.readyState === WebSocket.OPEN && pedido === esperado) {
        esperado = null;
        super.send(quadro);
      }
    }
  }
  return {
    construtor: SocketDeOperacoes,
    aberto: () => ativo?.readyState === WebSocket.OPEN,
    /** Devolve se o quadro de `chave` com `valor` saiu. */
    emitir(chave, valor, acao) {
      esperado = `${chave}^${valor}`;
      try { acao(); return esperado === null; }
      finally { esperado = null; }
    },
  };
}

/** Uma escrita pela fachada do fork, no adapter do destino. */
function emitirNoAdapter(destino, campo, valor, escritas, { mixer, conexaoPronta, escopoCompleto }) {
  const ids = { solicitacaoId: randomUUID(), tentativaId: randomUUID() };
  const { alvo, canal, aux, envio } = destino;
  const resolverCanal = () => canal;
  if (envio) {
    const solicitacao = { ...ids, alvo: { tipo: "modelo.envio", ...alvo } };
    const dependencias = { mixer, resolverCanal, resolverAux: () => aux, escopoCompleto, conexaoPronta };
    return campo === "nivel"
      ? escritas.nivelEnvio({ ...solicitacao, valor }, { ...dependencias, nivelEnvioSuportado: () => true })
      : escritas.muteEnvio({ ...solicitacao, mute: valor }, { ...dependencias, muteEnvioSuportado: () => true });
  }
  if (campo === "nivel") {
    return escritas.nivelCanal(
      { ...ids, alvo: { tipo: "modelo.canal", mesa: alvo.mesa, canal: alvo.canal }, valor },
      { mixer, conexaoPronta, resolverCanal, nivelCanalSuportado: () => true },
    );
  }
  return escritas.muteCanal(
    { ...ids, alvo: { tipo: "modelo.canal", id: alvo.canal, escopo: alvo.mesa }, mute: valor },
    { mixer, conexaoPronta, resolverCanal },
  );
}

/**
 * Porta de mesa em pontos (0 a 100) sobre duas conexões: uma escreve e a outra só lê. A topologia e a
 * confirmação vêm somente do que a mesa envia à conexão de leitura. Os mapeamentos de escrita são injetados
 * pela composição (`escritas`): sem eles a porta não altera a mesa.
 */
export function criarPortaOperacoesMesaSoundcraft({
  endereco, escritas, prazoObservacaoMs = 3000, prazoConfirmacaoMs = 3000,
}) {
  const nomes = ["nivelCanal", "nivelEnvio", "muteCanal", "muteEnvio"];
  if (nomes.some(nome => typeof escritas?.[nome] !== "function")) throw new TypeError("escritas_invalidas");
  const socket = criarSocketDeOperacoes();
  const escritor = new SoundcraftUI({ targetIP: endereco, webSocketCtor: socket.construtor });
  const leitor = new SoundcraftUI({ targetIP: endereco });
  const valores = new Map();
  let sequencia = 0;
  let estadoEscritor = {};
  let iniciada = false;
  const topologia = criarFonteTopologiaSoundcraft({
    status$: leitor.conn.status$, inbound$: leitor.conn.inbound$, gerarGeracao: randomUUID,
    limites: { maxCanal: ENTRADAS, maxAux: AUXES },
  });
  topologia.iniciar();
  const assinaturas = [
    leitor.conn.status$.subscribe(({ type }) => { if (type !== "OPEN") valores.clear(); }),
    leitor.conn.inbound$.subscribe(mensagem => {
      const partes = /^SETD\^([^^]+)\^(.*)$/.exec(mensagem);
      if (!partes) return;
      const valor = partes[2].trim() === "" ? NaN : Number(partes[2]);
      sequencia += 1;
      if (Number.isFinite(valor)) valores.set(partes[1], { valor, sequencia });
      else valores.delete(partes[1]);
    }),
    escritor.store.state$.subscribe(estado => { estadoEscritor = estado; }),
  ];

  const conectada = () => leitor.conn.status === "OPEN" && escritor.conn.status === "OPEN" && socket.aberto();

  /** O fork escolhe os lados de um par pelo próprio estado; ele precisa coincidir com o que a mesa informou. */
  const escritorConcorda = (chave, valor) => estadoEscritor[chave] === valor;

  /** Vínculos e modo matriz da geração atual, ou `null` enquanto a observação não estiver completa. */
  function observarTopologia({ canal, aux, envio }) {
    const retrato = topologia.snapshot();
    const entrada = retrato?.observacoes.canais.find(({ indice }) => indice === canal);
    if (!entrada || !escritorConcorda(`i.${canal - 1}.stereoIndex`, entrada.stereoIndex)) return null;
    let saida;
    if (envio) {
      saida = retrato.observacoes.auxs.find(({ indice }) => indice === aux);
      if (!saida || !escritorConcorda(`a.${aux - 1}.stereoIndex`, saida.stereoIndex)
        || !escritorConcorda(`a.${aux - 1}.matrix`, saida.matrix)) return null;
    }
    return {
      geracao: retrato.geracaoAtiva,
      vinculos: [entrada.stereoIndex, saida?.stereoIndex ?? null],
      matriz: saida?.matrix ?? null,
    };
  }

  function retratar(destino) {
    const lida = conectada() ? observarTopologia(destino) : null;
    const nivel = valores.get(destino.chaveNivel)?.valor;
    const mute = valores.get(destino.chaveMute)?.valor;
    if (!lida || !(nivel >= 0 && nivel <= 1) || (mute !== 0 && mute !== 1)) {
      return { suportado: false, topologia: { estado: "indisponivel" } };
    }
    return {
      suportado: true,
      revisao: JSON.stringify([lida.geracao, destino.chaveNivel, lida.vinculos, lida.matriz, nivel, mute]),
      unidade: UNIDADE, minimo: 0, maximo: 100,
      nivel: Number((nivel * 100).toPrecision(15)),
      mute: mute === 1,
      topologia: {
        estado: "resolvida",
        vinculo_estereo: lida.vinculos.some(indice => indice !== null && indice !== -1),
        modo_matriz: lida.matriz === 1,
      },
    };
  }

  function iniciar() {
    if (iniciada) return;
    iniciada = true;
    for (const ui of [leitor, escritor]) ui.conn.connect().catch(() => {});
  }

  async function aguardar(condicao, prazoMs) {
    const limite = performance.now() + prazoMs;
    while (!condicao()) {
      if (performance.now() >= limite) return false;
      await esperar(5);
    }
    return true;
  }

  async function observar(alvo) {
    const destino = destinoDe(alvo);
    if (!destino) return { suportado: false, topologia: { estado: "indisponivel" } };
    iniciar();
    await aguardar(() => retratar(destino).suportado, prazoObservacaoMs);
    return retratar(destino);
  }

  const semVinculoNemMatriz = retrato => retrato.suportado
    && !retrato.topologia.vinculo_estereo && !retrato.topologia.modo_matriz;

  async function aplicar(destino, campo, pedido, revisao) {
    // Sem `await` entre a comparação da revisão e a emissão.
    const atual = retratar(destino);
    if (atual.revisao !== revisao || !semVinculoNemMatriz(atual)) return "conflito";
    const chave = campo === "nivel" ? destino.chaveNivel : destino.chaveMute;
    const valor = campo === "nivel" ? Number((pedido / 100).toPrecision(15)) : pedido;
    const numero = Number(valor);
    // O valor já observado não é reescrito.
    if (Math.abs(valores.get(chave).valor - numero) < 1e-9) return "aplicado_simulado";

    const antes = sequencia;
    const [geracao] = JSON.parse(revisao);
    let resposta;
    const saiu = socket.emitir(chave, numero, () => {
      resposta = emitirNoAdapter(destino, campo, valor, escritas, {
        mixer: escritor, conexaoPronta: conectada,
        escopoCompleto: () => semVinculoNemMatriz(retratar(destino)),
      });
    });
    if (!saiu) return resposta.estado === "resultado_desconhecido" ? "resultado_desconhecido" : "conflito";
    const confirmado = () => {
      const recebido = valores.get(chave);
      return topologia.snapshot()?.geracaoAtiva === geracao
        && recebido?.sequencia > antes && recebido.valor === numero;
    };
    return await aguardar(confirmado, prazoConfirmacaoMs) ? "aplicado_simulado" : "resultado_desconhecido";
  }

  return Object.freeze({
    observar,
    async aplicarNivel({ alvo, nivel, revisao }) {
      const destino = destinoDe(alvo);
      if (!destino || nivel?.unidade !== UNIDADE || !(nivel.valor >= 0 && nivel.valor <= 100)) return "conflito";
      return aplicar(destino, "nivel", nivel.valor, revisao);
    },
    async aplicarMute({ alvo, mute, revisao }) {
      const destino = destinoDe(alvo);
      if (!destino || typeof mute !== "boolean") return "conflito";
      return aplicar(destino, "mute", mute, revisao);
    },
    async encerrar() {
      topologia.parar();
      for (const assinatura of assinaturas) assinatura.unsubscribe();
      if (iniciada) await Promise.allSettled([leitor.conn.disconnect(), escritor.conn.disconnect()]);
    },
  });
}
