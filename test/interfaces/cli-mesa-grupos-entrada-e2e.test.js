import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALVO, APLICADO, conferirAcl, conferirDesfazer, conferirEscritas, conferirLimites, conferirSemEco, PAR_CANAL,
  operadorRestrito, preparar, quadros, recusa,
} from '../fixtures/cli-mesa-controles.js';

const MESA = { mesa: 'mesa-1' };
const grupo = (nome, mute) => ({ ...MESA, grupo: nome, mute });
// O retrato de base não traz a máscara dos grupos; a mesa a envia como SETD `mgmask`.
const SEM_GRUPOS = { mgmask: 0 };
const TODOS = 2 ** 23;
const EFEITOS = 2 ** 22;
const GRUPOS = [
  ['grupo-mute definir', grupo('1', true)],
  ['grupo-mute definir', grupo('todos', true)],
  ['grupo-mute definir', grupo('efeitos', true)],
];
const QUADROS_GRUPOS = [['mgmask^1'], [`mgmask^${TODOS}`], [`mgmask^${EFEITOS}`]];

test('operador consulta os seis grupos de mute, todos e efeitos sem escrever', async (t) => {
  const c = await preparar(t, { sobrescritas: { mgmask: 2 + TODOS } });
  const { codigo, resultado } = await c.mesa('grupo-mute controles', MESA);
  assert.deepEqual([codigo, resultado.estado], [0, 'consultado']);
  assert.deepEqual(Object.fromEntries(Object.entries(resultado.controles).map(([nome, { mute }]) => [nome, mute])),
    { 1: false, 2: true, 3: false, 4: false, 5: false, 6: false, todos: true, efeitos: false });
  assert.deepEqual(await c.escritas(), []);
});

test('cada acionamento de grupo muda somente o seu bit da máscara', async (t) => {
  const c = await preparar(t, { sobrescritas: SEM_GRUPOS });
  await conferirEscritas(c, [
    ['grupo-mute definir', grupo('1', true), ['mgmask^1']],
    ['grupo-mute definir', grupo('6', true), ['mgmask^33']],
    ['grupo-mute definir', grupo('todos', true), [`mgmask^${33 + TODOS}`]],
    ['grupo-mute definir', grupo('efeitos', true), [`mgmask^${33 + TODOS + EFEITOS}`]],
    ['grupo-mute definir', grupo('1', false), [`mgmask^${32 + TODOS + EFEITOS}`]],
    ['grupo-mute definir', grupo('todos', false), [`mgmask^${32 + EFEITOS}`]],
  ]);
});

test('músico e dirigente não acionam nem consultam grupos de mute, e a mesa não é lida', async (t) => {
  const c = await preparar(t, { sobrescritas: SEM_GRUPOS });
  await conferirAcl(c, [...GRUPOS, ['grupo-mute controles', MESA]]);
});

test('grupo inexistente, valor omitido e máscara não observada não escrevem', async (t) => {
  const c = await preparar(t, { sobrescritas: SEM_GRUPOS });
  for (const campos of [grupo('7', true), { ...MESA, grupo: 'todos' }]) {
    assert.equal((await c.mesa('grupo-mute definir', campos)).codigo, 2);
  }
  assert.deepEqual(await c.escritas(), []);
  const semMascara = await preparar(t);
  assert.deepEqual(await semMascara.mesa('grupo-mute definir', grupo('todos', true)),
    recusa({ estado: 'indisponivel', motivo: 'valor_atual_desconhecido' }));
  assert.deepEqual(await semMascara.escritas(), []);
});

