const INDICE_CANAL = /^(?:0|[1-9]\d{0,1})$/;
const VALOR_NUMERICO = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function copiarAlvo(alvo) {
  if (alvo === null || typeof alvo !== "object" || Array.isArray(alvo)) return null;
  const chaves = Reflect.ownKeys(alvo);
  if (chaves.length !== 2 || !chaves.includes("mesa") || !chaves.includes("canal")) return null;
  const mesa = Object.getOwnPropertyDescriptor(alvo, "mesa");
  const canal = Object.getOwnPropertyDescriptor(alvo, "canal");
  if (!mesa || !Object.hasOwn(mesa, "value") || !canal || !Object.hasOwn(canal, "value")
    || !textoNaoVazio(mesa.value) || !textoNaoVazio(canal.value)) return null;
  return { mesa: mesa.value, canal: canal.value };
}

function copiarMapeamento(mapeamento) {
  const resultado = new Map();
  const eMapa = mapeamento instanceof Map;
  if (!eMapa && (mapeamento === null || typeof mapeamento !== "object" || Array.isArray(mapeamento))) {
    throw new TypeError("mapeamento_invalido");
  }
  const entradas = eMapa
    ? [...mapeamento.entries()].map(([indice, alvo]) => [indice, alvo])
    : Reflect.ownKeys(mapeamento).map((chave) => [chave, Object.getOwnPropertyDescriptor(mapeamento, chave)]);

  for (const [indice, alvoOuDescriptor] of entradas) {
    const chave = typeof indice === "string" ? indice : String(indice);
    const alvo = eMapa
      ? alvoOuDescriptor
      : alvoOuDescriptor && Object.hasOwn(alvoOuDescriptor, "value") ? alvoOuDescriptor.value : undefined;
    if (!INDICE_CANAL.test(chave) || Number(chave) > 23 || resultado.has(chave)) {
      throw new TypeError("mapeamento_invalido");
    }
    const destino = copiarAlvo(alvo);
    if (!destino) throw new TypeError("mapeamento_invalido");
    resultado.set(chave, destino);
  }
  return resultado;
}

