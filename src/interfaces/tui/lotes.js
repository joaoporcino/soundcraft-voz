/** Marcar em lote nas listas de `[x]`: o item do lote traz em `lote` as chaves que ele alcança. */

function itemDoLote(chave, rotulo, alvos, marcas, grupo) {
  const lote = alvos.map((item) => item.chave);
  const marcados = lote.filter((id) => marcas.includes(id)).length;
  return { chave, grupo, lote, rotulo: `${rotulo} (${lote.length})`,
    marca: marcados === lote.length ? "[x]" : marcados ? "[-]" : "[ ]" };
}

/** Põe `Marcar todas` no começo e `Marcar o grupo` em cada grupo. O item `avulsa` só é marcado sozinho. */
export function comLotes(itens, marcas) {
  const alvosDe = (lista) => lista.filter(({ avulsa }) => !avulsa);
  const todos = alvosDe(itens);
  const grupos = [...Map.groupBy(itens, ({ grupo }) => grupo)];
  return [
    ...(todos.length > 1 ? [itemDoLote("lote:*", "Marcar todas", todos, marcas)] : []),
    ...grupos.flatMap(([grupo, lista]) => {
      const alvos = alvosDe(lista);
      const lote = grupo && grupos.length > 1 && alvos.length > 1;
      return [...(lote ? [itemDoLote(`lote:${grupo}`, "Marcar o grupo", alvos, marcas, grupo)] : []), ...lista];
    }),
  ];
}

/** Marca o que falta; com tudo marcado, desmarca. */
export function trocarLote(marcas, lote) {
  if (lote.every((chave) => marcas.includes(chave))) return marcas.filter((chave) => !lote.includes(chave));
  return [...new Set([...marcas, ...lote])];
}
