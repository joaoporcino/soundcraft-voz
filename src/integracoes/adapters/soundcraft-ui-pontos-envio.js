function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function capturarCampos(valor, esperados) {
  if (!ehObjeto(valor)) return null;
  try {
    const descritores = Object.getOwnPropertyDescriptors(valor);
    const chaves = Reflect.ownKeys(descritores);
    if (chaves.length !== esperados.length || !esperados.every(chave => chaves.includes(chave))) return null;
    const campos = {};
    for (const chave of esperados) {
      const descritor = descritores[chave];
      if (!descritor.enumerable || !("value" in descritor)) return null;
      campos[chave] = descritor.value;
    }
    return campos;
  } catch {
    return null;
  }
}

function localizarMetodo(valor, chave) {
  if (!ehObjeto(valor) && typeof valor !== "function") return { valido: false };
  try {
    let atual = valor;
    const visitados = new Set();
    while (atual !== null && !visitados.has(atual)) {
      visitados.add(atual);
      const descritor = Object.getOwnPropertyDescriptor(atual, chave);
      if (descritor) {
        return "value" in descritor && typeof descritor.value === "function"
          ? { valido: true, valor: descritor.value }
          : { valido: false };
      }
      atual = Object.getPrototypeOf(atual);
    }
    return { valido: false };
  } catch {
    return { valido: false };
  }
}

function resultado(estado, ids, erro) {
  return {
    estado,
    ...(textoNaoVazio(ids?.solicitacaoId) ? { solicitacaoId: ids.solicitacaoId } : {}),
    ...(textoNaoVazio(ids?.tentativaId) ? { tentativaId: ids.tentativaId } : {}),
    ...(erro ? { erro } : {}),
  };
}

function criarOperacaoPontoEnvio(config) {
  return function configurarPontoEnvioSoundcraft(solicitacao, dependencias) {
    const campos = capturarCampos(solicitacao, ["solicitacaoId", "tentativaId", "alvo", config.campoModo]);
    const ids = campos ? { solicitacaoId: campos.solicitacaoId, tentativaId: campos.tentativaId } : undefined;
    const alvoCampos = campos && capturarCampos(campos.alvo, ["tipo", "mesa", "canal", "saida"]);
    const modo = campos?.[config.campoModo];
    if (!campos
      || !textoNaoVazio(campos.solicitacaoId)
      || !textoNaoVazio(campos.tentativaId)
      || !alvoCampos
      || alvoCampos.tipo !== "modelo.envio"
      || !textoNaoVazio(alvoCampos.mesa)
      || !textoNaoVazio(alvoCampos.canal)
      || !textoNaoVazio(alvoCampos.saida)
      || !config.enumPermitido.includes(modo)) {
      return resultado("recusado_antes_emissao", ids, "solicitacao_invalida");
    }
    const alvo = {
      tipo: alvoCampos.tipo,
      mesa: alvoCampos.mesa,
      canal: alvoCampos.canal,
      saida: alvoCampos.saida,
    };

    const deps = capturarCampos(dependencias, [
      "mixer",
      "resolverCanal",
      "resolverAux",
      "escopoCompleto",
      config.callbackCapacidade,
      "conexaoPronta",
    ]);
    if (!deps || !ehObjeto(deps.mixer)
      || typeof deps.resolverCanal !== "function"
      || typeof deps.resolverAux !== "function"
      || typeof deps.escopoCompleto !== "function"
      || typeof deps[config.callbackCapacidade] !== "function"
      || typeof deps.conexaoPronta !== "function") {
      return resultado("recusado_antes_emissao", ids, "dependencias_invalidas");
    }

    const conexaoPronta = () => {
      try { return deps.conexaoPronta() === true; } catch { return false; }
    };
    if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

    let numeroCanal;
    let numeroAux;
    try {
      numeroCanal = deps.resolverCanal({ ...alvo });
      numeroAux = deps.resolverAux({ ...alvo });
    } catch {
      return resultado("falha_antes_emissao", ids, "resolucao_falhou");
    }
    if (!Number.isInteger(numeroCanal) || numeroCanal < 1) {
      return resultado("recusado_antes_emissao", ids, "canal_nao_resolvido");
    }
    if (!Number.isInteger(numeroAux) || numeroAux < 1) {
      return resultado("recusado_antes_emissao", ids, "aux_nao_resolvido");
    }
    if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

    const contexto = () => ({
      alvo: { ...alvo },
      numeroCanal,
      numeroAux,
      modo,
      campo: config.campoEscopo,
    });
    let escopoSeguro;
    try { escopoSeguro = deps.escopoCompleto(contexto()) === true; }
    catch { return resultado("falha_antes_emissao", ids, "escopo_nao_confirmado"); }
    if (!escopoSeguro) return resultado("recusado_antes_emissao", ids, "escopo_nao_confirmado");
    let suportado;
    try { suportado = deps[config.callbackCapacidade](contexto()) === true; }
    catch { return resultado("falha_antes_emissao", ids, "capacidade_nao_confirmada"); }
    if (!suportado) return resultado("recusado_antes_emissao", ids, "capacidade_nao_confirmada");
    if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

    let envio;
    try {
      const auxMetodo = localizarMetodo(deps.mixer, "aux");
      if (!auxMetodo.valido) return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
      const aux = auxMetodo.valor.call(deps.mixer, numeroAux);
      const inputMetodo = localizarMetodo(aux, "input");
      if (!inputMetodo.valido) return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
      envio = inputMetodo.valor.call(aux, numeroCanal);
    } catch {
      return resultado("falha_antes_emissao", ids, "mapeamento_falhou");
    }
    const setter = config.localizarSetter(envio);
    if (!setter.valido) return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
    if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");
    try { escopoSeguro = deps.escopoCompleto(contexto()) === true; }
    catch { return resultado("falha_antes_emissao", ids, "escopo_nao_confirmado"); }
    if (!escopoSeguro) return resultado("recusado_antes_emissao", ids, "escopo_nao_confirmado");
    try { suportado = deps[config.callbackCapacidade](contexto()) === true; }
    catch { return resultado("falha_antes_emissao", ids, "capacidade_nao_confirmada"); }
    if (!suportado) return resultado("recusado_antes_emissao", ids, "capacidade_nao_confirmada");
    if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

    try { setter.valor.call(envio, config.booleanoPorModo[modo]); }
    catch { return resultado("resultado_desconhecido", ids, "falha_apos_invocacao"); }
    return resultado("resultado_desconhecido", ids, "sem_confirmacao_da_biblioteca");
  };
}

/** Traduz PRE/POST-fader do envio canal→AUX para setPost(booleano). */
export const configurarPrePosFaderEnvioSoundcraft = criarOperacaoPontoEnvio({
  campoModo: "modo",
  campoEscopo: "pre_pos_fader",
  callbackCapacidade: "prePosFaderSuportado",
  enumPermitido: ["PRE", "POST"],
  localizarSetter: (envio) => localizarMetodo(envio, "setPost"),
  booleanoPorModo: { PRE: false, POST: true },
});

/** Traduz PREPROC/POSTPROC do envio canal→AUX para setPostProc(booleano). */
export const configurarPrePosProcessamentoEnvioSoundcraft = criarOperacaoPontoEnvio({
  campoModo: "modo",
  campoEscopo: "pre_pos_processamento",
  callbackCapacidade: "prePosProcessamentoSuportado",
  enumPermitido: ["PREPROC", "POSTPROC"],
  localizarSetter: (envio) => localizarMetodo(envio, "setPostProc"),
  booleanoPorModo: { PREPROC: false, POSTPROC: true },
});
