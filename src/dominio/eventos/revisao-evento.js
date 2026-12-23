const inteiro = (valor, minimo) => Number.isSafeInteger(valor) && valor >= minimo;

/** Token opaco da revisão persistida do agregado; a única comparação válida é a igualdade exata. */
export function tokenRevisaoEvento(revisao) {
  const { encarnacao, contador } = revisao ?? {};
  if (!inteiro(encarnacao, 1) || !inteiro(contador, 0)) throw new TypeError('revisão de evento inválida');
  return `evento:${encarnacao}.${contador}`;
}
