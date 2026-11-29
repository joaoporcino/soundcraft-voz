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

/** Mapeia somente nível absoluto linear de uma contribuição canal→AUX na fachada injetada. */
export function enviarNivelAbsolutoEnvioSoundcraft(solicitacao, dependencias) {
  const campos = capturarCampos(solicitacao, ["solicitacaoId", "tentativaId", "alvo", "valor"]);
  const ids = campos ? { solicitacaoId: campos.solicitacaoId, tentativaId: campos.tentativaId } : undefined;
  const alvoCampos = campos && capturarCampos(campos.alvo, ["tipo", "mesa", "canal", "saida"]);
  const valor = campos?.valor;
  if (!campos
    || !textoNaoVazio(campos.solicitacaoId)
    || !textoNaoVazio(campos.tentativaId)
    || !alvoCampos
    || alvoCampos.tipo !== "modelo.envio"
    || !textoNaoVazio(alvoCampos.mesa)
    || !textoNaoVazio(alvoCampos.canal)
    || !textoNaoVazio(alvoCampos.saida)
    || typeof valor !== "number"
    || !Number.isFinite(valor)
    || valor < 0 || valor > 1) {
    return resultado("recusado_antes_emissao", ids, "solicitacao_invalida");
  }
  const alvoBase = {
    tipo: alvoCampos.tipo,
    mesa: alvoCampos.mesa,
    canal: alvoCampos.canal,
    saida: alvoCampos.saida,
  };

  const camposDeps = capturarCampos(dependencias, ["mixer", "resolverCanal", "resolverAux", "nivelEnvioSuportado", "escopoCompleto", "conexaoPronta"]);
  if (!camposDeps || !ehObjeto(camposDeps.mixer)
    || typeof camposDeps.resolverCanal !== "function"
    || typeof camposDeps.resolverAux !== "function"
    || typeof camposDeps.nivelEnvioSuportado !== "function"
    || typeof camposDeps.escopoCompleto !== "function"
    || typeof camposDeps.conexaoPronta !== "function") {
    return resultado("recusado_antes_emissao", ids, "dependencias_invalidas");
  }

  const conferirConexao = () => {
    try {
      return camposDeps.conexaoPronta() === true;
    } catch {
      return false;
    }
  };
  if (!conferirConexao()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  let numeroCanal;
  let numeroAux;
  try {
    numeroCanal = camposDeps.resolverCanal({ ...alvoBase });
    numeroAux = camposDeps.resolverAux({ ...alvoBase });
  } catch {
    return resultado("falha_antes_emissao", ids, "resolucao_falhou");
  }
  if (!Number.isInteger(numeroCanal) || numeroCanal < 1) {
    return resultado("recusado_antes_emissao", ids, "canal_nao_resolvido");
  }
  if (!Number.isInteger(numeroAux) || numeroAux < 1) {
    return resultado("recusado_antes_emissao", ids, "aux_nao_resolvido");
  }
  const contextoEscopo = () => ({
    alvo: { ...alvoBase },
    numeroCanal,
    numeroAux,
    valor,
  });
  const escopoValido = () => {
    try {
      return camposDeps.escopoCompleto(contextoEscopo()) === true;
    } catch {
      return false;
    }
  };
  if (!escopoValido()) return resultado("recusado_antes_emissao", ids, "escopo_nao_confirmado");
  if (!conferirConexao()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  const capacidadeValida = () => {
    try {
      return camposDeps.nivelEnvioSuportado({ ...alvoBase }) === true;
    } catch {
      return null;
    }
  };
  const suportado = capacidadeValida();
  if (suportado === null) return resultado("falha_antes_emissao", ids, "capacidade_nao_confirmada");
  if (!suportado) return resultado("recusado_antes_emissao", ids, "capacidade_nao_confirmada");
  if (!escopoValido()) return resultado("recusado_antes_emissao", ids, "escopo_nao_confirmado");
  if (!conferirConexao()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  let envio;
  try {
    const auxMetodo = localizarMetodo(camposDeps.mixer, "aux");
    if (!auxMetodo.valido) return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
    const aux = auxMetodo.valor.call(camposDeps.mixer, numeroAux);
    const inputProp = localizarMetodo(aux, "input");
    if (!inputProp.valido || typeof inputProp.valor !== "function") {
      return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
    }
    envio = inputProp.valor.call(aux, numeroCanal);
  } catch {
    return resultado("falha_antes_emissao", ids, "mapeamento_falhou");
  }
  const setterProp = localizarMetodo(envio, "setFaderLevel");
  if (!setterProp.valido || typeof setterProp.valor !== "function") {
    return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
  }
  if (!conferirConexao()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  if (!escopoValido()) return resultado("recusado_antes_emissao", ids, "escopo_nao_confirmado");
  const capacidadeFinal = capacidadeValida();
  if (capacidadeFinal === null) return resultado("falha_antes_emissao", ids, "capacidade_nao_confirmada");
  if (!capacidadeFinal) return resultado("recusado_antes_emissao", ids, "capacidade_nao_confirmada");
  if (!conferirConexao()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  try {
    setterProp.valor.call(envio, valor);
  } catch {
    return resultado("resultado_desconhecido", ids, "falha_apos_invocacao");
  }
  return resultado("resultado_desconhecido", ids, "sem_confirmacao_da_biblioteca");
}
