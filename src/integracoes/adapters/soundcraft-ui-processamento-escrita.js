import { randomUUID } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { CONTROLES_MESA } from "../../dominio/mesa/controle-mesa.js";
import { PROCESSAMENTOS_CANAL } from "../../dominio/mesa/processamento-canal.js";
import { resolverControle } from "./soundcraft-ui-controles.js";
import { converterParametroProcessamento, descreverParametroProcessamento } from "./soundcraft-ui-processamentos.js";

// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#escrita-de-processamento
const CANAIS = { i: "input", l: "line", p: "player", f: "fx", s: "sub" };
const SEM_LADO = new Set(["eq.bypass", "dyn.bypass"]);

function capturarCampos(valor, esperados, opcionais = []) {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return null;
  try {
    const descritores = Object.getOwnPropertyDescriptors(valor);
    const chaves = Reflect.ownKeys(descritores);
    if (!esperados.every(chave => chaves.includes(chave))) return null;
    const campos = {};
    for (const chave of chaves) {
      if (!esperados.includes(chave) && !opcionais.includes(chave)) return null;
      const descritor = descritores[chave];
      if (!descritor.enumerable || !("value" in descritor)) return null;
      campos[chave] = descritor.value;
    }
    return campos;
  } catch {
    return null;
  }
}

const textoNaoVazio = valor => typeof valor === "string" && valor.trim() !== "";
const numeroDeCanal = valor => Number.isInteger(valor) && valor >= 1;

function resultado(estado, ids, erro) {
  return {
    estado,
    ...(textoNaoVazio(ids?.solicitacaoId) ? { solicitacaoId: ids.solicitacaoId } : {}),
    ...(textoNaoVazio(ids?.tentativaId) ? { tentativaId: ids.tentativaId } : {}),
    ...(erro ? { erro } : {}),
  };
}

/** Confere o destino devolvido pelo resolvedor contra o tipo do alvo e o campo pedido. */
function capturarDestino(devolvido, tipo, campo) {
  const destino = capturarCampos(devolvido, ["variante"], ["numero", "lado"]);
  if (!destino) return null;
  const { variante, numero, lado } = destino;
  if (variante === "m") {
    const ladoValido = SEM_LADO.has(campo) ? lado === undefined : lado === "l" || lado === "r";
    return tipo === "modelo.saida" && numero === undefined && ladoValido ? destino : null;
  }
  const tipoEsperado = variante === "a" ? "modelo.saida" : Object.hasOwn(CANAIS, variante) && "modelo.canal";
  if (tipo !== tipoEsperado || !numeroDeCanal(numero) || lado !== undefined) return null;
  // O DigiTech existe somente nas duas primeiras entradas.
  if (campo.startsWith("digitech.") && numero > 2) return null;
  return destino;
}

function prepararMaster(master, lado, campo, normalizado, valor) {
  const [secao, parametro, indice] = campo.split(".");
  if (campo === "invert") {
    return lado === "l" ? () => master.setInvertL(valor) : () => master.setInvertR(valor);
  }
  if (secao === "eq") {
    const equalizador = master.graphicEq;
    if (parametro === "bypass") return () => equalizador.setBypass(valor);
    const banda = equalizador[lado === "l" ? "left" : "right"].band(Number(indice) + 1);
    return () => banda.setGain(normalizado);
  }
  const compressor = master.compressor;
  if (parametro === "bypass") return () => compressor.setBypass(valor);
  return prepararCompressor(compressor[lado === "l" ? "left" : "right"], parametro, normalizado, valor);
}

function prepararCompressor(compressor, parametro, normalizado, valor) {
  switch (parametro) {
    case "bypass": return () => compressor.setBypass(valor);
    case "softknee": return () => compressor.setSoftKnee(valor);
    case "autogain": return () => compressor.setAutoGain(valor);
    case "threshold": return () => compressor.setThreshold(normalizado);
    case "ratio": return () => compressor.setRatio(normalizado);
    case "attack": return () => compressor.setAttack(normalizado);
    case "release": return () => compressor.setRelease(normalizado);
    case "outgain": return () => compressor.setOutputGain(normalizado);
    default: return null;
  }
}

/**
 * Obtém a seção da fachada e devolve a chamada ainda não executada. Os valores dos processamentos
 * seguem já normalizados; o EQ paramétrico só tem setters em unidade, que usam a mesma conversão.
 */
