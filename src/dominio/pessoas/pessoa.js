import { listaOpcional, validarIds, validarObjeto, validarTextoNaoVazio } from './validacao.js';

function validarPessoa(pessoa) {
  const valor = validarObjeto(pessoa, 'pessoa');
  return {
    id: validarTextoNaoVazio(valor.id, 'id'),
    nome: validarTextoNaoVazio(valor.nome, 'nome'),
    papeis: validarIds(valor.papeis, 'papeis'),
    equipamentos: validarIds(valor.equipamentos, 'equipamentos'),
  };
}

export function criarPessoa(dados) {
  const valor = validarObjeto(dados, 'dados da pessoa');
  return validarPessoa({
    id: valor.id,
    nome: valor.nome,
    papeis: listaOpcional(valor, 'papeis'),
    equipamentos: listaOpcional(valor, 'equipamentos'),
  });
}

export function temOpcaoPapel(pessoa, papelId) {
  const valor = validarPessoa(pessoa);
  const id = validarTextoNaoVazio(papelId, 'id do papel');
  return valor.papeis.includes(id);
}

export function temOpcaoEquipamento(pessoa, equipamentoId) {
  const valor = validarPessoa(pessoa);
  const id = validarTextoNaoVazio(equipamentoId, 'id do equipamento');
  return valor.equipamentos.includes(id);
}

export function adicionarOpcaoPapel(pessoa, papelId) {
  const valor = validarPessoa(pessoa);
  const id = validarTextoNaoVazio(papelId, 'id do papel');
  if (valor.papeis.includes(id)) throw new RangeError('opção de papel já cadastrada');
  return { ...valor, papeis: [...valor.papeis, id] };
}

export function adicionarOpcaoEquipamento(pessoa, equipamentoId) {
  const valor = validarPessoa(pessoa);
  const id = validarTextoNaoVazio(equipamentoId, 'id do equipamento');
  if (valor.equipamentos.includes(id)) throw new RangeError('opção de equipamento já cadastrada');
  return { ...valor, equipamentos: [...valor.equipamentos, id] };
}
