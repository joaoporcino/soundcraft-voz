import { listaOpcional, validarIds, validarObjeto, validarTextoNaoVazio } from './validacao.js';

function validarIntegrante(integrante) {
  const valor = validarObjeto(integrante, 'integrante');
  return {
    pessoa: validarTextoNaoVazio(valor.pessoa, 'id da pessoa'),
    papeis: validarIds(valor.papeis, 'papeis habituais'),
  };
}

function validarEquipe(equipe) {
  const valor = validarObjeto(equipe, 'equipe');
  if (!Array.isArray(valor.integrantes)) throw new TypeError('integrantes deve ser lista');
  const pessoas = new Set();
  const integrantes = valor.integrantes.map((integrante) => {
    const membro = validarIntegrante(integrante);
    if (pessoas.has(membro.pessoa)) throw new RangeError('pessoa repetida na equipe');
    pessoas.add(membro.pessoa);
    return membro;
  });
  return {
    id: validarTextoNaoVazio(valor.id, 'id'),
    codigo: validarTextoNaoVazio(valor.codigo, 'codigo'),
    nome: validarTextoNaoVazio(valor.nome, 'nome'),
    integrantes,
  };
}

export function criarEquipe(dados) {
  const valor = validarObjeto(dados, 'dados da equipe');
  return validarEquipe({
    id: valor.id,
    codigo: valor.codigo,
    nome: valor.nome,
    integrantes: listaOpcional(valor, 'integrantes'),
  });
}

export function papeisHabituaisDe(equipe, pessoaId) {
  const valor = validarEquipe(equipe);
  const id = validarTextoNaoVazio(pessoaId, 'id da pessoa');
  const integrante = valor.integrantes.find((item) => item.pessoa === id);
  return integrante ? [...integrante.papeis] : undefined;
}

export function adicionarIntegrante(equipe, pessoaId, papeis = []) {
  const valor = validarEquipe(equipe);
  const pessoa = validarTextoNaoVazio(pessoaId, 'id da pessoa');
  if (valor.integrantes.some((integrante) => integrante.pessoa === pessoa)) {
    throw new RangeError('pessoa já cadastrada na equipe');
  }
  const papeisValidados = validarIds(papeis, 'papeis habituais');
  return {
    ...valor,
    integrantes: [...valor.integrantes, { pessoa, papeis: papeisValidados }],
  };
}

export function substituirPapeisHabituais(equipe, pessoaId, papeis) {
  const valor = validarEquipe(equipe);
  const pessoa = validarTextoNaoVazio(pessoaId, 'id da pessoa');
  const papeisValidados = validarIds(papeis, 'papeis habituais');
  const existe = valor.integrantes.some((integrante) => integrante.pessoa === pessoa);
  if (!existe) throw new RangeError('pessoa não cadastrada na equipe');
  return {
    ...valor,
    integrantes: valor.integrantes.map((integrante) => integrante.pessoa === pessoa
      ? { ...integrante, papeis: papeisValidados }
      : integrante),
  };
}
