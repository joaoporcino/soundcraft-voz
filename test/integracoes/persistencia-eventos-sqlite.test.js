import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { criarPersistenciaEventosSQLite } from '../../src/integracoes/persistencia-eventos-sqlite.js';
import { criarPersistenciaEquipamentosSQLite } from '../../src/integracoes/persistencia-equipamentos-sqlite.js';
import { criarPersistenciaEquipesSQLite } from '../../src/integracoes/persistencia-equipes-sqlite.js';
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
    return teste({ db, eventos, pessoas });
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

test('exclui somente evento e vínculos em transação, preservando outros cadastros e evento', () => comBanco(({ db, eventos }) => {
  const equipes = criarPersistenciaEquipesSQLite(db);
  const equipeAntes = equipes.criarEquipe({
    id: 'equipe-preservada', codigo: 'e1', nome: 'Equipe',
    integrantes: [{ pessoa: 'pessoa-1', papeis: ['papel-1'] }],
  });
  eventos.criarEvento({ id: 'evento-apagar',
    participantes: [participante('part-1', 'pessoa-1', ['papel-1', 'papel-2'], 'evento-apagar')],
    usosEquipamento: [
      { id: 'uso-individual', evento: 'evento-apagar', equipamento: 'eq-1', participante: 'part-1' },
      { id: 'uso-coletivo', evento: 'evento-apagar', equipamento: 'eq-2' },
    ] });
  const eventoOutro = eventos.criarEvento({ id: 'evento-manter',
    participantes: [{ id: 'part-2', evento: 'evento-manter', pessoa: 'pessoa-2', papeis: ['papel-2'] }],
    usosEquipamento: [{ id: 'uso-outro', evento: 'evento-manter', equipamento: 'eq-1', participante: 'part-2' }],
  });
  const tabelasPreservadas = [
    'pessoa_local_experimental', 'papel_local_experimental', 'equipamento_local_experimental',
    'porta_local_embutida_experimental', 'equipe_local_experimental',
    'equipe_integrante_experimental', 'equipe_integrante_papel_experimental',
  ];
  const antes = Object.fromEntries(tabelasPreservadas.map(tabela => [
    tabela, db.prepare(`SELECT COUNT(*) AS total FROM ${tabela}`).get().total,
  ]));

  assert.equal(eventos.excluirEvento('evento-apagar'), true);
  assert.equal(eventos.consultarEvento('evento-apagar'), undefined);
  assert.deepEqual(eventos.consultarEvento('evento-manter'), eventoOutro);
  for (const tabela of [
    'evento_participante_experimental', 'evento_participante_papel_experimental',
    'evento_uso_equipamento_experimental',
  ]) {
    assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM ${tabela} WHERE evento_id = ?`)
      .get('evento-apagar').total, 0, tabela);
  }
  for (const tabela of tabelasPreservadas) {
    assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM ${tabela}`).get().total, antes[tabela], tabela);
  }
  assert.deepEqual(equipes.consultarEquipe('equipe-preservada'), equipeAntes);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
}));

test('exclusão de evento ausente retorna false e ID inválido não altera dados', () => comBanco(({ db, eventos }) => {
  const original = eventos.criarEvento({ id: 'evento-1', participantes: [participante('part-1', 'pessoa-1')] });
  assert.equal(eventos.excluirEvento('ausente'), false);
  assert.throws(() => eventos.excluirEvento('  '), TypeError);
  assert.deepEqual(eventos.consultarEvento('evento-1'), original);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM evento_local_experimental').get().total, 1);
}));

test('registra e consulta apenas evento existente; seleção sobrevive à reabertura lógica da conexão', () => comBanco(({ db, eventos }) => {
  assert.equal(eventos.consultarUltimoEvento(), undefined);
  assert.throws(() => eventos.registrarUltimoEvento('inexistente'), ReferenceError);
  eventos.criarEvento({ id: 'evento-a' });
  eventos.criarEvento({ id: 'evento-b' });
  assert.equal(eventos.registrarUltimoEvento('evento-a'), 'evento-a');
  assert.equal(eventos.registrarUltimoEvento('evento-b'), 'evento-b');
  assert.equal(eventos.consultarUltimoEvento(), 'evento-b');
  const reabertoLogicamente = criarPersistenciaEventosSQLite(db);
  assert.equal(reabertoLogicamente.consultarUltimoEvento(), 'evento-b');
}));

