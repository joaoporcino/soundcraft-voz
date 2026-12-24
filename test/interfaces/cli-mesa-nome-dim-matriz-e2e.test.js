import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as esperar } from 'node:timers/promises';
import { DBToFaderValue } from 'soundcraft-ui-fork';
import {
  ALVO, APLICADO, conferirAcl, conferirDesfazer, conferirEscritas, conferirLimites, conferirSemEco, PAR_AUX,
  preparar, quadros, recusa,
} from '../fixtures/cli-mesa-controles.js';

const MESA = { mesa: 'mesa-1' };
const SAIDA = { mesa: 'mesa-1', saida: 'aux-3' };
const MATRIZ = { 'a.2.matrix': 1 };
const DA_PRINCIPAL = { ...SAIDA, fonte: 'principal' };
const SEM_VOLTA = { ...APLICADO, resultado: { estado: 'aplicado_simulado', sem_desfazer: true } };
const MENOS_10_DB = DBToFaderValue(-10);
const PEDIDOS = [
  ['canal nome', { ...ALVO, nome: 'voz' }],
  ['dim definir', { ...MESA, ligado: true }],
  ['matriz-envio definir', { ...DA_PRINCIPAL, 'nivel-db': -10 }],
  ['matriz-envio definir', { ...SAIDA, fonte: 'aux-1', mute: true }],
  ['matriz-envio definir', { ...SAIDA, fonte: 'sub-2', 'pos-processamento': false }],
];
const QUADROS = [
  ['SETS^i.0.name^VOZ'], ['SETD^m.dim^1'], [`SETD^m.mtx.2.value^${MENOS_10_DB}`], ['SETD^a.0.mtx.2.mute^1'],
  ['SETD^s.1.mtx.2.postproc^0'],
];
const escritos = (lista) => lista.map((quadro) => `3:::${quadro}`);
const CONSULTAS = [
  ['matriz controles', SAIDA], ['matriz-envio controles', DA_PRINCIPAL],
];
const MODO = ['matriz modo', { ...SAIDA, matriz: true }];

test('consultas mostram o nome, o dim e a matriz com o valor atual e o limite, sem escrever', async (t) => {
  const c = await preparar(t, { sobrescritas: MATRIZ });
  const canal = (await c.mesa('canal controles', ALVO)).resultado;
  assert.deepEqual([canal.controles.nome_canal, canal.limites.nome_canal.nome],
    [{ nome: '' }, { tipo: 'texto', maximo: 20 }]);
  assert.deepEqual((await c.mesa('geral controles', MESA)).resultado.controles.dim, { ligado: false });
  assert.deepEqual((await c.mesa('matriz controles', SAIDA)).resultado.controles.modo_matriz, { matriz: true });
  const envio = (await c.mesa('matriz-envio controles', DA_PRINCIPAL)).resultado;
  assert.deepEqual(envio.controles.envio_matriz, { 'nivel-db': '-infinito', mute: false, 'pos-processamento': true });
  assert.deepEqual(envio.indisponiveis, { pan_matriz: 'aux_sem_par_estereo' });
  assert.deepEqual(envio.limites.envio_matriz['nivel-db'],
    { tipo: 'numero', unidade: 'dB', minimo: -90, maximo: 10, passo: 0.1, silencio: true });
  assert.deepEqual(await c.escritas(), []);
});

test('nome, dim, envios e modo da matriz escrevem somente o quadro pedido', async (t) => {
  const c = await preparar(t, { sobrescritas: MATRIZ });
  let antes = 0;
  for (const [i, [comando, campos]] of PEDIDOS.entries()) {
    assert.deepEqual(await c.mesa(comando, campos), APLICADO, comando);
    const escritas = await c.escritas();
    assert.deepEqual(escritas.slice(antes), escritos(QUADROS[i]), comando);
    antes = escritas.length;
    assert.equal((await c.mesa(comando, campos)).resultado.estado, 'sem_alteracao', comando);
    assert.equal((await c.escritas()).length, antes, comando);
  }
  assert.deepEqual(await c.mesa('matriz modo', { ...SAIDA, saida: 'aux-1', matriz: true }), SEM_VOLTA);
  assert.deepEqual((await c.escritas()).slice(antes), quadros('a.0.matrix^1'));
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }));
});

test('matriz em par estéreo escreve e autoriza os dois lados, e o pan só existe em par', async (t) => {
  const PAR = { 'a.2.stereoIndex': 0, 'a.3.stereoIndex': 1, 'a.2.matrix': 1, 'a.3.matrix': 1 };
  const c = await preparar(t, { sobrescritas: { ...PAR, ...PAR_AUX } });
  const fonte = { ...SAIDA, fonte: 'aux-1' };
  const afetados = [fonte, { ...fonte, saida: 'aux-4' }];
  const aplicado = { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados } };
  await conferirEscritas(c, [
    ['matriz-envio definir', { ...fonte, mute: true },
      ['a.0.mtx.2.mute^1', 'a.1.mtx.2.mute^1', 'a.0.mtx.3.mute^1', 'a.1.mtx.3.mute^1'], aplicado],
    ['matriz-envio pan', { ...fonte, posicao: -50 }, ['a.0.mtx.2.pan^0.25', 'a.0.mtx.3.pan^0.25'], aplicado],
  ]);
});

