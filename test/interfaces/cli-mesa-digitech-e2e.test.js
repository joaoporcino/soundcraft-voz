import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as esperar } from 'node:timers/promises';
import { ALVO, CANAIS, conferirAcl, conferirDesfazer, conferirLimites, preparar, recusa } from '../fixtures/cli-mesa-controles.js';

const COM_A_TERCEIRA = { canais: [...CANAIS, 'canal-3'] };
const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' }, stderr: '' };
const AJUSTE = ['canal digitech', { ...ALVO, ligado: true, ganho: 0.5, nivel: 0.25, graves: 50, medios: -50, agudos: 100 }];
const QUADROS = [
  '3:::SETD^i.0.digitech.enabled^1', '3:::SETD^i.0.digitech.gain^0.5', '3:::SETD^i.0.digitech.level^0.25',
  '3:::SETD^i.0.digitech.bass^0.75', '3:::SETD^i.0.digitech.mid^0.25', '3:::SETD^i.0.digitech.treble^1',
];

test('a consulta do canal mostra o DigiTech nas entradas 1 e 2 e o declara indisponível nas demais', async (t) => {
  const c = await preparar(t, COM_A_TERCEIRA);
  const um = (await c.mesa('canal controles', ALVO)).resultado;
  assert.deepEqual(um.controles.digitech_canal,
    { ligado: false, ganho: 0.75, nivel: 0.5, graves: 0, medios: 0, agudos: 0 });
  assert.deepEqual(um.limites.digitech_canal.graves,
    { tipo: 'numero', unidade: 'posição', minimo: -100, maximo: 100, passo: 0.1 });
  const tres = (await c.mesa('canal controles', { ...ALVO, canal: 'canal-3' })).resultado;
  assert.equal(tres.controles.digitech_canal, undefined);
  assert.equal(tres.indisponiveis.digitech_canal, 'canal_sem_digitech');
  assert.deepEqual(await c.escritas(), []);
});

test('o DigiTech escreve somente os campos pedidos e é desfeito', async (t) => {
  const c = await preparar(t);
  assert.deepEqual(await c.mesa(...AJUSTE), APLICADO);
  assert.deepEqual(await c.escritas(), QUADROS);
  const d = await preparar(t);
  await conferirDesfazer(d, [['canal digitech', { ...ALVO, graves: 50 }, ['i.0.digitech.bass^0.5']]]);
});

test('o DigiTech de entradas em par estéreo alcança os dois lados', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'i.0.stereoIndex': 0, 'i.1.stereoIndex': 1 } });
  assert.equal((await c.mesa('canal digitech', { ...ALVO, ligado: true })).resultado.estado, 'aplicado_simulado');
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.digitech.enabled^1', '3:::SETD^i.1.digitech.enabled^1']);
});

test('DigiTech sem permissão, fora da faixa, em outra entrada e fora do loopback não envia comando', async (t) => {
  const c = await preparar(t, COM_A_TERCEIRA);
  await conferirAcl(c, [AJUSTE]);
  await conferirLimites(c, [['canal digitech', { ...ALVO, graves: 101 }, 'fora_da_faixa'],
    ['canal digitech', { ...ALVO, ganho: 1.5 }, 'fora_da_faixa']]);
  assert.deepEqual(await c.mesa('canal digitech', { ...ALVO, canal: 'canal-3', ligado: true }),
    recusa({ estado: 'indisponivel', motivo: 'canal_sem_digitech' }));
  const fora = await preparar(t, { endereco: '192.168.0.10' });
  assert.deepEqual(await fora.mesa(...AJUSTE), recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }));
  for (const alvo of [c, fora]) assert.deepEqual(await alvo.escritas(), []);
});

test('mudança do DigiTech entre a leitura e o efeito é conflito e sem confirmação não há reenvio',
  { timeout: 40000 }, async (t) => {
    const c = await preparar(t);
    const porta = {
      async observarControles(pedido) {
        const retrato = await c.processamentos.observarControles(pedido);
        c.simulador.alterar('i.0.digitech.gain', 0.1);
        await esperar(100);
        return retrato;
      },
      aplicarControle: c.processamentos.aplicarControle,
    };
    assert.deepEqual(await c.mesa(...AJUSTE, { porta }), recusa({ estado: 'conflito' }));
    assert.deepEqual(await c.escritas(), []);

    const lento = await preparar(t, { atrasoMs: 300, prazoConfirmacaoMs: 50 });
    assert.equal((await lento.mesa(...AJUSTE)).resultado.estado, 'resultado_desconhecido');
    lento.simulador.derrubarClientes();
    await esperar(2600);
    assert.deepEqual(await lento.escritas(), QUADROS);
  });
