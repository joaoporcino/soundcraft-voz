import { converterParametroProcessamento } from "./soundcraft-ui-processamentos.js";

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