test('mudança de outro grupo antes do efeito é conflito sem escrever', async (t) => {
  const c = await preparar(t, { sobrescritas: SEM_GRUPOS });
  const porta = {
    async observarControles(pedido) {
      const retrato = await c.processamentos.observarControles(pedido);
      c.simulador.alterar('mgmask', 4);
      await new Promise((resolver) => setTimeout(resolver, 100));
      return retrato;
    },
    aplicarControle: c.processamentos.aplicarControle,
  };
  assert.deepEqual(await c.mesa('grupo-mute definir', grupo('1', true), { porta }), recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), []);
  // A leitura seguinte parte da máscara nova e a preserva.
  assert.deepEqual(await c.mesa('grupo-mute definir', grupo('1', true)), APLICADO);
  assert.deepEqual(await c.escritas(), quadros('mgmask^5'));
});

test('acionamento de grupo sem confirmação fica desconhecido sem reenvio', { timeout: 60000 }, async (t) => {
  await conferirSemEco(t, GRUPOS.map(([comando, campos], i) => [comando, campos, QUADROS_GRUPOS[i]]), SEM_GRUPOS);
});

test('desfazer restaura o grupo de mute acionado', async (t) => {
  const c = await preparar(t, { sobrescritas: SEM_GRUPOS });
  await conferirDesfazer(c, GRUPOS.map(([comando, campos]) => [comando, campos, ['mgmask^0']]));
});

// 6 / 63 é o 0 dB do retrato de base; 18 / 63 é o que o fork envia para 12 dB.
const ENTRADA = [
  ['canal ganho', { ...ALVO, 'ganho-db': 12 }],
  ['canal phantom', { ...ALVO, ligado: true }],
  ['canal solo', { ...ALVO, solo: true }],
  ['canal delay', { ...ALVO, 'atraso-ms': 20 }],
  ['canal inversao', { ...ALVO, invertido: true }],
];
const QUADROS_ENTRADA = [
  [`hw.0.gain^${18 / 63}`], ['hw.0.phantom^1'], ['i.0.solo^1'], ['i.0.delay^0.02'], ['i.0.invert^1'],
];

test('operador consulta ganho, phantom, solo, atraso e polaridade do canal', async (t) => {
  const c = await preparar(t);
  const { codigo, resultado } = await c.mesa('canal controles', ALVO);
  assert.equal(codigo, 0);
  const { pan_canal: pan, automix_canal: automix, nome_canal: nome, selecao_multipista: multipista, digitech_canal: digitech, ...entrada } = resultado.controles;
  assert.ok(pan && automix && nome && multipista && digitech);
  assert.deepEqual(entrada, {
    ganho_canal: { 'ganho-db': 0 }, phantom_canal: { ligado: false }, solo_canal: { solo: false },
    delay_canal: { 'atraso-ms': 0 }, inversao_canal: { invertido: false },
  });
  assert.deepEqual(resultado.limites.ganho_canal['ganho-db'],
    { tipo: 'numero', unidade: 'dB', minimo: -6, maximo: 57, passo: 0.1 });
  assert.deepEqual(await c.escritas(), []);
});

test('ganho, phantom, solo, atraso e polaridade escrevem somente o destino e o valor pedidos', async (t) => {
  const c = await preparar(t);
  await conferirEscritas(c, ENTRADA.map(([comando, campos], i) => [comando, campos, QUADROS_ENTRADA[i]]));
  await conferirEscritas(c, [['canal phantom', { ...ALVO, ligado: false }, ['hw.0.phantom^0']]]);
});

test('ganho e phantom seguem a entrada do patch e alcançam todos os canais ligados a ela', async (t) => {
  // Nenhum outro canal do retrato de base usa a entrada física hw.5.
  const c = await preparar(t, { sobrescritas: { 'i.0.src': 'hw.5', 'i.1.src': 'hw.5' } });
  const afetados = [ALVO, { ...ALVO, canal: 'canal-2' }];
  const aplicado = { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados } };
  await conferirEscritas(c, [
    ['canal phantom', { ...ALVO, ligado: true }, ['hw.5.phantom^1'], aplicado],
    ['canal ganho', { ...ALVO, 'ganho-db': 57 }, ['hw.5.gain^1'], aplicado],
  ]);
  const semConcessao = await preparar(t, { sobrescritas: { 'i.1.src': 'hw.0' } });
  const operador = operadorRestrito(semConcessao, [['phantom_canal_mesa', ALVO]]);
  assert.deepEqual(await semConcessao.mesa('canal phantom', { ...ALVO, ligado: true }, { operador }),
    recusa({ estado: 'negado' }));
  assert.deepEqual(await semConcessao.escritas(), []);
});

