export async function planejarRetornoTexto({ catalogo, opcoes }, { escolher, resolver }, limiteAcoes) {
  const acoes = [];
  while (true) {
    const escolha = await escolher(acoes);
    if (escolha.estado === "fim") return acoes.length ? { estado: "proposta", acoes } : { estado: "sem_comando" };
    if (escolha.estado !== "operacao") return escolha;
    if (acoes.length >= limiteAcoes) return { estado: "limite" };
    const operacao = catalogo.operacoes.find(({ id }) => id === escolha.id);
    if (!operacao) return { estado: "interpretacao_invalida" };

    const argumentos = await resolver(acoes, operacao.id);
    if (argumentos.estado !== "argumentos") return argumentos;
    const { fonte, nivel } = argumentos;
    if (!opcoes.has(fonte) || !Number.isSafeInteger(nivel)) return { estado: "interpretacao_invalida" };
    if (acoes.some((acao) => acao.operacao_id === operacao.id && acao.fonte === fonte && acao.nivel === nivel)) {
      return { estado: "duvida" };
    }
    acoes.push({ posicao: acoes.length + 1, operacao_id: operacao.id, fonte, nivel });
  }
}
