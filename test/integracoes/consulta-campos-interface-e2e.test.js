import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { DespachanteOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { avaliarConcessao } from '../../src/dominio/acesso/avaliar-concessao.js';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarProjecaoConsultaCampos } from '../../src/aplicacao/acesso-consulta-campos.js';

const ATOR = 'ator-interface-fixture';
const PAPEL = 'papel-interface-fixture';
const CONTEXTO = 'evento-interface-fixture';
const ALVO = Object.freeze({ cadastro: 'cadastro-1' });
const PERMISSAO_CONSULTA = 'fixture:cadastro:consultar';
const PERMISSAO_NOME = 'fixture:campo:nome:ler';

function criarAmbiente(t, { concederConsulta = true, escopoConsulta = ALVO, revogarDuranteCampo = false } = {}) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const repositorio = criarPersistenciaAcessoSQLite(db);
  const regraConsulta = {
    papel: PAPEL,
    permissao: PERMISSAO_CONSULTA,
    contexto: CONTEXTO,
    escopo: escopoConsulta,
  };
  const regraNome = {
    papel: PAPEL,
    permissao: PERMISSAO_NOME,
    contexto: CONTEXTO,
    escopo: { ...ALVO, campo: 'nome' },
  };
  if (concederConsulta) repositorio.conceder(regraConsulta);
  repositorio.conceder(regraNome);

  const avaliar = (permissao, alvo, ator) => avaliarConcessao({
    papeis: ator === ATOR ? [PAPEL] : [],
    regras: repositorio.listar({ papeis: ator === ATOR ? [PAPEL] : [], contexto: CONTEXTO }),
    permissao,
    contexto: CONTEXTO,
    alvo,
  });

  const projecao = criarProjecaoConsultaCampos(
    { atorResolvido: ATOR, contextoResolvido: CONTEXTO },
    {
      lerRevisaoAcl: () => repositorio.revisaoAtual(),
      autorizarConsulta: ({ contextoConfiavel, alvo }) => avaliar(
        PERMISSAO_CONSULTA,
        alvo,
        contextoConfiavel.atorResolvido,
      ),
      avaliarCampo: ({ contextoConfiavel, alvo, campo, acao }) => {
        const permitido = avaliar(`fixture:campo:${campo}:${acao}`, { ...alvo, campo }, contextoConfiavel.atorResolvido);
        if (revogarDuranteCampo && campo === 'nome') repositorio.revogar(regraNome);
        return permitido;
      },
    },
  );

  let execucoes = 0;
  const dispatcher = new DespachanteOperacoes([{
    id: 'cadastro.consultar',
    autorizar: ({ ator, operacao, parametros }) => operacao === 'cadastro.consultar'
      && avaliar(PERMISSAO_CONSULTA, { cadastro: parametros.cadastro }, ator),
    async executar({ ator, parametros }) {
      execucoes += 1;
      return projecao.projetar({
        dados: { nome: 'Ana Fixture', email: 'ana@example.invalid' },
        campos: parametros.campos,
        alvo: { cadastro: parametros.cadastro },
      });
    },
  }]);
  return { dispatcher, execucoes: () => execucoes, repositorio, regraConsulta };
}

test('dispatcher e SQLite autorizam a operação e a projeção omite campos sem leitura', async (t) => {
  const { dispatcher } = criarAmbiente(t);
  const resposta = await dispatcher.despachar({
    ator: ATOR,
    operacao: 'cadastro.consultar',
    parametros: { cadastro: ALVO.cadastro, campos: ['nome', 'email'] },
  });
  assert.equal(resposta.estado, 'executado');
  assert.deepEqual(JSON.parse(JSON.stringify(resposta.resultado)), { nome: 'Ana Fixture' });
});

test('falta de permissão de operação nega antes do handler mesmo com permissão de campo', async (t) => {
  const ambiente = criarAmbiente(t, { concederConsulta: false });
  const resposta = await ambiente.dispatcher.despachar({
    ator: ATOR,
    operacao: 'cadastro.consultar',
    parametros: { cadastro: ALVO.cadastro, campos: ['nome'] },
  });
  assert.deepEqual(resposta, { estado: 'negado' });
  assert.equal(ambiente.execucoes(), 0);
});

test('escopo de operação incompatível nega o alvo antes de executar', async (t) => {
  const ambiente = criarAmbiente(t, { escopoConsulta: { cadastro: 'outro-cadastro' } });
  const resposta = await ambiente.dispatcher.despachar({
    ator: ATOR,
    operacao: 'cadastro.consultar',
    parametros: { cadastro: ALVO.cadastro, campos: ['nome'] },
  });
  assert.deepEqual(resposta, { estado: 'negado' });
  assert.equal(ambiente.execucoes(), 0);
});

test('revogação durante avaliação muda revisão e descarta resultado antes de publicar', async (t) => {
  const ambiente = criarAmbiente(t, { revogarDuranteCampo: true });
  const resposta = await ambiente.dispatcher.despachar({
    ator: ATOR,
    operacao: 'cadastro.consultar',
    parametros: { cadastro: ALVO.cadastro, campos: ['nome'] },
  });
  assert.deepEqual(resposta, { estado: 'executado', resultado: {} });
  assert.equal(ambiente.repositorio.listar({ papeis: [PAPEL], contexto: CONTEXTO })
    .some(regra => regra.permissao === PERMISSAO_NOME), false);
});
