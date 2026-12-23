/**
 * Recupera o último evento selecionado, com os vínculos persistidos, pela porta de eventos (PU-13).
 * Somente leitura: não escolhe outro evento, não altera a seleção e não recebe a mesa.
 */
export function recuperarUltimoEvento(eventos) {
  try {
    const id = eventos.consultarUltimoEvento();
    if (id === undefined) return { estado: 'selecao_necessaria', motivo: 'sem_selecao' };
    const evento = eventos.consultarEvento(id);
    if (evento === undefined) return { estado: 'selecao_necessaria', motivo: 'referencia_invalida' };
    return { estado: 'recuperado', evento };
  } catch {
    // Erros do adapter podem trazer caminho ou conteúdo do banco; não são publicados.
    return { estado: 'falha_leitura' };
  }
}
