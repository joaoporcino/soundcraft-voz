export const ID_EVENTO_PADRAO = "evento-padrao";
export const NOME_EVENTO_PADRAO = "Evento sem nome";

export function eventoPadraoVazio() {
  return { id: ID_EVENTO_PADRAO, nome: NOME_EVENTO_PADRAO, participantes: [], usosEquipamento: [] };
}

export function exigirEventoEditavel(id) {
  if (id === ID_EVENTO_PADRAO) throw new RangeError("evento_padrao_fixo");
}

export function temConteudo({ participantes, usosEquipamento, etapas }) {
  return participantes.length > 0 || usosEquipamento.length > 0 || etapas.length > 0;
}
