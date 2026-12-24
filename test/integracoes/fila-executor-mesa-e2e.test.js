import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { SoundcraftUI } from 'soundcraft-ui-fork';
import { criarComposicaoFilaHarness } from '../../src/aplicacao/operacoes/fila-harness.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { criarRetratoEventoPersistido } from '../../src/aplicacao/operacoes/retrato-evento.js';
import { preflightLoteProposto } from '../../src/harness/preflight-lote-proposto.js';
import { enviarMuteCanalSoundcraft } from '../../src/integracoes/adapters/soundcraft-ui-mute.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const OPERACAO = 'mute_contribuicoes_mesa';
const MESA = 'mesa-1';
const CANAL_1 = '3:::SETD^i.0.mute^1';
const AUX_1 = '3:::SETD^i.0.aux.0.mute^1';
const CANAL_2 = '3:::SETD^i.1.mute^1';

const acao = (canal, saidas) => ({ mesa: MESA, canal, saidas, mute: true });
const LOTE = [acao('canal-1', ['principal', 'aux-1']), acao('canal-2', ['principal'])];

const numeroDe = (id) => Number(id.split('-')[1]);
const chaveMute = ({ canal, saida }) => (saida === 'principal'
  ? `i.${numeroDe(canal) - 1}.mute`
  : `i.${numeroDe(canal) - 1}.aux.${numeroDe(saida) - 1}.mute`);

/**
 * Porta de mesa só para teste: emite pela biblioteca no WebSocket da mesa simulada e só declara
 * `aplicado_simulado` depois de ver o valor gravado no simulador. A principal passa pelo adapter de
 * mute; o envio AUX não tem adapter de mute e usa a fachada da biblioteca.
 */
function criarPortaMute({ simulador, ui, ganchos }) {
  const revisao = (alvo) => `${chaveMute(alvo)}=${simulador.ler(chaveMute(alvo))}`;

  async function observar(alvo) {
    await ganchos.aoObservar?.(alvo);
    const aux = alvo.saida === 'principal' ? null : numeroDe(alvo.saida) - 1;
    const retrato = {
      suportado: true,
      revisao: revisao(alvo),
      topologia: {
        estado: 'resolvida',
        vinculo_estereo: simulador.ler(`i.${numeroDe(alvo.canal) - 1}.stereoIndex`) !== -1,
        modo_matriz: aux !== null && simulador.ler(`a.${aux}.matrix`) !== 0,
      },
    };
    await ganchos.depoisDeObservar?.(alvo);
    return retrato;
  }

  async function aplicarMute({ alvo, mute, revisao: esperada }) {
    if (esperada !== revisao(alvo)) return 'conflito';
    if (alvo.saida === 'principal') {
      enviarMuteCanalSoundcraft({
        solicitacaoId: 'solicitacao-fixture',
        tentativaId: 'tentativa-fixture',
        alvo: { tipo: 'modelo.canal', id: alvo.canal, escopo: alvo.mesa },
        mute,
      }, { mixer: ui, conexaoPronta: () => ui.conn.status === 'OPEN', resolverCanal: ({ id }) => numeroDe(id) });
    } else {
      ui.aux(numeroDe(alvo.saida)).input(numeroDe(alvo.canal)).setMute(mute);
    }
    const limite = Date.now() + 2000;
    while (simulador.ler(chaveMute(alvo)) !== Number(mute) && Date.now() < limite) await esperar(5);
    await ganchos.depoisDeAplicar?.(alvo);
    if (ganchos.perderConfirmacao) return 'resultado_desconhecido';
    return simulador.ler(chaveMute(alvo)) === Number(mute) ? 'aplicado_simulado' : 'resultado_desconhecido';
  }

  return { observar, aplicarMute };
}

