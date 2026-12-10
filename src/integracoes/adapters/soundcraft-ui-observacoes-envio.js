import { criarRegistroGeracoes } from "../registro-geracoes.js";

const NUMERO = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function copiarRegistro(registro, alvo, campo) {
  return registro
    ? { alvo: { ...alvo }, campo, situacao: registro.situacao,
      ...(Object.hasOwn(registro, "valor") ? { valor: registro.valor } : {}),
      ...(registro.geracao ? { geracao: registro.geracao } : {}),
      ...(registro.recebidoEm !== undefined ? { recebidoEm: registro.recebidoEm } : {}) }
    : { alvo: { ...alvo }, campo, situacao: "desconhecido" };
}

function decodificar(mensagem, indiceCanal, indiceAux) {
  if (typeof mensagem !== "string") return null;
  const caminho = new RegExp(`^SETD\\^i\\.${indiceCanal}\\.aux\\.${indiceAux}\\.(value|mute)(?:\\^|$)`).exec(mensagem);
  if (!caminho) return null;
  const campo = caminho[1] === "mute" ? "mute" : "nivel";
  const texto = mensagem.slice(caminho[0].length);
  const partes = NUMERO.test(texto) ? [texto] : null;
  if (!partes) return { campo, reconhecida: true };
  const valor = Number(texto);
  if (!Number.isFinite(valor) || (campo === "mute" && valor !== 0 && valor !== 1)
    || (campo === "nivel" && (valor < 0 || valor > 1))) return { campo, reconhecida: true };
  return { campo, valor: campo === "mute" ? valor === 1 : valor, reconhecida: true };
}

