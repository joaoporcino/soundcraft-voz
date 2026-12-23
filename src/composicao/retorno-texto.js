/** Interpretação de retorno por texto; a localização da sessão supervisionada vem do ambiente. */
export function criarInterpretadorRetornoTexto({ ambiente, ...dependencias }) {
  return async (pedido) => {
    const { executarRetornoTextoAcl } = await import("../aplicacao/retorno-texto-acl.js");
    return executarRetornoTextoAcl({ ...pedido, arquivoSessao: ambiente.SOUNDCRAFT_SESSAO_RETORNO }, dependencias);
  };
}
