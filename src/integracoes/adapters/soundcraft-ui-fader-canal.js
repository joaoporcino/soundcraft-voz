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

function localizarValor(valor, chave) {
  if (!ehObjeto(valor) && typeof valor !== "function") return { valido: false };
  try {
    let atual = valor;
    const visitados = new Set();
    while (atual !== null && !visitados.has(atual)) {
      visitados.add(atual);
      const descritor = Object.getOwnPropertyDescriptor(atual, chave);
      if (descritor) {
        return "value" in descritor ? { valido: true, valor: descritor.value } : { valido: false };
      }
      atual = Object.getPrototypeOf(atual);
    }
    return { valido: false };
  } catch {
    return { valido: false };
  }
}

function localizarMetodo(valor, chave) {
  const localizado = localizarValor(valor, chave);
  return localizado.valido && typeof localizado.valor === "function"
    ? localizado
    : { valido: false };
}

function resultado(estado, ids, erro) {
  return {
    estado,
    ...(textoNaoVazio(ids?.solicitacaoId) ? { solicitacaoId: ids.solicitacaoId } : {}),
    ...(textoNaoVazio(ids?.tentativaId) ? { tentativaId: ids.tentativaId } : {}),
    ...(erro ? { erro } : {}),
  };
}

/** Mapeia somente nível absoluto linear do fader principal de um canal Soundcraft. */
export function enviarNivelAbsolutoCanalSoundcraft(solicitacao, dependencias) {
  const campos = capturarCampos(solicitacao, ["solicitacaoId", "tentativaId", "alvo", "valor"]);
  const ids = campos ? { solicitacaoId: campos.solicitacaoId, tentativaId: campos.tentativaId } : undefined;
  const alvoCampos = campos && capturarCampos(campos.alvo, ["tipo", "mesa", "canal"]);
  const valor = campos?.valor;
  if (!campos
    || !textoNaoVazio(campos.solicitacaoId)
    || !textoNaoVazio(campos.tentativaId)
    || !alvoCampos
    || alvoCampos.tipo !== "modelo.canal"
    || !textoNaoVazio(alvoCampos.mesa)
    || !textoNaoVazio(alvoCampos.canal)
    || typeof valor !== "number"
    || !Number.isFinite(valor)
    || valor < 0 || valor > 1) {
    return resultado("recusado_antes_emissao", ids, "solicitacao_invalida");
  }
  const alvo = { tipo: alvoCampos.tipo, mesa: alvoCampos.mesa, canal: alvoCampos.canal };

  const deps = capturarCampos(dependencias, ["mixer", "resolverCanal", "nivelCanalSuportado", "conexaoPronta"]);
  if (!deps || !ehObjeto(deps.mixer)
    || typeof deps.resolverCanal !== "function"
    || typeof deps.nivelCanalSuportado !== "function"
    || typeof deps.conexaoPronta !== "function") {
    return resultado("recusado_antes_emissao", ids, "dependencias_invalidas");
  }

  const conexaoPronta = () => {
    try { return deps.conexaoPronta() === true; } catch { return false; }
  };
  if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  let numeroCanal;
  try { numeroCanal = deps.resolverCanal({ ...alvo }); }
  catch { return resultado("falha_antes_emissao", ids, "resolucao_falhou"); }
  if (!Number.isInteger(numeroCanal) || numeroCanal < 1) {
    return resultado("recusado_antes_emissao", ids, "canal_nao_resolvido");
  }
  if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  let suportado;
  try { suportado = deps.nivelCanalSuportado({ ...alvo }) === true; }
  catch { return resultado("falha_antes_emissao", ids, "capacidade_nao_confirmada"); }
  if (!suportado) return resultado("recusado_antes_emissao", ids, "capacidade_nao_confirmada");
  if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  const masterProp = localizarValor(deps.mixer, "master");
  if (!masterProp.valido || !ehObjeto(masterProp.valor)) {
    return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
  }
  const inputMetodo = localizarMetodo(masterProp.valor, "input");
  if (!inputMetodo.valido) return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");

  let canal;
  try { canal = inputMetodo.valor.call(masterProp.valor, numeroCanal); }
  catch { return resultado("falha_antes_emissao", ids, "mapeamento_falhou"); }
  const setter = localizarMetodo(canal, "setFaderLevel");
  if (!setter.valido) return resultado("recusado_antes_emissao", ids, "mapeamento_indisponivel");
  if (!conexaoPronta()) return resultado("recusado_antes_emissao", ids, "conexao_nao_pronta");

  try { setter.valor.call(canal, valor); }
  catch { return resultado("resultado_desconhecido", ids, "falha_apos_invocacao"); }
  return resultado("resultado_desconhecido", ids, "sem_confirmacao_da_biblioteca");
}
