import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { criarPersistenciaEventosSQLite } from '../../src/integracoes/persistencia-eventos-sqlite.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { criarPersistenciaPessoasSQLite } from '../../src/integracoes/persistencia-pessoas-sqlite.js';

function comBanco(teste) {
  const db = new DatabaseSync(':memory:');
  try {
    const pessoas = criarPersistenciaPessoasSQLite(db);
    pessoas.cadastrarPapel({ id: 'papel-1', codigo: 'op', nome: 'Operação' });
    pessoas.cadastrarPapel({ id: 'papel-2', codigo: 'dir', nome: 'Direção' });
    pessoas.cadastrarPessoa({ id: 'pessoa-1', nome: 'Ana' });
    pessoas.cadastrarPessoa({ id: 'pessoa-2', nome: 'Bia' });
    const cadastroEquipamentos = criarPersistenciaEquipamentosSQLite(db);
    cadastroEquipamentos.cadastrarEquipamento({ id: 'eq-1', tipo: 'entrada', nome: 'Microfone', portas: [
      { codigo: 'p1', nome: 'Porta 1', funcaoAudio: 'entrada' },
    ] });
    cadastroEquipamentos.cadastrarEquipamento({ id: 'eq-2', tipo: 'saida', nome: 'Fone', portas: [
      { codigo: 'p1', nome: 'Porta 1', funcaoAudio: 'saida' },
    ] });
    const eventos = criarPersistenciaEventosSQLite(db);
    return teste({ db, eventos });
  } finally {
    db.close();
  }
}

const participante = (id, pessoa, papeis = ['papel-1'], evento = 'evento-1') => ({
  id, evento, pessoa, papeis,
});

test('persiste participantes e usos individuais/coletivos em ordem e reidrata cópias', () => comBanco(({ eventos }) => {
  const criado = eventos.criarEvento({
    id: 'evento-1',
    participantes: [participante('part-1', 'pessoa-1', ['papel-1', 'papel-2']), participante('part-2', 'pessoa-2', [])],
    usosEquipamento: [
      { id: 'uso-1', evento: 'evento-1', equipamento: 'eq-1', participante: 'part-1' },
      { id: 'uso-2', evento: 'evento-1', equipamento: 'eq-2' },
      { id: 'uso-3', evento: 'evento-1', equipamento: 'eq-2', participante: 'part-1' },
    ],
  });
  assert.deepEqual(criado, {
    id: 'evento-1',
    participantes: [
      { id: 'part-1', evento: 'evento-1', pessoa: 'pessoa-1', papeis: ['papel-1', 'papel-2'] },
      { id: 'part-2', evento: 'evento-1', pessoa: 'pessoa-2', papeis: [] },
    ],
    usosEquipamento: [
      { id: 'uso-1', evento: 'evento-1', equipamento: 'eq-1', participante: 'part-1' },
      { id: 'uso-2', evento: 'evento-1', equipamento: 'eq-2' },
      { id: 'uso-3', evento: 'evento-1', equipamento: 'eq-2', participante: 'part-1' },
    ],
  });
  criado.participantes[0].papeis.push('mutação');
  assert.equal(eventos.consultarEvento('evento-1').participantes[0].papeis.length, 2);
}));

test('aceita coleções vazias e IDs locais repetidos em eventos diferentes', () => comBanco(({ eventos }) => {
  eventos.criarEvento({ id: 'evento-1', participantes: [participante('part-reuso', 'pessoa-1')],
    usosEquipamento: [{ id: 'uso-reuso', evento: 'evento-1', equipamento: 'eq-1' }] });
  eventos.criarEvento({ id: 'evento-2', participantes: [
    { id: 'part-reuso', evento: 'evento-2', pessoa: 'pessoa-2', papeis: [] },
  ], usosEquipamento: [{ id: 'uso-reuso', evento: 'evento-2', equipamento: 'eq-2' }] });
  assert.deepEqual(eventos.criarEvento({ id: 'evento-vazio' }), {
    id: 'evento-vazio', participantes: [], usosEquipamento: [],
  });
}));

test('rejeita referência inexistente, participante de outro evento ou uso individual fora da escala', () => comBanco(({ db, eventos }) => {
  assert.throws(() => eventos.criarEvento({ id: 'evento-a', participantes: [participante('p', 'ausente', ['papel-1'], 'evento-a')] }), ReferenceError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-a', participantes: [participante('p', 'pessoa-1', ['ausente'], 'evento-a')] }), ReferenceError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-a', usosEquipamento: [
    { id: 'u', evento: 'evento-a', equipamento: 'ausente' },
  ] }), ReferenceError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-a', participantes: [
    { id: 'p', evento: 'outro', pessoa: 'pessoa-1', papeis: [] },
  ] }), RangeError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-a', participantes: [], usosEquipamento: [
    { id: 'u', evento: 'evento-a', equipamento: 'eq-1', participante: 'ausente' },
  ] }), ReferenceError);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM evento_local_experimental').get().total, 0);
}));

test('FK composta impede atribuir uso individual a participante de outro evento', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento-a', participantes: [participante('part-a', 'pessoa-1', ['papel-1'], 'evento-a')] });
  eventos.criarEvento({ id: 'evento-b' });
  assert.throws(() => db.prepare(`INSERT INTO evento_uso_equipamento_experimental
    (id, evento_id, equipamento_id, participante_id, ordem) VALUES (?, ?, ?, ?, ?)`)
    .run('uso-x', 'evento-b', 'eq-1', 'part-a', 0));
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM evento_uso_equipamento_experimental').get().total, 0);
}));

test('falha tardia reverte evento, participantes, papéis e usos integralmente', () => comBanco(({ db, eventos }) => {
  db.exec(`CREATE TRIGGER falhar_uso BEFORE INSERT ON evento_uso_equipamento_experimental
    BEGIN SELECT RAISE(ABORT, 'falha simulada'); END`);
  assert.throws(() => eventos.criarEvento({
    id: 'evento-falha',
    participantes: [participante('part-falha', 'pessoa-1', ['papel-1'], 'evento-falha')],
    usosEquipamento: [{ id: 'uso-falha', evento: 'evento-falha', equipamento: 'eq-1' }],
  }), /falha simulada/);
  for (const table of [
    'evento_local_experimental', 'evento_participante_experimental',
    'evento_participante_papel_experimental', 'evento_uso_equipamento_experimental',
  ]) {
    assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get().total, 0, table);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM pessoa_local_experimental').get().total, 2);
}));

test('rejeita campos desconhecidos e IDs repetidos sem sobrescrever evento', () => comBanco(({ eventos }) => {
  const original = eventos.criarEvento({ id: 'evento-1', participantes: [participante('part-1', 'pessoa-1')] });
  assert.throws(() => eventos.criarEvento({ id: 'evento-1', participantes: [] }), RangeError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-2', participantes: [
    participante('part-x', 'pessoa-1'), participante('part-x', 'pessoa-2'),
  ] }), RangeError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-2', extra: true }), TypeError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-2', participantes: null }), TypeError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-2', usosEquipamento: [
    { id: 'uso-x', evento: 'evento-2', equipamento: 'eq-1' },
    { id: 'uso-x', evento: 'evento-2', equipamento: 'eq-2' },
  ] }), RangeError);
  assert.throws(() => eventos.criarEvento({ id: 'evento-2', usosEquipamento: [
    { id: 'uso-x', evento: 'evento-2', equipamento: 'eq-1', extra: true },
  ] }), TypeError);
  assert.deepEqual(eventos.consultarEvento('evento-1'), original);
}));
