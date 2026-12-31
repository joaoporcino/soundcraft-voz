/**
 * Escolhe o laço do pedido de voz, som ou cadastro, antes de qualquer projeção. Tem a forma do laço que o
 * residente recebe. Contrato: docs/especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md.
 */
export function rotearPedidoPorTipo({ escolherTipo, lacos }) {
  return Object.freeze({
    async interpretar(pedido, transporte) {
      let tipo;
      pedido.medicao?.entrar("tipo");
      try {
        tipo = await escolherTipo(pedido, transporte);
      } catch {
        return pedido.sinal?.aborted ? { estado: "cancelado" }
          : { estado: "falha_provedor", motivo: "tipo_do_pedido_sem_resposta" };
      }
      if (pedido.sinal?.aborted) return { estado: "cancelado" };
      if (!Object.hasOwn(lacos, tipo)) return { estado: "duvida", motivo: "tipo_do_pedido_indefinido" };
      if (tipo === "cadastro") pedido.medicao?.definirTipo("cadastro");
      // A recusa do laço escolhido é o desfecho: o outro não é tentado.
      const escolha = await lacos[tipo].interpretar(pedido, transporte);
      return escolha.comando ? { ...escolha, comando: { tipo, comando: escolha.comando } } : escolha;
    },
    async executar({ tipo, comando }, sinal, pedidoId, confirmar) {
      const resultado = await lacos[tipo].executar(comando, sinal, pedidoId, confirmar);
      // A resposta com `pedido_id` é a do cadastro que já tentou gravar o próprio desfecho.
      return tipo === "cadastro" && resultado.pedido_id !== undefined
        ? { ...resultado, desfechoGravado: true } : resultado;
    },
  });
}
