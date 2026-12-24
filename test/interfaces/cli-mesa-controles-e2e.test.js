import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { DBToFaderValue } from 'soundcraft-ui-fork';
import {
  ALVO, APLICADO, conferirAcl, conferirDesfazer, conferirEscritas, conferirLimites, conferirSemEco, ENVIO,
  PAR_AUX, PAR_CANAL, operadorRestrito, preparar, quadros, recusa,
} from '../fixtures/cli-mesa-controles.js';

const CLI = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const PAN_E_PREPOS = [
  ['canal pan', { ...ALVO, posicao: 0 }],
  ['envio pan', { ...ENVIO, posicao: -50 }],
  ['envio pre-pos', { ...ENVIO, pos: true }],
];

test('operador consulta pan do canal e pan e pré/pós do envio sem escrever', async (t) => {
  const c = await preparar(t);
  const canal = await c.mesa('canal controles', ALVO);
  assert.deepEqual([canal.codigo, canal.resultado.estado], [0, 'consultado']);
  assert.deepEqual(canal.resultado.controles.pan_canal, { posicao: -35.8 });
  assert.deepEqual(canal.resultado.limites.pan_canal.posicao,
    { tipo: 'numero', unidade: 'posição', minimo: -100, maximo: 100, passo: 0.2 });
  const envio = await c.mesa('envio controles', ENVIO);
  assert.deepEqual(envio.resultado.controles, { prepos_envio: { pos: false } });
  assert.deepEqual(envio.resultado.indisponiveis, { pan_envio: 'aux_sem_par_estereo' });
  assert.deepEqual(await c.escritas(), []);
});

test('pan do canal e pré/pós do envio escrevem somente o destino e o valor pedidos', async (t) => {
  const c = await preparar(t);
  await conferirEscritas(c, [
    ['canal pan', { ...ALVO, posicao: 0 }, ['i.0.pan^0.5']],
    ['canal pan', { ...ALVO, posicao: -100 }, ['i.0.pan^0']],
    ['canal pan', { ...ALVO, posicao: 50 }, ['i.0.pan^0.75']],
    ['envio pre-pos', { ...ENVIO, pos: true }, ['i.0.aux.0.post^1']],
    ['envio pre-pos', { ...ENVIO, pos: false }, ['i.0.aux.0.post^0']],
  ]);
});

test('AUX em par estéreo recebe o pan do envio nos dois lados e o pré/pós alcança o par de canais', async (t) => {
  const c = await preparar(t, { sobrescritas: { ...PAR_AUX, ...PAR_CANAL } });
  const lados = [{ ...ENVIO }, { ...ENVIO, saida: 'aux-2' }];
  const canais = [...lados, ...lados.map((alvo) => ({ ...alvo, canal: 'canal-2' }))];
  await conferirEscritas(c, [
    ['envio pan', { ...ENVIO, posicao: -50 }, ['i.0.aux.0.pan^0.25', 'i.0.aux.1.pan^0.25'],
      { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados: lados } }],
    ['envio pre-pos', { ...ENVIO, pos: true },
      ['i.0.aux.0.post^1', 'i.1.aux.0.post^1', 'i.0.aux.1.post^1', 'i.1.aux.1.post^1'],
      { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados: canais } }],
    // O pan principal fica no canal pedido, mesmo com o par vinculado.
    ['canal pan', { ...ALVO, posicao: 100 }, ['i.0.pan^1']],
  ]);
});

test('par sem permissão em algum lado alcançado é negado sem escrever', async (t) => {
  for (const { canais, saidas } of [
    { canais: ['canal-1', 'canal-2'], saidas: ['aux-1'] }, { canais: ['canal-1'], saidas: ['aux-1', 'aux-2'] },
  ]) {
    const c = await preparar(t, { sobrescritas: { ...PAR_AUX, ...PAR_CANAL } });
    const operador = operadorRestrito(c, canais.flatMap((canal) => saidas
      .map((saida) => ['prepos_envio_mesa', { mesa: 'mesa-1', canal, saida }])));
    assert.deepEqual(await c.mesa('envio pre-pos', { ...ENVIO, pos: true }, { operador }), recusa({ estado: 'negado' }));
    assert.deepEqual(await c.escritas(), []);
  }
});

test('músico e dirigente não alteram nem consultam pan e pré/pós, e a mesa não é lida', async (t) => {
  const c = await preparar(t);
  await conferirAcl(c, [...PAN_E_PREPOS, ['canal controles', ALVO], ['envio controles', ENVIO]]);
});

