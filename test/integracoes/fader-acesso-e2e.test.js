import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { criarPersistenciaAcessoSQLite } from '../../src/integracoes/persistencia-acesso-sqlite.js';
import { criarAcessoPorContexto } from '../../src/aplicacao/operacoes/acesso-concessoes.js';
import { criarFaderSimulado } from '../../src/integracoes/fader-simulada.js';
import { executarFaderEnvioSimulado } from '../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js';

function criarCenario(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const alvo = { mesa: 'm1', canal: 'c1', saida: 'a1' };
  const capacidade = { suportado: true, unidade: 'escala-ficticia', minimo: 0, maximo: 10 };
  const mesa = criarFaderSimulado([{ alvo, capacidade, nivel: { valor: 5, unidade: capacidade.unidade } }]);
  const repo = criarPersistenciaAcessoSQLite(db);
  const regra = { papel: 'musico', permissao: 'nivel_envio', contexto: 'evento', escopo: alvo };
  repo.conceder(regra);
  const acesso = criarAcessoPorContexto({}, {
    resolverIdentidade: async () => ({ ator: 'ana', contexto: 'evento' }),
    mapearPermissao: async (operacao) => operacao === 'nivel_envio' ? operacao : null,
    carregarPolitica: async ({ contexto }) => ({ papeis: ['musico'], regras: repo.listar({ papeis: ['musico'], contexto }) }),
  });
  const pedido = { ator: 'ana', alvo, nivel: { valor: 3, unidade: capacidade.unidade }, acesso, mesa };
  return { alvo, capacidade, mesa, repo, regra, pedido };
}

test('ajuste de fader com concessão SQLite e mesa fictícia respeita revogação', async (t) => {
  const { alvo, capacidade, mesa, repo, regra, pedido } = criarCenario(t);
  assert.equal((await executarFaderEnvioSimulado(pedido)).estado, 'aplicado_simulado');
  assert.equal(mesa.consultarParaTeste(alvo).nivel.valor, 3);
  repo.revogar(regra);
  assert.equal((await executarFaderEnvioSimulado({ ...pedido, nivel: { valor: 7, unidade: capacidade.unidade } })).estado, 'negado');
  assert.equal(mesa.consultarParaTeste(alvo).nivel.valor, 3);
});

test('revogação SQLite após leitura e antes da reautorização impede a escrita', async (t) => {
  const { alvo, mesa, repo, regra, pedido } = criarCenario(t);
  const observar = mesa.observar;
  mesa.observar = async (alvoObservado) => {
    const resultado = await observar(alvoObservado);
    repo.revogar(regra);
    return resultado;
  };

  assert.equal((await executarFaderEnvioSimulado(pedido)).estado, 'negado');
  assert.equal(mesa.consultarParaTeste(alvo).nivel.valor, 5);
  assert.equal(mesa.consultarParaTeste(alvo).revisao, '1');
});

test('SQLite e fixture aceitam limites inclusivos e rejeitam unidade divergente sem escrita', async (t) => {
  const { alvo, capacidade, mesa, pedido } = criarCenario(t);
  for (const valor of [capacidade.minimo, capacidade.maximo]) {
    assert.equal((await executarFaderEnvioSimulado({
      ...pedido,
      nivel: { valor, unidade: capacidade.unidade },
    })).estado, 'aplicado_simulado');
    assert.equal(mesa.consultarParaTeste(alvo).nivel.valor, valor);
  }

  const antes = mesa.consultarParaTeste(alvo);
  assert.equal((await executarFaderEnvioSimulado({
    ...pedido,
    nivel: { valor: 4, unidade: 'unidade-incompativel' },
  })).estado, 'invalido');
  assert.deepEqual(mesa.consultarParaTeste(alvo), antes);
});

test('revogação após última autorização pode preceder escrita: janela não atômica permanece', async (t) => {
  const { alvo, mesa, repo, regra, pedido } = criarCenario(t);
  const aplicarNivel = mesa.aplicarNivel;
  mesa.aplicarNivel = async (pedidoAplicacao) => {
    // Este hook roda após as duas decisões ACL e imediatamente antes da escrita simulada.
    repo.revogar(regra);
    return aplicarNivel(pedidoAplicacao);
  };

  assert.equal((await executarFaderEnvioSimulado(pedido)).estado, 'aplicado_simulado');
  // As regras gerais iniciais do músico continuam; a do evento, que autorizou o pedido, saiu.
  assert.deepEqual(repo.listar({ papeis: ['musico'], contexto: 'evento' }).filter(({ contexto }) => contexto === 'evento'), []);
  assert.equal(mesa.consultarParaTeste(alvo).nivel.valor, 3);
});
