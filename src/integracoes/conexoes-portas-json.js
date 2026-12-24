/** Porta da topologia no documento JSON: leitura e escrita sob a mesma trava do cadastro. */
export function criarConexoesPortasJson(ler, alterar) {
  const topologia = (banco, documento) => ({
    equipamentos: [documento.mesa, ...documento.equipamentos], inativos: banco.equipamentosInativos,
    conexoes: documento.conexoesPortas,
  });
  return Object.freeze({
    ler: () => ler(topologia),
    /** `transformar` devolve `resultado` e, quando muda, a nova lista em `conexoes`. */
    alterar: (transformar) => alterar((banco, documento) => {
      const { conexoes, resultado } = transformar(topologia(banco, documento));
      if (conexoes) documento.conexoesPortas = conexoes;
      return resultado;
    }),
  });
}
