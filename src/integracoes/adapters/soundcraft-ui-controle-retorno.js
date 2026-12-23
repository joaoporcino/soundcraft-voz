import { randomUUID } from "node:crypto";
import { asapScheduler, merge, observeOn } from "rxjs";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { enviarNivelAbsolutoEnvioSoundcraft } from "./soundcraft-ui-fader-envio.js";
import { resolverEscopoEnvioSoundcraft } from "./soundcraft-ui-escopo-envio.js";
import { criarFonteObservacoesEnvioSoundcraft } from "./soundcraft-ui-observacoes-envio.js";
import { criarFonteTopologiaSoundcraft } from "./soundcraft-ui-topologia.js";

const MESA = "cli-piloto";
const LIMITES = { maxCanal: 24, maxAux: 10 };
const PRAZO_ENCERRAMENTO_MS = 500;
const chaveEnvio = (canal, aux) => `${canal}:${aux}`;

// A fachada é síncrona. Uma escrita enfileirada pelo fork após esta chamada
// perde o contexto da tentativa e é descartada mesmo se o socket reabrir.
function criarSocketDeControle() {
  let ativo;
  let tentativa;
  class SocketDeControle extends WebSocket {
    constructor(...args) {
      super(...args);
      ativo = this;
    }

    send(frame) {
      if (!/^3:::(?:SETD|SETS)\^/.test(frame)) return super.send(frame);
      if (this !== ativo || this.readyState !== WebSocket.OPEN || tentativa?.frame !== frame
        || tentativa.invocou || !tentativa.permite()) return;
      tentativa.invocou = true;
      super.send(frame);
    }
  }

  return {
    construtor: SocketDeControle,
    aberto: () => ativo?.readyState === WebSocket.OPEN,
    tentar(frame, permite, emitir) {
      tentativa = { frame, permite, invocou: false };
      try { emitir(); return tentativa.invocou; }
      finally { tentativa = null; }
    },
  };
}

function aguardar({ fluxo, buscar, prazoMs, sinal, aoIniciar }) {
  return new Promise((resolve) => {
    let assinatura;
    let finalizado = false;
    const abortar = () => finalizar(null);
    const timer = setTimeout(abortar, prazoMs);

    function finalizar(resultado) {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      assinatura?.unsubscribe();
      sinal?.removeEventListener("abort", abortar);
      resolve(resultado);
    }

    function verificar() {
      const resultado = buscar();
      if (resultado !== undefined) finalizar(resultado);
    }

    if (sinal?.aborted) return abortar();
    sinal?.addEventListener("abort", abortar, { once: true });
    assinatura = fluxo.subscribe({ next: verificar, error: abortar, complete: abortar });
    if (finalizado) assinatura.unsubscribe();
    else {
      try { aoIniciar?.(); verificar(); }
      catch { abortar(); }
    }
  });
}

