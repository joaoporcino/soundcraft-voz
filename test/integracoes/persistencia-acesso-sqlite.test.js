import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { avaliarConcessao } from '../../src/dominio/acesso/avaliar-concessao.js';

const regra = (sobrescrita = {}) => ({
  papel: 'papel-fixture',
  permissao: 'fixture:campo:canal.nome:ler',
  contexto: 'evento-fixture',
  escopo: { mesa: 'mesa-fixture', canal: 'canal-fixture' },
  ...sobrescrita,
});

function comBanco(callback) {
  const db = new DatabaseSync(':memory:');
  try {
    return callback(db, criarPersistenciaAcessoSQLite(db));
  } finally {
    db.close();
  }
}

test('persiste e lista somente regras para papéis e contexto solicitados', () => comBanco((_db, repositorio) => {
  assert.equal(repositorio.conceder(regra()), true);
  assert.deepEqual(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }), [regra()]);
  assert.deepEqual(repositorio.listar({ papeis: ['outro-papel'], contexto: 'evento-fixture' }), []);
  assert.deepEqual(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'outro-evento' }), []);
  assert.deepEqual(repositorio.listar({ papeis: [], contexto: 'evento-fixture' }), []);
}));

test('serialização canônica evita duplicatas por ordem das chaves e revoga regra exata', () => comBanco((_db, repositorio) => {
  assert.equal(repositorio.conceder(regra()), true);
  assert.equal(repositorio.conceder(regra({ escopo: { canal: 'canal-fixture', mesa: 'mesa-fixture' } })), false);
  assert.equal(repositorio.conceder(regra({ escopo: { mesa: 'mesa-fixture', canal: 'outro-canal' } })), true);
  assert.equal(repositorio.revogar(regra({ escopo: { canal: 'canal-fixture', mesa: 'mesa-fixture' } })), true);
  assert.equal(repositorio.revogar(regra({ escopo: { canal: 'canal-fixture', mesa: 'mesa-fixture' } })), false);
  assert.deepEqual(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }), [
    regra({ escopo: { canal: 'outro-canal', mesa: 'mesa-fixture' } }),
  ]);
}));

test('concessão persistida para leitura de campo não concede alteração do campo', () => comBanco((_db, repositorio) => {
  const permissaoLeitura = 'fixture:campo:canal.nome:ler';
  const permissaoAlteracao = 'fixture:campo:canal.nome:alterar';
  repositorio.conceder(regra({ permissao: permissaoLeitura }));
  const politica = {
    papeis: ['papel-fixture'],
    regras: repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }),
    contexto: 'evento-fixture',
    alvo: { mesa: 'mesa-fixture', canal: 'canal-fixture' },
  };
  assert.equal(avaliarConcessao({ ...politica, permissao: permissaoLeitura }), true);
  assert.equal(avaliarConcessao({ ...politica, permissao: permissaoAlteracao }), false);
  assert.equal(repositorio.revogar(regra({ permissao: permissaoLeitura })), true);
  assert.equal(avaliarConcessao({
    ...politica,
    regras: repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }),
    permissao: permissaoLeitura,
  }), false);
}));

test('recusa regras e filtros inválidos sem aceitar campos extras como semântica de ACL', () => comBanco((_db, repositorio) => {
  for (const invalida of [
    regra({ papel: '' }),
    regra({ contexto: ' ' }),
    regra({ escopo: {} }),
    regra({ escopo: { '': 'mesa-fixture' } }),
    regra({ escopo: { '   ': 'mesa-fixture' } }),
    regra({ escopo: { ' mesa ': 'mesa-fixture' } }),
    regra({ escopo: { mesa: { id: 'mesa-fixture' } } }),
    { ...regra(), efeito: 'negar' },
  ]) assert.throws(() => repositorio.conceder(invalida));
  assert.throws(() => repositorio.listar({ papeis: ['papel-fixture'], contexto: '' }));
  assert.equal(repositorio.listar({ papeis: [], contexto: 'evento-fixture' }).length, 0);
}));

test('recusa tabela preexistente com forma incompatível', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE acl_regra_acesso (papel TEXT)');
    assert.throws(() => criarPersistenciaAcessoSQLite(db), /schema incompatível/);
  } finally {
    db.close();
  }
});

test('registro corrompido provoca erro de leitura em vez de ser omitido como negação normal', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const repositorio = criarPersistenciaAcessoSQLite(db);
    db.prepare(`INSERT INTO acl_regra_acesso (papel, permissao, contexto, escopo_json)
      VALUES (?, ?, ?, ?)`).run('papel-fixture', 'fixture:campo:canal.nome:ler', 'evento-fixture', '{inválido');
    assert.throws(() => repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }));
  } finally {
    db.close();
  }
});