async function preparar(t, { sobrescritas, semPermissao } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-fila-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'papel-op', codigo: 'op', nome: 'Operação' });
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.pessoas.cadastrarPessoa({ id: 'bia', nome: 'Bia' });
  banco.eventos.criarEvento({
    id: 'ev-1', participantes: [{ id: 'p-ana', evento: 'ev-1', pessoa: 'ana', papeis: ['papel-op'] }],
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  const regra = (permissao, escopo) => ({ papel: 'papel-op', permissao, contexto: 'ev-1', escopo });
  const regras = {
    consultar: regra('consultar_evento', { evento: 'ev-1' }),
    ler: regra('ler_evento_id', { evento: 'ev-1' }),
    canal1: regra('mute_canal_mesa', { mesa: MESA, canal: 'canal-1' }),
    aux1: regra('mute_envio_mesa', { mesa: MESA, canal: 'canal-1', saida: 'aux-1' }),
    canal2: regra('mute_canal_mesa', { mesa: MESA, canal: 'canal-2' }),
  };
  for (const [nome, item] of Object.entries(regras)) if (nome !== semPermissao) banco.acesso.conceder(item);

  const simulador = criarMesaUiSimulada({ sobrescritas });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  const ui = new SoundcraftUI({ targetIP: `127.0.0.1:${porta}` });
  await ui.connect();
  t.after(() => ui.disconnect());

  const ganchos = {};
  const retratos = criarRetratoEventoPersistido({
    banco,
    contextoConfiavel: { ator: 'ana', contexto: 'ev-1' },
    resolverIdentidade: (contexto) => contexto,
    mapearPermissao: (operacao) => operacao,
  });
  const retrato = await retratos.montar({ eventoId: 'ev-1', retratoId: 'retrato-1', geradoEm: '2026-12-23T10:00:00Z' });
  assert.equal(retrato.valido, true);
  const fila = criarComposicaoFilaHarness({
    operacoesMesa: criarComposicaoOperacoesMesa({
      banco, mesa: criarPortaMute({ simulador, ui, ganchos }), operador: 'ana',
    }),
    revalidarContexto: () => retratos.revalidar(retrato),
  });

  function preflight(lote, operacao = OPERACAO) {
    const ids = { versao: 'harness.v1', pedido_id: 'pedido-1', retrato_id: 'retrato-1', catalogo_versao: 'catalogo-1' };
    return preflightLoteProposto({
      pedido: {
        ...ids, texto: 'pedido fictício', origem: 'texto', origem_voz: null, provedor: 'fixture-local',
        consentimento_id: 'consentimento-fixture',
      },
      contexto: {
        versao: 'harness.v1', retrato_id: 'retrato-1', gerado_em: '2026-12-23T10:00:00Z',
        completude: 'completa_no_escopo', escopo: 'ev-1', entidades: [], observacoes: [],
      },
      catalogo: { versao: 'catalogo-1', completude: 'completa_no_escopo', operacoes: fila.operacoes },
      resultado: {
        ...ids, tipo: 'proposta', esclarecimento: null, erro: null,
        acoes: lote.map((parametros, indice) => ({
          posicao: indice + 1, operacao_id: operacao, parametros, trecho: 'pedido fictício',
        })),
      },
    });
  }
  const executar = (lote = LOTE, opcoes = {}) => fila.executar({ preflight: preflight(lote), ...opcoes });
  // Um comando ainda em trânsito apareceria aqui antes da conferência de ausência.
  const mensagens = async () => { await esperar(50); return [...simulador.comandos]; };
  return { banco, regras, simulador, ganchos, fila, preflight, executar, mensagens };
}

test('o lote validado chega à mesa na ordem, com destino e parâmetros exatos', async (t) => {
  const c = await preparar(t);
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'concluido');
  assert.deepEqual(await c.mensagens(), [CANAL_1, AUX_1, CANAL_2]);
  assert.deepEqual(resultado.execucoes.map(({ posicao, operacao_id, resultado: r }) => [posicao, operacao_id, r.resultados]), [
    [1, OPERACAO, [{ saida: 'principal', estado: 'aplicado_simulado' }, { saida: 'aux-1', estado: 'aplicado_simulado' }]],
    [2, OPERACAO, [{ saida: 'principal', estado: 'aplicado_simulado' }]],
  ]);
});

