function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

/** Confere somente os campos obrigatórios cuja forma mínima está definida. */
export function validarSolicitacaoTranscricao(solicitacao) {
  const erros = [];

  if (!ehObjeto(solicitacao)) {
    return { valido: false, erros: ["solicitacao_invalida"] };
  }

  if (typeof solicitacao.solicitacao !== "string" || solicitacao.solicitacao.trim() === "") {
    erros.push("identificador_solicitacao_invalido");
  }
  if (!Object.hasOwn(solicitacao, "audio") || solicitacao.audio === null || solicitacao.audio === undefined) {
    erros.push("audio_ausente");
  }

  return { valido: erros.length === 0, erros };
}