function prepararCanal(canal, variante, campo, normalizado, valor) {
  const [secao, parametro] = campo.split(".");
  if (campo === "invert") return () => canal.setInvert(valor);
  if (secao === "eq" && variante === "a") {
    const equalizador = canal.graphicEq;
    if (parametro === "bypass") return () => equalizador.setBypass(valor);
    const banda = equalizador.band(Number(campo.split(".")[2]) + 1);
    return () => banda.setGain(normalizado);
  }
  if (secao === "eq") {
    const equalizador = canal.eq;
    if (parametro === "bypass") return () => equalizador.setBypass(valor);
    const atributo = campo.split(".")[2];
    if (parametro === "hpf" || parametro === "lpf") {
      const filtro = equalizador[parametro];
      return atributo === "slope" ? () => filtro.setSlope(valor) : () => filtro.setFrequency(valor);
    }
    const banda = equalizador.band(Number(parametro.slice(1)));
    if (atributo === "freq") return () => banda.setFrequency(valor);
    if (atributo === "q") return () => banda.setQ(valor);
    return () => banda.setGainDB(valor);
  }
  if (secao === "gate") {
    const gate = canal.gate;
    switch (parametro) {
      case "bypass": return () => gate.setBypass(valor);
      case "thresh": return () => gate.setThreshold(normalizado);
      case "attack": return () => gate.setAttack(normalizado);
      case "hold": return () => gate.setHold(normalizado);
      case "release": return () => gate.setRelease(normalizado);
      case "depth": return () => gate.setDepth(normalizado);
      default: return null;
    }
  }
  if (secao === "dyn") return prepararCompressor(canal.compressor, parametro, normalizado, valor);
  if (secao === "deesser") {
    const deesser = canal.deesser;
    switch (parametro) {
      case "enabled": return () => deesser.setEnabled(valor);
      case "freq": return () => deesser.setFrequency(normalizado);
      case "threshold": return () => deesser.setThreshold(normalizado);
      case "ratio": return () => deesser.setRatio(normalizado);
      default: return null;
    }
  }
  const digitech = canal.digitech;
  return parametro === "enabled"
    ? () => digitech.setEnabled(valor)
    : () => digitech.setTone(parametro, normalizado);
}

/** Traduz um parâmetro de processamento tipado para um setter específico do fork. */
export function configurarProcessamentoSoundcraft(solicitacao, dependencias) {
  const campos = capturarCampos(solicitacao, ["solicitacaoId", "tentativaId", "alvo", "campo", "valor"]);
  const ids = campos ? { solicitacaoId: campos.solicitacaoId, tentativaId: campos.tentativaId } : undefined;
  const recusar = erro => resultado("recusado_antes_emissao", ids, erro);
  const falhar = erro => resultado("falha_antes_emissao", ids, erro);

  const tipo = campos?.alvo?.tipo;
  const nomeAlvo = tipo === "modelo.saida" ? "saida" : "canal";
  const alvo = campos && capturarCampos(campos.alvo, ["tipo", "mesa", nomeAlvo]);
  if (!campos || !alvo
    || !textoNaoVazio(campos.solicitacaoId)
    || !textoNaoVazio(campos.tentativaId)
    || (alvo.tipo !== "modelo.canal" && alvo.tipo !== "modelo.saida")
    || !textoNaoVazio(alvo.mesa)
    || !textoNaoVazio(alvo[nomeAlvo])
    || !textoNaoVazio(campos.campo)) {
    return recusar("solicitacao_invalida");
  }
  const { campo, valor } = campos;

  const deps = capturarCampos(dependencias, [
    "mixer", "resolverDestino", "escopoCompleto", "processamentoSuportado", "conexaoPronta",
  ]);
  if (!deps || deps.mixer === null || typeof deps.mixer !== "object"
    || ![deps.resolverDestino, deps.escopoCompleto, deps.processamentoSuportado, deps.conexaoPronta]
      .every(dependencia => typeof dependencia === "function")) {
    return recusar("dependencias_invalidas");
  }

  const conexaoPronta = () => {
    try { return deps.conexaoPronta() === true; } catch { return false; }
  };
  if (!conexaoPronta()) return recusar("conexao_nao_pronta");

  let devolvido;
  try { devolvido = deps.resolverDestino({ ...alvo }); } catch { return falhar("resolucao_falhou"); }
  const destino = capturarDestino(devolvido, alvo.tipo, campo);
  if (!destino) return recusar("destino_nao_resolvido");

  const conversao = converterParametroProcessamento({ variante: destino.variante, campo, valor });
  if (!conversao.ok) return recusar(conversao.motivo);

  const contexto = () => ({
    alvo: { ...alvo },
    destino: { ...destino },
    campo,
    valorNormalizado: conversao.valorNormalizado,
  });
  /** Devolve o resultado de recusa, ou null quando escopo, capacidade e conexão permitem emitir. */
  const conferir = () => {
    for (const [dependencia, erro] of [
      [deps.escopoCompleto, "escopo_nao_confirmado"],
      [deps.processamentoSuportado, "capacidade_nao_confirmada"],
    ]) {
      let confirmado;
      try { confirmado = dependencia(contexto()) === true; } catch { return falhar(erro); }
      if (!confirmado) return recusar(erro);
    }
    return conexaoPronta() ? null : recusar("conexao_nao_pronta");
  };
  const antes = conferir();
  if (antes) return antes;

  let emitir;
  try {
    const { variante, numero, lado } = destino;
    const master = deps.mixer.master;
    if (variante === "m") {
      emitir = prepararMaster(master, lado, campo, conversao.valorNormalizado, valor);
    } else {
      const canal = variante === "a" ? master.aux(numero) : master[CANAIS[variante]](numero);
      emitir = prepararCanal(canal, variante, campo, conversao.valorNormalizado, valor);
    }
  } catch {
    return falhar("mapeamento_falhou");
  }
  if (!emitir) return recusar("mapeamento_indisponivel");
  const depois = conferir();
  if (depois) return depois;

  try { emitir(); }
  catch { return resultado("resultado_desconhecido", ids, "falha_apos_invocacao"); }
  return resultado("resultado_desconhecido", ids, "sem_confirmacao_da_biblioteca");
}

