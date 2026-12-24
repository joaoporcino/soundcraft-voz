import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as esperar } from 'node:timers/promises';
import { ALVO, conferirAcl, conferirDesfazer, conferirLimites, preparar, recusa } from '../fixtures/cli-mesa-controles.js';

const MESA = { mesa: 'mesa-1' };
const LISTAS = { playlists: { Entrada: ['um.mp3', 'dois.mp3'], Saida: [] } };
const PARADOS = {
  'var.currentState': 0, 'var.currentPlaylist': 'Saida', 'var.currentTrack': '', 'settings.shuffle': 0,
  'settings.playMode': 0, 'var.isRecording': 0, 'var.recBusy': 0, 'var.mtk.currentState': 0,
  'var.mtk.rec.currentState': 0, 'var.mtk.rec.busy': 0, 'var.mtk.soundcheck': 0,
};
const preparado = (t, { sobrescritas, ...opcoes } = {}) =>
  preparar(t, { listas: LISTAS, sobrescritas: { ...PARADOS, ...sobrescritas }, ...opcoes });
const SEM_VOLTA = { codigo: 0, resultado: { estado: 'aplicado_simulado', sem_desfazer: true }, stderr: '' };
const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' }, stderr: '' };
// Comando, campos, mensagem esperada e se há desfazer.
const PEDIDOS = [
  ['player estado', { ...MESA, estado: 'tocando' }, '3:::MEDIA_PLAY'],
  ['player estado', { ...MESA, estado: 'pausado' }, '3:::MEDIA_PAUSE'],
  ['player estado', { ...MESA, estado: 'parado' }, '3:::MEDIA_STOP'],
  ['player playlist', { ...MESA, playlist: 'Entrada' }, '3:::MEDIA_SWITCH_PLIST^Entrada'],
  ['player faixa', { ...MESA, playlist: 'Entrada', faixa: 'dois.mp3' }, '3:::MEDIA_SWITCH_TRACK^Entrada^dois.mp3'],
  ['gravacao estereo', { ...MESA, gravando: true }, '3:::RECTOGGLE'],
  ['gravacao estereo', { ...MESA, gravando: false }, '3:::RECTOGGLE'],
  ['gravacao multipista', { ...MESA, estado: 'tocando' }, '3:::MTK_PLAY'],
  ['gravacao multipista', { ...MESA, estado: 'pausado' }, '3:::MTK_PAUSE'],
  ['gravacao multipista', { ...MESA, estado: 'parado' }, '3:::MTK_STOP'],
  ['gravacao multipista-gravar', { ...MESA, gravando: true }, '3:::MTK_REC_TOGGLE'],
  ['gravacao soundcheck', { ...MESA, ligado: true }, '3:::SETD^var.mtk.soundcheck^1'],
];
const RESTAURAVEIS = [
  ['player aleatorio', { ...MESA, ligado: true }, '3:::SETD^settings.shuffle^1', 'settings.shuffle^0'],
  ['player modo', { ...MESA, modo: 'automatico' }, '3:::SETD^settings.playMode^3', 'settings.playMode^0'],
  ['canal multipista', { ...ALVO, selecionado: true }, '3:::SETD^i.0.mtkrec^1', 'i.0.mtkrec^0'],
];
const CONSULTAS = [['player controles', MESA], ['gravacao controles', MESA]];

test('consultas mostram o player, as listas e os gravadores, sem enviar comando', async (t) => {
  const c = await preparado(t);
  const player = (await c.mesa('player controles', MESA)).resultado;
  assert.deepEqual([player.controles.player, player.controles.carregar_faixa],
    [{ estado: 'parado' }, { playlist: 'Saida', faixa: '' }]);
  assert.deepEqual(player.limites.carregar_faixa.faixa,
    { tipo: 'nome', opcoesPor: 'playlist', opcoes: LISTAS.playlists });
  assert.deepEqual(player.limites.player.estado, { tipo: 'enum', opcoes: ['tocando', 'pausado', 'parado'] });
  const gravacao = (await c.mesa('gravacao controles', MESA)).resultado;
  assert.deepEqual(gravacao.controles, {
    gravacao_estereo: { gravando: false }, multipista: { estado: 'parado' },
    gravacao_multipista: { gravando: false }, soundcheck: { ligado: false },
  });
  assert.deepEqual(await c.escritas(), []);
});

