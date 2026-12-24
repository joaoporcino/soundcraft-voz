import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { criarComposicaoPortasMesa } from '../../src/composicao/portas-mesa.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const ENVIO = { mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' };
const CANAL = { mesa: 'mesa-1', canal: 'canal-1' };
const BASE = { 'i.0.aux.0.value': 0.5, 'i.0.aux.0.mute': 0, 'i.0.gate.thresh': 0, 'i.0.pan': 0.321 };
const NIVEL = '3:::SETD^i.0.aux.0.value^0.4';
const FILTRO = '3:::SETD^i.0.gate.thresh^0.5';

async function preparar(t, { prazoConfirmacaoMs = 2000, ...mesa } = {}) {
  const simulador = criarMesaUiSimulada({ sobrescritas: BASE, ...mesa });
  const porta = await simulador.listen();
  const portas = criarComposicaoPortasMesa({
    consultarConexao: () => ({ endereco: `127.0.0.1:${porta}` }), prazoObservacaoMs: 2000, prazoConfirmacaoMs,
  });
  t.after(async () => {
    await portas.encerrar();
    await simulador.close();
  });
  const { mesaOperacoes, processamentos } = portas;
  // Cada preparação lê a mesa e devolve a emissão, para que duas possam sair juntas.
  const nivel = async (valor = 40) => {
    const { revisao } = await mesaOperacoes.observar(ENVIO);
    return () => mesaOperacoes.aplicarNivel({ alvo: ENVIO, nivel: { valor, unidade: 'pontos' }, revisao });
  };
  const mute = async () => {
    const { revisao } = await mesaOperacoes.observar(ENVIO);
    return () => mesaOperacoes.aplicarMute({ alvo: ENVIO, mute: true, revisao });
  };
  const filtro = async () => {
    const retrato = await processamentos.observar(CANAL);
    return async () => (await processamentos.aplicar({
      alvo: CANAL, canais: retrato.canais, processamento: 'gate', valores: { 'limiar-db': -42 },
      revisao: retrato.revisoes.gate,
    })).estado;
  };
  const controle = (nome, alvo, valores) => async () => {
    const item = { nome, controle: nome, alvo };
    const { revisao } = await processamentos.observarControles({ itens: [item] });
    return async () => (await processamentos.aplicarControle({ item, valores, revisao })).estado;
  };
  const pan = controle('pan_canal', CANAL, { posicao: 0 });
  const player = controle('player', { mesa: 'mesa-1' }, { estado: 'tocando' });
  const comandos = async () => { await esperar(60); return [...simulador.comandos]; };
  const ate = async (condicao) => {
    for (let vez = 0; vez < 1000 && !condicao(); vez += 1) await esperar(5);
    assert.ok(condicao());
  };
  return { simulador, portas, mesaOperacoes, processamentos, nivel, mute, filtro, pan, player, comandos, ate };
}

test('as duas portas usam no máximo um par de conexões por mesa', async (t) => {
  const c = await preparar(t);
  assert.equal(await (await c.nivel())(), 'aplicado_simulado');
  assert.equal(await (await c.filtro())(), 'aplicado_simulado');
  await c.ate(() => c.simulador.clientes >= 2);
  await esperar(100);
  assert.equal(c.simulador.clientes, 2);
});

test('nível e filtro pedidos juntos saem em dois quadros e cada um confirma o seu', async (t) => {
  const c = await preparar(t);
  const emissoes = [await c.nivel(), await c.filtro()];
  assert.deepEqual(await Promise.all(emissoes.map((emitir) => emitir())), ['aplicado_simulado', 'aplicado_simulado']);
  assert.deepEqual(await c.comandos(), [NIVEL, FILTRO]);
});

test('o repasse de uma emissão não confirma a outra', async (t) => {
  const c = await preparar(t, { semRepasse: true, prazoConfirmacaoMs: 600 });
  const emissoes = [await c.nivel(), await c.filtro()];
  const respostas = Promise.all(emissoes.map((emitir) => emitir()));
  await c.ate(() => c.simulador.comandos.length === 2);
  c.simulador.alterar('i.0.aux.0.value', 0.4);
  assert.deepEqual(await respostas, ['aplicado_simulado', 'resultado_desconhecido']);
  assert.deepEqual(await c.comandos(), [NIVEL, FILTRO]);
});

