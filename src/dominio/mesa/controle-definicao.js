// Construtores do vocabulário dos controles da mesa: tipos de campo, controles e consultas.
export const numero = (descricao) => Object.freeze({ tipo: 'numero', descricao });
export const booleano = (descricao) => Object.freeze({ tipo: 'booleano', descricao });
/** `canonico` diz a forma em que a mesa guarda o texto. */
export const texto = (descricao, canonico) => Object.freeze({ tipo: 'texto', descricao, canonico });
/** Nome que precisa estar na lista informada pela mesa. */
export const nomeDaLista = (descricao) => Object.freeze({ tipo: 'nome', descricao });
export const enumeracao = (valores, descricao) => Object.freeze({ tipo: 'enum', valores: Object.freeze(valores), descricao });
export const opcional = (definicao) => Object.freeze({ ...definicao, opcional: true });
/** Não é escrito: precisa coincidir com o que a mesa mostra para o pedido valer. */
export const condicao = (valores, descricao) => Object.freeze({ ...enumeracao(valores, descricao), condicao: true });

/** `extras.consulta` diz em que consulta o controle aparece, quando não é a do tipo de alvo. */
export const controle = (operacao, alvo, comando, descricao, campos, extras = {}) => Object.freeze({
  operacao, alvo, comando: Object.freeze(comando), descricao, campos: Object.freeze(campos), ...extras,
});
