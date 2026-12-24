import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as esperar } from 'node:timers/promises';
import {
  ALVO, APLICADO, conferirAcl, conferirDesfazer, conferirEscritas, conferirLimites, conferirSemEco, PAR_AUX, PAR_CANAL,
  preparar, recusa,
} from '../fixtures/cli-mesa-controles.js';

const MESA = { mesa: 'mesa-1' };
const AUX = { mesa: 'mesa-1', destino: 'aux-1' };
const PRINCIPAL = { mesa: 'mesa-1', destino: 'principal' };
const TEMPO_100_MS = Math.floor(((100 - 20) / 3980) ** 0.32768620768751844 * 1e7) / 1e7;
const PEDIDOS = [
  ['canal automix', { ...ALVO, 'grupo-automix': 'a' }],
  ['canal automix', { ...ALVO, 'peso-db': 6 }],
  ['automix definir', { ...MESA, 'grupo-a-ligado': true }],
  ['automix definir', { ...MESA, 'tempo-resposta-ms': 100 }],
  ['saida eq-grafico', { ...AUX, 'banda1-ganho-db': -3 }],
  ['saida eq-grafico', { ...AUX, bypass: true }],
  ['saida eq-grafico', { ...PRINCIPAL, 'banda31-ganho-db': 15 }],
];
const QUADROS = [
  ['i.0.amixgroup^0'], ['i.0.amix^0.75'], ['automix.a.on^1'], [`automix.time^${TEMPO_100_MS}`],
  ['a.0.eq.peak.0^0.4'], ['a.0.eq.bypass^1'], ['m.eq.peak.l.30^1', 'm.eq.peak.r.30^1'],
];
const VOLTAS = [
  ['i.0.amixgroup^-1'], ['i.0.amix^0.5'], ['automix.a.on^0'], ['automix.time^0.6382392'],
  ['a.0.eq.peak.0^0.5'], ['a.0.eq.bypass^0'], ['m.eq.peak.l.30^0.5', 'm.eq.peak.r.30^0.5'],
];
const CONSULTAS = [['canal controles', ALVO], ['geral controles', MESA], ['saida controles', AUX]];

test('consultas mostram automix e EQ gráfico com o valor atual e o limite, sem escrever', async (t) => {
  const c = await preparar(t);
  const canal = (await c.mesa('canal controles', ALVO)).resultado;
  assert.deepEqual(canal.controles.automix_canal, { 'grupo-automix': 'nenhum', 'peso-db': 0 });
  assert.deepEqual(canal.limites.automix_canal['grupo-automix'], { tipo: 'enum', opcoes: ['a', 'b', 'nenhum'] });
  const geral = (await c.mesa('geral controles', MESA)).resultado;
  assert.deepEqual([geral.controles.automix_mesa['grupo-a-ligado'], geral.limites.automix_mesa['tempo-resposta-ms']],
    [false, { tipo: 'numero', unidade: 'ms', minimo: 20, maximo: 4000, passo: 1 }]);
  const saida = (await c.mesa('saida controles', AUX)).resultado;
  assert.deepEqual([saida.controles.eq_grafico.bypass, saida.controles.eq_grafico['banda31-ganho-db']], [false, 0]);
  assert.deepEqual(saida.limites.eq_grafico['banda1-ganho-db'],
    { tipo: 'numero', unidade: 'dB', minimo: -15, maximo: 15, passo: 0.1 });
  assert.deepEqual(await c.escritas(), []);
});

test('automix e EQ gráfico escrevem somente o destino e o valor pedidos', async (t) => {
  const c = await preparar(t);
  await conferirEscritas(c, PEDIDOS.map(([comando, campos], i) => [comando, campos, QUADROS[i]]));
});

test('par de canais e de AUX recebem o automix e o EQ gráfico nos dois lados', async (t) => {
  const c = await preparar(t, { sobrescritas: { ...PAR_AUX, ...PAR_CANAL } });
  const canais = [ALVO, { ...ALVO, canal: 'canal-2' }];
  const lados = [AUX, { ...AUX, destino: 'aux-2' }];
  await conferirEscritas(c, [
    ['canal automix', { ...ALVO, 'grupo-automix': 'b' }, ['i.0.amixgroup^1', 'i.1.amixgroup^1'],
      { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados: canais } }],
    ['saida eq-grafico', { ...AUX, 'banda2-ganho-db': 3 }, ['a.0.eq.peak.1^0.6', 'a.1.eq.peak.1^0.6'],
      { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados: lados } }],
  ]);
});

test('sem permissão, com alvo inexistente ou fora do loopback, automix e EQ gráfico não escrevem', async (t) => {
  const c = await preparar(t);
  await conferirAcl(c, [...PEDIDOS, ...CONSULTAS]);
  // O administrador tem `todas`: alvo que não existe é recusado pela resolução do alvo, sem escrever.
  for (const [comando, campos, motivo] of [
    ['canal automix', { ...ALVO, canal: 'canal-25', 'peso-db': 0 }, 'canal_nao_resolvido'],
    ['saida eq-grafico', { ...AUX, destino: 'aux-99', bypass: true }, 'saida_nao_resolvida'],
    ['geral controles', { mesa: 'mesa-9' }, 'conexao_mesa_indisponivel'],
  ]) {
    assert.deepEqual(await c.mesa(comando, campos), recusa({ estado: 'indisponivel', motivo }), comando);
  }
  await conferirLimites(c, [
    ['canal automix', { ...ALVO, 'peso-db': 12.1 }, 'fora_da_faixa'],
    ['automix definir', { ...MESA, 'tempo-resposta-ms': 100.5 }, 'fora_do_passo'],
    ['saida eq-grafico', { ...AUX, 'banda1-ganho-db': -16 }, 'fora_da_faixa'],
  ]);
  const fora = await preparar(t, { endereco: '192.168.0.10' });
  for (const [comando, campos] of PEDIDOS) {
    assert.deepEqual(await fora.mesa(comando, campos),
      recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }), comando);
  }
  assert.deepEqual(await c.escritas(), []);
  assert.deepEqual(await fora.escritas(), []);
});

test('mudança entre a leitura e o efeito no automix ou no EQ gráfico é conflito sem escrever', async (t) => {
  for (const [comando, campos, chave, valor] of [
    ['canal automix', { ...ALVO, 'peso-db': 6 }, 'i.0.amix', 0.9],
    ['saida eq-grafico', { ...PRINCIPAL, 'banda1-ganho-db': 3 }, 'm.eq.linked', 0],
  ]) {
    const c = await preparar(t);
    const porta = {
      async observarControles(pedido) {
        const retrato = await c.processamentos.observarControles(pedido);
        c.simulador.alterar(chave, valor);
        await esperar(100);
        return retrato;
      },
      aplicarControle: c.processamentos.aplicarControle,
    };
    assert.deepEqual(await c.mesa(comando, campos, { porta }), recusa({ estado: 'conflito' }), comando);
    assert.deepEqual(await c.escritas(), []);
  }
});

test('automix e EQ gráfico sem confirmação ficam desconhecidos sem reenvio', { timeout: 90000 }, async (t) => {
  await conferirSemEco(t, PEDIDOS.map(([comando, campos], i) => [comando, campos, QUADROS[i]]));
});

test('desfazer restaura automix e EQ gráfico', async (t) => {
  const c = await preparar(t);
  await conferirDesfazer(c, PEDIDOS.map(([comando, campos], i) => [comando, campos, VOLTAS[i]]));
});
