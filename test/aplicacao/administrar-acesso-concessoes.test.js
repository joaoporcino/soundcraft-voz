import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarAdministracaoConcessoes } from '../../src/aplicacao/administrar-acesso-concessoes.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';

const regra = Object.freeze({
  papel: 'papel-fixture',
  permissao: 'permissao-fixture',
  contexto: 'contexto-fixture',
  escopo: Object.freeze({ mesa: 'mesa-fixture', canal: 'canal-fixture' }),
});

function criarCenario(t, { identidade = 'admin-fixture', autorizar } = {}) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const repositorio = criarPersistenciaAcessoSQLite(db);
  const chamadas = [];
  const acesso = criarAdministracaoConcessoes({ identidade }, {
    repositorio,
    async autorizarAdministracao(solicitacao) {
      chamadas.push(solicitacao);
      if (!identidade) return false;
      return autorizar ? autorizar(solicitacao) : true;
    },
  });
  return { db, repositorio, acesso, chamadas };
}

test('concede e revoga regra somente após callback ACL explícito', async (t) => {
  const { acesso, repositorio, chamadas } = criarCenario(t);
  assert.deepEqual(await acesso.conceder(regra), { estado: 'alterada' });
  assert.deepEqual(await acesso.conceder(regra), { estado: 'inalterada' });
  assert.deepEqual(await acesso.revogar(regra), { estado: 'alterada' });
  assert.deepEqual(await acesso.revogar(regra), { estado: 'inalterada' });
  assert.equal(chamadas.length, 4);
  assert.equal(chamadas[0].acao, 'conceder');
  assert.equal(chamadas[2].acao, 'revogar');
  assert.equal(Object.hasOwn(chamadas[0], 'ator'), false);
  assert.deepEqual(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'contexto-fixture' }), []);
});

test('nega antes do repositório quando ACL não concede, falha ou identidade falta', async (t) => {
  const negado = criarCenario(t, { autorizar: () => false });
  assert.deepEqual(await negado.acesso.conceder(regra), { estado: 'negado' });
  assert.equal(negado.repositorio.revisaoAtual(), 0);

  const erro = criarCenario(t, { autorizar: () => { throw new Error('detalhe sensível'); } });
  assert.deepEqual(await erro.acesso.revogar(regra), { estado: 'negado' });
  assert.equal(erro.repositorio.revisaoAtual(), 0);

  const semIdentidade = criarCenario(t, { identidade: null });
  assert.deepEqual(await semIdentidade.acesso.conceder(regra), { estado: 'negado' });
  assert.equal(semIdentidade.repositorio.revisaoAtual(), 0);
});

test('rejeita regra malformada e accessors antes da autorização', async (t) => {
  const { acesso, chamadas, repositorio } = criarCenario(t);
  const comCampoExtra = { ...regra, ator: 'admin-fornecido-pelo-pedido' };
  const comGetter = { ...regra, get permissao() { throw new Error('não executar getter'); } };
  for (const invalida of [
    comCampoExtra,
    comGetter,
    { ...regra, escopo: {} },
    { ...regra, escopo: { ' mesa ': 'mesa-fixture' } },
  ]) assert.deepEqual(await acesso.conceder(invalida), { estado: 'invalido' });
  assert.equal(chamadas.length, 0);
  assert.equal(repositorio.revisaoAtual(), 0);
});

test('mutação pelo autorizador ou pelo chamador durante await não troca regra persistida', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const repositorio = criarPersistenciaAcessoSQLite(db);
  let liberarAutorizacao;
  const aguardando = new Promise(resolve => { liberarAutorizacao = resolve; });
  const acesso = criarAdministracaoConcessoes({ identidade: 'admin-fixture' }, {
    repositorio,
    async autorizarAdministracao(solicitacao) {
      solicitacao.regra.escopo.canal = 'canal-mutado-pelo-callback';
      await aguardando;
      return true;
    },
  });
  const entrada = {
    papel: regra.papel,
    permissao: regra.permissao,
    contexto: regra.contexto,
    escopo: { mesa: regra.escopo.mesa, canal: regra.escopo.canal },
  };

  const operacao = acesso.conceder(entrada);
  entrada.escopo.canal = 'canal-mutado-pelo-chamador';
  liberarAutorizacao();

  assert.deepEqual(await operacao, { estado: 'alterada' });
  assert.deepEqual(repositorio.listar({ papeis: [regra.papel], contexto: regra.contexto }), [regra]);
});

test('falha de revisão SQLite desfaz concessão na transação', async (t) => {
  const { acesso, db, repositorio } = criarCenario(t);
  db.exec(`CREATE TRIGGER falhar_revisao_acl
    BEFORE UPDATE ON acl_estado
    BEGIN SELECT RAISE(ABORT, 'fixture de rollback'); END`);

  assert.deepEqual(await acesso.conceder(regra), { estado: 'falha_persistencia' });
  assert.equal(repositorio.revisaoAtual(), 0);
  assert.deepEqual(repositorio.listar({ papeis: ['papel-fixture'], contexto: 'contexto-fixture' }), []);
});

test('falha de conflito do repositório é sanitizada e não afirma sucesso', async (t) => {
  let chamadasAutorizacao = 0;
  const acesso = criarAdministracaoConcessoes({ identidade: 'admin-fixture' }, {
    async autorizarAdministracao() { chamadasAutorizacao += 1; return true; },
    repositorio: {
      conceder() { throw Object.assign(new Error('detalhe do banco'), { code: 'SQLITE_BUSY' }); },
      revogar() { return false; },
    },
  });
  assert.deepEqual(await acesso.conceder(regra), { estado: 'falha_persistencia' });
  assert.equal(chamadasAutorizacao, 1);
});
