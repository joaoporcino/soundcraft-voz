import test from 'node:test';
import assert from 'node:assert/strict';
import { criarFachadaOperacoes, DespachanteOperacoes } from '../../src/interfaces/dispatch-operacoes.js';

test('fachada recusa chamadas diretas de operações ausentes da projeção e reaplica autorização', async () => {
  let autorizado = true;
  let efeitos = 0;
  const fachada = criarFachadaOperacoes([{
    id: 'ajuste', exposicao: { cli: {} }, autorizar: () => autorizado, executar: () => { efeitos += 1; },
  }]);
  const pedido = { ator: 'operador', operacao: 'ajuste', parametros: {} };
  assert.deepEqual(fachada.listar('harness'), []);
  assert.deepEqual(await fachada.despachar('harness', pedido), { estado: 'negado' });
  assert.equal(fachada.listar('cli')[0].id, 'ajuste');
  autorizado = false;
  assert.deepEqual(await fachada.despachar('cli', pedido), { estado: 'negado' });
  assert.equal(efeitos, 0);
});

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
  assert.deepEqual(chamadas[0][1].ator, ator);
  assert.notEqual(chamadas[0][1].ator, ator);
  assert.deepEqual(chamadas[0][1].parametros, parametros);
  assert.notEqual(chamadas[0][1].parametros, parametros);
});

test('preserva o pedido capturado mesmo se o autorizador alterar argumentos ou solicitação', async () => {
  const solicitacao = { ator: 'ana', operacao: 'teste', parametros: { valor: 3 } };
  const dispatch = new DespachanteOperacoes([{
    id: 'teste',
    autorizar: async (pedido) => { pedido.parametros.valor = 9; solicitacao.ator = 'outra'; solicitacao.parametros.valor = 8; return true; },
    executar: async (pedido) => pedido,
  }]);
  const resultado = await dispatch.despachar(solicitacao);
  assert.deepEqual(resultado.resultado, { ator: 'ana', operacao: 'teste', parametros: { valor: 3 } });
});

test('recusa parâmetros não copiáveis antes da autorização', async () => {
  let chamadas = 0;
  const dispatch = new DespachanteOperacoes([{ id: 'teste', autorizar: async () => { chamadas++; return true; }, executar: async () => null }]);
  await assert.rejects(dispatch.despachar({ ator: 'ana', operacao: 'teste', parametros: { valor: () => null } }));
  assert.equal(chamadas, 0);
});

test('isola ator mutável entre autorização e execução', async () => {
  const ator = { id: 'admin' };
  const dispatch = new DespachanteOperacoes([{
    id: 'teste',
    autorizar: async (pedido) => { assert.equal(pedido.ator.id, 'admin'); pedido.ator.id = 'alterado'; ator.id = 'outro'; return true; },
    executar: async (pedido) => pedido.ator,
  }]);
  const resultado = await dispatch.despachar({ ator, operacao: 'teste', parametros: {} });
  assert.deepEqual(resultado.resultado, { id: 'admin' });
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
