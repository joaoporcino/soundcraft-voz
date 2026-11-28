import test from 'node:test';
import assert from 'node:assert/strict';
import { RepositorioEventosMemoria } from '../../src/aplicacao/eventos-memoria.js';

function repositorio() {
  return new RepositorioEventosMemoria({
    pessoas: ['pes-1', 'pes-2'],
    equipes: ['eqp-1'],
    papeis: ['pap-voz', 'pap-operacao'],
    equipamentos: ['mic-1', 'mic-2', 'mesa-1'],
  });
}

function evento(dados = {}) {
  return {
    id: 'evt-1',
    codigo: 'domingo',
    nome: 'Culto de domingo',
    equipe: 'eqp-1',
    participantes: [
      { id: 'part-1', pessoa: 'pes-1', papeis: ['pap-voz', 'pap-operacao'] },
      { id: 'part-2', pessoa: 'pes-2', papeis: ['pap-voz'] },
    ],
    usosEquipamento: [
      { id: 'uso-1', equipamento: 'mic-1', participante: 'part-1' },
      { id: 'uso-2', equipamento: 'mic-2', participante: 'part-1' },
      { id: 'uso-3', equipamento: 'mesa-1' },
    ],
    ...dados,
  };
}

test('cria evento com papéis e equipamentos múltiplos e uso coletivo', () => {
  const repo = repositorio();
  const salvo = repo.criarEvento(evento());

  assert.deepEqual(salvo.participantes[0].papeis, ['pap-voz', 'pap-operacao']);
  assert.deepEqual(salvo.usosEquipamento.slice(0, 2).map(({ equipamento }) => equipamento), ['mic-1', 'mic-2']);
  assert.equal(Object.hasOwn(salvo.usosEquipamento[2], 'participante'), false);
  assert.equal(repo.consultarEvento('nao-existe'), undefined);
});

test('referências ausentes impedem a criação inteira', () => {
  const repo = repositorio();
  assert.throws(() => repo.criarEvento(evento({
    participantes: [{ id: 'part-x', pessoa: 'desconhecida', papeis: [] }],
    usosEquipamento: [],
  })), ReferenceError);
  assert.equal(repo.consultarEvento('evt-1'), undefined);

  assert.throws(() => repo.criarEvento(evento({
    participantes: [{ id: 'part-x', pessoa: 'pes-1', papeis: ['pap-nao-semeado'] }],
    usosEquipamento: [],
  })), ReferenceError);
  assert.equal(repo.consultarEvento('evt-1'), undefined);

  assert.throws(() => repo.criarEvento(evento({
    participantes: [],
    usosEquipamento: [{ id: 'uso-x', equipamento: 'equipamento-ausente' }],
  })), ReferenceError);
  assert.equal(repo.consultarEvento('evt-1'), undefined);
});

test('uso individual precisa referenciar participante da escala deste evento', () => {
  const repo = repositorio();
  assert.throws(() => repo.criarEvento(evento({
    usosEquipamento: [{ id: 'uso-x', equipamento: 'mic-1', participante: 'part-inexistente' }],
  })), ReferenceError);
  assert.equal(repo.consultarEvento('evt-1'), undefined);
});

test('IDs repetidos localmente são rejeitados sem cadastro parcial', () => {
  const repo = repositorio();
  assert.throws(() => repo.criarEvento(evento({
    participantes: [
      { id: 'part-1', pessoa: 'pes-1', papeis: [] },
      { id: 'part-1', pessoa: 'pes-2', papeis: [] },
    ],
    usosEquipamento: [],
  })), RangeError);
  assert.equal(repo.consultarEvento('evt-1'), undefined);
  repo.criarEvento(evento());
  assert.throws(() => repo.criarEvento(evento()), RangeError);
});

test('consultas devolvem cópias e alterações externas não mudam o evento local', () => {
  const repo = repositorio();
  const retorno = repo.criarEvento(evento());
  retorno.participantes[0].papeis.push('pap-mutado');
  retorno.usosEquipamento[0].equipamento = 'equipamento-mutado';

  const lido = repo.consultarEvento('evt-1');
  assert.deepEqual(lido.participantes[0].papeis, ['pap-voz', 'pap-operacao']);
  assert.equal(lido.usosEquipamento[0].equipamento, 'mic-1');
  lido.codigo = 'fora';
  assert.equal(repo.consultarEvento('evt-1').codigo, 'domingo');
});