test('concessão e revogação avançam revisão somente quando mudam a política', () => comBanco((_db, repositorio) => {
  assert.equal(repositorio.revisaoAtual(), 0);
  assert.equal(repositorio.conceder(regra()), true);
  assert.equal(repositorio.revisaoAtual(), 1);
  assert.equal(repositorio.conceder(regra()), false);
  assert.equal(repositorio.revisaoAtual(), 1);

  const snapshot = repositorio.listarComRevisao({ papeis: ['papel-fixture'], contexto: 'evento-fixture' });
  assert.deepEqual(snapshot, { revisao: 1, regras: [regra()] });
  assert.equal(repositorio.estaAtualizada(snapshot.revisao), true);

  assert.equal(repositorio.conceder(regra({ permissao: 'fixture:outra-permissao' })), true);
  assert.equal(repositorio.revisaoAtual(), 2);
  assert.equal(repositorio.estaAtualizada(snapshot.revisao), false);
  assert.equal(repositorio.revogar(regra()), true);
  assert.equal(repositorio.revisaoAtual(), 3);
  assert.equal(repositorio.revogar(regra()), false);
  assert.equal(repositorio.revisaoAtual(), 3);
}));

test('falha ao avançar revisão desfaz concessão na mesma transação', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const repositorio = criarPersistenciaAcessoSQLite(db);
    db.exec(`CREATE TRIGGER falhar_revisao_acl BEFORE UPDATE ON acl_estado
      BEGIN SELECT RAISE(ABORT, 'falha injetada'); END`);
    assert.throws(() => repositorio.conceder(regra()), /falha injetada/);
    assert.equal(repositorio.revisaoAtual(), 0);
    assert.deepEqual(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }), []);
  } finally {
    db.close();
  }
});

test('revisão inválida nunca é considerada atual', () => comBanco((_db, repositorio) => {
  for (const revisao of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, '0', null]) {
    assert.equal(repositorio.estaAtualizada(revisao), false);
  }
}));

test('o lote grava tudo com uma revisão, ou nada', () => comBanco((db, repositorio) => {
  const outra = regra({ permissao: 'fixture:outra-permissao' });
  repositorio.conceder(regra());
  assert.equal(repositorio.concederLote([regra(), outra, outra]), 1);
  assert.equal(repositorio.revisaoAtual(), 2);
  assert.equal(repositorio.concederLote([regra(), outra]), 0);
  assert.equal(repositorio.concederLote([]), 0);
  assert.equal(repositorio.revisaoAtual(), 2);

  const nova = regra({ permissao: 'fixture:terceira' });
  assert.throws(() => repositorio.concederLote([nova, { ...nova, escopo: {} }]), TypeError);
  assert.throws(() => repositorio.concederLote(nova), TypeError);
  db.exec(`CREATE TRIGGER falhar_revisao_acl BEFORE UPDATE ON acl_estado
    BEGIN SELECT RAISE(ABORT, 'falha injetada'); END`);
  assert.throws(() => repositorio.concederLote([nova]), /falha injetada/);
  assert.equal(repositorio.revisaoAtual(), 2);
  assert.equal(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'evento-fixture' }).length, 2);
}));

test('SQLite antigo materializa as iniciais uma vez e preserva a retirada de todas', () => comBanco((db, acesso) => {
  const inserir = db.prepare('INSERT INTO acl_regra_acesso VALUES (?, ?, ?, ?)');
  const antiga = regra({ papel: 'musico', escopo: { canal: 'c', mesa: 'm' } });
  inserir.run(antiga.papel, antiga.permissao, antiga.contexto, JSON.stringify(antiga.escopo));
  const filtro = { papeis: ['musico', 'dirigente', 'administrador'], contexto: antiga.contexto };
  const { regras } = acesso.listarComRevisao(filtro);
  assert.deepEqual(regras.filter(r => r.contexto === antiga.contexto), [antiga]);
  assert.equal(regras.filter(r => r.papel === 'musico').length, 3);
  assert.equal(acesso.listar({ ...filtro, contexto: 'outro' }).length, regras.length - 1);
  const admin = regras.find(r => r.permissao === 'todas');
  assert.equal(acesso.conceder(admin), false);
  assert.equal(db.prepare('SELECT count(*) AS total FROM acl_regra_acesso').get().total, 1);
  assert.equal(acesso.revogar(admin), true);
  assert.equal(acesso.revisaoAtual(), 1);
  assert.equal(db.prepare('SELECT count(*) AS total FROM acl_regra_acesso WHERE contexto = ?')
    .get('todos-os-eventos').total, regras.length - 2);
  assert.deepEqual(acesso.administrar('conceder', () => ({ regra: admin, revisao: 0 })),
    { estado: 'recusado', motivo: 'conflito_revisao' });
  assert.equal(acesso.listar(filtro).some(r => r.permissao === 'todas'), false);
  for (const item of acesso.listar(filtro)) assert.equal(acesso.revogar(item), true);
  assert.deepEqual(criarPersistenciaAcessoSQLite(db).listar(filtro), []);
}));

test('armazenamento rejeita alcance misturado ao alvo fixo e valores desconhecidos', () => comBanco((_db, acesso) => {
  for (const escopo of [{ alcance: 'fixo' }, { alcance: 'qualquer', mesa: 'm' }, { alcance: 'outro' }]) {
    assert.throws(() => acesso.conceder(regra({ escopo })), TypeError);
  }
  assert.equal(acesso.revisaoAtual(), 0);
}));
