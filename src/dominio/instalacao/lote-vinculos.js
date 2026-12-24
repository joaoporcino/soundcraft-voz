/**
 * Regra comum dos vínculos em lote (docs/especificacoes/aplicacao/vinculos-cadastro.md#operações-de-vínculo):
 * tudo ou nada em uma transação, repetir não duplica e a recusa aponta o ID. Funções puras sobre as portas.
 */

/** Executa o passo de um ID; a falha sai marcada com ele, para a recusa dizer qual foi. */
export function paraId(id, passo) {
  try {
    return passo();
  } catch (erro) {
    erro.idRecusado ??= id;
    throw erro;
  }
}

/** `transacao` desfaz tudo quando `executar` lança; a falha de um ID vira recusa, as demais sobem. */
export function emLote(transacao, executar) {
  try {
    return transacao(executar);
  } catch (erro) {
    if (erro.idRecusado === undefined) throw erro;
    return { estado: "recusado", motivo: erro.message, id: erro.idRecusado };
  }
}

export function existente(registro, tipo, id) {
  if (!registro) throw new ReferenceError(`${tipo} não encontrado: ${id}`);
  return registro;
}

/** `ligado(id)` confirma que o outro lado existe e diz se o vínculo já está gravado. */
export function aplicarLote({ adicionar = [], remover = [] }, { ligado, vincular, desvincular }) {
  if ((!adicionar.length && !remover.length) || adicionar.some((id) => remover.includes(id))) {
    throw new RangeError("alteracao_invalida");
  }
  const aplicar = (ids, estava, gravar) => ids.filter((id) => paraId(id, () => {
    if (ligado(id) !== estava) return false;
    gravar(id);
    return true;
  }));
  const removidos = aplicar(remover, true, desvincular);
  return { adicionados: aplicar(adicionar, false, vincular), removidos };
}

export function respostaDoLote(alteracao, registro) {
  const mudou = alteracao.adicionados.length > 0 || alteracao.removidos.length > 0;
  return { estado: mudou ? "vinculado" : "inalterado", ...alteracao, ...registro };
}