export function criarControleRetornoSoundcraft({ endereco, pares, prazoMs, nivelEnvioSuportado }) {
  const socket = criarSocketDeControle();
  const ui = new SoundcraftUI({ targetIP: endereco, webSocketCtor: socket.construtor });
  const { conn } = ui;
  let geracao = null;
  let sequencia = 0n;
  let identidade = {};
  const status = conn.status$.subscribe({
    next: ({ type }) => { geracao = type === "OPEN" ? String(++sequencia) : null; identidade = {}; },
    error: () => { geracao = null; },
    complete: () => { geracao = null; },
  });
  const geracaoAtual = () => conn.status === "OPEN" && socket.aberto() ? geracao : null;
  const identificacao = conn.inbound$.subscribe({
    next(mensagem) {
      if (geracaoAtual() === null || typeof mensagem !== "string") return;
      const campo = /^SET[DS]\^(model|firmware)(?:\^(.*))?$/.exec(mensagem);
      if (!campo) return;
      const chave = campo[1] === "model" ? "modelo" : "firmware";
      identidade[chave] = /^[A-Za-z0-9._-]{1,64}$/.test(campo[2] ?? "") ? campo[2] : null;
    },
    error() { identidade = {}; },
    complete() { identidade = {}; },
  });
  const topologia = criarFonteTopologiaSoundcraft({
    status$: conn.status$, inbound$: conn.inbound$, gerarGeracao: () => geracao, limites: LIMITES, prefixoGeracoes: "",
  });
  const envios = new Map(pares.map(({ canal, aux }) => [chaveEnvio(canal, aux), criarFonteObservacoesEnvioSoundcraft({
    conn, alvo: { mesa: MESA, canal: `canal-${canal}`, saida: `aux-${aux}` },
    indiceCanal: canal - 1, indiceAux: aux - 1, gerarGeracao: () => geracao, agora: Date.now, prefixoGeracoes: "",
  })]));
  const leiturasIncertas = new Map();
  let estadoFork;
  const store = ui.store.state$.subscribe((estado) => { estadoFork = estado; });

  function diagnosticarEscopo(canal, aux, esperada) {
    const snapshot = topologia.snapshot();
    if (snapshot?.geracaoAtiva !== esperada) return "topologia_indisponivel";
    const { canais, auxs } = snapshot.observacoes;
    const canalObservado = canais.find(({ indice }) => indice === canal);
    const auxObservado = auxs.find(({ indice }) => indice === aux);
    if (!canalObservado || !auxObservado) return "topologia_indisponivel";
    if (canalObservado.stereoIndex !== -1 || auxObservado.stereoIndex !== -1) return "vinculo_estereo";
    if (auxObservado.matrix !== 0) return "aux_em_modo_matriz";

    const escopo = resolverEscopoEnvioSoundcraft({
      geracaoAtiva: esperada, numeroCanal: canal, numeroAux: aux, limites: LIMITES,
      observacoes: { canais, auxs: auxs.filter((item) => item.matrix === 0) },
    });
    if (escopo?.pares.length !== 1) return "topologia_indisponivel";
    if (estadoFork?.[`i.${canal - 1}.stereoIndex`] !== canalObservado.stereoIndex
      || estadoFork?.[`a.${aux - 1}.stereoIndex`] !== auxObservado.stereoIndex
      || estadoFork?.[`a.${aux - 1}.matrix`] !== auxObservado.matrix) {
      return "divergencia_estado_fork";
    }
    return null;
  }

  function observar({ canal, aux, geracao: esperada }) {
    if (esperada === null || esperada !== geracaoAtual()) return { estado: "conexao_indisponivel" };
    const motivo = diagnosticarEscopo(canal, aux, esperada);
    if (motivo) return { estado: "escopo_negado", motivo };
    const chave = chaveEnvio(canal, aux);
    const nivel = envios.get(chave)?.consultarNivelComRevisao();
    const incerta = leiturasIncertas.get(chave);
    if (nivel?.geracao !== esperada || (incerta?.geracao === esperada && incerta.sequencia === nivel.sequencia)) {
      return { estado: "observacao_indisponivel" };
    }
    return { ...nivel, estado: "observado" };
  }

  async function aplicar({ destino, geracao: esperada, observado, valor, sinal }) {
    const { canal, aux } = destino;
    const alvo = { canal, aux, geracao: esperada };
    const atual = observar(alvo);
    if (sinal?.aborted) return { estado: "cancelado" };
    if (atual.estado !== "observado") return { estado: atual.estado };
    if (atual.revisao !== observado.revisao) return { estado: "conflito" };
    if (atual.valor === valor) return { estado: "sem_alteracao" };

    const permite = () => !sinal?.aborted && observar(alvo).revisao === observado.revisao;
    let capacidadeRecusada = false;
    function capacidadeConfirmada() {
      try {
        if (envios.has(chaveEnvio(canal, aux))
          && (nivelEnvioSuportado === undefined || nivelEnvioSuportado({ ...alvo, valor }) === true)) return true;
      } catch {
        // A falha da fonte preserva a recusa antes da escrita.
      }
      capacidadeRecusada = true;
      return false;
    }
    const frame = `3:::SETD^i.${canal - 1}.aux.${aux - 1}.value^${valor}`;
    const invocou = socket.tentar(frame, () => capacidadeConfirmada() && permite(), () => enviarNivelAbsolutoEnvioSoundcraft({
      solicitacaoId: randomUUID(), tentativaId: randomUUID(), valor,
      alvo: { tipo: "modelo.envio", mesa: MESA, canal: `canal-${canal}`, saida: `aux-${aux}` },
    }, {
      mixer: ui, resolverCanal: () => canal, resolverAux: () => aux,
      nivelEnvioSuportado: capacidadeConfirmada,
      escopoCompleto: permite, conexaoPronta: () => esperada === geracaoAtual(),
    }));
    if (!invocou) {
      const estado = "recusado_antes_emissao";
      return capacidadeRecusada ? { estado, motivo: "capacidade_nao_confirmada" } : { estado };
    }

    const retorno = await aguardar({
      fluxo: merge(conn.status$, conn.inbound$), prazoMs, sinal,
      buscar() {
        const leitura = observar(alvo);
        if (leitura.estado !== "observado") return null;
        if (leitura.revisao === observado.revisao) return undefined;
        return leitura.valor === valor ? leitura : null;
      },
    });
    if (retorno) return { estado: "observado", revisao: retorno.revisao };
    const chave = chaveEnvio(canal, aux);
    const ultima = envios.get(chave)?.consultarNivelComRevisao();
    if (ultima?.geracao === esperada) leiturasIncertas.set(chave, ultima);
    return { estado: "resultado_desconhecido" };
  }

  return {
    geracaoAtual, observar, aplicar,
    identidadeAtual: () => geracaoAtual() === null ? null : { ...identidade },
    aguardarObservacao({ canal, aux, sinal, geracao: esperada, valor, revisaoAnterior, exigirIdentidade }) {
      return aguardar({
        // A espera pode assinar antes das projeções da geração OPEN.
        fluxo: merge(conn.status$, conn.inbound$).pipe(observeOn(asapScheduler)), prazoMs, sinal,
        buscar() {
          const atual = geracaoAtual();
          if (esperada !== undefined && atual !== esperada) return undefined;
          if (exigirIdentidade && (!Object.hasOwn(identidade, "modelo") || !Object.hasOwn(identidade, "firmware"))) return undefined;
          const leitura = observar({ canal, aux, geracao: atual });
          if (leitura.estado !== "observado" || (valor !== undefined && leitura.valor !== valor)
            || (revisaoAnterior !== undefined && leitura.revisao === revisaoAnterior)) return undefined;
          return leitura;
        },
      });
    },
    iniciar() {
      if (!topologia.iniciar() || !Array.from(envios.values()).every((envio) => envio.iniciar())) return false;
      conn.connect().catch(() => { geracao = null; });
      return true;
    },
    async encerrar() {
      const aberto = geracaoAtual() !== null;
      geracao = null;
      try {
        if (!aberto) return "incerto";
        const fechou = await aguardar({
          fluxo: conn.status$, prazoMs: PRAZO_ENCERRAMENTO_MS,
          buscar: () => conn.status === "CLOSE" ? true : undefined,
          aoIniciar: () => { conn.disconnect().catch(() => {}); },
        });
        return fechou ? "confirmado" : "incerto";
      } finally {
        for (const envio of envios.values()) envio.parar();
        topologia.parar();
        store.unsubscribe();
        identificacao.unsubscribe();
        status.unsubscribe();
      }
    },
  };
}
