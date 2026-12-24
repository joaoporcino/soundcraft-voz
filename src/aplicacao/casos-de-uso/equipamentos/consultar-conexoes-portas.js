/**
 * Conexões entre portas, de um equipamento ou de todos. Contrato:
 * docs/especificacoes/aplicacao/casos/equipamentos/consultar-conexoes-portas.md.
 */

/** `undefined` quando o equipamento pedido não existe. */
export function consultarConexoesPortas(topologia, { equipamento } = {}) {
  const { equipamentos, inativos, conexoes } = topologia.ler();
  const porId = new Map(equipamentos.map((item) => [item.id, item]));
  if (equipamento !== undefined && !porId.has(equipamento)) return undefined;

  function extremidade({ equipamento: id, porta }) {
    const dono = porId.get(id);
    const item = dono.portas.find((candidata) => candidata.id === porta);
    return { equipamento: id, nome: dono.nome ?? dono.modelo, porta, nomePorta: item.nome ?? porta,
      ativo: !inativos.includes(id) };
  }

  const escolhidas = conexoes.filter(({ extremidadeA, extremidadeB }) => equipamento === undefined
    || extremidadeA.equipamento === equipamento || extremidadeB.equipamento === equipamento);
  return { estado: "lido", conexoes: escolhidas.map(({ extremidadeA, extremidadeB, sentidoSinal }) => ({
    extremidadeA: extremidade(extremidadeA), extremidadeB: extremidade(extremidadeB),
    sentidoSinal: sentidoSinal ?? "desconhecido",
  })) };
}
