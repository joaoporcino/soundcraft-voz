import { validarObjeto, validarTextoNaoVazio } from './validacao.js';

const CAMPOS_CADASTRAIS = ['id', 'codigo', 'nome'];

/** Cria uma representação local de papel sem regras de acesso ou concessões. */
export function criarPapel(dados) {
  const valor = validarObjeto(dados, 'dados do papel');
  const camposRecebidos = Reflect.ownKeys(valor);
  if (camposRecebidos.length !== CAMPOS_CADASTRAIS.length
      || CAMPOS_CADASTRAIS.some(campo => !camposRecebidos.includes(campo))) {
    throw new TypeError('dados do papel deve conter somente id, codigo e nome');
  }
  return {
    id: validarTextoNaoVazio(valor.id, 'id'),
    codigo: validarTextoNaoVazio(valor.codigo, 'codigo'),
    nome: validarTextoNaoVazio(valor.nome, 'nome'),
  };
}