// ---------------------------------------------------------------------------
// Porta dos ajustes confirmados (processamentos de canal e controles): leitura tipada, escrita e confirmação.
// Contrato: docs/especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-processamento-do-canal

const ENTRADAS = 24;
const AUXILIARES = 10;
// Setters do fork para os controles; o destino já vem na escala que o setter envia.
const EMISSORES = Object.freeze({
  pan_canal: (ui, { numero }, destino) => ui.master.input(numero).setPan(destino),
  pan_envio: (ui, { numero, aux }, destino) => ui.aux(aux).input(numero).setPan(destino),
  post_envio: (ui, { numero, aux }, destino) => ui.aux(aux).input(numero).setPost(Boolean(destino)),
  nivel_envio_fx: (ui, { numero, efeito }, destino) => ui.fx(efeito).input(numero).setFaderLevel(destino),
  mute_envio_fx: (ui, { numero, efeito }, destino) => ui.fx(efeito).input(numero).setMute(Boolean(destino)),
  post_envio_fx: (ui, { numero, efeito }, destino) => ui.fx(efeito).input(numero).setPost(Boolean(destino)),
  nivel_retorno_fx: (ui, { efeito }, destino) => ui.master.fx(efeito).setFaderLevel(destino),
  mute_retorno_fx: (ui, { efeito }, destino) => ui.master.fx(efeito).setMute(Boolean(destino)),
  parametro_fx: (ui, { efeito, posicao }, destino) => ui.fx(efeito).setParam(posicao, destino),
  bpm_fx: (ui, { efeito }, destino) => ui.fx(efeito).setBpm(destino),
  ganho: (ui, { entrada }, destino) => ui.hw(entrada).setGain(destino),
  phantom: (ui, { entrada }, destino) => ui.hw(entrada).setPhantom(Boolean(destino)),
  solo: (ui, { numero }, destino) => ui.master.input(numero).setSolo(Boolean(destino)),
  // O setter do atraso recebe milissegundos e envia segundos.
  delay: (ui, { numero }, destino, valor) => ui.master.input(numero).setDelay(valor),
  inversao: (ui, { numero }, destino) => ui.master.input(numero).setInvert(Boolean(destino)),
  automix_grupo: (ui, { numero }, destino, valor) =>
    ui.master.input(numero).automixAssignGroup(valor === "nenhum" ? "none" : valor),
  automix_peso: (ui, { numero }, destino, valor) => ui.master.input(numero).automixSetWeightDB(valor),
  automix_ligado: (ui, { grupo }, destino) => ui.automix.groups[grupo][destino ? "enable" : "disable"](),
  automix_tempo: (ui, emissor, destino, valor) => ui.automix.setResponseTimeMs(valor),
  eq_grafico_bypass: (ui, { aux }, destino) =>
    (aux ? ui.master.aux(aux) : ui.master).graphicEq.setBypass(Boolean(destino)),
  eq_grafico_banda: (ui, { aux, banda, unidas }, destino) => {
    if (aux) return ui.master.aux(aux).graphicEq.band(banda).setGain(destino);
    // Curvas unidas: o lado esquerdo já escreve nos dois.
    ui.master.graphicEq.left.band(banda).setGain(destino);
    if (!unidas) ui.master.graphicEq.right.band(banda).setGain(destino);
    return undefined;
  },
  nome_canal: (ui, { numero }, destino) => ui.master.input(numero).setName(destino),
  dim: (ui, emissor, destino) => ui.master.setDim(Boolean(destino)),
  modo_matriz: (ui, { aux }, destino) => (destino ? ui.aux(aux).switchToMatrix() : ui.mtx(aux).switchToAux()),
  matriz: (ui, { metodo, aux, fonte, numero }, destino) => {
    const bus = ui.mtx(aux);
    const canal = fonte === "master" ? bus.master() : bus[fonte](numero);
    canal[metodo](metodo === "setMute" || metodo === "setPostProc" ? Boolean(destino) : destino);
  },
  LOADSNAPSHOT: (ui, { show, nome }) => ui.shows.loadSnapshot(show, nome),
  LOADCUE: (ui, { show, nome }) => ui.shows.loadCue(show, nome),
  MEDIA_PLAY: (ui) => ui.player.play(),
  MEDIA_PAUSE: (ui) => ui.player.pause(),
  MEDIA_STOP: (ui) => ui.player.stop(),
  MEDIA_SWITCH_PLIST: (ui, { playlist }) => ui.player.loadPlaylist(playlist),
  MEDIA_SWITCH_TRACK: (ui, { playlist, faixa }) => ui.player.loadTrack(playlist, faixa),
  aleatorio: (ui, emissor, destino) => ui.player.setShuffle(Boolean(destino)),
  modo_player: (ui, emissor, destino) => ui.player.setPlayMode(destino),
  RECTOGGLE: (ui) => ui.recorderDualTrack.recordToggle(),
  MTK_PLAY: (ui) => ui.recorderMultiTrack.play(),
  MTK_PAUSE: (ui) => ui.recorderMultiTrack.pause(),
  MTK_STOP: (ui) => ui.recorderMultiTrack.stop(),
  MTK_REC_TOGGLE: (ui) => ui.recorderMultiTrack.recordToggle(),
  soundcheck: (ui, emissor, destino) => ui.recorderMultiTrack.setSoundcheck(Boolean(destino)),
  selecao_multipista: (ui, { numero }, destino) =>
    ui.master.input(numero)[destino ? "multiTrackSelect" : "multiTrackUnselect"](),
  digitech: (ui, { numero, parametro }, destino) => {
    const { digitech } = ui.master.input(numero);
    if (parametro === "enabled") digitech.setEnabled(Boolean(destino));
    else if (parametro === "gain") digitech.setGain(destino);
    else if (parametro === "level") digitech.setLevel(destino);
    else digitech.setTone(parametro, destino);
  },
  grupo_mute: (ui, { grupo }, destino, valor) => {
    const alvo = ui.muteGroup(grupo);
    if (valor) alvo.mute();
    else alvo.unmute();
  },
});
const CAMPOS_DA_MESA = Object.freeze({
  gate: {
    bypass: "gate.bypass", "limiar-db": "gate.thresh", "ataque-ms": "gate.attack", "retencao-ms": "gate.hold",
    "liberacao-ms": "gate.release", "atenuacao-db": "gate.depth",
  },
  compressor: {
    bypass: "dyn.bypass", "joelho-suave": "dyn.softknee", "limiar-db": "dyn.threshold", razao: "dyn.ratio",
    "ataque-ms": "dyn.attack", "liberacao-ms": "dyn.release", "ganho-db": "dyn.outgain",
  },
  deesser: {
    ativo: "deesser.enabled", "frequencia-hz": "deesser.freq", "limiar-db": "deesser.threshold",
    razao: "deesser.ratio",
  },
  eq: {
    bypass: "eq.bypass", "hpf-frequencia-hz": "eq.hpf.freq", "hpf-inclinacao-db": "eq.hpf.slope",
    ...Object.fromEntries([1, 2, 3, 4].flatMap(banda => [
      [`banda${banda}-frequencia-hz`, `eq.b${banda}.freq`], [`banda${banda}-q`, `eq.b${banda}.q`],
      [`banda${banda}-ganho-db`, `eq.b${banda}.gain`],
    ])),
  },
});
const DESCRICOES = Object.freeze(Object.fromEntries(Object.keys(PROCESSAMENTOS_CANAL).map(nome => [nome,
  Object.fromEntries(Object.entries(CAMPOS_DA_MESA[nome])
    .map(([campo, caminho]) => [campo, { caminho, ...descreverParametroProcessamento({ variante: "i", campo: caminho }) }])),
])));
const LIMITES = Object.freeze(Object.fromEntries(Object.entries(DESCRICOES).map(([nome, campos]) => [nome,
  Object.fromEntries(Object.entries(campos).map(([campo, { limite }]) => [campo, limite])),
])));