test('lote recusado no preflight ou na semântica não consulta nem despacha', async (t) => {
  const c = await preparar(t);
  let consultas = 0;
  c.ganchos.aoObservar = () => { consultas += 1; };
  const recusados = [
    c.preflight([LOTE[0], { ...LOTE[1], mute: 'true' }]),
    c.preflight(LOTE, 'nivel_envio_mesa'),
    undefined,
  ];
  // Preflight montado fora do preflight: a semântica confere contra a projeção da composição.
  recusados.push({ valido: true, plano: { acoes: [
    { posicao: 1, operacao_id: OPERACAO, parametros: { ...LOTE[0], saidas: [] }, trecho: 'forjado' },
  ] } });
  for (const preflight of recusados) {
    const resultado = await c.fila.executar({ preflight });
    assert.equal(resultado.erro, 'lote_nao_validado');
    assert.deepEqual(resultado.execucoes, []);
  }
  assert.equal(consultas, 0);
  assert.deepEqual(await c.mensagens(), []);
});

test('ACL sem o primeiro destino recusa o lote sem mensagem à mesa', async (t) => {
  const c = await preparar(t, { semPermissao: 'canal1' });
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'recusado');
  assert.deepEqual(await c.mensagens(), []);
});

test('destino negado no meio da ação conserva o primeiro efeito e interrompe o lote', async (t) => {
  const c = await preparar(t, { semPermissao: 'aux1' });
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'recusado');
  assert.deepEqual(resultado.execucoes[0].resultado.resultados, [
    { saida: 'principal', estado: 'aplicado_simulado' }, { saida: 'aux-1', estado: 'negado' },
  ]);
  assert.deepEqual(await c.mensagens(), [CANAL_1]);
});

test('AUX em modo matriz nega o destino sem mensagem para ele nem para os seguintes', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'a.0.matrix': 1 } });
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'recusado');
  assert.equal(resultado.execucoes[0].resultado.estado, 'escopo_negado');
  assert.deepEqual(await c.mensagens(), [CANAL_1]);
});

test('mudança de ACL ou de evento entre ações impede o despacho seguinte', async (t) => {
  for (const mudar of [
    (c) => c.banco.acesso.revogar(c.regras.canal2),
    (c) => c.banco.eventos.adicionarParticipante('ev-1', { id: 'p-bia', pessoa: 'bia', papeis: [] }),
  ]) {
    await t.test(mudar.toString(), async (sub) => {
      const c = await preparar(sub);
      c.ganchos.depoisDeAplicar = ({ saida }) => { if (saida === 'aux-1') mudar(c); };
      const resultado = await c.executar();
      assert.equal(resultado.estado, 'recusado');
      assert.equal(resultado.parou_em.posicao, 2);
      assert.equal(resultado.parou_em.etapa, 'autorizacao');
      assert.equal(resultado.execucoes.length, 1);
      assert.deepEqual(await c.mensagens(), [CANAL_1, AUX_1]);
    });
  }
});

test('revogação entre a leitura e a escrita nega o efeito', async (t) => {
  const c = await preparar(t);
  c.ganchos.depoisDeObservar = () => c.banco.acesso.revogar(c.regras.canal1);
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'recusado');
  assert.deepEqual(await c.mensagens(), []);
});

test('mesa alterada depois da leitura gera conflito sem escrita nem ação seguinte', async (t) => {
  const c = await preparar(t);
  c.ganchos.depoisDeObservar = () => c.simulador.alterar('i.0.mute', 1);
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'falha');
  assert.equal(resultado.execucoes[0].resultado.estado, 'conflito');
  assert.deepEqual(await c.mensagens(), []);
});

test('resultado desconhecido interrompe o lote sem reenvio', async (t) => {
  const c = await preparar(t);
  c.ganchos.perderConfirmacao = true;
  const resultado = await c.executar();
  assert.equal(resultado.estado, 'falha');
  assert.equal(resultado.parou_em.erro, 'resultado_desconhecido');
  assert.equal(resultado.execucoes.length, 1);
  assert.deepEqual(await c.mensagens(), [CANAL_1]);
});

test('cancelamento depois de um efeito impede os seguintes', async (t) => {
  const c = await preparar(t);
  const controlador = new AbortController();
  c.ganchos.depoisDeAplicar = () => controlador.abort();
  const resultado = await c.executar(LOTE, { signal: controlador.signal });
  assert.equal(resultado.estado, 'cancelado');
  assert.deepEqual(await c.mensagens(), [CANAL_1]);
});
