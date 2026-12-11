import { criarRegistroGeracoes } from "../registro-geracoes.js";

const NUMERO = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function limitesValidos(limites) {
  return limites !== null && typeof limites === "object" && !Array.isArray(limites)
    && Number.isSafeInteger(limites.maxCanal) && limites.maxCanal > 0
    && Number.isSafeInteger(limites.maxAux) && limites.maxAux > 0;
}

function assinaturaValida(assinatura) {
  try {
    return assinatura !== null && assinatura !== undefined
      && typeof assinatura.unsubscribe === "function";
  } catch { return false; }
}

function decodificar(mensagem, limites) {
  if (typeof mensagem !== "string") return null;
  // Capturar o valor como texto, inclusive vazio/não numérico, permite
  // invalidar uma chave já identificada sem aceitar o conteúdo como estado.
  const partes = /^SETD\^([ia])\.(0|[1-9]\d*)\.(stereoIndex|matrix)(?:\^(.*))?$/.exec(mensagem);
  if (!partes) return null;
  const familia = partes[1];
  const indice = Number(partes[2]);
  const campo = partes[3];
  const valor = Number(partes[4]);
  const limite = familia === "i" ? limites.maxCanal : limites.maxAux;
  if (!Number.isSafeInteger(indice) || indice >= limite) return null;
  if (campo === "matrix" && familia !== "a") return null;
  const valido = typeof partes[4] === "string" && NUMERO.test(partes[4]) && Number.isFinite(valor)
    && (campo === "stereoIndex" ? [-1, 0, 1].includes(valor) : [0, 1].includes(valor));
  return { familia, indice, campo, valor, valido };
}

function copiarSnapshot(estado) {
  if (!estado) return null;
  return {
    geracaoAtiva: estado.geracao,
    observacoes: {
      canais: [...estado.canais.values()]
        .sort((a, b) => a.indice - b.indice)
        .map(({ indice, geracao, stereoIndex }) => ({ indice, geracao, stereoIndex })),
      // Uma observação AUX só é útil ao resolvedor quando vínculo e modo
      // foram recebidos na mesma geração; matrix=1 permanece visível para
      // que o resolvedor possa recusá-la explicitamente.
      auxs: [...estado.auxs.values()]
        .filter(({ stereoIndex, matrix }) => stereoIndex !== undefined && matrix !== undefined)
        .sort((a, b) => a.indice - b.indice)
        .map(({ indice, geracao, stereoIndex, matrix }) => ({ indice, geracao, stereoIndex, matrix })),
    },
  };
}

/**
 * Fonte experimental de topologia Soundcraft.
 *
 * API: `criarFonteTopologiaSoundcraft({ status$, inbound$, gerarGeracao,
 * limites: { maxCanal, maxAux } })` retorna `{ iniciar, snapshot, parar }`.
 * `snapshot()` devolve `null` fora de uma geração OPEN ou uma cópia defensiva
 * parcial (`{ geracaoAtiva, observacoes: { canais, auxs } }`). A fonte apenas observa streams
 * injetados; não conecta, escreve, autoriza nem declara completude.
 */
