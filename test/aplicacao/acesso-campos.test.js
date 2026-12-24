import test from 'node:test';
import assert from 'node:assert/strict';
import { filtrarCamposAutorizados } from '../../src/aplicacao/operacoes/acesso-campos.js';

const contextoConfiavel = Object.freeze({ atorResolvido: 'ator-fixture', eventoResolvido: 'evento-fixture' });

test('retorna novo objeto somente com campos explicitamente concedidos', () => {
  const dados = { nome: 'Ana', email: 'ana@example.invalid', telefone: '000' };
  const chamadas = [];
  const resultado = filtrarCamposAutorizados({
    dados,
    campos: ['nome', 'email', 'telefone'],
    contextoConfiavel,
    avaliarCampo: pedido => {
      chamadas.push(pedido);
      return pedido.campo === 'nome';
    },
  });
  assert.deepEqual(resultado, { nome: 'Ana' });
  assert.notEqual(resultado, dados);
  assert.deepEqual(Object.keys(dados), ['nome', 'email', 'telefone']);
  assert.equal(chamadas.length, 3);
  assert.equal(chamadas.every(p => p.contextoConfiavel === contextoConfiavel && p.acao === 'ler'), true);
});

test('somente o booleano literal true concede; valores truthy e promessas omitem', () => {
  const valores = [1, 'true', new Boolean(true), Promise.resolve(true), false, undefined];
  const dados = Object.fromEntries(valores.map((_, i) => [`campo${i}`, i]));
  const resultado = filtrarCamposAutorizados({
    dados,
    campos: Object.keys(dados),
    contextoConfiavel,
    avaliarCampo: ({ campo }) => valores[Number(campo.slice('campo'.length))],
  });
  assert.deepEqual(resultado, {});
});

test('exceção do avaliador falha fechado para todo o resultado', () => {
  const dados = { permitido: 1, falha: 2 };
  const resultado = filtrarCamposAutorizados({
    dados,
    campos: ['permitido', 'falha'],
    contextoConfiavel,
    avaliarCampo: ({ campo }) => {
      if (campo === 'falha') throw new Error('política indisponível');
      return true;
    },
  });
  assert.deepEqual(resultado, {});
  assert.deepEqual(dados, { permitido: 1, falha: 2 });
});

test('campo ausente, herdado ou accessor não é lido nem incluído', () => {
  let acessosGetter = 0;
  const dados = { proprio: 'valor' };
  Object.defineProperty(dados, 'accessor', { enumerable: true, get() { acessosGetter++; return 'segredo'; } });
  const resultado = filtrarCamposAutorizados({
    dados,
    campos: ['proprio', 'ausente', 'toString', 'accessor'],
    contextoConfiavel,
    avaliarCampo: () => true,
  });
  assert.deepEqual(resultado, { proprio: 'valor' });
  assert.equal(acessosGetter, 0);
});

test('campos duplicados são avaliados uma vez e valor aninhado autorizado é repassado sem mutação', () => {
  const referencia = Object.freeze({ id: 'referencia-fixture' });
  const dados = Object.freeze({ referencia, nome: 'Ana' });
  const avaliados = [];
  const resultado = filtrarCamposAutorizados({
    dados,
    campos: ['referencia', 'nome', 'referencia'],
    contextoConfiavel,
    avaliarCampo: ({ campo }) => { avaliados.push(campo); return true; },
  });
  assert.deepEqual(resultado, { referencia, nome: 'Ana' });
  assert.equal(resultado.referencia, referencia);
  assert.deepEqual(avaliados, ['referencia', 'nome']);
  assert.deepEqual(dados, { referencia, nome: 'Ana' });
});

test('entrada, lista ou avaliador inválidos retornam objeto vazio', () => {
  let chamadas = 0;
  const avaliarCampo = () => { chamadas++; return true; };
  assert.deepEqual(filtrarCamposAutorizados(null), {});
  assert.deepEqual(filtrarCamposAutorizados({ dados: [], campos: ['x'], contextoConfiavel, avaliarCampo }), {});
  assert.deepEqual(filtrarCamposAutorizados({ dados: { x: 1 }, campos: ['x', ' '], contextoConfiavel, avaliarCampo }), {});
  assert.deepEqual(filtrarCamposAutorizados({ dados: { x: 1 }, campos: ['x'], contextoConfiavel, avaliarCampo: null }), {});
  assert.equal(chamadas, 0);
});

test('chave __proto__ concedida é copiada como campo próprio sem alterar o protótipo', () => {
  const dados = {};
  Object.defineProperty(dados, '__proto__', { value: 'valor', enumerable: true });
  const resultado = filtrarCamposAutorizados({ dados, campos: ['__proto__'], contextoConfiavel, avaliarCampo: () => true });
  assert.equal(Object.hasOwn(resultado, '__proto__'), true);
  assert.equal(resultado.__proto__, 'valor');
  assert.equal(Object.getPrototypeOf(resultado), Object.prototype);
});
