import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as esperar } from 'node:timers/promises';
import { ALVO, conferirAcl, conferirLimites, preparar, recusa } from '../fixtures/cli-mesa-controles.js';

const MESA = { mesa: 'mesa-1' };
const LISTAS = { shows: { Culto: { snapshots: ['Abertura', 'Louvor'], cues: ['Palavra'] }, Ensaio: { snapshots: [], cues: [] } } };
const SNAPSHOT = ['shows snapshot', { ...MESA, show: 'Culto', snapshot: 'Louvor' }];
const CUE = ['shows cue', { ...MESA, show: 'Culto', cue: 'Palavra' }];
const CARREGADO = { codigo: 0, resultado: { estado: 'aplicado_simulado', sem_desfazer: true }, stderr: '' };
const preparado = (t, opcoes) => preparar(t, { listas: LISTAS, ...opcoes });

test('a consulta lista shows, snapshots e cues e mostra o atual, sem enviar comando', async (t) => {
  const c = await preparado(t, { sobrescritas: { 'var.currentShow': 'Culto', 'var.currentSnapshot': 'Abertura' } });
  const { codigo, resultado } = await c.mesa('shows controles', MESA);
  assert.deepEqual([codigo, resultado.estado], [0, 'consultado']);
  assert.deepEqual(resultado.controles.carregar_snapshot, { show: 'Culto', snapshot: 'Abertura' });
  assert.deepEqual(resultado.limites.carregar_snapshot.show, { tipo: 'nome', opcoes: ['Culto', 'Ensaio'] });
  assert.deepEqual(resultado.limites.carregar_cue.cue,
    { tipo: 'nome', opcoesPor: 'show', opcoes: { Culto: ['Palavra'], Ensaio: [] } });
  assert.deepEqual(await c.escritas(), []);
});

test('carregar snapshot e cue envia uma única mensagem, avisa que não há desfazer e sempre reenvia a pedido', async (t) => {
  const c = await preparado(t);
  assert.deepEqual(await c.mesa(...SNAPSHOT), CARREGADO);
  assert.deepEqual(await c.escritas(), ['3:::LOADSNAPSHOT^Culto^Louvor']);
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }));
  // Carregar de novo o atual repõe o que mudou depois dele.
  assert.deepEqual(await c.mesa(...SNAPSHOT), CARREGADO);
  assert.deepEqual(await c.mesa(...CUE), CARREGADO);
  assert.deepEqual(await c.escritas(),
    ['3:::LOADSNAPSHOT^Culto^Louvor', '3:::LOADSNAPSHOT^Culto^Louvor', '3:::LOADCUE^Culto^Palavra']);
});

test('carregar um snapshot encerra o desfazer do ajuste anterior', async (t) => {
  const c = await preparado(t);
  await c.mesa('canal solo', { ...ALVO, solo: true });
  await c.mesa(...SNAPSHOT);
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }));
});

test('a ajuda da CLI avisa que carregar troca o estado da mesa e não tem desfazer', async (t) => {
  const c = await preparado(t);
  for (const comando of ['snapshot', 'cue']) {
    let texto = '';
    const { executarCli } = await import('../../src/interfaces/cli-leitura.js');
    await executarCli(['mesa', 'shows', comando, '--help'], {
      operacoesMesa: c.composicao('operador'), cadastros: c.banco, processamentos: c.processamentos,
      stdout: { write: (x) => { texto += x; } }, stderr: { write: () => {} },
    });
    assert.match(texto, /Atenção: troca o estado da mesa inteira e não há desfazer\./);
  }
});

test('nome fora da lista ou com delimitador, sem permissão e fora do loopback não enviam comando', async (t) => {
  const c = await preparado(t);
  await conferirAcl(c, [SNAPSHOT, CUE, ['shows controles', MESA]]);
  await conferirLimites(c, [
    ['shows snapshot', { ...MESA, show: 'Culto', snapshot: 'Outro' }, 'nome_fora_da_lista'],
    ['shows snapshot', { ...MESA, show: 'Outro', snapshot: 'Louvor' }, 'nome_fora_da_lista'],
    ['shows cue', { ...MESA, show: 'Ensaio', cue: 'Palavra' }, 'nome_fora_da_lista'],
    ['shows snapshot', { ...MESA, show: 'Culto^Ensaio', snapshot: 'Louvor' }, 'nome_invalido'],
    ['shows snapshot', { ...MESA, show: 'Culto', snapshot: 'Louvor\n3:::SETD' }, 'nome_invalido'],
    ['shows cue', { ...MESA, show: 'Culto', cue: 'Pala\u0007vra' }, 'nome_invalido'],
  ]);
  // O administrador tem `todas`: alvo que não existe é recusado pela resolução do alvo, sem escrever.
  assert.deepEqual(await c.mesa('shows snapshot', { ...MESA, mesa: 'mesa-9', show: 'Culto', snapshot: 'Louvor' }),
    recusa({ estado: 'indisponivel', motivo: 'conexao_mesa_indisponivel' }));
  const fora = await preparado(t, { endereco: '192.168.0.10' });
  assert.deepEqual(await fora.mesa(...SNAPSHOT), recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }));
  const semListas = await preparar(t);
  assert.deepEqual(await semListas.mesa(...SNAPSHOT),
    recusa({ estado: 'indisponivel', motivo: 'lista_desconhecida' }));
  for (const alvo of [c, fora, semListas]) assert.deepEqual(await alvo.escritas(), []);
});

test('mudança do snapshot atual entre a leitura e o efeito é conflito sem enviar o comando', async (t) => {
  const c = await preparado(t);
  const porta = {
    async observarControles(pedido) {
      const retrato = await c.processamentos.observarControles(pedido);
      c.simulador.alterar('var.currentSnapshot', 'Abertura');
      await esperar(100);
      return retrato;
    },
    aplicarControle: c.processamentos.aplicarControle,
  };
  assert.deepEqual(await c.mesa(...SNAPSHOT, { porta }), recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), []);
});

test('carregamento sem confirmação fica desconhecido sem reenvio', { timeout: 40000 }, async (t) => {
  const c = await preparado(t, { atrasoMs: 300, prazoConfirmacaoMs: 50 });
  assert.equal((await c.mesa(...SNAPSHOT)).resultado.estado, 'resultado_desconhecido');
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), ['3:::LOADSNAPSHOT^Culto^Louvor']);
});
