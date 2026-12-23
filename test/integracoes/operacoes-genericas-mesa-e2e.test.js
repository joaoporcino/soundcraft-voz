import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { SoundcraftUI } from 'soundcraft-ui-fork';
import { criarComposicaoFilaHarness } from '../../src/aplicacao/composicao-fila-harness.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/composicao-operacoes-mesa.js';
import { semearPerfisIniciais } from '../../src/aplicacao/perfis-iniciais.js';
import { preflightLoteProposto } from '../../src/harness/preflight-lote-proposto.js';
import { enviarNivelAbsolutoCanalSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-fader-canal.js';
import { enviarNivelAbsolutoEnvioSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-fader-envio.js';
import { enviarMuteCanalSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-mute.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const MESA = 'mesa-1';
const AUX = { mesa: MESA, destino: 'aux-1', canal: 'canal-1' };
const MASTER = { mesa: MESA, destino: 'principal', canal: 'canal-1' };
const NIVEL_AUX = 'i.0.aux.0.value';
const NIVEL_MASTER = 'i.0.mix';
const numeroDe = (id) => Number(id.split('-')[1]);
const prefixo = ({ canal, saida }) => (saida === 'principal'
  ? `i.${numeroDe(canal) - 1}` : `i.${numeroDe(canal) - 1}.aux.${numeroDe(saida) - 1}`);
const chaveNivel = (alvo) => `${prefixo(alvo)}.${alvo.saida === 'principal' ? 'mix' : 'value'}`;
const chaveMute = (alvo) => `${prefixo(alvo)}.mute`;

/**
 * Porta de mesa só para teste, em pontos, sobre a mesa Ui simulada. Usa os adapters de nível e de mute da
 * principal; o mute de AUX não tem adapter e usa a fachada da biblioteca.
 */
function criarPorta({ simulador, ui, chamadas }) {
  const conexaoPronta = () => ui.conn.status === 'OPEN';
  const revisao = (alvo) => `${simulador.ler(chaveNivel(alvo))}|${simulador.ler(chaveMute(alvo))}`;
  async function aguardarValor(chave, valor) {
    const limite = Date.now() + 2000;
    while (simulador.ler(chave) !== valor && Date.now() < limite) await esperar(5);
    return simulador.ler(chave) === valor ? 'aplicado_simulado' : 'resultado_desconhecido';
  }
  return {
    async observar(alvo) {
      chamadas.push(['observar', alvo]);
      return {
        suportado: true, revisao: revisao(alvo), unidade: 'pontos', minimo: 0, maximo: 100,
        nivel: Number((simulador.ler(chaveNivel(alvo)) * 100).toPrecision(15)),
        mute: simulador.ler(chaveMute(alvo)) === 1,
        topologia: { estado: 'resolvida', vinculo_estereo: false, modo_matriz: false },
      };
    },
    async aplicarNivel({ alvo, nivel, revisao: esperada }) {
      chamadas.push(['aplicarNivel', alvo, nivel]);
      if (esperada !== revisao(alvo)) return 'conflito';
      const valor = Number((nivel.valor / 100).toPrecision(15));
      const solicitacao = { solicitacaoId: 's', tentativaId: 't', valor };
      if (alvo.saida === 'principal') {
        enviarNivelAbsolutoCanalSoundcraft(
          { ...solicitacao, alvo: { tipo: 'modelo.canal', mesa: alvo.mesa, canal: alvo.canal } },
          { mixer: ui, conexaoPronta, resolverCanal: () => numeroDe(alvo.canal), nivelCanalSuportado: () => true },
        );
      } else {
        enviarNivelAbsolutoEnvioSoundcraft({ ...solicitacao, alvo: { tipo: 'modelo.envio', ...alvo } }, {
          mixer: ui, conexaoPronta, resolverCanal: () => numeroDe(alvo.canal), resolverAux: () => numeroDe(alvo.saida),
          nivelEnvioSuportado: () => true, escopoCompleto: () => true,
        });
      }
      return aguardarValor(chaveNivel(alvo), valor);
    },
    async aplicarMute({ alvo, mute, revisao: esperada }) {
      chamadas.push(['aplicarMute', alvo, mute]);
      if (esperada !== revisao(alvo)) return 'conflito';
      if (alvo.saida === 'principal') {
        enviarMuteCanalSoundcraft(
          { solicitacaoId: 's', tentativaId: 't', alvo: { tipo: 'modelo.canal', id: alvo.canal, escopo: alvo.mesa }, mute },
          { mixer: ui, conexaoPronta, resolverCanal: ({ id }) => numeroDe(id) },
        );
      } else {
        ui.aux(numeroDe(alvo.saida)).input(numeroDe(alvo.canal)).setMute(mute);
      }
      return aguardarValor(chaveMute(alvo), Number(mute));
    },
  };
}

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
  const ui = new SoundcraftUI({ targetIP: `127.0.0.1:${porta}` });
  await ui.connect();
  t.after(() => ui.disconnect());

  const chamadas = [];
  const mesa = criarPorta({ simulador, ui, chamadas });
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

test('desfazer recusa mesa alterada por fora e concessão revogada sem escrever', async (t) => {
  const c = await preparar(t);
  await c.cli('operador', 'ajustar-nivel', { ...MASTER, variacao: -10 });
  c.simulador.alterar(NIVEL_MASTER, 0.2);
  assert.deepEqual(await c.cli('operador', 'desfazer'), { codigo: 1, resultado: { estado: 'conflito' } });
  await c.cli('operador', 'ajustar-nivel', { ...MASTER, variacao: 10 });
  c.banco.acesso.revogar({
    papel: 'administrador', permissao: 'nivel_canal_mesa', contexto: 'ev-1', escopo: { mesa: MESA, canal: 'canal-1' },
  });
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
