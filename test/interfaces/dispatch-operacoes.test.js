import test from 'node:test';
import assert from 'node:assert/strict';
import { DespachanteOperacoes } from '../../src/interfaces/dispatch-operacoes.js';

test('despacha somente operação registrada após ACL falsa aprovar o pedido', async () => {
  const chamadas = [];
  const ator = Object.freeze({ id: 'ator-contextual' });
  const parametros = { alvo: 'eq-1', campos: ['nome'] };
  const dispatch = new DespachanteOperacoes([{
    id: 'equipamento.consultar',
    autorizar: async (pedido) => {
      chamadas.push(['acl', pedido]);
      return true;
    },
    executar: async (pedido) => {
      chamadas.push(['handler', pedido]);
      return { id: 'eq-1', nome: 'Caixa' };
    },
  }]);

  assert.deepEqual(await dispatch.despachar({ ator, operacao: 'equipamento.consultar', parametros }), {
    estado: 'executado',
    resultado: { id: 'eq-1', nome: 'Caixa' },
  });
  assert.deepEqual(chamadas.map(([tipo]) => tipo), ['acl', 'handler']);
  assert.equal(chamadas[0][1].ator, ator);
  assert.equal(chamadas[0][1].parametros, parametros);
});

test('nega sem executar quando autorização não retorna exatamente true', async () => {
  let execucoes = 0;
  const dispatch = new DespachanteOperacoes([{
    id: 'acao.local',
    autorizar: () => ({ permitido: true }),
    executar: () => { execucoes += 1; },
  }]);

  assert.deepEqual(await dispatch.despachar({ ator: 'contexto recebido', operacao: 'acao.local', parametros: {} }), {
    estado: 'negado',
  });
  assert.equal(execucoes, 0);
});

test('operações desconhecidas e solicitações inválidas não chamam ACL nem handler', async () => {
  let chamadas = 0;
  const dispatch = new DespachanteOperacoes([{
    id: 'conhecida',
    autorizar: () => { chamadas += 1; return true; },
    executar: () => { chamadas += 1; },
  }]);

  await assert.rejects(dispatch.despachar({ ator: {}, operacao: 'inventada', parametros: {} }), ReferenceError);
  await assert.rejects(dispatch.despachar({ operacao: 'conhecida', parametros: {} }), TypeError);
  await assert.rejects(dispatch.despachar({ ator: {}, operacao: 'conhecida', parametros: null }), TypeError);
  assert.equal(chamadas, 0);
});

test('catálogo rejeita IDs duplicados e dependências ausentes na construção', () => {
  const registro = { id: 'acao', autorizar: () => true, executar: () => null };
  assert.throws(() => new DespachanteOperacoes([registro, registro]), RangeError);
  assert.throws(() => new DespachanteOperacoes([{ id: 'incompleta', executar() {} }]), TypeError);
  assert.throws(() => new DespachanteOperacoes({}), TypeError);
});

test('erros da ACL e do handler são propagados sem ocultar falha como sucesso', async () => {
  const erroAcl = new Error('falha ACL simulada');
  const aclFalha = new DespachanteOperacoes([{
    id: 'acl.falha', autorizar: () => { throw erroAcl; }, executar: () => assert.fail('não deve executar'),
  }]);
  await assert.rejects(aclFalha.despachar({ ator: {}, operacao: 'acl.falha', parametros: {} }), erroAcl);

  const erroHandler = new Error('falha simulada');
  const handlerFalha = new DespachanteOperacoes([{
    id: 'handler.falha', autorizar: () => true, executar: () => { throw erroHandler; },
  }]);
  await assert.rejects(handlerFalha.despachar({ ator: {}, operacao: 'handler.falha', parametros: {} }), erroHandler);
});
