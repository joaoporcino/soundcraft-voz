/** Interpretação de retorno por texto; a localização da sessão supervisionada vem do ambiente. */
export async function interpretarRetornoTexto(pedido, { ambiente, ...dependencias }) {
  const { executarRetornoTextoAcl } = await import("./retorno-texto-acl.js");
  return executarRetornoTextoAcl({ ...pedido, arquivoSessao: ambiente.SOUNDCRAFT_SESSAO_RETORNO }, dependencias);
}
