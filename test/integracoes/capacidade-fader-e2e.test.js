import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverCapacidadeMesa } from '../../src/integracoes/capacidade-mesa.js';
import { avaliarCapacidadeMesa } from '../../src/integracoes/avaliar-capacidade-mesa.js';
import { criarFaderSimulado } from '../../src/integracoes/fader-simulada.js';
import { executarFaderEnvioSimulado } from '../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js';

test('declaração específica da fixture é consultada antes de fader simulado', async () => {
  const mesa = { tipo: 'modelo.equipamento_mesa', id: 'm1', escopo: 'fixture' };
  const contextoAvaliacao = { modelo: 'fixture', firmware: 'fixture', adapter: 'fake', versaoAdapter: '1', geracao: '1' };
  const operacao = { id: 'nivel_envio', direcao: 'escrita' };
  const registro = { mesa, recurso: 'envio', operacao, contextoAvaliacao, suporteMesa: 'suportado', suporteAdapter: 'suportado', restricoes: {}, evidencia: [{ origem: 'fixture', metodo: 'fixture', afirmacao: 'teste', escopo: {}, versoes: {} }] };
  const resultado = resolverCapacidadeMesa({ capacidades: [registro], mesa, recurso: 'envio', operacao, contextoAvaliacao });
  assert.equal(resultado.estado, 'encontrada');
  const alvo = { mesa: 'm1', canal: 'c1', saida: 'a1' };
  const capacidade = { suportado: true, unidade: 'ficticia', minimo: 0, maximo: 10 };
  const simulador = criarFaderSimulado([{ alvo, capacidade, nivel: { valor: 5, unidade: 'ficticia' } }]);
  const acesso = { permite: async () => true };
  // Apenas regra da fixture: a consulta estrutural sozinha não comprova capacidade real.
  const executarFixture = async (declaracoes) => {
    const consulta = resolverCapacidadeMesa({ capacidades: declaracoes, mesa, recurso: 'envio', operacao, contextoAvaliacao });
    const avaliada = avaliarCapacidadeMesa(consulta, { verificarEvidencias: () => true });
    if (avaliada.estado !== 'candidata') return { estado: 'indisponivel' };
    return executarFaderEnvioSimulado({ ator: 'fixture', alvo, nivel: { valor: 3, unidade: 'ficticia' }, acesso, mesa: simulador });
  };
  assert.equal((await executarFixture([])).estado, 'indisponivel');
  assert.equal(simulador.consultarParaTeste(alvo).nivel.valor, 5);
  assert.equal((await executarFixture([registro])).estado, 'aplicado_simulado');
  assert.equal(simulador.consultarParaTeste(alvo).nivel.valor, 3);
});
