/**
 * Compara o plano do intérprete com a frase, ao vivo ou sobre uma gravação. As regras chegam pelo harness.
 * Contratos: docs/especificacoes/harness-interpretacao.md#nível-e-mute-por-voz e
 * docs/especificacoes/aplicacao/avaliacao-comandos-voz.md#uso-nas-melhorias.
 */

/** Os processamentos leem só o que não é oração de controle. */
export const restoDosControles = (controle, texto) => (controle?.temControle ? controle.restante : texto);

/** A regra que recusou o plano e o motivo da dúvida; `undefined` quando ele diz o mesmo que a frase. */
export function conferirPlanoDoPedido({ texto, acoes, mapa, candidatos, passo, alvoEscolhido, controle, citado }, harness) {
  if (controle && !harness.conferirPlanoControle({ analise: controle, acoes, mapa })) {
    return { regra: "controle", motivo: "pedido_ambiguo" };
  }
  const outras = acoes.filter((acao) => !harness.ehAcaoDeControle(acao));
  const divergencia = harness.conferirPlanoNivel({
    texto: restoDosControles(controle, texto), acoes: outras, mapa, passo,
    canais: alvoEscolhido ? harness.comApelido(candidatos.canais, alvoEscolhido) : candidatos.canais,
    destinos: candidatos.destinos, proprio: candidatos.proprio,
  });
  if (divergencia) return { regra: "nivel", motivo: divergencia };
  if (!citado) return undefined;
  // Pelos IDs opacos do plano. O canal sem concessão entra com ID que nenhuma ação usa: dito, ele não pode sumir.
  const opacos = new Map(Object.entries(mapa.canais).map(([id, local]) => [local, id]));
  const canais = candidatos.canais.map((canal) => ({ ...canal, id: opacos.get(canal.id) ?? `sem-concessao:${canal.id}` }));
  return harness.conferirPlanoProcessamento({ analise: citado, acoes: outras, canais })
    ? undefined : { regra: "processamento", motivo: "pedido_ambiguo" };
}

/** Refaz a conferência do plano guardado contra outra transcrição. Nome de lista da mesa não pode ser refeito aqui. */
export function conferirPlanoGuardado({ texto, contexto }, harness) {
  const { tipo, alvos, passo, plano, alvo_escolhido: alvoEscolhido, controles } = contexto;
  if (tipo !== "som" || !alvos || !plano?.length) return { resultado: "sem_conferencia" };
  const proprio = alvos.proprio && Number(alvos.proprio.slice(4));
  const controle = controles ? harness.analisarPedidoControle(texto, { canais: alvos.canais, proprio }) : undefined;
  if (controle && harness.listaPendente(controle)) return { resultado: "sem_conferencia" };
  const iguais = (itens) => Object.fromEntries(itens.map(({ id }) => [id, id]));
  const recusa = conferirPlanoDoPedido({
    texto, acoes: plano, mapa: { canais: iguais(alvos.canais), destinos: iguais(alvos.destinos) }, candidatos: alvos, passo,
    alvoEscolhido, controle, citado: harness.analisarPedidoProcessamento(restoDosControles(controle, texto)),
  }, harness);
  return recusa ? { resultado: "recusada", regra: recusa.regra } : { resultado: "aceita" };
}
