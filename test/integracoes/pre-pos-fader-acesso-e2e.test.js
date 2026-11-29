import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarAcessoPorContexto } from '../../src/aplicacao/acesso-concessoes.js';
import { criarPrePosFaderSimulado } from '../../src/integracoes/pre-pos-fader-simulada.js';
import { executarPrePosFaderEnvioSimulado } from '../../src/aplicacao/pre-pos-fader-envio-simulado.js';

function cenario(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const alvo = { mesa: 'mesa', canal: 'canal', saida: 'aux' };
  const mesa = criarPrePosFaderSimulado([{ alvo, modo: 'PRE', capacidade: { suportado: true, modosPermitidos: ['PRE', 'POST'] } }]);
  const repo = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'musico', permissao: 'pre_pos_fader_envio', contexto: 'evento', escopo: alvo };
  repo.conceder(regra);
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async operacao => operacao === 'pre_pos_fader_envio' ? operacao : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  return { alvo, mesa, repo, regra, pedido: { ator: 'ana', alvo, modo: 'POST', acesso, mesa } };
}

test('aplica modo autorizado e recusa após revogação SQLite', async t => {
  const c = cenario(t);
  assert.equal((await executarPrePosFaderEnvioSimulado(c.pedido)).estado, 'aplicado_simulado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).modo, 'POST');
  c.repo.revogar(c.regra);
  assert.equal((await executarPrePosFaderEnvioSimulado({ ...c.pedido, modo: 'PRE' })).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).modo, 'POST');
});

test('revogação depois da leitura impede escrita; concorrência de revisão gera conflito', async t => {
  const c = cenario(t);
  const observar = c.mesa.observar;
  c.mesa.observar = async alvo => { const valor = await observar(alvo); c.repo.revogar(c.regra); return valor; };
  assert.equal((await executarPrePosFaderEnvioSimulado(c.pedido)).estado, 'negado');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).modo, 'PRE');
  c.repo.conceder(c.regra);
  c.mesa.observar = observar;
  const aplicar = c.mesa.aplicarModo;
  c.mesa.aplicarModo = async pedido => {
    await aplicar({ ...pedido, modo: 'POST' });
    return aplicar(pedido);
  };
  assert.equal((await executarPrePosFaderEnvioSimulado(c.pedido)).estado, 'conflito');
});

test('parâmetros inválidos, cancelamento e falhas não são sucesso', async t => {
  const c = cenario(t);
  assert.equal((await executarPrePosFaderEnvioSimulado({ ...c.pedido, modo: 'inventado' })).estado, 'invalido');
  let leituras = 0;
  const alvoInvalido = { ...c.alvo, get canal() { leituras++; return 'canal'; } };
  assert.equal((await executarPrePosFaderEnvioSimulado({ ...c.pedido, alvo: alvoInvalido })).estado, 'invalido');
  assert.equal(leituras, 0);
  const controle = new AbortController(); controle.abort();
  assert.equal((await executarPrePosFaderEnvioSimulado({ ...c.pedido, sinal: controle.signal })).estado, 'cancelado');
  c.mesa.observar = async () => { throw new Error('desconectada'); };
  assert.equal((await executarPrePosFaderEnvioSimulado(c.pedido)).estado, 'indisponivel');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).modo, 'PRE');
});

test('alterar a observação retornada não muda as capacidades da fixture', async t => {
  const c = cenario(t);
  const observacao = await c.mesa.observar(c.alvo);
  observacao.modosPermitidos.length = 0;
  assert.deepEqual((await c.mesa.observar(c.alvo)).modosPermitidos, ['PRE', 'POST']);
  assert.equal((await executarPrePosFaderEnvioSimulado(c.pedido)).estado, 'aplicado_simulado');
});

test('falha após tentativa de escrita tem resultado desconhecido', async t => {
  const c = cenario(t);
  const aplicar = c.mesa.aplicarModo;
  c.mesa.aplicarModo = async pedido => { await aplicar(pedido); throw new Error('retorno perdido'); };
  assert.equal((await executarPrePosFaderEnvioSimulado(c.pedido)).estado, 'resultado_desconhecido');
  assert.equal(c.mesa.consultarParaTeste(c.alvo).modo, 'POST');
});