test('pan fora da faixa ou do passo e envio sem suporte recusam sem escrever', async (t) => {
  const c = await preparar(t);
  await conferirLimites(c, [
    ['canal pan', { ...ALVO, posicao: 101 }, 'fora_da_faixa'],
    ['canal pan', { ...ALVO, posicao: -100.2 }, 'fora_da_faixa'],
    ['canal pan', { ...ALVO, posicao: 0.3 }, 'fora_do_passo'],
  ]);
  assert.deepEqual(await c.mesa('envio pan', { ...ENVIO, posicao: 0 }),
    recusa({ estado: 'escopo_negado', motivo: 'aux_sem_par_estereo' }));
  const operador = operadorRestrito(c, ['canal-1', 'canal-2']
    .map((canal) => ['pan_canal_mesa', { mesa: 'mesa-1', canal }]));
  assert.deepEqual(await c.mesa('canal pan', { ...ALVO, canal: 'canal-3', posicao: 0 }, { operador }),
    recusa({ estado: 'negado' }));
  assert.deepEqual(await c.escritas(), []);
});

test('vínculo desconhecido e AUX em modo matriz recusam o envio sem escrever', async (t) => {
  for (const [sobrescritas, motivo] of [
    [{ 'a.0.stereoIndex': 0 }, 'vinculo_desconhecido'],
    [{ 'i.0.stereoIndex': 7 }, 'vinculo_desconhecido'],
    [{ 'a.0.matrix': 1 }, 'aux_em_modo_matriz'],
  ]) {
    const c = await preparar(t, { sobrescritas });
    assert.deepEqual(await c.mesa('envio pre-pos', { ...ENVIO, pos: true }),
      recusa({ estado: 'escopo_negado', motivo }));
    assert.deepEqual(await c.escritas(), []);
  }
});

test('mudança na mesa entre a leitura e o efeito é conflito sem escrever o controle', async (t) => {
  const c = await preparar(t);
  const porta = {
    async observarControles(pedido) {
      const retrato = await c.processamentos.observarControles(pedido);
      c.simulador.alterar('i.0.pan', 0.9);
      await esperar(100);
      return retrato;
    },
    aplicarControle: c.processamentos.aplicarControle,
  };
  assert.deepEqual(await c.mesa('canal pan', { ...ALVO, posicao: 0 }, { porta }), recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), []);
});

test('pan e pré/pós sem confirmação ficam desconhecidos sem reenvio', { timeout: 40000 }, async (t) => {
  await conferirSemEco(t, [
    ['canal pan', { ...ALVO, posicao: 0 }, ['i.0.pan^0.5']],
    ['envio pan', { ...ENVIO, posicao: -50 }, ['i.0.aux.0.pan^0.25', 'i.0.aux.1.pan^0.25']],
    ['envio pre-pos', { ...ENVIO, pos: true },
      ['i.0.aux.0.post^1', 'i.0.aux.1.post^1']],
  ], PAR_AUX);
});

test('desfazer restaura pan do canal, pan do envio e pré/pós', async (t) => {
  const c = await preparar(t, { sobrescritas: PAR_AUX });
  await conferirDesfazer(c, [
    ['canal pan', { ...ALVO, posicao: 0 }, ['i.0.pan^0.321']],
    ['envio pan', { ...ENVIO, posicao: -50 }, ['i.0.aux.0.pan^0.5', 'i.0.aux.1.pan^0.5']],
    ['envio pre-pos', { ...ENVIO, pos: true }, ['i.0.aux.0.post^0', 'i.0.aux.1.post^0']],
  ]);
});

test('controle e processamento sem emissão não mudam o desfazer', async (t) => {
  const c = await preparar(t);
  const pan = { ...ALVO, posicao: 0 };
  const gate = { ...ALVO, 'limiar-db': -42 };
  for (const [comando, campos, volta] of [
    ['canal pan', pan, 'i.0.pan^0.321'],
    ['canal gate', gate, 'i.0.gate.thresh^0'],
  ]) {
    assert.deepEqual(await c.mesa(comando, campos), APLICADO, comando);
    const antes = (await c.escritas()).length;
    const estados = [];
    for (const [outro, pedido, opcoes] of [
      ['canal pan', { ...ALVO, posicao: comando === 'canal pan' ? 0 : -35.8 }], ['canal pan', { ...ALVO, posicao: 200 }], ['canal pan', pan, { operador: 'musico' }],
      ['canal gate', { ...ALVO, 'limiar-db': comando === 'canal gate' ? -42 : '-infinito' }],
      ['canal gate', { ...ALVO, 'limiar-db': 90 }],
    ]) {
      estados.push((await c.mesa(outro, pedido, opcoes)).resultado?.estado ?? 'uso');
    }
    assert.ok(estados.every((estado) => ['sem_alteracao', 'invalido', 'negado', 'uso'].includes(estado)), String(estados));
    assert.equal((await c.escritas()).length, antes, comando);
    assert.deepEqual(await c.cli(['mesa', 'desfazer']), APLICADO, comando);
    assert.deepEqual((await c.escritas()).slice(antes), quadros(volta), comando);
  }
});

