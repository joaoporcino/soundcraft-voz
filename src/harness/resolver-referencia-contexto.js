function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

/** Confere se uma identidade tipada resolve uma única entidade no retrato fornecido. */
export function resolverReferenciaContexto(referencia, contexto) {
  if (!ehObjeto(referencia)) return { resolvida: false, erro: "referencia_invalida" };
  if (!textoNaoVazio(referencia.tipo) || !textoNaoVazio(referencia.id)
    || !(referencia.escopo === null || textoNaoVazio(referencia.escopo))) {
    return { resolvida: false, erro: "referencia_invalida" };
  }
  if (!ehObjeto(contexto) || !Array.isArray(contexto.entidades)) {
    return { resolvida: false, erro: "contexto_invalido" };
  }

  const correspondencias = contexto.entidades.filter((entidade) => ehObjeto(entidade)
    && ehObjeto(entidade.ref)
    && entidade.ref.tipo === referencia.tipo
    && entidade.ref.id === referencia.id
    && entidade.ref.escopo === referencia.escopo);

  if (correspondencias.length === 0) return { resolvida: false, erro: "referencia_nao_resolvida" };
  if (correspondencias.length > 1) return { resolvida: false, erro: "referencia_ambigua" };
  return { resolvida: true, entidade: correspondencias[0] };
}
