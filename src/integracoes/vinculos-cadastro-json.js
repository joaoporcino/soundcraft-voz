/** Retrato do documento JSON para as consultas de ficha: somente leitura. */
export function criarVinculosCadastroJson(ler) {
  return Object.freeze({
    ler: () => ler((cadastros, documento) => ({
      mesa: documento.mesa.id, equipamentos: [documento.mesa, ...documento.equipamentos],
      conexoesPortas: documento.conexoesPortas, fontesNoMixer: documento.fontesNoMixer, cadastros,
    })),
  });
}
