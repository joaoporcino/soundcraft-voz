export function iniciarCiclosDoPedido(pedidoId) {
  const data = new Date().toISOString();
  const inicio = performance.now();
  let ultimo = inicio;
  const ciclos = [{ etapa: "entrada", instante: data, resultado: "recebido" }];
  return {
    data, inicio, ciclos, pedidoId,
    anotar(etapa, { estado, motivo }) {
      const agora = performance.now();
      ciclos.push({ etapa, instante: new Date().toISOString(), resultado: estado, motivo, duracao_ms: agora - ultimo });
      ultimo = agora;
    },
    /** A espera por uma resposta da pessoa não entra na duração da etapa seguinte. */
    retomar() { ultimo = performance.now(); },
  };
}

export async function registrarDesfechoPiloto({ origem, data, pessoa, comando, resultado, ciclos, pedidoId, evento }, gravar) {
  if (!gravar) return resultado;
  const { estado, motivo, destino, anterior, posterior } = resultado;
  const intencao = comando?.intencao ?? comando?.acao ?? resultado.intencao;
  try {
    await gravar({
      iniciado_em: data, origem, pessoa_id: pessoa, pedido_id: pedidoId,
      ...(evento === undefined ? {} : { evento_id: evento }),
      pedido_original_id: resultado.pedido_original_id,
      intencao: ["aumentar", "diminuir", "mutar", "desmutar", "ajustar", "consultar", "desfazer", "restaurar"].includes(intencao)
        ? intencao : undefined,
      resultado: estado, motivo, ciclos, anterior, posterior,
      alvo: destino && { canal: destino.canal, aux: destino.aux },
      unidade: anterior !== undefined || posterior !== undefined ? "pontos" : undefined,
    });
    return resultado;
  } catch {
    return { ...resultado, registro: "falha_registro" };
  }
}
