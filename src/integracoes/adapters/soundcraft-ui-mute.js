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

function solicitacaoDeMuteValida(solicitacao) {
  return chavesExatas(solicitacao, ["solicitacaoId", "tentativaId", "alvo", "mute"])
    && textoNaoVazio(solicitacao.solicitacaoId) && textoNaoVazio(solicitacao.tentativaId)
    && chavesExatas(solicitacao.alvo, ["tipo", "mesa", "canal", "saida"]) && solicitacao.alvo.tipo === "modelo.envio"
    && [solicitacao.alvo.mesa, solicitacao.alvo.canal, solicitacao.alvo.saida].every(textoNaoVazio)
    && typeof solicitacao.mute === "boolean";
}

/** Mapeia somente o mute de uma contribuição canal→AUX para `aux(n).input(n).setMute` na fachada injetada. */
export function enviarMuteEnvioSoundcraft(solicitacao, dependencias) {
  const recusar = erro => resultado("recusado_antes_emissao", solicitacao, erro);
  if (!solicitacaoDeMuteValida(solicitacao)) return recusar("solicitacao_invalida");
  const nomes = ["resolverCanal", "resolverAux", "muteEnvioSuportado", "escopoCompleto", "conexaoPronta"];
  if (!ehObjeto(dependencias) || !ehObjeto(dependencias.mixer)
    || nomes.some(nome => typeof dependencias[nome] !== "function")) return recusar("dependencias_invalidas");
  const alvo = { ...solicitacao.alvo };

  /** Devolve o motivo da recusa, ou null. Vale antes da fachada e outra vez antes do setter. */
  const impedimento = () => {
    for (const [nome, erro] of [
      ["conexaoPronta", "conexao_nao_pronta"],
      ["escopoCompleto", "escopo_nao_confirmado"],
      ["muteEnvioSuportado", "capacidade_nao_confirmada"],
    ]) {
      try { if (dependencias[nome]({ ...alvo }) !== true) return erro; } catch { return erro; }
    }
    return null;
  };
  const antes = impedimento();
  if (antes) return recusar(antes);

  let envio;
  try {
    const canal = dependencias.resolverCanal({ ...alvo });
    const aux = dependencias.resolverAux({ ...alvo });
    if (!Number.isInteger(canal) || canal < 1) return recusar("canal_nao_resolvido");
    if (!Number.isInteger(aux) || aux < 1) return recusar("aux_nao_resolvido");
    envio = dependencias.mixer.aux(aux).input(canal);
  } catch {
    return resultado("falha_antes_emissao", solicitacao, "mapeamento_falhou");
  }
  if (typeof envio?.setMute !== "function") return recusar("mapeamento_indisponivel");
  const depois = impedimento();
  if (depois) return recusar(depois);

  try { envio.setMute(solicitacao.mute); }
  catch { return resultado("resultado_desconhecido", solicitacao, "falha_apos_invocacao"); }
  return resultado("resultado_desconhecido", solicitacao, "sem_confirmacao_da_biblioteca");
}