test('exclusão limpa seleção atomicamente e rollback preserva evento, vínculos e seleção', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento-selecionado', participantes: [participante('part-r', 'pessoa-1', ['papel-1'], 'evento-selecionado')] });
  eventos.criarEvento({ id: 'evento-outro' });
  eventos.registrarUltimoEvento('evento-selecionado');
  db.exec(`CREATE TRIGGER falhar_exclusao_selecionada BEFORE DELETE ON evento_local_experimental
    BEGIN SELECT RAISE(ABORT, 'falha após limpar seleção'); END`);
  assert.throws(() => eventos.excluirEvento('evento-selecionado'), /falha após limpar seleção/);
  assert.equal(eventos.consultarUltimoEvento(), 'evento-selecionado');
  assert.ok(eventos.consultarEvento('evento-selecionado'));
  db.exec('DROP TRIGGER falhar_exclusao_selecionada');
  assert.equal(eventos.excluirEvento('evento-selecionado'), true);
  assert.equal(eventos.consultarUltimoEvento(), undefined);
  assert.ok(eventos.consultarEvento('evento-outro'));
}));

test('consulta do último evento falha fechado diante de referência corrompida', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento-valido' });
  eventos.registrarUltimoEvento('evento-valido');
  db.exec('PRAGMA foreign_keys = OFF');
  db.prepare('UPDATE ultimo_evento_local_experimental SET evento_id = ?').run('evento-fantasma');
  assert.throws(() => eventos.consultarUltimoEvento(), /referências órfãs/);
  assert.throws(() => eventos.registrarUltimoEvento('evento-valido'), /referências órfãs/);
  assert.equal(db.prepare('SELECT evento_id FROM ultimo_evento_local_experimental').get().evento_id, 'evento-fantasma');
}));

