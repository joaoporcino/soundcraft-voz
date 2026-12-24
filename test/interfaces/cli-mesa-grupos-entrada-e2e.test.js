import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APLICADO, conferirAcl, conferirDesfazer, conferirEscritas, conferirSemEco, preparar, quadros, recusa,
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