test('sem permissão, alvo inexistente, nome inválido, fora da matriz e fora do loopback não escrevem', async (t) => {
  const c = await preparar(t, { sobrescritas: MATRIZ });
  await conferirAcl(c, [...PEDIDOS, ...CONSULTAS, MODO]);
  // O administrador tem `todas`: alvo que não existe é recusado pela resolução do alvo, sem escrever.
  for (const [comando, campos, motivo] of [
    ['canal nome', { ...ALVO, canal: 'canal-25', nome: 'x' }, 'canal_nao_resolvido'],
    ['matriz modo', { ...SAIDA, saida: 'aux-99', matriz: true }, 'saida_nao_resolvida'],
    ['matriz-envio definir', { ...SAIDA, saida: 'principal', fonte: 'principal', mute: true }, 'saida_nao_resolvida'],
  ]) assert.deepEqual(await c.mesa(comando, campos), recusa({ estado: 'indisponivel', motivo }), comando);
  await conferirLimites(c, [
    ['canal nome', { ...ALVO, nome: 'A^B' }, 'nome_invalido'],
    ['canal nome', { ...ALVO, nome: 'linha\nnova' }, 'nome_invalido'],
    ['canal nome', { ...ALVO, nome: 'um nome com mais de vinte letras' }, 'nome_invalido'],
    ['matriz-envio definir', { ...DA_PRINCIPAL, 'nivel-db': 11 }, 'fora_da_faixa'],
  ]);
  for (const [campos, motivo, estado] of [
    [{ ...SAIDA, saida: 'aux-1', fonte: 'principal', mute: true }, 'aux_fora_do_modo_matriz', 'escopo_negado'],
    [{ ...SAIDA, fonte: 'aux-3', mute: true }, 'fonte_invalida', 'indisponivel'],
  ]) assert.deepEqual(await c.mesa('matriz-envio definir', campos), recusa({ estado, motivo }));
  const fora = await preparar(t, { endereco: '192.168.0.10' });
  for (const [comando, campos] of [...PEDIDOS, MODO]) {
    assert.deepEqual(await fora.mesa(comando, campos),
      recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }), comando);
  }
  assert.deepEqual(await c.escritas(), []);
  assert.deepEqual(await fora.escritas(), []);
});

test('mudança entre a leitura e o efeito no nome, no dim ou na matriz é conflito sem escrever', async (t) => {
  for (const [comando, campos, chave, valor] of [
    ['canal nome', { ...ALVO, nome: 'voz' }, 'i.0.name', 'OUTRO'],
    ['dim definir', { ...MESA, ligado: true }, 'm.dim', 1],
    ['matriz-envio definir', { ...DA_PRINCIPAL, mute: true }, 'a.2.matrix', 0],
  ]) {
    const c = await preparar(t, { sobrescritas: MATRIZ });
    const porta = {
      async observarControles(pedido) {
        const retrato = await c.processamentos.observarControles(pedido);
        c.simulador.alterar(chave, valor);
        await esperar(100);
        return retrato;
      },
      aplicarControle: c.processamentos.aplicarControle,
    };
    const { resultado } = await c.mesa(comando, campos, { porta });
    assert.equal(resultado.estado, chave === 'a.2.matrix' ? 'indisponivel' : 'conflito', comando);
    assert.deepEqual(await c.escritas(), []);
  }
});

test('nome, dim e matriz sem confirmação ficam desconhecidos sem reenvio', { timeout: 90000 }, async (t) => {
  await conferirSemEco(t, [
    ['dim definir', { ...MESA, ligado: true }, ['m.dim^1']],
    ['matriz-envio definir', { ...DA_PRINCIPAL, mute: true }, ['m.mtx.2.mute^1']],
  ], MATRIZ);
  const c = await preparar(t, { atrasoMs: 400, prazoConfirmacaoMs: 50 });
  assert.equal((await c.mesa('canal nome', { ...ALVO, nome: 'voz' })).resultado.estado, 'resultado_desconhecido');
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), ['3:::SETS^i.0.name^VOZ']);
});

test('desfazer restaura o dim e os envios da matriz', async (t) => {
  const c = await preparar(t, { sobrescritas: MATRIZ });
  await conferirDesfazer(c, [
    ['dim definir', { ...MESA, ligado: true }, ['m.dim^0']],
    ['matriz-envio definir', { ...SAIDA, fonte: 'aux-1', mute: true }, ['a.0.mtx.2.mute^0']],
  ]);
  await c.mesa('canal nome', { ...ALVO, nome: 'voz' });
  assert.equal((await c.cli(['mesa', 'desfazer'])).resultado.estado, 'aplicado_simulado');
  assert.equal((await c.escritas()).at(-1), '3:::SETS^i.0.name^');
});
