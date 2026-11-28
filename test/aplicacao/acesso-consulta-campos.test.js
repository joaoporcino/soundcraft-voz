import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { avaliarConcessao } from '../../src/dominio/acesso/avaliar-concessao.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarProjecaoConsultaCampos } from '../../src/aplicacao/acesso-consulta-campos.js';

const contextoFixture = Object.freeze({ atorResolvido: 'ana-fixture', eventoResolvido: 'evento-fixture' });
const alvoFixture = Object.freeze({ cadastro: 'cadastro-fixture' });

function criarFixtureSqlite(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const repositorio = criarPersistenciaAcessoSQLite(db);
  const permissaoConsulta = 'fixture:cadastro:consultar';
  const papel = 'papel-leitor-fixture';
  repositorio.conceder({
    papel,
    permissao: permissaoConsulta,
    contexto: 'evento-fixture',
    escopo: alvoFixture,
  });
  repositorio.conceder({
    papel,
    permissao: 'fixture:campo:nome:ler',
    contexto: 'evento-fixture',
    escopo: { ...alvoFixture, campo: 'nome' },
  });
  repositorio.conceder({
    papel,
    permissao: 'fixture:campo:preferencias:ler',
    contexto: 'evento-fixture',
    escopo: { ...alvoFixture, campo: 'preferencias' },
  });
  const carregarRegras = () => repositorio.listar({ papeis: [papel], contexto: 'evento-fixture' });
  const acesso = criarProjecaoConsultaCampos(contextoFixture, {
    lerRevisaoAcl: () => repositorio.revisaoAtual(),
    autorizarConsulta: ({ contextoConfiavel, alvo }) => avaliarConcessao({
      papeis: contextoConfiavel.atorResolvido === 'ana-fixture' ? [papel] : [],
      regras: carregarRegras(),
      permissao: permissaoConsulta,
      contexto: contextoConfiavel.eventoResolvido,
      alvo,
    }),
    avaliarCampo: ({ contextoConfiavel, alvo, campo, acao }) => avaliarConcessao({
      papeis: contextoConfiavel.atorResolvido === 'ana-fixture' ? [papel] : [],
      regras: carregarRegras(),
      permissao: `fixture:campo:${campo}:${acao}`,
      contexto: contextoConfiavel.eventoResolvido,
      alvo: { ...alvo, campo },
    }),
  });
  return { db, repositorio, acesso };
}

test('autoriza consulta, projeta somente campo concedido e copia saída aninhada', async (t) => {
  const { acesso } = criarFixtureSqlite(t);
  const dados = { nome: 'Ana', email: 'ana@example.invalid', preferencias: { canal: 3 } };
  const resultado = await acesso.projetar({
    dados,
    campos: ['nome', 'email', 'preferencias'],
    alvo: alvoFixture,
    ator: 'ator-nao-confiavel',
  });

  assert.deepEqual(JSON.parse(JSON.stringify(resultado)), { nome: 'Ana', preferencias: { canal: 3 } });
  assert.notEqual(resultado, dados);
  assert.notEqual(resultado.preferencias, dados.preferencias);
  assert.deepEqual(dados, { nome: 'Ana', email: 'ana@example.invalid', preferencias: { canal: 3 } });
});

test('consulta negada não avalia campos', async () => {
  let leiturasCampos = 0;
  const acesso = criarProjecaoConsultaCampos(contextoFixture, {
    lerRevisaoAcl: () => 1,
    autorizarConsulta: () => false,
    avaliarCampo: () => { leiturasCampos += 1; return true; },
  });
  assert.deepEqual(await acesso.projetar({ dados: { nome: 'Ana' }, campos: ['nome'], alvo: alvoFixture }), {});
  assert.equal(leiturasCampos, 0);
});

test('ausência de identidade no contexto não é substituída por ator da entrada', async (t) => {
  const { db } = criarFixtureSqlite(t);
  const acesso = criarProjecaoConsultaCampos({}, {
    lerRevisaoAcl: () => 1,
    autorizarConsulta: ({ contextoConfiavel }) => Boolean(contextoConfiavel.atorResolvido),
    avaliarCampo: () => true,
  });
  assert.deepEqual(await acesso.projetar({
    dados: { nome: 'Ana' }, campos: ['nome'], alvo: alvoFixture, ator: 'admin-fornecido',
  }), {});
  assert.equal(db.prepare('SELECT count(*) AS total FROM acl_regra_acesso').get().total, 3);
});

