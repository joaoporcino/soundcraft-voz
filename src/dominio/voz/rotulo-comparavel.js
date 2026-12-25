/** Forma de comparar rótulos de alvos: sem acento, caixa e espaços extras. */
export const rotuloComparavel = (rotulo) => rotulo.normalize("NFD").replace(/\p{M}/gu, "").trim()
  .replace(/\s+/g, " ").toLowerCase();
