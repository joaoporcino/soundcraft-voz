import test from 'node:test';
import assert from 'node:assert/strict';
import { RepositorioPessoasEquipesMemoria } from '../../src/aplicacao/pessoas-equipes-memoria.js';

function repositorio() {
  return new RepositorioPessoasEquipesMemoria({
    papeis: ['papel-base', 'papel-equipe', 'papel-outro'],
    equipamentos: ['violao', 'microfone', 'fone'],
  });
}

test('cadastra e consulta pessoa com várias opções, retornando cópias', () => {
  const repo = repositorio();
  const criada = repo.criarPessoa({
    id: 'pessoa-1', nome: 'Ana', papeis: ['papel-base', 'papel-outro'], equipamentos: ['violao', 'microfone'],
  });
  criada.papeis.push('mutado');

  assert.deepEqual(repo.consultarPessoa('pessoa-1'), {
    id: 'pessoa-1', nome: 'Ana', papeis: ['papel-base', 'papel-outro'], equipamentos: ['violao', 'microfone'],
  });
  assert.equal(repo.consultarPessoa('ausente'), undefined);
});

test('rejeita ID duplicado e referências não semeadas sem gravar parcialmente', () => {
  const repo = repositorio();
  repo.criarPessoa({ id: 'p1', nome: 'Ana' });
  assert.throws(() => repo.criarPessoa({ id: 'p1', nome: 'Outra' }), RangeError);
  assert.throws(() => repo.criarPessoa({ id: 'p2', nome: 'Bia', papeis: ['papel-ausente'] }), ReferenceError);
  assert.equal(repo.consultarPessoa('p2'), undefined);
});

test('altera somente nome de pessoa e preserva as associações', () => {
  const repo = repositorio();
  repo.criarPessoa({ id: 'p1', nome: 'Ana', papeis: ['papel-base'], equipamentos: ['violao'] });
  const alterada = repo.alterarPessoa('p1', { nome: 'Ana Maria' });
  assert.deepEqual(alterada, {
    id: 'p1', nome: 'Ana Maria', papeis: ['papel-base'], equipamentos: ['violao'],
  });
  assert.equal(repo.consultarPessoa('p1').nome, 'Ana Maria');
  assert.throws(() => repo.alterarPessoa('ausente', { nome: 'X' }), RangeError);
  assert.throws(() => repo.alterarPessoa('p1', { id: 'novo' }), TypeError);
  assert.throws(() => repo.alterarPessoa('p1', {}), TypeError);
  assert.equal(repo.consultarPessoa('p1').nome, 'Ana Maria');
});

test('associa opções de pessoa separadamente e rejeita duplicatas/desconhecidas', () => {
  const repo = repositorio();
  repo.criarPessoa({ id: 'p1', nome: 'Ana' });
  assert.deepEqual(repo.associarOpcaoPapel('p1', 'papel-base').papeis, ['papel-base']);
  assert.deepEqual(repo.associarOpcaoEquipamento('p1', 'fone').equipamentos, ['fone']);
  assert.throws(() => repo.associarOpcaoPapel('p1', 'papel-base'), RangeError);
  assert.throws(() => repo.associarOpcaoEquipamento('p1', 'inexistente'), ReferenceError);
  assert.deepEqual(repo.consultarPessoa('p1').equipamentos, ['fone']);
});

test('cadastra equipe verificando referências sem exigir papéis como opção da pessoa', () => {
  const repo = repositorio();
  repo.criarPessoa({ id: 'p1', nome: 'Ana', papeis: ['papel-base'] });
  const equipe = repo.criarEquipe({
    id: 'equipe-1', codigo: 'banda', nome: 'Banda',
    integrantes: [{ pessoa: 'p1', papeis: ['papel-equipe', 'papel-outro'] }],
  });
  assert.deepEqual(equipe.integrantes, [{ pessoa: 'p1', papeis: ['papel-equipe', 'papel-outro'] }]);
  assert.deepEqual(repo.consultarEquipe('equipe-1'), equipe);
  assert.throws(() => repo.criarEquipe({ id: 'equipe-2', codigo: 'x', nome: 'X', integrantes: [
    { pessoa: 'nao-cadastrada', papeis: [] },
  ] }), ReferenceError);
  assert.equal(repo.consultarEquipe('equipe-2'), undefined);
  assert.throws(() => repo.criarEquipe({ id: 'equipe-3', codigo: 'x', nome: 'X', integrantes: [
    { pessoa: 'p1', papeis: ['papel-ausente'] },
  ] }), ReferenceError);
});

test('não presume unicidade de codigo e rejeita apenas ID de equipe repetido', () => {
  const repo = repositorio();
  repo.criarEquipe({ id: 'e1', codigo: 'igual', nome: 'Uma' });
  repo.criarEquipe({ id: 'e2', codigo: 'igual', nome: 'Outra' });
  assert.throws(() => repo.criarEquipe({ id: 'e1', codigo: 'novo', nome: 'Duplicada' }), RangeError);
});

test('altera equipe por campos informados e substitui integrantes integralmente quando presentes', () => {
  const repo = repositorio();
  repo.criarPessoa({ id: 'p1', nome: 'Ana' });
  repo.criarPessoa({ id: 'p2', nome: 'Bia' });
  repo.criarEquipe({ id: 'e1', codigo: 'time', nome: 'Time', integrantes: [{ pessoa: 'p1', papeis: ['papel-base'] }] });

  const nomeAlterado = repo.alterarEquipe('e1', { nome: 'Time A' });
  assert.equal(nomeAlterado.integrantes.length, 1);
  const membrosSubstituidos = repo.alterarEquipe('e1', {
    integrantes: [{ pessoa: 'p2', papeis: ['papel-equipe'] }],
  });
  assert.deepEqual(membrosSubstituidos.integrantes, [{ pessoa: 'p2', papeis: ['papel-equipe'] }]);
  assert.equal(repo.consultarEquipe('e1').nome, 'Time A');
  assert.throws(() => repo.alterarEquipe('e1', { integrantes: [{ pessoa: 'missing', papeis: [] }] }), ReferenceError);
  assert.deepEqual(repo.consultarEquipe('e1').integrantes, [{ pessoa: 'p2', papeis: ['papel-equipe'] }]);
  assert.throws(() => repo.alterarEquipe('e1', { descricao: 'x' }), TypeError);
});

test('adiciona integrantes e substitui papéis habituais sem mutação', () => {
  const repo = repositorio();
  repo.criarPessoa({ id: 'p1', nome: 'Ana' });
  repo.criarPessoa({ id: 'p2', nome: 'Bia' });
  repo.criarEquipe({ id: 'e1', codigo: 'time', nome: 'Time' });
  const comPessoa = repo.adicionarIntegrante('e1', 'p1', ['papel-base']);
  assert.equal(comPessoa.integrantes.length, 1);
  assert.equal(repo.consultarEquipe('e1').integrantes.length, 1);
  assert.throws(() => repo.adicionarIntegrante('e1', 'p1', []), RangeError);
  const comDois = repo.adicionarIntegrante('e1', 'p2', ['papel-equipe']);
  const atualizada = repo.substituirPapeisHabituais('e1', 'p1', ['papel-outro']);
  assert.deepEqual(atualizada.integrantes, [
    { pessoa: 'p1', papeis: ['papel-outro'] },
    { pessoa: 'p2', papeis: ['papel-equipe'] },
  ]);
  assert.deepEqual(comDois.integrantes[0].papeis, ['papel-base']);
  assert.throws(() => repo.adicionarIntegrante('e1', 'missing', []), ReferenceError);
});
