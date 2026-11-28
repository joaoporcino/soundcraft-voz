function identificadorSqlite(valor, nome) {
  if (typeof valor !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(valor)) {
    throw new TypeError(`${nome} deve ser identificador SQLite simples`);
  }
  return `"${valor.replaceAll('"', '""')}"`;
}

/** Verifica tuplas UNIQUE completas por introspecção do catálogo, sem ler o SQL da tabela. */
export function verificarIndicesUnicos(db, tabela, tuplasEsperadas) {
  const tabelaSql = identificadorSqlite(tabela, 'tabela');
  if (!Array.isArray(tuplasEsperadas) || tuplasEsperadas.length === 0) {
    throw new TypeError('tuplas únicas esperadas devem ser uma lista não vazia');
  }
  const esperadas = tuplasEsperadas.map(tupla => {
    if (!Array.isArray(tupla) || tupla.length === 0) {
      throw new TypeError('cada tupla única deve conter colunas');
    }
    return tupla.map(coluna => {
      identificadorSqlite(coluna, 'coluna');
      return coluna;
    });
  });
  const indices = db.prepare(`PRAGMA index_list(${tabelaSql})`).all();
  const unicos = indices
    .filter(indice => indice.unique === 1 && indice.partial === 0)
    .map(indice => db.prepare(`PRAGMA index_info(${identificadorSqlite(indice.name, 'índice')})`)
      .all()
      .sort((a, b) => a.seqno - b.seqno)
      .map(coluna => coluna.name));
  for (const tupla of esperadas) {
    if (!unicos.some(indice => indice.length === tupla.length
        && indice.every((coluna, posicao) => coluna !== null && coluna === tupla[posicao]))) {
      throw new Error(`índice UNIQUE experimental ausente ou incompatível para ${tabela}: (${tupla.join(',')})`);
    }
  }
}