/** Listas da mesa, pela mesma chave que o fork usa: o tipo e, nas listas por item, o nome do dono. */
function guardarLista(listas, mensagem) {
  const [tipo, ...partes] = mensagem.split("^");
  if (tipo === "SHOWLIST" || tipo === "PLISTS") listas.set(tipo, partes.filter(Boolean));
  if (["SNAPSHOTLIST", "CUELIST", "PLIST_TRACKS"].includes(tipo) && partes[0]) {
    listas.set(`${tipo}^${partes[0]}`, partes.slice(1).filter(Boolean));
  }
}

const PEDIDOS_DE_LISTA = Object.freeze({
  shows: { raiz: "SHOWLIST", pedido: "SHOWLIST", porItem: ["SNAPSHOTLIST", "CUELIST"],
    itens: ["SNAPSHOTLIST", "CUELIST"] },
  playlists: { raiz: "PLISTS", pedido: "MEDIA_GET_PLISTS", porItem: ["MEDIA_GET_PLIST_TRACKS"],
    itens: ["PLIST_TRACKS"] },
});

/**
 * Descarta as listas guardadas e as pede de novo pela conexão de leitura. Devolve o passo que, a cada
 * conferência, pede as listas de cada item já conhecido.
 */
function pedirListas(familia, conexao, listas) {
  const { raiz, pedido, porItem, itens } = PEDIDOS_DE_LISTA[familia];
  for (const chave of listas.keys()) {
    if (chave === raiz || itens.some(tipo => chave.startsWith(`${tipo}^`))) listas.delete(chave);
  }
  conexao.sendMessage(pedido);
  const pedidos = new Set();
  return () => {
    for (const nome of listas.get(raiz) ?? []) {
      if (pedidos.has(nome)) continue;
      pedidos.add(nome);
      for (const tipo of porItem) conexao.sendMessage(`${tipo}^${nome}`);
    }
  };
}