test('em par estéreo o solo alcança os dois canais e atraso, polaridade e phantom ficam no pedido', async (t) => {
  const c = await preparar(t, { sobrescritas: PAR_CANAL });
  await conferirEscritas(c, [
    ['canal solo', { ...ALVO, solo: true }, ['i.0.solo^1', 'i.1.solo^1'],
      { ...APLICADO, resultado: { estado: 'aplicado_simulado', afetados: [ALVO, { ...ALVO, canal: 'canal-2' }] } }],
    ['canal delay', { ...ALVO, 'atraso-ms': 250 }, ['i.0.delay^0.25']],
    ['canal inversao', { ...ALVO, invertido: true }, ['i.0.invert^1']],
    ['canal phantom', { ...ALVO, ligado: true }, ['hw.0.phantom^1']],
  ]);
});

test('músico e dirigente não alteram a entrada do canal, e a mesa não é lida', async (t) => {
  const c = await preparar(t);
  await conferirAcl(c, ENTRADA);
});

test('faixa, passo, valor omitido e canal sem entrada física recusam sem escrever', async (t) => {
  const c = await preparar(t);
  await conferirLimites(c, [
    ['canal ganho', { ...ALVO, 'ganho-db': 57.1 }, 'fora_da_faixa'],
    ['canal ganho', { ...ALVO, 'ganho-db': -6.1 }, 'fora_da_faixa'],
    ['canal ganho', { ...ALVO, 'ganho-db': 0.05 }, 'fora_do_passo'],
    ['canal delay', { ...ALVO, 'atraso-ms': 250.1 }, 'fora_da_faixa'],
    ['canal delay', { ...ALVO, 'atraso-ms': -1 }, 'fora_da_faixa'],
  ]);
  assert.equal((await c.mesa('canal phantom', ALVO)).codigo, 2);
  assert.deepEqual(await c.escritas(), []);
  const usb = await preparar(t, { sobrescritas: { 'i.0.src': 'ub.13' } });
  for (const [comando, campos] of ENTRADA.slice(0, 2)) {
    assert.deepEqual(await usb.mesa(comando, campos),
      recusa({ estado: 'indisponivel', motivo: 'sem_entrada_fisica' }), comando);
  }
  assert.deepEqual(await usb.escritas(), []);
});

test('mudança no patch antes do efeito é conflito e o phantom não é escrito', async (t) => {
  const c = await preparar(t);
  const porta = {
    async observarControles(pedido) {
      const retrato = await c.processamentos.observarControles(pedido);
      c.simulador.alterar('i.0.src', 'hw.7');
      await new Promise((resolver) => setTimeout(resolver, 100));
      return retrato;
    },
    aplicarControle: c.processamentos.aplicarControle,
  };
  assert.deepEqual(await c.mesa('canal phantom', { ...ALVO, ligado: true }, { porta }),
    recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), []);
});

test('ajustes de entrada sem confirmação ficam desconhecidos sem reenvio', { timeout: 90000 }, async (t) => {
  await conferirSemEco(t, ENTRADA.map(([comando, campos], i) => [comando, campos, QUADROS_ENTRADA[i]]));
});

test('desfazer restaura ganho, phantom, solo, atraso e polaridade', async (t) => {
  const c = await preparar(t);
  const voltas = [[`hw.0.gain^${6 / 63}`], ['hw.0.phantom^0'], ['i.0.solo^0'], ['i.0.delay^0'], ['i.0.invert^0']];
  await conferirDesfazer(c, ENTRADA.map(([comando, campos], i) => [comando, campos, voltas[i]]));
});