test('chave com emissão em andamento recusa outro pedido com conflito sem quadro', async (t) => {
  const c = await preparar(t, { atrasoMs: 150 });
  const emissoes = [await c.nivel(40), await c.nivel(30)];
  assert.deepEqual(await Promise.all(emissoes.map((emitir) => emitir())), ['aplicado_simulado', 'conflito']);
  const filtros = [await c.filtro(), await c.filtro()];
  assert.deepEqual(await Promise.all(filtros.map((emitir) => emitir())), ['aplicado_simulado', 'conflito']);
  assert.deepEqual(await c.comandos(), [NIVEL, FILTRO]);
  // Terminada a confirmação, a chave volta a aceitar pedido.
  assert.equal(await (await c.nivel(30))(), 'aplicado_simulado');
});

test('queda durante cada tipo de emissão fica desconhecida sem reenvio', { timeout: 60000 }, async (t) => {
  for (const tipo of ['nivel', 'mute', 'filtro', 'pan', 'player']) {
    const c = await preparar(t, { semRepasse: true });
    const resposta = (await c[tipo]())();
    await c.ate(() => c.simulador.comandos.length === 1);
    c.simulador.derrubarClientes();
    assert.equal(await resposta, 'resultado_desconhecido', tipo);
    // O fork reconecta em 2 s; o que ele tivesse enfileirado sairia aqui.
    await esperar(2600);
    assert.equal((await c.comandos()).length, 1, tipo);
    await c.portas.encerrar();
  }
});

test('encerrar uma porta mantém a outra e encerrar a composição fecha tudo', async (t) => {
  const c = await preparar(t);
  assert.equal(await (await c.filtro())(), 'aplicado_simulado');
  assert.equal(await (await c.nivel())(), 'aplicado_simulado');
  await c.processamentos.encerrar();
  assert.equal(await (await c.mute())(), 'aplicado_simulado');
  assert.equal(c.simulador.clientes, 2);
  await c.portas.encerrar();
  await c.ate(() => c.simulador.clientes === 0);
});

const SCRIPT = `
  const { comporPortaTerminal } = await import(${JSON.stringify(new URL('../../src/interfaces/tui-entrada.js', import.meta.url).href)});
  const { porta, encerrar } = comporPortaTerminal({ ambiente: process.env });
  const alvo = { mesa: 'mesa-1', canal: 'canal-1' };
  const nivel = await porta.despachar('definir_mute', { ...alvo, destino: 'aux-1', mute: true });
  const filtro = await porta.despachar('gate_canal_mesa', { ...alvo, 'limiar-db': -42 });
  await encerrar();
  process.stdout.write(JSON.stringify([nivel.estado, filtro.estado]));
`;

test('o processo do terminal com as duas portas usadas termina sem conexão pendente', { timeout: 30000 }, async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-portas-'));
  const arquivo = path.join(dir, 'instalacao.json');
  const banco = criarBancoJsonTeste(arquivo);
  const simulador = criarMesaUiSimulada({ sobrescritas: BASE });
  const porta = await simulador.listen();
  t.after(async () => {
    await simulador.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.equipamentos.cadastrarEquipamento({
    id: 'mesa-1', nome: 'Mesa', tipo: 'mesa_digital', portas: [{ codigo: 'AUX1', nome: 'AUX1', funcaoAudio: 'saida' }],
  });
  banco.conexaoMesa.salvar({ mesa: 'mesa-1', endereco: `127.0.0.1:${porta}`, adapter: 'fork-fixado', revisao: 0 });
  banco.eventos.criarEvento({
    id: 'ev-1', nome: 'Evento 1', participantes: [{ id: 'ev-1-ana', evento: 'ev-1', pessoa: 'ana', papeis: [] }],
  });
  banco.eventos.registrarUltimoEvento('ev-1');

  const filho = spawn(process.execPath, ['--input-type=module', '-e', SCRIPT], {
    env: { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_PYTHON_CAPTURA: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(() => filho.kill());
  let stdout = '';
  let stderr = '';
  filho.stdout.on('data', (x) => { stdout += x; });
  filho.stderr.on('data', (x) => { stderr += x; });
  const [codigo] = await once(filho, 'close');
  assert.deepEqual([codigo, stdout], [0, '["aplicado_simulado","aplicado_simulado"]'], stderr);
  assert.deepEqual(simulador.comandos, ['3:::SETD^i.0.aux.0.mute^1', FILTRO]);
});
