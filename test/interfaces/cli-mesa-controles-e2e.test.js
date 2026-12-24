import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/composicao-operacoes-mesa.js';
import { semearPerfisIniciais } from '../../src/aplicacao/perfis-iniciais.js';
import { criarComposicaoProcessamentos } from '../../src/composicao/processamentos.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const CLI = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const ALVO = { mesa: 'mesa-1', canal: 'canal-1' };
const ENVIO = { ...ALVO, saida: 'aux-1' };
const PAR_CANAL = { 'i.0.stereoIndex': 0, 'i.1.stereoIndex': 1 };
const PAR_AUX = { 'a.0.stereoIndex': 0, 'a.1.stereoIndex': 1 };
const CANAIS = ['canal-1', 'canal-2'];

async function preparar(t, {
  sobrescritas = {}, atrasoMs, prazoConfirmacaoMs = 2000, canais = CANAIS, saidas = ['aux-1', 'aux-2'], endereco,
} = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-controles-'));
  const arquivo = path.join(dir, 'instalacao.json');
  const banco = criarBancoJsonTeste(arquivo);
  const simulador = criarMesaUiSimulada({ sobrescritas, atrasoMs });
  const porta = await simulador.listen();

  banco.pessoas.cadastrarPapel({ id: 'musico', codigo: 'musico', nome: 'Músico' });
  for (const id of ['operador', 'dirigente', 'musico']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  banco.equipamentos.cadastrarEquipamento({
    id: 'mesa-1', nome: 'Mesa', tipo: 'mesa_digital', portas: [{ codigo: 'AUX1', nome: 'AUX1', funcaoAudio: 'saida' }],
  });
  banco.conexaoMesa.salvar({
    mesa: 'mesa-1', endereco: endereco ?? `127.0.0.1:${porta}`, adapter: 'fork-fixado', revisao: 0,
  });
  banco.eventos.criarEvento({
    id: 'ev-1', nome: 'Evento 1',
    participantes: ['operador', 'dirigente', 'musico']
      .map((pessoa) => ({ id: `p-${pessoa}`, evento: 'ev-1', pessoa, papeis: [] })),
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  semearPerfisIniciais({
    banco, contexto: 'ev-1', canais: canais.map((canal) => ({ mesa: 'mesa-1', canal })),
    envios: canais.flatMap((canal) => saidas.map((saida) => ({ mesa: 'mesa-1', canal, saida }))),
    retornosDosMusicos: [{ papel: 'musico', alvos: [ENVIO] }],
  });
  for (const [pessoa, papel] of [['operador', 'administrador'], ['dirigente', 'dirigente'], ['musico', 'musico']]) {
    banco.eventos.restaurarPapelOperador('ev-1', pessoa, papel);
  }

  const processamentos = criarComposicaoProcessamentos({
    consultarConexao: (mesa) => banco.conexaoMesa.consultar(mesa), prazoObservacaoMs: 1500, prazoConfirmacaoMs,
  });
  t.after(async () => {
    await processamentos.encerrar();
    await simulador.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const composicoes = new Map();
  const composicao = (operador) => {
    if (!composicoes.has(operador)) composicoes.set(operador, criarComposicaoOperacoesMesa({ banco, operador }));
    return composicoes.get(operador);
  };
  async function cli(argv, { operador = 'operador', porta: portaDeControle = processamentos } = {}) {
    let stdout = '';
    let stderr = '';
    const codigo = await executarCli([...argv, '--json'], {
      operacoesMesa: composicao(operador), cadastros: banco, processamentos: portaDeControle,
      stdout: { write: (x) => { stdout += x; } }, stderr: { write: (x) => { stderr += x; } },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null, stderr };
  }
  /** `comando` é o caminho sem `mesa`, como "canal pan"; `campos` viram opções. */
  const mesa = (comando, campos, opcoes) => cli(['mesa', ...comando.split(' '),
    ...Object.entries(campos).flatMap(([nome, valor]) => [`--${nome}`, String(valor)])], opcoes);
  // Um comando ainda em trânsito apareceria aqui antes da conferência de ausência.
  const escritas = async () => { await esperar(60); return [...simulador.comandos]; };
  return { dir, arquivo, banco, simulador, porta, processamentos, composicao, cli, mesa, escritas };
}

const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' }, stderr: '' };
const SEM_ALTERACAO = { codigo: 0, resultado: { estado: 'sem_alteracao' }, stderr: '' };
const recusa = (resultado) => ({ codigo: 1, resultado, stderr: '' });
const quadros = (...pares) => pares.map((par) => `3:::SETD^${par}`);

/** Cada comando escreve somente os quadros esperados; repetir o mesmo pedido não escreve. */
async function conferirEscritas(c, pedidos) {
  let antes = (await c.escritas()).length;
  for (const [comando, campos, esperados, resultado = APLICADO] of pedidos) {
    assert.deepEqual(await c.mesa(comando, campos), resultado, `${comando} ${JSON.stringify(campos)}`);
    const escritas = await c.escritas();
    assert.deepEqual(escritas.slice(antes), quadros(...esperados), comando);
    antes = escritas.length;
    const afetados = resultado.resultado.afetados;
    assert.deepEqual(await c.mesa(comando, campos),
      { ...SEM_ALTERACAO, resultado: { estado: 'sem_alteracao', ...(afetados ? { afetados } : {}) } }, comando);
    assert.equal((await c.escritas()).length, antes, comando);
  }
}

/** Nenhum dos pedidos é aceito para quem não é o operador de mesa, e a mesa nem é lida. */
async function conferirAcl(c, pedidos) {
  const chamadas = [];
  const porta = {
    observarControles: (pedido) => { chamadas.push(pedido); return c.processamentos.observarControles(pedido); },
    aplicarControle: c.processamentos.aplicarControle,
  };
  for (const operador of ['musico', 'dirigente']) {
    for (const [comando, campos] of pedidos) {
      assert.deepEqual(await c.mesa(comando, campos, { operador, porta }), recusa({ estado: 'negado' }), comando);
    }
  }
  assert.deepEqual(chamadas, []);
  assert.deepEqual(await c.escritas(), []);
}

/** Valor recusado por faixa ou passo não escreve. */
async function conferirLimites(c, pedidos) {
  for (const [comando, campos, motivo] of pedidos) {
    const { codigo, resultado } = await c.mesa(comando, campos);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, 'invalido', motivo], `${comando} ${motivo}`);
  }
  assert.deepEqual(await c.escritas(), []);
}

/** Sem o repasse da mesa no prazo, o resultado é desconhecido, sem reenvio nem desfazer. */
async function conferirSemEco(t, pedidos, sobrescritas) {
  for (const [comando, campos, esperados] of pedidos) {
    const c = await preparar(t, { atrasoMs: 400, prazoConfirmacaoMs: 50, sobrescritas });
    const { codigo, resultado } = await c.mesa(comando, campos);
    assert.deepEqual([codigo, resultado.estado], [1, 'resultado_desconhecido'], comando);
    c.simulador.derrubarClientes();
    await esperar(2600);
    assert.deepEqual(await c.escritas(), quadros(...esperados), comando);
    assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }), comando);
  }
}

/** O desfazer da mesma sessão restaura o valor anterior uma única vez. */
async function conferirDesfazer(c, pedidos) {
  let antes = (await c.escritas()).length;
  for (const [comando, campos, volta] of pedidos) {
    await c.mesa(comando, campos);
    antes = (await c.escritas()).length;
    const { codigo, resultado } = await c.cli(['mesa', 'desfazer']);
    assert.deepEqual([codigo, resultado.estado], [0, 'aplicado_simulado'], comando);
    assert.deepEqual((await c.escritas()).slice(antes), quadros(...volta), comando);
    assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }), comando);
  }
}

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
  for (const opcoes of [{ saidas: ['aux-1'] }, { canais: ['canal-1'] }]) {
    const c = await preparar(t, { sobrescritas: { ...PAR_AUX, ...PAR_CANAL }, ...opcoes });
    assert.deepEqual(await c.mesa('envio pre-pos', { ...ENVIO, pos: true }), recusa({ estado: 'negado' }));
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
  assert.deepEqual(await c.mesa('canal pan', { ...ALVO, canal: 'canal-3', posicao: 0 }), recusa({ estado: 'negado' }));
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
