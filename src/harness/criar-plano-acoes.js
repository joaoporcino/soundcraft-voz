function ehObjeto(valor) {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function falha(erro, posicao) {
  return { valido: false, erro, ...(posicao === undefined ? {} : { posicao }) };
}

/** Empacota ações tipadas em um plano local, sem reordenar ou executar. */
export function criarPlanoAcoes(acoes) {
  if (!Array.isArray(acoes) || acoes.length === 0) return falha("acoes_invalidas");

  const chavesEsperadas = ["operacao_id", "parametros", "posicao", "trecho"];
  for (let indice = 0; indice < acoes.length; indice += 1) {
    const acao = acoes[indice];
    if (!ehObjeto(acao)) return falha("acao_invalida", indice + 1);
    const chaves = Object.keys(acao).sort();
    if (chaves.length !== chavesEsperadas.length
      || chaves.some((chave, chaveIndice) => chave !== chavesEsperadas[chaveIndice])) {
      return falha("campos_acao_invalidos", indice + 1);
    }
    if (!Number.isInteger(acao.posicao) || acao.posicao !== indice + 1) {
      return falha("posicao_acao_invalida", indice + 1);
    }
    if (typeof acao.operacao_id !== "string" || acao.operacao_id.trim() === "") {
      return falha("operacao_id_invalido", indice + 1);
    }
    if (!ehObjeto(acao.parametros)) return falha("parametros_invalidos", indice + 1);
    if (typeof acao.trecho !== "string") return falha("trecho_invalido", indice + 1);
  }

  try {
    return { valido: true, plano: { acoes: structuredClone(acoes) } };
  } catch {
    return falha("acoes_nao_copiaveis");
  }
}