const chaveMesa = (numero, caminho) => `i.${numero - 1}.${caminho}`;
const chaveVinculo = numero => `i.${numero - 1}.stereoIndex`;
const numeroDoCanal = canal => {
  const numero = Number(/^canal-([1-9]\d?)$/.exec(canal ?? "")?.[1]);
  return numero <= ENTRADAS ? numero : null;
};

// Mensagens que só pedem dados à mesa; o resto é comando.
const SO_LEITURA = /^3:::(ALIVE$|SHOWLIST$|SNAPSHOTLIST\^|CUELIST\^|MEDIA_GET_PLISTS$|MEDIA_GET_PLIST_TRACKS\^)/;

/**
 * O fork enfileira o que não pode enviar e reenviaria ao reconectar. Este socket só deixa passar um
 * comando esperado, durante a própria emissão; todo o resto é descartado, então não há reenvio.
 */
function criarSocketDeProcessamento() {
  let ativo;
  let esperados = null;
  class SocketDeProcessamento extends WebSocket {
    constructor(...args) {
      super(...args);
      ativo = this;
    }

    send(quadro) {
      if (!quadro.startsWith("3:::") || SO_LEITURA.test(quadro)) return super.send(quadro);
      if (this === ativo && this.readyState === WebSocket.OPEN && esperados?.delete(quadro)) super.send(quadro);
    }
  }
  return {
    construtor: SocketDeProcessamento,
    aberto: () => ativo?.readyState === WebSocket.OPEN,
    /** Devolve os quadros permitidos que não chegaram a sair. */
    emitir(quadros, acao) {
      const restantes = new Set(quadros);
      esperados = restantes;
      try { acao(); return restantes; }
      finally { esperados = null; }
    },
  };
}

/**
 * Duas conexões: uma escreve e a outra só lê. A confirmação vale apenas pelo que a mesa repassa à
 * conexão de leitura, nunca pelo estado otimista de quem escreveu.
 */