test('mesa cadastrada fora do loopback não é aberta pelos controles', async (t) => {
  const c = await preparar(t, { endereco: '192.168.0.10' });
  assert.deepEqual(await c.mesa('canal pan', { ...ALVO, posicao: 0 }),
    recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }));
  assert.deepEqual(await c.escritas(), []);
});

test('o executável ajusta o pan do canal na mesa simulada com a conexão cadastrada', { timeout: 20000 }, async (t) => {
  const c = await preparar(t);
  const filho = spawn(process.execPath, [CLI, 'mesa', 'canal', 'pan', '--mesa', 'mesa-1', '--canal', 'canal-1',
    '--posicao', '0', '--json'], {
    env: { ...process.env, SOUNDCRAFT_BANCO: c.arquivo, SOUNDCRAFT_OPERADOR: 'operador' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  filho.stdout.on('data', (x) => { stdout += x; });
  const [codigo] = await once(filho, 'close');
  assert.deepEqual([codigo, JSON.parse(stdout)], [0, { estado: 'aplicado_simulado' }]);
  assert.deepEqual(await c.escritas(), quadros('i.0.pan^0.5'));
});

const FX = { ...ALVO, efeito: 'fx-1' };
const RETORNO = { mesa: 'mesa-1', efeito: 'fx-1' };
const DELAY = { mesa: 'mesa-1', efeito: 'fx-2' };
const COM_DELAY = { 'f.1.fxtype': 1 };
// Valores normalizados que o fork envia para -10 dB e 0 dB.
const MENOS_10_DB = DBToFaderValue(-10);
const ZERO_DB = DBToFaderValue(0);
const EFEITOS = [
  ['envio-fx nivel', { ...FX, 'nivel-db': -10 }],
  ['envio-fx mute', { ...FX, mute: true }],
  ['envio-fx pre-pos', { ...FX, pos: false }],
  ['efeito nivel', { ...RETORNO, 'nivel-db': -10 }],
  ['efeito mute', { ...RETORNO, mute: true }],
  ['efeito parametro', { ...RETORNO, algoritmo: 'reverb', parametro1: 0.25 }],
  ['efeito bpm', { ...DELAY, bpm: 90 }],
];
const QUADROS_EFEITOS = [
  [`i.0.fx.0.value^${MENOS_10_DB}`], ['i.0.fx.0.mute^1'], ['i.0.fx.0.post^0'],
  [`f.0.mix^${MENOS_10_DB}`], ['f.0.mute^1'], ['f.0.par1^0.25'], ['f.1.bpm^90'],
];

test('operador consulta o envio para efeito e o algoritmo, parâmetros e retorno do efeito', async (t) => {
  const c = await preparar(t);
  const envio = await c.mesa('envio-fx controles', FX);
  assert.deepEqual([envio.codigo, envio.resultado.estado], [0, 'consultado']);
  assert.deepEqual(Object.keys(envio.resultado.controles), ['nivel_envio_fx', 'mute_envio_fx', 'prepos_envio_fx']);
  assert.deepEqual(envio.resultado.controles.prepos_envio_fx, { pos: true });
  const efeito = (await c.mesa('efeito controles', RETORNO)).resultado;
  assert.equal(efeito.algoritmo, 'reverb');
  assert.deepEqual(efeito.controles.parametros_fx,
    { parametro1: 0.5, parametro2: 0.4, parametro3: 0.5, parametro4: 1, parametro5: 0, parametro6: 0 });
  assert.deepEqual(efeito.controles.mute_retorno_fx, { mute: false });
  assert.deepEqual(efeito.indisponiveis, { bpm_fx: 'algoritmo_sem_bpm' });
  assert.deepEqual(efeito.limites.bpm_fx, undefined);
  assert.deepEqual(await c.escritas(), []);
});

test('envio, retorno, parâmetro e BPM de efeito escrevem somente o destino e o valor pedidos', async (t) => {
  const c = await preparar(t, { sobrescritas: COM_DELAY });
  await conferirEscritas(c, EFEITOS.map(([comando, campos], i) => [comando, campos, QUADROS_EFEITOS[i]]));
  await conferirEscritas(c, [
    ['efeito parametro', { ...RETORNO, algoritmo: 'reverb', parametro2: 0, parametro6: 1 },
      ['f.0.par2^0', 'f.0.par6^1']],
    ['efeito nivel', { ...RETORNO, 'nivel-db': 0 }, [`f.0.mix^${ZERO_DB}`]],
  ]);
});

test('o envio para efeito de canal em par escreve e autoriza os dois lados', async (t) => {
  const c = await preparar(t, { sobrescritas: PAR_CANAL });
  const afetados = [FX, { ...FX, canal: 'canal-2' }];
  await conferirEscritas(c, [['envio-fx mute', { ...FX, mute: true }, ['i.0.fx.0.mute^1', 'i.1.fx.0.mute^1'],
    { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados } }]]);
  const semPar = await preparar(t, { sobrescritas: PAR_CANAL });
  const operador = operadorRestrito(semPar, [['mute_envio_fx_mesa', FX]]);
  assert.deepEqual(await semPar.mesa('envio-fx mute', { ...FX, mute: true }, { operador }),
    recusa({ estado: 'negado' }));
  assert.deepEqual(await semPar.escritas(), []);
});

test('músico e dirigente não alteram nem consultam efeitos, e a mesa não é lida', async (t) => {
  const c = await preparar(t, { sobrescritas: COM_DELAY });
  await conferirAcl(c, [...EFEITOS, ['envio-fx controles', FX], ['efeito controles', RETORNO]]);
});

test('faixa, algoritmo divergente, BPM sem delay e algoritmo desconhecido recusam sem escrever', async (t) => {
  const c = await preparar(t);
  await conferirLimites(c, [
    ['envio-fx nivel', { ...FX, 'nivel-db': 10.1 }, 'fora_da_faixa'],
    ['efeito nivel', { ...RETORNO, 'nivel-db': -90.5 }, 'fora_da_faixa'],
    ['efeito parametro', { ...RETORNO, algoritmo: 'reverb', parametro1: 1.001 }, 'fora_da_faixa'],
    ['efeito parametro', { ...RETORNO, algoritmo: 'reverb', parametro1: 0.0005 }, 'fora_do_passo'],
    ['efeito parametro', { ...RETORNO, algoritmo: 'delay', parametro1: 0.2 }, 'algoritmo_divergente'],
    ['efeito parametro', { ...RETORNO, algoritmo: 'reverb' }, 'sem_campos'],
  ]);
  assert.deepEqual(await c.mesa('efeito bpm', { ...RETORNO, bpm: 90 }),
    recusa({ estado: 'indisponivel', motivo: 'algoritmo_sem_bpm' }));
  const semAlgoritmo = await preparar(t, { sobrescritas: { 'f.0.fxtype': -1 } });
  assert.deepEqual(await semAlgoritmo.mesa('efeito parametro', { ...RETORNO, algoritmo: 'reverb', parametro1: 0.2 }),
    recusa({ estado: 'indisponivel', motivo: 'algoritmo_desconhecido' }));
  const delay = await preparar(t, { sobrescritas: COM_DELAY });
  await conferirLimites(delay, [
    ['efeito bpm', { ...DELAY, bpm: 401 }, 'fora_da_faixa'],
    ['efeito bpm', { ...DELAY, bpm: 90.5 }, 'fora_do_passo'],
  ]);
  assert.deepEqual(await c.escritas(), []);
  assert.deepEqual(await semAlgoritmo.escritas(), []);
});

test('escritas de efeito sem confirmação ficam desconhecidas sem reenvio', { timeout: 90000 }, async (t) => {
  await conferirSemEco(t, EFEITOS.map(([comando, campos], i) => [comando, campos, QUADROS_EFEITOS[i]]), COM_DELAY);
});

test('desfazer restaura envio, retorno, parâmetro e BPM de efeito', async (t) => {
  const c = await preparar(t, { sobrescritas: { ...COM_DELAY, 'i.0.fx.0.value': ZERO_DB, 'f.0.mix': 0 } });
  const voltas = [
    [`i.0.fx.0.value^${ZERO_DB}`], ['i.0.fx.0.mute^0'], ['i.0.fx.0.post^1'],
    ['f.0.mix^0'], ['f.0.mute^0'], ['f.0.par1^0.5'], ['f.1.bpm^120'],
  ];
  await conferirDesfazer(c, EFEITOS.map(([comando, campos], i) => [comando, campos, voltas[i]]));
});
