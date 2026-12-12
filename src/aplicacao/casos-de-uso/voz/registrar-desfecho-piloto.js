export async function registrarDesfechoPiloto({ origem, data, pessoa, comando, resultado, ciclos, pedidoId, evento }, gravar) {
  if (!gravar) return resultado;
  const { estado, motivo, destino, anterior, posterior } = resultado;
  const intencao = comando?.intencao ?? comando?.acao;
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