export function criarPortaProcessamentoCanalSoundcraft({ endereco, prazoObservacaoMs = 3000, prazoConfirmacaoMs = 3000 }) {
  const socket = criarSocketDeProcessamento();
  const escritor = new SoundcraftUI({ targetIP: endereco, webSocketCtor: socket.construtor });
  const leitor = new SoundcraftUI({ targetIP: endereco });
  const valores = new Map();
  const textos = new Map();
  const listas = new Map();
  let geracao = 0;
  let sequencia = 0;
  let estadoEscritor = {};
  let iniciada = false;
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

  const conectada = () => leitor.conn.status === "OPEN" && escritor.conn.status === "OPEN" && socket.aberto();
  const ler = chave => valores.get(chave)?.valor;
  const lerTexto = chave => textos.get(chave)?.valor;
  const lerDoCampo = ({ origem }) => (origem === "texto" ? lerTexto : ler);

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

  /** Lados que a escrita alcança. O vínculo só é conhecido se os dois lados e o escritor concordarem. */
  function vinculoEstereo(numero, total, chave, obter = ler) {
    const desconhecido = { vinculo: "desconhecido", numeros: [numero] };
    const indice = obter(chave(numero));
    if (![-1, 0, 1].includes(indice) || estadoEscritor[chave(numero)] !== indice) return desconhecido;
    if (indice === -1) return { vinculo: "sem_vinculo", numeros: [numero] };
    const par = indice === 0 ? numero + 1 : numero - 1;
    const reciproco = indice === 0 ? 1 : 0;
    if (par < 1 || par > total || obter(chave(par)) !== reciproco
      || estadoEscritor[chave(par)] !== reciproco) return desconhecido;
    return { vinculo: "vinculado", numeros: [numero, par] };
  }
  const vinculoDe = numero => vinculoEstereo(numero, ENTRADAS, chaveVinculo);

  function retratar(numero) {
    if (!conectada()) return { estado: "indisponivel", motivo: "conexao_indisponivel" };
    const { vinculo, numeros } = vinculoDe(numero);
    const processamentos = {};
    for (const lado of numeros) {
      processamentos[`canal-${lado}`] = Object.fromEntries(Object.entries(DESCRICOES).map(([nome, campos]) => [nome,
        Object.fromEntries(Object.entries(campos)
          .map(([campo, { caminho, ler: converter }]) => [campo, converter(ler(chaveMesa(lado, caminho)))])
          .filter(([, valor]) => valor !== undefined)),
      ]));
    }
    const revisoes = Object.fromEntries(Object.entries(DESCRICOES).map(([nome, campos]) => [nome, JSON.stringify([
      geracao, numeros.map(lado => [lado, ler(chaveVinculo(lado)) ?? null,
        Object.values(campos).map(({ caminho }) => ler(chaveMesa(lado, caminho)) ?? null)]),
    ])]));
    return {
      estado: "observado", vinculo, canais: numeros.map(lado => `canal-${lado}`),
      processamentos, limites: structuredClone(LIMITES), revisoes,
    };
  }

  async function observar({ canal } = {}) {
    const numero = numeroDoCanal(canal);
    if (!numero) return { estado: "indisponivel", motivo: "canal_nao_resolvido" };
    iniciar();
    const completo = () => conectada() && vinculoDe(numero).vinculo !== "desconhecido"
      && vinculoDe(numero).numeros.every(lado => Object.values(DESCRICOES)
        .every(campos => Object.values(campos).every(({ caminho }) => valores.has(chaveMesa(lado, caminho)))));
    await aguardar(completo, prazoObservacaoMs);
    return retratar(numero);
  }

  /** Sem `await` entre a comparação da revisão e a última emissão. */
  function emitir(numero, { alvo, canais, processamento, valores: pedido, revisao }) {
    const recusar = motivo => ({ estado: "recusado", motivo });
    const atual = retratar(numero);
    if (atual.estado !== "observado") return recusar(atual.motivo);
    if (atual.vinculo === "desconhecido") return recusar("vinculo_desconhecido");
    if (atual.revisoes[processamento] !== revisao || String(atual.canais) !== String(canais)) return { estado: "conflito" };

    const lados = canais.map(numeroDoCanal);
    const alteracoes = [];
    for (const [campo, valor] of Object.entries(pedido)) {
      const caminho = DESCRICOES[processamento]?.[campo]?.caminho;
      const conversao = caminho && converterParametroProcessamento({ variante: "i", campo: caminho, valor });
      if (!conversao?.ok) return recusar(conversao?.motivo ?? "campo_sem_conversao");
      const destino = conversao.valorNormalizado;
      if (lados.some(lado => ler(chaveMesa(lado, caminho)) !== destino)) {
        alteracoes.push({ caminho, valor, destino });
      }
    }
    if (!alteracoes.length) return { estado: "sem_alteracao" };

    const antes = sequencia;
    let emitiu = false;
    for (const { caminho, valor, destino } of alteracoes) {
      const quadros = lados.map(lado => `3:::SETD^${chaveMesa(lado, caminho)}^${destino}`);
      let resposta;
      const restantes = socket.emitir(quadros, () => {
        resposta = configurarProcessamentoSoundcraft({
          solicitacaoId: randomUUID(), tentativaId: randomUUID(),
          alvo: { tipo: "modelo.canal", mesa: alvo.mesa, canal: alvo.canal }, campo: caminho, valor,
        }, {
          mixer: escritor,
          resolverDestino: () => ({ variante: "i", numero }),
          // O fork escreve no par pelo próprio estado; ele precisa coincidir com os lados autorizados.
          escopoCompleto: () => String(vinculoDe(numero).numeros) === String(lados),
          processamentoSuportado: () => true,
          conexaoPronta: conectada,
        });
      });
      emitiu ||= restantes.size < quadros.length;
      if (restantes.size) {
        return emitiu || resposta.estado === "resultado_desconhecido"
          ? { estado: "resultado_desconhecido" } : recusar(resposta.erro);
      }
    }
    return { estado: "emitido", antes, esperados: alteracoes.flatMap(({ caminho, destino }) =>
      lados.map(lado => ({ chave: chaveMesa(lado, caminho), valor: destino, novo: true }))) };
  }

  async function aplicar(pedido) {
    const numero = numeroDoCanal(pedido?.alvo?.canal);
    if (!numero) return { estado: "recusado", motivo: "canal_nao_resolvido" };
    const emissao = emitir(numero, pedido);
    if (emissao.estado !== "emitido") return emissao;
    if (!await confirmar(emissao)) return { estado: "resultado_desconhecido" };
    return { estado: "aplicado_simulado", revisao: retratar(numero).revisoes[pedido.processamento] };
  }

  /** A mesa precisa repassar à conexão de leitura cada valor emitido, na mesma geração. */
  function confirmar(emissao) {
    const geracaoDaEmissao = geracao;
    return aguardar(() => geracao === geracaoDaEmissao && emissao.esperados.every(({ chave, valor, novo }) => {
      const recebido = valores.get(chave) ?? textos.get(chave);
      return recebido?.valor === valor && (!novo || recebido.sequencia > emissao.antes);
    }), prazoConfirmacaoMs);
  }

  /** Lê os controles pedidos e registra cada chave consultada, que compõe a revisão do retrato. */
  function lerControles(itens) {
    const lidas = new Map();
    let faltando = false;
    const obter = (origem, chave) => {
      const valor = origem(chave);
      lidas.set(chave, valor ?? null);
      if (valor === undefined) faltando = true;
      return valor;
    };
    const vinculo = (numero, total, chave) => {
      const lido = vinculoEstereo(numero, total, chave, destino => obter(ler, destino));
      if (lido.vinculo === "desconhecido") faltando = true;
      return lido;
    };
    const leitura = {
      numero: chave => obter(ler, chave),
      texto: (chave, padrao) => obter(destino => lerTexto(destino) ?? padrao, chave),
      lista: chave => obter(destino => listas.get(destino), chave),
      vinculoCanal: numero => vinculo(numero, ENTRADAS, chaveVinculo),
      vinculoAux: numero => vinculo(numero, AUXILIARES, lado => `a.${lado - 1}.stereoIndex`),
      coincide: chave => {
        const igual = estadoEscritor[chave] === ler(chave);
        if (!igual) faltando = true;
        return igual;
      },
    };
    const publicos = {};
    const internos = {};
    for (const item of itens) {
      const resolvido = resolverControle(item, leitura);
      if (resolvido.motivo) { publicos[item.nome] = { motivo: resolvido.motivo }; continue; }
      internos[item.nome] = { campos: resolvido.campos, acao: resolvido.acao };
      publicos[item.nome] = { contexto: resolvido.contexto, campos: Object.fromEntries(Object.entries(resolvido.campos).map(([nome, campo]) => [nome, {
        limite: campo.limite,
        alvos: campo.locais.map(({ alvo }) => ({ ...alvo })),
        lidos: campo.locais.map(({ chave }) => {
          const bruto = campo.origem === "texto" ? leitura.texto(chave, campo.padrao) : leitura.numero(chave);
          return bruto === undefined ? undefined : campo.ler(bruto);
        }),
      }])) };
    }
    return {
      faltando, internos,
      retrato: { estado: "observado", revisao: JSON.stringify([geracao, [...lidas]]), itens: publicos },
    };
  }

  async function observarControles({ itens } = {}) {
    iniciar();
    const familias = new Set(itens.map(({ controle }) => CONTROLES_MESA[controle].listas).filter(Boolean));
    const passos = [...familias].map(familia => pedirListas(familia, leitor.conn, listas));
    await aguardar(() => {
      for (const passo of passos) passo();
      return conectada() && !lerControles(itens).faltando;
    }, prazoObservacaoMs);
    return conectada() ? lerControles(itens).retrato : { estado: "indisponivel", motivo: "conexao_indisponivel" };
  }

  /** Sem `await` entre a comparação da revisão e a última emissão. */
  function emitirControle({ item, valores: pedido, revisao }) {
    const recusar = motivo => ({ estado: "recusado", motivo });
    if (!conectada()) return recusar("conexao_indisponivel");
    const { retrato, internos } = lerControles([item]);
    if (!internos[item.nome]) return recusar(retrato.itens[item.nome].motivo);
    const { campos, acao } = internos[item.nome];
    if (retrato.revisao !== revisao) return { estado: "conflito" };
    if (acao) return emitirAcao(acao, campos, pedido);

    const alteracoes = [];
    for (const [nome, valor] of Object.entries(pedido)) {
      const campo = campos[nome];
      if (!campo) return recusar("campo_sem_mapeamento");
      const lerAqui = lerDoCampo(campo);
      if (campo.locais.every(({ chave }) => campo.ler(lerAqui(chave)) === valor)) continue;
      alteracoes.push({ campo, valor, destino: campo.bruto(valor, lerAqui(campo.locais[0].chave)) });
    }
    if (!alteracoes.length) return { estado: "sem_alteracao" };

    const antes = sequencia;
    const esperados = [];
    for (const { campo, valor, destino } of alteracoes) {
      const chaves = campo.locais.map(({ chave }) => chave);
      const comando = campo.origem === "texto" ? "SETS" : "SETD";
      const quadros = [...new Set(chaves.map(chave => `3:::${comando}^${chave}^${destino}`))];
      let falhou = false;
      const restantes = socket.emitir(quadros, () => {
        try { EMISSORES[campo.emissor.tipo](escritor, campo.emissor, destino, valor); }
        catch { falhou = true; }
      });
      if (restantes.size || falhou) {
        return esperados.length || restantes.size < quadros.length
          ? { estado: "resultado_desconhecido" } : recusar(falhou ? "mapeamento_falhou" : "emissao_nao_confirmada");
      }
      esperados.push(...chaves.map(chave => ({ chave, valor: destino, novo: true })));
    }
    return { estado: "emitido", antes, esperados };
  }

  /** Uma única mensagem para o pedido inteiro. */
  function emitirAcao(acao, campos, pedido) {
    const recusar = motivo => ({ estado: "recusado", motivo });
    const jaEsta = Object.entries(pedido).every(([nome, valor]) => {
      const campo = campos[nome];
      return campo.ler(lerDoCampo(campo)(campo.locais[0].chave)) === valor;
    });
    if (!acao.sempre && jaEsta) return { estado: "sem_alteracao" };
    const preparada = acao.preparar(pedido, campos);
    if (preparada.motivo) return recusar(preparada.motivo);
    const { emissor, quadros, esperados } = preparada;
    const antes = sequencia;
    let falhou = false;
    const restantes = socket.emitir(quadros, () => {
      try { EMISSORES[emissor.tipo](escritor, emissor); }
      catch { falhou = true; }
    });
    if (restantes.size || falhou) {
      return restantes.size < quadros.length
        ? { estado: "resultado_desconhecido" } : recusar(falhou ? "mapeamento_falhou" : "emissao_nao_confirmada");
    }
    return { estado: "emitido", antes, esperados };
  }

  async function aplicarControle(pedido) {
    const emissao = emitirControle(pedido);
    if (emissao.estado !== "emitido") return emissao;
    if (!await confirmar(emissao)) return { estado: "resultado_desconhecido" };
    return { estado: "aplicado_simulado", revisao: lerControles([pedido.item]).retrato.revisao };
  }

  async function encerrar() {
    for (const assinatura of assinaturas) assinatura.unsubscribe();
    if (iniciada) await Promise.allSettled([leitor.conn.disconnect(), escritor.conn.disconnect()]);
  }

  return Object.freeze({ observar, aplicar, observarControles, aplicarControle, encerrar });
}
