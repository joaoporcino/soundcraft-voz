export async function registrarDesfechoPiloto({ origem, data, pessoa, comando, resultado, ciclos }, gravar) {
  if (!gravar) return resultado;
  const { estado, motivo, destino, anterior, posterior } = resultado;
  const intencao = comando?.intencao ?? comando?.acao;
  try {
    await gravar({
      iniciado_em: data, origem, pessoa_id: pessoa,
      intencao: ["aumentar", "diminuir", "mutar", "desmutar", "ajustar", "consultar", "desfazer"].includes(intencao)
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
