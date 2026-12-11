export async function registrarPedidoSimulado({ data, pessoa, duracaoMs, comando, resultado }, registrar) {
  const { estado, motivo, destino, anterior, posterior } = resultado;
  const evento = { origem: "simulacao", data, duracao_ms: duracaoMs, estado };
  if (motivo !== undefined) evento.motivo = motivo;
  if (pessoa !== undefined) evento.pessoa = pessoa;
  if (comando) evento.intencao = comando.intencao ?? comando.acao;
  if (resultado.pedido_original_id !== undefined) evento.pedido_original_id = resultado.pedido_original_id;
  const fonte = destino?.canal ?? comando?.fonte;
  if (fonte !== undefined) evento.fonte = fonte;
  if (destino) evento.aux = destino.aux;
  if (anterior !== undefined) evento.anterior = anterior;
  if (posterior !== undefined) evento.posterior = posterior;
  try {
    await registrar(evento);
    return resultado;
  } catch {
    return { ...resultado, registro: "falha_registro" };
  }
}
