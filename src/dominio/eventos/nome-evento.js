const LIMITE = 80;

/** Valida o nome informado, preservado como veio. */
export function validarNomeEvento(valor) {
  if (typeof valor !== 'string' || valor === '' || valor.trim() !== valor
    || [...valor].length > LIMITE || /\p{Cc}/u.test(valor)) throw new TypeError('nome_invalido');
  return valor;
}

/** Forma usada só para comparar nomes: sem acentos, caixa e espaços repetidos. */
export function normalizarNomeEvento(nome) {
  return validarNomeEvento(nome).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/gu, ' ');
}

/** Devolve o nome válido e recusa o que já pertence a outro evento; eventos sem nome não conflitam. */
export function exigirNomeEventoUnico(nome, outros) {
  const normalizado = normalizarNomeEvento(nome);
  if (outros.some((outro) => outro.nome !== undefined && normalizarNomeEvento(outro.nome) === normalizado)) {
    throw new RangeError('nome_duplicado');
  }
  return nome;
}