test('erro de consulta, campo ou revisão falha fechado', async () => {
  const construir = dependencias => criarProjecaoConsultaCampos(contextoFixture, {
    lerRevisaoAcl: () => 1,
    autorizarConsulta: () => true,
    avaliarCampo: () => true,
    ...dependencias,
  });
  const entrada = { dados: { nome: 'Ana' }, campos: ['nome'], alvo: alvoFixture };

  assert.deepEqual(await construir({ autorizarConsulta: () => { throw new Error('falha'); } }).projetar(entrada), {});
  assert.deepEqual(await construir({ avaliarCampo: async () => { throw new Error('falha'); } }).projetar(entrada), {});
  assert.deepEqual(await construir({ lerRevisaoAcl: () => { throw new Error('falha'); } }).projetar(entrada), {});
  assert.deepEqual(await construir({ autorizarConsulta: () => Promise.resolve({ permitido: true }) }).projetar(entrada), {});
});

test('mudança de revisão enquanto avaliação aguarda descarta toda a projeção', async (t) => {
  const { repositorio, acesso } = criarFixtureSqlite(t);
  let avaliou = false;
  const verificar = criarProjecaoConsultaCampos(contextoFixture, {
    lerRevisaoAcl: () => repositorio.revisaoAtual(),
    autorizarConsulta: () => true,
    async avaliarCampo() {
      if (!avaliou) {
        avaliou = true;
        repositorio.conceder({
          papel: 'outro-papel', permissao: 'fixture:extra', contexto: 'evento-fixture', escopo: { cadastro: 'outro' },
        });
      }
      return true;
    },
  });
  const resultado = await verificar.projetar({ dados: { nome: 'Ana' }, campos: ['nome'], alvo: alvoFixture });
  assert.deepEqual(resultado, {});
  assert.equal((await acesso.projetar({ dados: { nome: 'Ana' }, campos: ['nome'], alvo: alvoFixture })).nome, 'Ana');
});

test('snapshot antecede awaits; mutações em entrada e argumentos de callbacks não trocam alvo ou dado', async () => {
  let liberar;
  const espera = new Promise(resolve => { liberar = resolve; });
  const vistos = [];
  const acesso = criarProjecaoConsultaCampos(contextoFixture, {
    lerRevisaoAcl: () => 4,
    async autorizarConsulta(pedido) {
      vistos.push(pedido.alvo.cadastro);
      pedido.alvo.cadastro = 'mutado-no-callback';
      await espera;
      return true;
    },
    async avaliarCampo(pedido) {
      vistos.push(pedido.alvo.cadastro);
      pedido.contextoConfiavel.atorResolvido = 'mutado-no-callback';
      return true;
    },
  });
  const dados = { nome: 'original' };
  const alvo = { cadastro: 'cadastro-original' };
  const operacao = acesso.projetar({ dados, campos: ['nome'], alvo });
  dados.nome = 'mutado-pelo-chamador';
  alvo.cadastro = 'mutado-pelo-chamador';
  liberar();

  const resultado = await operacao;
  assert.deepEqual(vistos, ['cadastro-original', 'cadastro-original']);
  assert.equal(resultado.nome, 'original');
});

test('getters, ciclos e dados não copiáveis não chegam aos callbacks', async () => {
  let chamadas = 0;
  const acesso = criarProjecaoConsultaCampos(contextoFixture, {
    lerRevisaoAcl: () => { chamadas += 1; return 1; },
    autorizarConsulta: () => { chamadas += 1; return true; },
    avaliarCampo: () => { chamadas += 1; return true; },
  });
  const comGetter = { campos: ['nome'], alvo: alvoFixture };
  Object.defineProperty(comGetter, 'dados', { enumerable: true, get() { throw new Error('não executar'); } });
  const cíclico = {}; cíclico.self = cíclico;
  assert.deepEqual(await acesso.projetar(comGetter), {});
  assert.deepEqual(await acesso.projetar({ dados: { nome: cíclico }, campos: ['nome'], alvo: alvoFixture }), {});
  assert.equal(chamadas, 0);
});