function decodificar(mensagem) {
  if (typeof mensagem !== "string") return null;
  const partes = /^SETD\^i\.(0|[1-9]\d{0,1})\.(mute|mix)\^(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/.exec(mensagem);
  if (!partes) return null;
  const indice = partes[1];
  const campo = partes[2];
  const valor = Number(partes[3]);
  if (Number(indice) > 23 || !VALOR_NUMERICO.test(partes[3]) || !Number.isFinite(valor)) return null;
  if (campo === "mute" && valor !== 0 && valor !== 1) return null;
  if (campo === "mix" && (valor < 0 || valor > 1)) return null;
  return { indice, campo, valor };
}

/**
 * Adapta mensagens inbound da Soundcraft para a projeção tipada de observações.
 * A fonte, o relógio, os identificadores de geração e os alvos são injetados.
 */
export function criarFonteObservacoesCanalSoundcraft(dependencias) {
  if (dependencias === null || typeof dependencias !== "object" || Array.isArray(dependencias)) {
    throw new TypeError("dependencias_invalidas");
  }
  const { conn, projecao, gerarGeracao, agora, receberOutraMensagem } = dependencias;
  const alvosPorIndice = copiarMapeamento(dependencias.alvosPorIndice);
  if (!conn || !conn.inbound$ || typeof conn.inbound$.subscribe !== "function"
    || !conn.status$ || typeof conn.status$.subscribe !== "function"
    || !projecao || typeof projecao.abrirGeracao !== "function"
    || typeof projecao.desconectar !== "function"
    || typeof projecao.receberMute !== "function" || typeof projecao.receberFader !== "function"
    || typeof gerarGeracao !== "function" || typeof agora !== "function") {
    throw new TypeError("dependencias_invalidas");
  }

  let iniciada = false;
  let encerrada = false;
  let geracaoAtiva = null;
  let sequenciaStatus = 0;
  let sequenciaGeracaoAtiva = null;
  let filaStatus = [];
  let processandoStatus = false;
  let assinaturaStatus = null;
  let assinaturaInbound = null;

  function assinaturaValida(assinatura) {
    try { return assinatura !== null && assinatura !== undefined && typeof assinatura.unsubscribe === "function"; }
    catch { return false; }
  }

  function encerrarGeracao() {
    const anterior = geracaoAtiva;
    geracaoAtiva = null;
    sequenciaGeracaoAtiva = null;
    const inbound = assinaturaInbound;
    assinaturaInbound = null;
    let falha = false;
    try { inbound?.unsubscribe(); } catch { falha = true; }
    if (anterior !== null) {
      try { projecao.desconectar(anterior); } catch { falha = true; }
    }
    return !falha;
  }

  function encerrarPorFalha() {
    encerrada = true;
    encerrarGeracao();
    const status = assinaturaStatus;
    assinaturaStatus = null;
    try { status?.unsubscribe(); } catch { /* fonte terminal; a geração já foi invalidada */ }
  }

  function receberMensagem(geracao, mensagem) {
    const sequenciaGeracao = sequenciaGeracaoAtiva;
    if (encerrada || geracaoAtiva !== geracao || sequenciaGeracao !== sequenciaStatus) return;
    const decodificada = decodificar(mensagem);
    if (!decodificada) {
      receberOutraMensagem?.(geracao, mensagem);
      return;
    }
    const alvo = alvosPorIndice.get(decodificada.indice);
    if (!alvo) return;

    let recebidoEm;
    try { recebidoEm = agora(); } catch { return; }
    if (!Number.isFinite(recebidoEm) || recebidoEm < 0 || encerrada || geracaoAtiva !== geracao
      || sequenciaGeracaoAtiva !== sequenciaStatus) return;

    const entrada = {
      geracao,
      alvo: { mesa: alvo.mesa, canal: alvo.canal },
      valor: decodificada.campo === "mute" ? decodificada.valor === 1 : decodificada.valor,
      recebidoEm,
    };
    if (decodificada.campo === "mute") projecao.receberMute(entrada);
    else projecao.receberFader({ ...entrada, unidade: "soundcraft_linear" });
  }

  function abrirGeracao(sequencia) {
    if (!encerrarGeracao()) {
      encerrarPorFalha();
      return;
    }
    if (encerrada || sequencia !== sequenciaStatus) return;
    let geracao;
    try {
      geracao = gerarGeracao();
      projecao.abrirGeracao(geracao);
    } catch {
      geracaoAtiva = null;
      return;
    }
    if (encerrada || sequencia !== sequenciaStatus) {
      try { projecao.desconectar(geracao); } catch { encerrarPorFalha(); }
      return;
    }
    geracaoAtiva = geracao;
    sequenciaGeracaoAtiva = sequencia;
    try {
      const assinatura = conn.inbound$.subscribe({
        next: (mensagem) => receberMensagem(geracao, mensagem),
        error: () => { if (geracaoAtiva === geracao) encerrarPorFalha(); },
        complete: () => { if (geracaoAtiva === geracao) encerrarPorFalha(); },
      });
      if (!assinaturaValida(assinatura)) {
        encerrarPorFalha();
        return;
      }
      if (encerrada || geracaoAtiva !== geracao || sequencia !== sequenciaStatus) {
        try { assinatura.unsubscribe(); } catch { /* geração já invalidada abaixo */ }
        if (geracaoAtiva === geracao) {
          geracaoAtiva = null;
          sequenciaGeracaoAtiva = null;
          try { projecao.desconectar(geracao); } catch { encerrarPorFalha(); }
        }
      } else assinaturaInbound = assinatura;
    } catch {
      encerrarPorFalha();
    }
  }

  function processarStatus(evento, sequencia) {
    if (encerrada) return;
    if (evento?.type === "OPEN") abrirGeracao(sequencia);
    else if (!encerrarGeracao()) encerrarPorFalha();
  }

  function receberStatus(evento) {
    if (encerrada) return;
    const sequencia = ++sequenciaStatus;
    filaStatus.push({ evento, sequencia });
    if (processandoStatus) return;
    processandoStatus = true;
    try {
      while (filaStatus.length && !encerrada) {
        const proximo = filaStatus.shift();
        processarStatus(proximo.evento, proximo.sequencia);
      }
    } finally {
      processandoStatus = false;
      if (encerrada) filaStatus = [];
    }
  }

  return Object.freeze({
    iniciar() {
      if (iniciada || encerrada) return false;
      iniciada = true;
      try {
        const assinatura = conn.status$.subscribe({
          next: receberStatus,
          error: encerrarPorFalha,
          complete: encerrarPorFalha,
        });
        if (!assinaturaValida(assinatura)) {
          encerrarPorFalha();
          return false;
        }
        if (encerrada) assinatura.unsubscribe();
        else assinaturaStatus = assinatura;
      } catch {
        encerrarPorFalha();
        return false;
      }
      return !encerrada;
    },

    parar() {
      if (encerrada) return false;
      encerrada = true;
      filaStatus = [];
      encerrarGeracao();
      const status = assinaturaStatus;
      assinaturaStatus = null;
      try { status?.unsubscribe(); } catch { /* parada local idempotente */ }
      return true;
    },
  });
}
