function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function chavesExatas(valor, esperadas) {
  if (!ehObjeto(valor)) return false;
  const chaves = Object.keys(valor).sort();
  const ordenadas = [...esperadas].sort();
  return chaves.length === ordenadas.length && chaves.every((chave, indice) => chave === ordenadas[indice]);
}

function resultado(estado, solicitacao, erro) {
  return {
    estado,
    ...(textoNaoVazio(solicitacao?.solicitacaoId) ? { solicitacaoId: solicitacao.solicitacaoId } : {}),
    ...(textoNaoVazio(solicitacao?.tentativaId) ? { tentativaId: solicitacao.tentativaId } : {}),
    ...(erro ? { erro } : {}),
  };
}

/** Mapeia somente mute de canal principal para a fachada injetada da Soundcraft Ui. */
export function enviarMuteCanalSoundcraft(solicitacao, dependencias) {
  if (!chavesExatas(solicitacao, ["solicitacaoId", "tentativaId", "alvo", "mute"])
    || !textoNaoVazio(solicitacao.solicitacaoId)
    || !textoNaoVazio(solicitacao.tentativaId)
    || !chavesExatas(solicitacao.alvo, ["tipo", "id", "escopo"])
    || solicitacao.alvo.tipo !== "modelo.canal"
    || !textoNaoVazio(solicitacao.alvo.id)
    || !(solicitacao.alvo.escopo === null || textoNaoVazio(solicitacao.alvo.escopo))
    || typeof solicitacao.mute !== "boolean") {
    return resultado("recusado_antes_emissao", solicitacao, "solicitacao_invalida");
  }
  if (!ehObjeto(dependencias)
    || !ehObjeto(dependencias.mixer)
    || typeof dependencias.resolverCanal !== "function"
    || typeof dependencias.conexaoPronta !== "function") {
    return resultado("recusado_antes_emissao", solicitacao, "dependencias_invalidas");
  }

  let pronta;
  try {
    pronta = dependencias.conexaoPronta() === true;
  } catch {
    return resultado("recusado_antes_emissao", solicitacao, "conexao_nao_confirmada");
  }
  if (!pronta) return resultado("recusado_antes_emissao", solicitacao, "conexao_nao_pronta");

  let numeroCanal;
  try {
    numeroCanal = dependencias.resolverCanal({ ...solicitacao.alvo });
  } catch {
    return resultado("falha_antes_emissao", solicitacao, "resolucao_falhou");
  }
  if (!Number.isInteger(numeroCanal) || numeroCanal < 1) {
    return resultado("recusado_antes_emissao", solicitacao, "canal_nao_resolvido");
  }

  try {
    if (dependencias.conexaoPronta() !== true) {
      return resultado("recusado_antes_emissao", solicitacao, "conexao_nao_pronta");
    }
  } catch {
    return resultado("recusado_antes_emissao", solicitacao, "conexao_nao_confirmada");
  }

  let canal;
  try {
    if (typeof dependencias.mixer.master?.input !== "function") {
      return resultado("recusado_antes_emissao", solicitacao, "mapeamento_indisponivel");
    }
    canal = dependencias.mixer.master.input(numeroCanal);
  } catch {
    return resultado("falha_antes_emissao", solicitacao, "mapeamento_falhou");
  }
  if (!ehObjeto(canal) || typeof canal.setMute !== "function") {
    return resultado("recusado_antes_emissao", solicitacao, "mapeamento_indisponivel");
  }

  try {
    if (dependencias.conexaoPronta() !== true) {
      return resultado("recusado_antes_emissao", solicitacao, "conexao_nao_pronta");
    }
  } catch {
    return resultado("recusado_antes_emissao", solicitacao, "conexao_nao_confirmada");
  }

  try {
    canal.setMute(solicitacao.mute);
  } catch {
    return resultado("resultado_desconhecido", solicitacao, "falha_apos_invocacao");
  }
  return resultado("resultado_desconhecido", solicitacao, "sem_confirmacao_da_biblioteca");
}
