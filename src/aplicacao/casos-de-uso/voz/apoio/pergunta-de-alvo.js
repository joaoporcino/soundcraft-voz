/**
 * Uma pergunta por vez sobre o canal que faltou no pedido. Não bloqueia a escuta: guarda o pedido e o devolve
 * uma única vez, com a opção escolhida ou sem nenhuma.
 * Contrato: docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#pergunta-do-canal.
 */
/** Tempo para responder, medido no áudio da via, como os demais prazos da escuta. */
export const ESPERA_DA_ESCOLHA_MS = 20_000;

/**
 * `apresentar(evento, { sinal })` mostra a pergunta e devolve o número escolhido; `sinal` avisa que ela acabou.
 * `valida(pedido)` diz se a origem e a conexão ainda são as do pedido. `aoConcluir(pedido, alvo)` recebe `alvo`
 * só com resposta válida.
 */
export function criarPerguntaDeAlvo({ apresentar, valida, aoConcluir }) {
  let pendente;

  function concluir(numero) {
    if (!pendente) return;
    const { pedido, trecho, opcoes, controle } = pendente;
    pendente = undefined;
    controle.abort();
    const opcao = Number.isInteger(numero) ? opcoes[numero - 1] : undefined;
    aoConcluir(pedido, opcao && { id: opcao.id, trecho });
  }

  return Object.freeze({
    disponivel: typeof apresentar === "function",
    /** Devolve `false` quando não pergunta: o chamador encerra o pedido em dúvida. */
    abrir(pedido, { trecho, dito, opcoes }) {
      if (typeof apresentar !== "function" || pendente) return false;
      const { item, pedidoId } = pedido;
      const controle = new AbortController();
      const atual = { pedido, trecho, opcoes, controle, ateMs: item.via.posicaoMs + ESPERA_DA_ESCOLHA_MS };
      pendente = atual;
      const evento = { tipo: "canal_perguntado", pessoa: item.vinculo.pessoa, via: item.vinculo.via, pedido_id: pedidoId,
        dito, opcoes: opcoes.map(({ rotulo }, indice) => ({ numero: indice + 1, rotulo })) };
      const responder = (numero) => { if (pendente === atual) concluir(numero); };
      Promise.resolve().then(() => apresentar(evento, { sinal: controle.signal })).then(responder, () => responder());
      return true;
    },
    /** A cada bloco de áudio da via: prazo vencido ou origem alterada encerram a pergunta. */
    conferir(via) {
      if (pendente?.pedido.item.via !== via) return;
      if (via.posicaoMs > pendente.ateMs || !valida(pendente.pedido)) concluir();
    },
    cancelar: () => concluir(),
  });
}
