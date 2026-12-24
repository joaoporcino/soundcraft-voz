/** Retrato do documento JSON para as fichas e a transação dos vínculos em lote. */
import { criarCadastrosJson } from "./cadastros-json.js";
import { criarEventosJson } from "./eventos-json.js";

export function criarVinculosCadastroJson(ler, alterar, calendario) {
  return Object.freeze({
    /** As portas unitárias sobre um só documento travado: grava uma vez, e qualquer falha desfaz tudo. */
    emLote: (executar) => alterar((cadastros, documento) => {
      const nesta = (editar) => editar(cadastros, documento);
      return executar({ ...criarCadastrosJson(ler, nesta), ...criarEventosJson(ler, nesta, calendario) });
    }),
    /** O que `consultar` ler por outras portas deste banco sai do mesmo documento do retrato. */
    ler: (consultar = (retrato) => retrato) => ler((cadastros, documento) => consultar({
      mesa: documento.mesa.id, equipamentos: [documento.mesa, ...documento.equipamentos],
      conexoesPortas: documento.conexoesPortas, fontesNoMixer: documento.fontesNoMixer,
      retornosNoMixer: documento.retornosNoMixer ?? [], revisaoVinculos: documento.revisaoVinculos ?? 0, cadastros,
    })),
  });
}
