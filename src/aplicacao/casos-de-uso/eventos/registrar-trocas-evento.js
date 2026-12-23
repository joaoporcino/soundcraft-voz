/**
 * Leva ao histórico as trocas do evento atual ainda não confirmadas. Só confirma depois de gravar: uma falha
 * mantém a pendência para o próximo pedido, e o ID da troca impede a segunda linha.
 */
export async function registrarTrocasEvento({ calendario, registrar }) {
  const pendentes = calendario.trocasPendentes();
  for (const { id, anterior, novo, causa, efetivo_em, percebido_em } of pendentes) {
    await registrar({
      tipo: "troca_evento", pedido_id: id, iniciado_em: percebido_em, resultado: "evento_trocado", causa,
      origem_anterior: anterior.origem, evento_anterior: anterior.evento,
      origem_nova: novo.origem, evento_novo: novo.evento, efetivo_em, percebido_em,
    });
    calendario.confirmarTrocas([id]);
  }
  return { estado: "registradas", quantidade: pendentes.length };
}