test('FK bloqueia DELETE direto e exclusão explícita falha tarde com rollback completo', () => comBanco(({ db, eventos }) => {
  const original = eventos.criarEvento({ id: 'evento-rollback',
    participantes: [participante('part-rb', 'pessoa-1', ['papel-1', 'papel-2'], 'evento-rollback')],
    usosEquipamento: [
      { id: 'uso-individual-rb', evento: 'evento-rollback', equipamento: 'eq-1', participante: 'part-rb' },
      { id: 'uso-coletivo-rb', evento: 'evento-rollback', equipamento: 'eq-2' },
    ],
  });
  assert.throws(() => db.prepare('DELETE FROM evento_local_experimental WHERE id = ?').run('evento-rollback'));
  assert.deepEqual(eventos.consultarEvento('evento-rollback'), original);
  db.exec(`CREATE TRIGGER falhar_exclusao_evento BEFORE DELETE ON evento_local_experimental
    BEGIN SELECT RAISE(ABORT, 'falha simulada na remoção do evento'); END`);
  assert.throws(() => eventos.excluirEvento('evento-rollback'), /falha simulada na remoção do evento/);
  assert.deepEqual(eventos.consultarEvento('evento-rollback'), original);
  for (const tabela of [
    'evento_participante_experimental', 'evento_participante_papel_experimental',
    'evento_uso_equipamento_experimental',
  ]) {
    assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM ${tabela} WHERE evento_id = ?`)
      .get('evento-rollback').total, {
        evento_participante_experimental: 1,
        evento_participante_papel_experimental: 2,
        evento_uso_equipamento_experimental: 2,
      }[tabela], tabela);
  }
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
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

test('inicialização rejeita schema de uso sem UNIQUE por ordem', () => comBanco(({ db }) => {
  db.exec(`ALTER TABLE evento_uso_equipamento_experimental RENAME TO uso_antigo;
    CREATE TABLE evento_uso_equipamento_experimental (
      id TEXT NOT NULL, evento_id TEXT NOT NULL, equipamento_id TEXT NOT NULL,
      participante_id TEXT, ordem INTEGER NOT NULL CHECK (ordem >= 0),
      PRIMARY KEY (evento_id, id),
      FOREIGN KEY (evento_id) REFERENCES evento_local_experimental(id),
      FOREIGN KEY (equipamento_id) REFERENCES equipamento_local_experimental(id),
      FOREIGN KEY (evento_id, participante_id)
        REFERENCES evento_participante_experimental(evento_id, id)
    );
    DROP TABLE uso_antigo;`);
  assert.throws(() => criarPersistenciaEventosSQLite(db), /índice UNIQUE experimental ausente/);
}));

test('inicialização rejeita FKs independentes que simulam a lista achatada da FK composta', () => comBanco(({ db, eventos }) => {
  eventos.criarEvento({ id: 'evento-a', participantes: [participante('part-a', 'pessoa-1', [], 'evento-a')] });
  eventos.criarEvento({ id: 'evento-b', participantes: [participante('part-b', 'pessoa-2', [], 'evento-b')] });
  db.exec(`CREATE UNIQUE INDEX participante_evento_aux ON evento_participante_experimental(evento_id);
    CREATE UNIQUE INDEX participante_id_aux ON evento_participante_experimental(id);
    ALTER TABLE evento_uso_equipamento_experimental RENAME TO uso_antigo;
    CREATE TABLE evento_uso_equipamento_experimental (
      id TEXT NOT NULL, evento_id TEXT NOT NULL, equipamento_id TEXT NOT NULL,
      participante_id TEXT, ordem INTEGER NOT NULL CHECK (ordem >= 0),
      PRIMARY KEY (evento_id, id), UNIQUE (evento_id, ordem),
      FOREIGN KEY (evento_id) REFERENCES evento_local_experimental(id),
      FOREIGN KEY (equipamento_id) REFERENCES equipamento_local_experimental(id),
      FOREIGN KEY (evento_id) REFERENCES evento_participante_experimental(evento_id),
      FOREIGN KEY (participante_id) REFERENCES evento_participante_experimental(id)
    );
    DROP TABLE uso_antigo;`);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  assert.throws(() => criarPersistenciaEventosSQLite(db), /chaves estrangeiras experimentais incompatíveis/);
}));

test('consulta falha fechado ao reidratar ordens inválidas em schema sem CHECK', () => comBanco(({ db }) => {
  db.exec(`ALTER TABLE evento_uso_equipamento_experimental RENAME TO uso_antigo;
    CREATE TABLE evento_uso_equipamento_experimental (
      id TEXT NOT NULL, evento_id TEXT NOT NULL, equipamento_id TEXT NOT NULL,
      participante_id TEXT, ordem INTEGER NOT NULL,
      PRIMARY KEY (evento_id, id), UNIQUE (evento_id, ordem),
      FOREIGN KEY (evento_id) REFERENCES evento_local_experimental(id),
      FOREIGN KEY (equipamento_id) REFERENCES equipamento_local_experimental(id),
      FOREIGN KEY (evento_id, participante_id)
        REFERENCES evento_participante_experimental(evento_id, id)
    );
    DROP TABLE uso_antigo;`);
  const eventos = criarPersistenciaEventosSQLite(db);
  eventos.criarEvento({ id: 'evento-ordem' });
  const inserirUso = db.prepare(`INSERT INTO evento_uso_equipamento_experimental
    (id, evento_id, equipamento_id, participante_id, ordem) VALUES (?, ?, ?, NULL, ?)`);
  inserirUso.run('uso-negativo', 'evento-ordem', 'eq-1', -3);
  assert.throws(() => eventos.consultarEvento('evento-ordem'), /ordem persistida inválida/);
}));

test('acrescenta e retira papel da participação preservando ordem, revisão e o último administrador', () => comBanco(({ eventos, pessoas }) => {
  pessoas.cadastrarPapel({ id: 'administrador', codigo: 'adm', nome: 'Administrador' });
  eventos.criarEvento({ id: 'evento-1', participantes: [participante('part-1', 'pessoa-1', ['papel-1'])] });
  const revisao = () => JSON.stringify(eventos.consultarEventoComRevisao('evento-1').revisao);
  const antes = revisao();
  const com = eventos.adicionarPapelParticipante('evento-1', 'part-1', 'papel-2');
  assert.deepEqual(com.participantes[0].papeis, ['papel-1', 'papel-2']);
  assert.notEqual(revisao(), antes);
  assert.throws(() => eventos.adicionarPapelParticipante('evento-1', 'part-1', 'papel-2'), /já atribuído/);
  assert.throws(() => eventos.adicionarPapelParticipante('evento-1', 'part-1', 'ausente'), ReferenceError);
  eventos.adicionarPapelParticipante('evento-1', 'part-1', 'administrador');
  // Sem pedir: o último administrador ativo fica, e retirar a participação dele exige a permissão.
  assert.throws(() => eventos.removerPapelParticipante('evento-1', 'part-1', 'administrador'), /ultimo_administrador/);
  assert.throws(() => eventos.removerParticipante('evento-1', 'part-1'),
    { message: 'acesso_negado', cause: 'atribuir_perfil_administrador' });
  assert.throws(() => eventos.removerParticipante('evento-1', 'part-1', { podeAtribuirAdministrador: () => true }),
    /ultimo_administrador/);
  const sem = eventos.removerPapelParticipante('evento-1', 'part-1', 'papel-1');
  assert.deepEqual(sem.participantes[0].papeis, ['papel-2', 'administrador']);
  assert.throws(() => eventos.removerPapelParticipante('evento-1', 'part-1', 'papel-1'), /não atribuído/);
}));
