/**
 * Operações e candidatos de um pedido de cadastro por voz, reduzidos ao que a pessoa que fala pode fazer.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/selecionar-candidatos-cadastro.md.
 */

/** `permitido(id)` confere a concessão do ator e `listar(tipo)` devolve os cadastros ativos daquele tipo. */
export async function selecionarCandidatosCadastro({ operacoes }, { permitido, listar }) {
  const concedidas = [];
  for (const operacao of operacoes) {
    if (await permitido(operacao.id) === true) concedidas.push(operacao);
  }
  if (!concedidas.length) return { estado: "recusado", motivo: "nada_concedido" };
  const tipos = new Set(concedidas.flatMap(({ parametros }) => parametros
    .filter(({ tipo }) => tipo === "referencia").map(({ restricoes }) => restricoes.tipo)));
  const cadastros = {};
  for (const tipo of tipos) cadastros[tipo] = await listar(tipo);
  return { estado: "selecionado", operacoes: concedidas, cadastros };
}