/** Observa somente mensagens inbound SETD do nível e mute de um envio AUX explícito. */
export function criarFonteObservacoesEnvioSoundcraft({ conn, alvo, indiceCanal, indiceAux, gerarGeracao, agora, prefixoGeracoes }) {
  if (!conn?.status$ || typeof conn.status$.subscribe !== "function"
    || !conn?.inbound$ || typeof conn.inbound$.subscribe !== "function"
    || !alvo || typeof alvo.mesa !== "string" || alvo.mesa.trim() === ""
    || typeof alvo.canal !== "string" || alvo.canal.trim() === ""
    || typeof alvo.saida !== "string" || alvo.saida.trim() === ""
    || !Number.isSafeInteger(indiceCanal) || indiceCanal < 0 || indiceCanal > 23
    || !Number.isSafeInteger(indiceAux) || indiceAux < 0 || indiceAux > 9
    || typeof gerarGeracao !== "function" || typeof agora !== "function") {
    throw new TypeError("dependencias_invalidas");
  }

  const destino = Object.freeze({ mesa: alvo.mesa, canal: alvo.canal, saida: alvo.saida });
  const registros = new Map();
  const registrarGeracao = criarRegistroGeracoes(prefixoGeracoes);
  let iniciada = false;
  let encerrada = false;
  let geracaoAtiva = null;
  let sequenciaStatus = 0;
  let revisaoNivel = 0;
  let sequenciaNivel = 0;
  let sequenciaGeracaoAtiva = null;
  let filaStatus = [];
  let processandoStatus = false;
  let statusAssinatura = null;
  let inboundAssinatura = null;

  function assinaturaValida(assinatura) {
    try { return assinatura != null && typeof assinatura.unsubscribe === "function"; }
    catch { return false; }
  }

  function invalidarGeracao() {
    const anterior = geracaoAtiva;
    geracaoAtiva = null;
    sequenciaGeracaoAtiva = null;
    for (const [campo, registro] of registros) {
      if (registro.geracao === anterior && registro.situacao === "observado") {
        registros.set(campo, { ...registro, situacao: "desatualizado" });
      }
    }
    const assinatura = inboundAssinatura;
    inboundAssinatura = null;
    try { assinatura?.unsubscribe(); } catch { return false; }
    return true;
  }

  function encerrarPorFalha() {
    if (encerrada) return;
    encerrada = true;
    invalidarGeracao();
    const assinatura = statusAssinatura;
    statusAssinatura = null;
    try { assinatura?.unsubscribe(); } catch { /* fonte terminal */ }
  }

  function receberMensagem(geracao, sequencia, mensagem) {
    if (encerrada || geracaoAtiva !== geracao || sequenciaGeracaoAtiva !== sequencia
      || sequencia !== sequenciaStatus) return;
    const dado = decodificar(mensagem, indiceCanal, indiceAux);
    if (!dado) return;
    if (!Object.hasOwn(dado, "valor")) {
      const anterior = registros.get(dado.campo);
      if (anterior?.situacao === "observado") registros.set(dado.campo, { ...anterior, situacao: "desatualizado" });
      return;
    }
    let recebidoEm;
    try { recebidoEm = agora(); } catch { return; }
    if (!Number.isFinite(recebidoEm) || recebidoEm < 0 || encerrada || geracaoAtiva !== geracao
      || sequenciaGeracaoAtiva !== sequencia || sequencia !== sequenciaStatus) return;
    const anterior = registros.get(dado.campo);
    if (dado.campo === "nivel") {
      sequenciaNivel += 1;
      if (anterior?.situacao !== "observado" || anterior.geracao !== geracao
        || anterior.valor !== dado.valor) revisaoNivel += 1;
    }
    registros.set(dado.campo, { ...dado, situacao: "observado", geracao, recebidoEm });
  }

  function abrirGeracao(sequencia) {
    if (!invalidarGeracao()) { encerrarPorFalha(); return; }
    if (encerrada || sequencia !== sequenciaStatus) return;
    let geracao;
    try { geracao = gerarGeracao(); } catch { return; }
    if (encerrada || sequencia !== sequenciaStatus) return;
    if (typeof geracao !== "string" || geracao.trim() === "" || !registrarGeracao(geracao)) return;
    geracaoAtiva = geracao;
    sequenciaGeracaoAtiva = sequencia;
    try {
      const assinatura = conn.inbound$.subscribe({
        next: mensagem => receberMensagem(geracao, sequencia, mensagem),
        error: () => { if (geracaoAtiva === geracao && sequenciaGeracaoAtiva === sequencia) encerrarPorFalha(); },
        complete: () => { if (geracaoAtiva === geracao && sequenciaGeracaoAtiva === sequencia) encerrarPorFalha(); },
      });
      if (!assinaturaValida(assinatura)) { encerrarPorFalha(); return; }
      if (encerrada || geracaoAtiva !== geracao || sequenciaGeracaoAtiva !== sequencia || sequencia !== sequenciaStatus) {
        try { assinatura.unsubscribe(); } catch { /* geração já invalidada */ }
        if (geracaoAtiva === geracao) {
          geracaoAtiva = null;
          sequenciaGeracaoAtiva = null;
        }
      } else inboundAssinatura = assinatura;
    } catch { encerrarPorFalha(); }
  }

  function processarStatus(evento, sequencia) {
    if (encerrada) return;
    if (evento?.type === "OPEN") abrirGeracao(sequencia);
    else if (!invalidarGeracao()) encerrarPorFalha();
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
        if (!assinaturaValida(assinatura)) { encerrarPorFalha(); return false; }
        if (encerrada) assinatura.unsubscribe();
        else statusAssinatura = assinatura;
      } catch { encerrarPorFalha(); return false; }
      return !encerrada;
    },
    consultar(campo) {
      if (campo !== "mute" && campo !== "nivel") throw new TypeError("campo_invalido");
      const registro = registros.get(campo);
      const duranteTransicao = sequenciaGeracaoAtiva !== sequenciaStatus;
      return copiarRegistro(duranteTransicao && registro?.situacao === "observado"
        ? { ...registro, situacao: "desatualizado" }
        : registro, destino, campo);
    },
    consultarNivelComRevisao() {
      const registro = registros.get("nivel");
      if (registro?.situacao !== "observado" || sequenciaGeracaoAtiva !== sequenciaStatus) return null;
      return { valor: registro.valor, geracao: registro.geracao, revisao: revisaoNivel, sequencia: sequenciaNivel };
    },
    parar() {
      if (encerrada) return false;
      encerrada = true;
      filaStatus = [];
      invalidarGeracao();
      const assinatura = statusAssinatura;
      statusAssinatura = null;
      try { assinatura?.unsubscribe(); } catch { /* parada terminal */ }
      return true;
    },
  });
}
