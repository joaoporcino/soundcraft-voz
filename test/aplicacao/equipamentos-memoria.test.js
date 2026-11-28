import test from 'node:test';
import assert from 'node:assert/strict';
import { RepositorioEquipamentosMemoria } from '../../src/aplicacao/equipamentos-memoria.js';

function cadastrar(repositorio, id, funcaoAudio = 'entrada') {
  return repositorio.cadastrarEquipamento({
    id,
    nome: `Equipamento ${id}`,
    tipo: 'tipo local livre',
    portas: [{ codigo: 'P1', nome: 'Porta 1', funcaoAudio }],
  });
}

test('cadastra equipamento local com portas embutidas e devolve cópias', () => {
  const repositorio = new RepositorioEquipamentosMemoria();
  const retorno = cadastrar(repositorio, 'eq-1', 'ambas');
  retorno.portas[0].nome = 'alterado fora';

  assert.deepEqual(repositorio.consultarEquipamento('eq-1'), {
    id: 'eq-1',
    nome: 'Equipamento eq-1',
    tipo: 'tipo local livre',
    portas: [{ codigo: 'P1', nome: 'Porta 1', funcaoAudio: 'ambas' }],
  });
  assert.equal(repositorio.consultarEquipamento('inexistente'), undefined);
});

test('rejeita duplicidade e cadastro inválido sem gravar parcialmente', () => {
  const repositorio = new RepositorioEquipamentosMemoria();
  cadastrar(repositorio, 'eq-1');
  assert.throws(() => cadastrar(repositorio, 'eq-1'), RangeError);
  assert.throws(() => repositorio.cadastrarEquipamento({
    id: 'eq-2', nome: 'Dois', tipo: 'local',
    portas: [
      { codigo: 'P1', nome: 'Um', funcaoAudio: 'entrada' },
      { codigo: 'P1', nome: 'Duplicada', funcaoAudio: 'saida' },
    ],
  }), RangeError);
  assert.equal(repositorio.consultarEquipamento('eq-2'), undefined);
  assert.throws(() => repositorio.cadastrarEquipamento({ id: 'eq-3', nome: 'Três', tipo: 'x', portas: [] }), RangeError);
  assert.equal(repositorio.consultarEquipamento('eq-3'), undefined);
});

test('registra relação topológica quando as duas referências locais existem', () => {
  const repositorio = new RepositorioEquipamentosMemoria();
  cadastrar(repositorio, 'eq-1', 'entrada');
  cadastrar(repositorio, 'eq-2', 'entrada');
  const resultado = repositorio.conectarPortas({
    id: 'cx-1',
    extremidadeA: { equipamento: 'eq-1', porta: 'P1' },
    extremidadeB: { equipamento: 'eq-2', porta: 'P1' },
  });
  resultado.extremidadeA.equipamento = 'mutado';

  assert.deepEqual(repositorio.consultarConexao('cx-1'), {
    id: 'cx-1',
    extremidadeA: { equipamento: 'eq-1', porta: 'P1' },
    extremidadeB: { equipamento: 'eq-2', porta: 'P1' },
  });
  assert.equal('sentidoSinal' in repositorio.consultarConexao('cx-1'), false);
});

test('referências inválidas e IDs duplicados não criam relações parciais', () => {
  const repositorio = new RepositorioEquipamentosMemoria();
  cadastrar(repositorio, 'eq-1');
  const base = {
    extremidadeA: { equipamento: 'eq-1', porta: 'P1' },
    extremidadeB: { equipamento: 'eq-1', porta: 'P1' },
  };
  assert.throws(() => repositorio.conectarPortas({ id: 'cx-missing-eq', ...base,
    extremidadeB: { equipamento: 'ausente', porta: 'P1' } }), ReferenceError);
  assert.equal(repositorio.consultarConexao('cx-missing-eq'), undefined);
  assert.throws(() => repositorio.conectarPortas({ id: 'cx-missing-port', ...base,
    extremidadeB: { equipamento: 'eq-1', porta: 'ausente' } }), ReferenceError);
  assert.equal(repositorio.consultarConexao('cx-missing-port'), undefined);
  repositorio.conectarPortas({ id: 'cx-ok', ...base });
  assert.throws(() => repositorio.conectarPortas({ id: 'cx-ok', ...base }), RangeError);
  assert.equal(repositorio.consultarConexao('cx-ok').id, 'cx-ok');
});
