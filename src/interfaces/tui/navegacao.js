/** Pilha de telas, pura. Cada entrada tem chave própria, parâmetros, o que lembrar e um aviso. */

export const inicial = Object.freeze({
  pilha: [{ chave: 1, tela: "inicio", params: {}, visao: {} }],
  proxima: 2,
});

const topoCom = (pilha, mudar) => [...pilha.slice(0, -1), mudar(pilha.at(-1))];

export function navegar(estado, acao) {
  const { pilha, proxima } = estado;
  switch (acao.tipo) {
    case "abrir":
      return {
        pilha: [...topoCom(pilha, (topo) => ({ ...topo, aviso: undefined })),
          { chave: proxima, tela: acao.tela, params: acao.params ?? {}, visao: {} }],
        proxima: proxima + 1,
      };
    case "voltar":
      if (pilha.length === 1) return estado;
      return {
        pilha: topoCom(pilha.slice(0, -1), (topo) => ({
          ...topo, aviso: acao.aviso, params: { ...topo.params, ...acao.params },
        })),
        proxima,
      };
    case "lembrar":
      return { pilha: topoCom(pilha, (topo) => ({ ...topo, visao: { ...topo.visao, ...acao.visao } })), proxima };
    default:
      return estado;
  }
}