test('player, gravadores e soundcheck enviam uma única mensagem e não oferecem desfazer', async (t) => {
  const c = await preparado(t);
  let antes = 0;
  for (const [comando, campos, mensagem] of PEDIDOS) {
    assert.deepEqual(await c.mesa(comando, campos), SEM_VOLTA, `${comando} ${mensagem}`);
    const escritas = await c.escritas();
    assert.deepEqual(escritas.slice(antes), [mensagem], comando);
    antes = escritas.length;
  }
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }));
  // Pedir o estado que já vale não envia nada.
  assert.equal((await c.mesa('gravacao soundcheck', { ...MESA, ligado: true })).resultado.estado, 'sem_alteracao');
  assert.equal((await c.mesa('gravacao multipista', { ...MESA, estado: 'parado' })).resultado.estado, 'sem_alteracao');
  assert.equal((await c.escritas()).length, antes);
});

test('ordem aleatória, modo do player e seleção do multipista escrevem o valor pedido e são desfeitos', async (t) => {
  const c = await preparado(t);
  for (const [comando, campos, quadro] of RESTAURAVEIS) {
    assert.deepEqual(await c.mesa(comando, campos), APLICADO, comando);
    assert.equal((await c.escritas()).at(-1), quadro);
  }
  const d = await preparado(t);
  await conferirDesfazer(d, RESTAURAVEIS.map(([comando, campos, , volta]) => [comando, campos, [volta]]));
});

test('sem permissão, nome fora da lista, gravador ocupado e fora do loopback não enviam comando', async (t) => {
  const c = await preparado(t);
  const todos = [...PEDIDOS, ...RESTAURAVEIS].map(([comando, campos]) => [comando, campos]);
  await conferirAcl(c, [...todos, ...CONSULTAS]);
  await conferirLimites(c, [
    ['player playlist', { ...MESA, playlist: 'Outra' }, 'nome_fora_da_lista'],
    ['player faixa', { ...MESA, playlist: 'Saida', faixa: 'um.mp3' }, 'nome_fora_da_lista'],
    ['player faixa', { ...MESA, playlist: 'Entrada', faixa: 'um^dois' }, 'nome_invalido'],
  ]);
  // O administrador tem `todas`: alvo que não existe é recusado pela resolução do alvo, sem escrever.
  assert.deepEqual(await c.mesa('canal multipista', { ...ALVO, canal: 'canal-25', selecionado: true }),
    recusa({ estado: 'indisponivel', motivo: 'canal_nao_resolvido' }));
  const ocupado = await preparado(t, { sobrescritas: { 'var.recBusy': 1, 'var.mtk.rec.busy': 1 } });
  for (const comando of ['gravacao estereo', 'gravacao multipista-gravar']) {
    assert.deepEqual(await ocupado.mesa(comando, { ...MESA, gravando: true }),
      recusa({ estado: 'indisponivel', motivo: 'gravador_ocupado' }));
  }
  const fora = await preparado(t, { endereco: '192.168.0.10' });
  for (const [comando, campos] of todos) {
    assert.deepEqual(await fora.mesa(comando, campos),
      recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }), comando);
  }
  for (const alvo of [c, ocupado, fora]) assert.deepEqual(await alvo.escritas(), []);
});

test('mudança do estado do gravador entre a leitura e o efeito é conflito sem alternar', async (t) => {
  const c = await preparado(t);
  const porta = {
    async observarControles(pedido) {
      const retrato = await c.processamentos.observarControles(pedido);
      // Outra pessoa começou a gravar: alternar agora pararia a gravação dela.
      c.simulador.alterar('var.isRecording', 1);
      await esperar(100);
      return retrato;
    },
    aplicarControle: c.processamentos.aplicarControle,
  };
  assert.deepEqual(await c.mesa('gravacao estereo', { ...MESA, gravando: true }, { porta }),
    recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), []);
});

test('transporte e gravação sem confirmação ficam desconhecidos sem reenvio', { timeout: 60000 }, async (t) => {
  for (const [comando, campos, mensagem] of [PEDIDOS[0], PEDIDOS[5], PEDIDOS[11]]) {
    const c = await preparado(t, { atrasoMs: 300, prazoConfirmacaoMs: 50 });
    assert.equal((await c.mesa(comando, campos)).resultado.estado, 'resultado_desconhecido', comando);
    c.simulador.derrubarClientes();
    await esperar(2600);
    assert.deepEqual(await c.escritas(), [mensagem]);
  }
});