export function criarFonteTopologiaSoundcraft(dependencias) {
  if (dependencias === null || typeof dependencias !== "object" || Array.isArray(dependencias)) {
    throw new TypeError("dependencias_invalidas");
  }
  const { status$, inbound$, gerarGeracao, limites, prefixoGeracoes } = dependencias;
  if (!status$ || typeof status$.subscribe !== "function"
    || !inbound$ || typeof inbound$.subscribe !== "function"
    || typeof gerarGeracao !== "function" || !limitesValidos(limites)) {
    throw new TypeError("dependencias_invalidas");
  }
  const limitesFixos = Object.freeze({ maxCanal: limites.maxCanal, maxAux: limites.maxAux });

  let iniciada = false;
  let parada = false;
  let geracaoAtiva = null;
  let sequenciaGeracaoAtiva = null;
  let estado = null;
  let assinaturaStatus = null;
  let assinaturaInbound = null;
  let sequenciaStatus = 0;
  let filaStatus = [];
  let processando = false;
  const registrarGeracao = criarRegistroGeracoes(prefixoGeracoes);

  function invalidarGeracao() {
    const assinatura = assinaturaInbound;
    assinaturaInbound = null;
    geracaoAtiva = null;
    sequenciaGeracaoAtiva = null;
    estado = null;
    try { assinatura?.unsubscribe(); } catch { /* fonte já invalidada */ }
  }

  function falharFonte() {
    if (parada) return;
    parada = true;
    filaStatus = [];
    invalidarGeracao();
    const assinatura = assinaturaStatus;
    assinaturaStatus = null;
    try { assinatura?.unsubscribe(); } catch { /* encerramento terminal */ }
  }

  function receberMensagem(geracao, mensagem) {
    if (parada || geracaoAtiva !== geracao || sequenciaGeracaoAtiva !== sequenciaStatus || !estado) return;
    const lida = decodificar(mensagem, limitesFixos);
    if (!lida) return;
    const tabela = lida.familia === "i" ? estado.canais : estado.auxs;
    if (!lida.valido) {
      const anterior = tabela.get(lida.indice + 1);
      if (anterior) {
        delete anterior[lida.campo];
        if (lida.familia === "i" || (anterior.stereoIndex === undefined && anterior.matrix === undefined)) {
          tabela.delete(lida.indice + 1);
        }
      }
      return;
    }
    const indiceFachada = lida.indice + 1;
    const atual = tabela.get(indiceFachada) || { indice: indiceFachada, geracao };
    atual[lida.campo] = lida.valor;
    tabela.set(indiceFachada, atual);
  }

  function abrirGeracao(sequencia) {
    invalidarGeracao();
    if (parada || sequencia !== sequenciaStatus) return;
    let geracao;
    try { geracao = gerarGeracao(); } catch { return; }
    // O gerador pode reentrar no stream de status; não registre geração obsoleta.
    if (parada || sequencia !== sequenciaStatus) return;
    if (typeof geracao !== "string" || geracao.trim() === "" || !registrarGeracao(geracao)) return;
    const novoEstado = { geracao, canais: new Map(), auxs: new Map() };
    geracaoAtiva = geracao;
    sequenciaGeracaoAtiva = sequencia;
    estado = novoEstado;
    try {
      const assinatura = inbound$.subscribe({
        next: mensagem => receberMensagem(geracao, mensagem),
        error: () => { if (geracaoAtiva === geracao) falharFonte(); },
        complete: () => { if (geracaoAtiva === geracao) falharFonte(); },
      });
      if (!assinaturaValida(assinatura)) { falharFonte(); return; }
      if (parada || geracaoAtiva !== geracao || sequencia !== sequenciaStatus) {
        try { assinatura.unsubscribe(); } catch { /* callback reentrante */ }
        if (geracaoAtiva === geracao) invalidarGeracao();
      } else assinaturaInbound = assinatura;
    } catch { falharFonte(); }
  }

  function processarStatus(evento, sequencia) {
    if (parada) return;
    if (evento?.type === "OPEN") abrirGeracao(sequencia);
    else invalidarGeracao();
  }

  function receberStatus(evento) {
    if (parada) return;
    const sequencia = ++sequenciaStatus;
    filaStatus.push({ evento, sequencia });
    if (processando) return;
    processando = true;
    try {
      while (filaStatus.length && !parada) {
        const proximo = filaStatus.shift();
        processarStatus(proximo.evento, proximo.sequencia);
      }
    } finally {
      processando = false;
      if (parada) filaStatus = [];
    }
  }

  return Object.freeze({
    iniciar() {
      if (iniciada || parada) return false;
      iniciada = true;
      try {
        const assinatura = status$.subscribe({ next: receberStatus, error: falharFonte, complete: falharFonte });
        if (!assinaturaValida(assinatura)) { falharFonte(); return false; }
        if (parada) assinatura.unsubscribe();
        else assinaturaStatus = assinatura;
      } catch { falharFonte(); return false; }
      return !parada;
    },
    snapshot() {
      if (sequenciaGeracaoAtiva !== sequenciaStatus) return null;
      return copiarSnapshot(estado);
    },
    parar() {
      if (parada) return false;
      parada = true;
      filaStatus = [];
      invalidarGeracao();
      const assinatura = assinaturaStatus;
      assinaturaStatus = null;
      try { assinatura?.unsubscribe(); } catch { /* parada idempotente */ }
      return true;
    },
  });
}
