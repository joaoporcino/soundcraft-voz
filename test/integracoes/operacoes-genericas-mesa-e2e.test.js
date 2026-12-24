import test from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarComposicaoFilaHarness } from '../../src/aplicacao/operacoes/fila-harness.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { semearPerfisIniciais } from '../../src/aplicacao/operacoes/perfis-iniciais.js';
import { preflightLoteProposto } from '../../src/harness/preflight-lote-proposto.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';
import { criarPortaMesaPontos as criarPorta } from '../fixtures/porta-mesa-pontos.js';

const MESA = 'mesa-1';
const AUX = { mesa: MESA, destino: 'aux-1', canal: 'canal-1' };
const MASTER = { mesa: MESA, destino: 'principal', canal: 'canal-1' };
const NIVEL_AUX = 'i.0.aux.0.value';
const NIVEL_MASTER = 'i.0.mix';
async function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-generica-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'musico', codigo: 'musico', nome: 'Músico' });
  for (const id of ['operador', 'dirigente', 'musico']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  banco.eventos.criarEvento({
    id: 'ev-1',
    participantes: ['operador', 'dirigente', 'musico']
      .map((pessoa) => ({ id: `p-${pessoa}`, evento: 'ev-1', pessoa, papeis: [] })),
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  const canais = [{ mesa: MESA, canal: 'canal-1' }];
  // A principal entre os envios cobre um cadastro que a liste como saída: a concessão de envio não vale para a master.
  semearPerfisIniciais({
    banco, contexto: 'ev-1', canais,
    envios: ['aux-1', 'aux-2', 'principal'].map((saida) => ({ ...canais[0], saida })),
    retornosDosMusicos: [{ papel: 'musico', alvos: [{ ...canais[0], saida: 'aux-1' }] }],
  });
  for (const [pessoa, papel] of [['operador', 'administrador'], ['dirigente', 'dirigente'], ['musico', 'musico']]) {
    banco.eventos.restaurarPapelOperador('ev-1', pessoa, papel);
  }

  const simulador = criarMesaUiSimulada({ sobrescritas: { [NIVEL_AUX]: 0.5, [NIVEL_MASTER]: 0.6, 'i.0.mute': 0, 'i.0.aux.0.mute': 0 } });
  const porta = await simulador.listen();
  t.after(() => simulador.close());

  const chamadas = [];
  const mesa = criarPorta({ porta, chamadas });
  t.after(() => mesa.encerrar());
  const composicoes = new Map();
  const composicao = (operador) => {
    if (!composicoes.has(operador)) composicoes.set(operador, criarComposicaoOperacoesMesa({ banco, mesa, operador }));
    return composicoes.get(operador);
  };
  async function cli(operador, comando, parametros = {}) {
    let stdout = '';
    const argv = ['mesa', comando, ...Object.entries(parametros).flatMap(([nome, valor]) => [`--${nome}`, String(valor)])];
    const codigo = await executarCli([...argv, '--json'], {
      operacoesMesa: composicao(operador), stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null };
  }
  // Um comando ainda em trânsito apareceria aqui antes da conferência de ausência.
  const mensagens = async () => { await esperar(50); return [...simulador.comandos]; };
  return { banco, simulador, chamadas, composicao, cli, mensagens };
}

const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' } };
const NEGADO = { codigo: 1, resultado: { estado: 'negado' } };

test('operador aumenta, diminui e define o nível no AUX e na master', async (t) => {
  const c = await preparar(t);
  for (const [alvo, parametros] of [
    [AUX, { variacao: 5 }], [AUX, { variacao: -20 }], [AUX, { valor: 70 }],
    [MASTER, { variacao: 5 }], [MASTER, { variacao: -20 }], [MASTER, { valor: 40 }],
  ]) {
    assert.deepEqual(await c.cli('operador', 'ajustar-nivel', { ...alvo, ...parametros }), APLICADO);
  }
  assert.deepEqual(await c.mensagens(), [
    ...[0.55, 0.35, 0.7].map((v) => `3:::SETD^${NIVEL_AUX}^${v}`),
    ...[0.65, 0.45, 0.4].map((v) => `3:::SETD^${NIVEL_MASTER}^${v}`),
  ]);
});

test('operador silencia e libera o canal no AUX e na master', async (t) => {
  const c = await preparar(t);
  for (const alvo of [AUX, MASTER]) {
    for (const mute of [true, false]) {
      assert.deepEqual(await c.cli('operador', 'definir-mute', { ...alvo, mute }), APLICADO);
    }
  }
  assert.deepEqual(await c.mensagens(), [
    '3:::SETD^i.0.aux.0.mute^1', '3:::SETD^i.0.aux.0.mute^0', '3:::SETD^i.0.mute^1', '3:::SETD^i.0.mute^0',
  ]);
});

test('músico e dirigente sem concessão de canal são negados na master sem chamar a mesa', async (t) => {
  const c = await preparar(t);
  for (const pessoa of ['musico', 'dirigente']) {
    assert.deepEqual(await c.cli(pessoa, 'ajustar-nivel', { ...MASTER, variacao: 5 }), NEGADO);
    assert.deepEqual(await c.cli(pessoa, 'ajustar-nivel', { ...MASTER, valor: 0 }), NEGADO);
    assert.deepEqual(await c.cli(pessoa, 'definir-mute', { ...MASTER, mute: true }), NEGADO);
  }
  assert.deepEqual(await c.cli('musico', 'ajustar-nivel', { ...AUX, destino: 'aux-2', variacao: 5 }), NEGADO);
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.mensagens(), []);
  assert.deepEqual(await c.cli('musico', 'ajustar-nivel', { ...AUX, variacao: -5 }), APLICADO);
  assert.deepEqual(await c.cli('dirigente', 'ajustar-nivel', { ...AUX, destino: 'aux-2', valor: 10 }), APLICADO);
});

test('sem exatamente um entre variacao e valor o ajuste é recusado sem chamar a mesa', async (t) => {
  const c = await preparar(t);
  for (const parametros of [{}, { variacao: 1, valor: 1 }, { variacao: 0 }]) {
    assert.deepEqual(await c.cli('operador', 'ajustar-nivel', { ...AUX, ...parametros }),
      { codigo: 1, resultado: { estado: 'invalido' } });
  }
  for (const parametros of [{ variacao: 101 }, { valor: -1 }, { valor: 101 }]) {
    assert.equal((await c.cli('operador', 'ajustar-nivel', { ...AUX, ...parametros })).codigo, 2);
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.mensagens(), []);
});

test('variação que sai da escala é recusada sem cortar o valor', async (t) => {
  const c = await preparar(t);
  assert.deepEqual(await c.cli('operador', 'ajustar-nivel', { ...AUX, variacao: 60 }),
    { codigo: 1, resultado: { estado: 'invalido' } });
  assert.deepEqual(await c.mensagens(), []);
});

test('desfazer restaura o último ajuste observado uma única vez', async (t) => {
  const c = await preparar(t);
  const nada = { codigo: 1, resultado: { estado: 'sem_ajuste_para_desfazer' } };
  assert.deepEqual(await c.cli('operador', 'desfazer'), nada);
  await c.cli('operador', 'ajustar-nivel', { ...MASTER, variacao: -10 });
  assert.deepEqual(await c.cli('operador', 'desfazer'), APLICADO);
  assert.deepEqual(await c.cli('operador', 'desfazer'), nada);
  await c.cli('operador', 'definir-mute', { ...AUX, mute: true });
  assert.deepEqual(await c.cli('operador', 'desfazer'), APLICADO);
  assert.deepEqual(await c.mensagens(), [
    `3:::SETD^${NIVEL_MASTER}^0.5`, `3:::SETD^${NIVEL_MASTER}^0.6`,
    '3:::SETD^i.0.aux.0.mute^1', '3:::SETD^i.0.aux.0.mute^0',
  ]);
});

test('pedido que não emitiu nada não muda o que desfazer desfaz', async (t) => {
  const c = await preparar(t);
  await c.cli('operador', 'ajustar-nivel', { ...MASTER, variacao: -10 });
  const emitidos = [`3:::SETD^${NIVEL_MASTER}^0.5`];
  // Valor já atual, em outro destino e no próprio; a resposta continua a mesma.
  for (const [comando, pedido] of [
    ['ajustar-nivel', { ...AUX, valor: 50 }], ['definir-mute', { ...AUX, mute: false }],
    ['ajustar-nivel', { ...MASTER, valor: 50 }], ['definir-mute', { ...MASTER, mute: false }],
  ]) {
    assert.deepEqual(await c.cli('operador', comando, pedido), APLICADO);
  }
  // Recusas: inválido, fora da escala e sem permissão no alvo.
  assert.equal((await c.cli('operador', 'ajustar-nivel', { ...AUX, variacao: 0 })).resultado.estado, 'invalido');
  assert.equal((await c.cli('operador', 'ajustar-nivel', { ...AUX, variacao: 60 })).resultado.estado, 'invalido');
  assert.deepEqual(await c.cli('musico', 'ajustar-nivel', { ...AUX, canal: 'canal-2', valor: 10 }), NEGADO);
  assert.deepEqual(await c.mensagens(), emitidos);
  assert.deepEqual(await c.cli('operador', 'desfazer'), APLICADO);
  assert.deepEqual(await c.mensagens(), [...emitidos, `3:::SETD^${NIVEL_MASTER}^0.6`]);
});

test('desfazer recusa mesa alterada por fora e concessão revogada sem escrever', async (t) => {
  const c = await preparar(t);
  await c.cli('operador', 'ajustar-nivel', { ...MASTER, variacao: -10 });
  c.simulador.alterar(NIVEL_MASTER, 0.2);
  // A porta conhece a mudança externa pelo que a mesa envia.
  await esperar(100);
  assert.deepEqual(await c.cli('operador', 'desfazer'), { codigo: 1, resultado: { estado: 'conflito' } });
  await c.cli('operador', 'ajustar-nivel', { ...MASTER, variacao: 10 });
  assert.equal(c.banco.acesso.revogar({
    papel: 'administrador', permissao: 'todas', contexto: 'todos-os-eventos', escopo: { alcance: 'qualquer' },
  }), true);
  c.chamadas.length = 0;
  assert.deepEqual(await c.cli('operador', 'desfazer'), NEGADO);
  assert.deepEqual(c.chamadas, []);
  assert.equal((await c.mensagens()).length, 2);
});

function preflightDe(operacoes, acoes) {
  const ids = { versao: 'harness.v1', pedido_id: 'p', retrato_id: 'r', catalogo_versao: 'c' };
  const ref = (tipo, id) => ({ tipo, id, escopo: MESA });
  return preflightLoteProposto({
    pedido: { ...ids, texto: 'pedido fictício', origem: 'texto', origem_voz: null, provedor: 'fixture', consentimento_id: 'x' },
    contexto: {
      versao: 'harness.v1', retrato_id: 'r', gerado_em: '2026-12-23T10:00:00Z', completude: 'completa_no_escopo',
      escopo: 'ev-1', observacoes: [],
      entidades: [ref('modelo.saida_digital', 'aux-1'), ref('modelo.saida_digital', 'principal'), ref('modelo.canal', 'canal-1')]
        .map((entidade) => ({ ref: entidade })),
    },
    catalogo: { versao: 'c', completude: 'completa_no_escopo', operacoes },
    resultado: {
      ...ids, tipo: 'proposta', esclarecimento: null, erro: null,
      acoes: acoes.map(([operacao_id, { destino, canal, ...resto }], indice) => ({
        posicao: indice + 1, operacao_id, trecho: 'pedido fictício',
        parametros: destino
          ? { ...resto, destino: ref('modelo.saida_digital', destino), canal: ref('modelo.canal', canal) } : resto,
      })),
    },
  });
}

function filaDe(c, operador) {
  return criarComposicaoFilaHarness({
    operacoesMesa: c.composicao(operador), revalidarContexto: () => ({ valido: true }),
  });
}

test('a fila do harness despacha as operações genéricas com destino e canal referenciados', async (t) => {
  const c = await preparar(t);
  const fila = filaDe(c, 'operador');
  const resultado = await fila.executar({ preflight: preflightDe(fila.operacoes, [
    ['ajustar_nivel', { ...MASTER, variacao: -3 }],
    ['definir_mute', { ...AUX, mute: true }],
    ['desfazer_ajuste', {}],
  ]) });
  assert.equal(resultado.estado, 'concluido');
  assert.deepEqual(await c.mensagens(), [
    `3:::SETD^${NIVEL_MASTER}^0.57`, '3:::SETD^i.0.aux.0.mute^1', '3:::SETD^i.0.aux.0.mute^0',
  ]);
});

test('resposta com a master para quem não a tem termina em negado sem chamar a mesa', async (t) => {
  const c = await preparar(t);
  const fila = filaDe(c, 'musico');
  const resultado = await fila.executar({
    preflight: preflightDe(fila.operacoes, [['ajustar_nivel', { ...MASTER, variacao: 1 }]]),
  });
  assert.equal(resultado.estado, 'recusado');
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.mensagens(), []);
});

test('regra entre parâmetros violada na segunda ação não despacha a primeira', async (t) => {
  const c = await preparar(t);
  const fila = filaDe(c, 'operador');
  for (const segunda of [{ ...AUX }, { ...AUX, variacao: 1, valor: 1 }, { ...AUX, variacao: 0 }]) {
    const resultado = await fila.executar({ preflight: preflightDe(fila.operacoes, [
      ['ajustar_nivel', { ...MASTER, variacao: 1 }], ['ajustar_nivel', segunda],
    ]) });
    assert.equal(resultado.erro, 'lote_nao_validado');
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.mensagens(), []);
});
