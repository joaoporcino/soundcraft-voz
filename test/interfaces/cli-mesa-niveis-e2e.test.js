import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { semearPerfisIniciais } from '../../src/aplicacao/operacoes/perfis-iniciais.js';
import { criarComposicaoMesaOperacoes } from '../../src/composicao/mesa-operacoes.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const CLI = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const AUX = { mesa: 'mesa-1', destino: 'aux-1', canal: 'canal-1' };
const MASTER = { mesa: 'mesa-1', destino: 'principal', canal: 'canal-1' };
const ENVIO = { mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' };
const CANAL = { mesa: 'mesa-1', canal: 'canal-1' };
const BASE = {
  'i.0.mix': 0.6, 'i.0.mute': 0, 'i.0.aux.0.value': 0.5, 'i.0.aux.0.mute': 0, 'i.0.aux.1.value': 0.3,
  'i.0.aux.1.mute': 0,
};

async function preparar(t, {
  sobrescritas = {}, atrasoMs, prazoObservacaoMs = 2000, prazoConfirmacaoMs = 2000, endereco,
} = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-niveis-'));
  const arquivo = path.join(dir, 'instalacao.json');
  const banco = criarBancoJsonTeste(arquivo);
  const simulador = criarMesaUiSimulada({ sobrescritas: { ...BASE, ...sobrescritas }, atrasoMs });
  const porta = await simulador.listen();

  banco.pessoas.cadastrarPapel({ id: 'musico', codigo: 'musico', nome: 'Músico' });
  for (const id of ['operador', 'musico']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  banco.equipamentos.cadastrarEquipamento({
    id: 'mesa-1', nome: 'Mesa', tipo: 'mesa_digital', portas: [{ codigo: 'AUX1', nome: 'AUX1', funcaoAudio: 'saida' }],
  });
  banco.conexaoMesa.salvar({
    mesa: 'mesa-1', endereco: endereco ?? `127.0.0.1:${porta}`, adapter: 'fork-fixado', revisao: 0,
  });
  banco.eventos.criarEvento({
    id: 'ev-1', nome: 'Evento 1',
    participantes: ['operador', 'musico'].map((pessoa) => ({ id: `p-${pessoa}`, evento: 'ev-1', pessoa, papeis: [] })),
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  semearPerfisIniciais({
    banco, contexto: 'ev-1', canais: [CANAL],
    envios: ['aux-1', 'aux-2'].map((saida) => ({ ...CANAL, saida })),
    retornosDosMusicos: [{ papel: 'musico', alvos: [ENVIO] }],
  });
  for (const [pessoa, papel] of [['operador', 'administrador'], ['musico', 'musico']]) {
    banco.eventos.restaurarPapelOperador('ev-1', pessoa, papel);
  }

  const mesa = criarComposicaoMesaOperacoes({
    consultarConexao: (id) => banco.conexaoMesa.consultar(id), prazoObservacaoMs, prazoConfirmacaoMs,
  });
  t.after(async () => {
    await mesa.encerrar();
    await simulador.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  // `aposObservar` altera a mesa entre a leitura e a escrita, uma única vez.
  let aposObservar;
  const observada = {
    async observar(alvo) {
      const retrato = await mesa.observar(alvo);
      const agir = aposObservar;
      aposObservar = undefined;
      if (agir) { agir(); await esperar(150); }
      return retrato;
    },
    aplicarNivel: mesa.aplicarNivel,
    aplicarMute: mesa.aplicarMute,
  };
  const composicoes = new Map();
  const composicao = (operador) => {
    if (!composicoes.has(operador)) {
      composicoes.set(operador, criarComposicaoOperacoesMesa({ banco, mesa: observada, operador }));
    }
    return composicoes.get(operador);
  };
  async function cli(comando, parametros = {}, operador = 'operador') {
    let stdout = '';
    const argv = ['mesa', ...comando.split(' '),
      ...Object.entries(parametros).flatMap(([nome, valor]) => [`--${nome}`, String(valor)])];
    const codigo = await executarCli([...argv, '--json'], {
      operacoesMesa: composicao(operador), cadastros: banco, stdout: { write: (x) => { stdout += x; } },
      stderr: { write() {} },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null };
  }
  // Um comando ainda em trânsito apareceria aqui antes da conferência de ausência.
  const escritas = async () => { await esperar(60); return [...simulador.comandos]; };
  const depoisDeObservar = (acao) => { aposObservar = acao; };
  return { arquivo, banco, simulador, cli, escritas, depoisDeObservar };
}

const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' } };
const CONFLITO = { codigo: 1, resultado: { estado: 'conflito' } };
const escopo = (motivo) => ({ codigo: 1, resultado: { estado: 'escopo_negado', motivo } });

/** Cada operação com o pedido, o quadro que ela escreve e o pedido igual ao estado, que não escreve. */
const OPERACOES = [
  ['ajustar-nivel', { ...AUX, variacao: 5 }, 'i.0.aux.0.value^0.55', { ...AUX, valor: 50 }],
  ['ajustar-nivel', { ...MASTER, valor: 40 }, 'i.0.mix^0.4', { ...MASTER, valor: 60 }],
  ['definir-mute', { ...AUX, mute: true }, 'i.0.aux.0.mute^1', { ...AUX, mute: false }],
  ['definir-mute', { ...MASTER, mute: true }, 'i.0.mute^1', { ...MASTER, mute: false }],
  ['envio nivel', { ...ENVIO, nivel: 25, unidade: 'pontos' }, 'i.0.aux.0.value^0.25',
    { ...ENVIO, nivel: 50, unidade: 'pontos' }],
  ['envio mute', { ...ENVIO, mute: true }, 'i.0.aux.0.mute^1', { ...ENVIO, mute: false }],
  ['canal nivel', { ...CANAL, nivel: 100, unidade: 'pontos' }, 'i.0.mix^1', { ...CANAL, nivel: 60, unidade: 'pontos' }],
  ['canal mute', { ...CANAL, mute: true }, 'i.0.mute^1', { ...CANAL, mute: false }],
];

test('cada operação de nível e mute escreve na mesa somente o destino e o valor pedidos', async (t) => {
  for (const [comando, pedido, quadro] of OPERACOES) {
    const c = await preparar(t);
    assert.deepEqual(await c.cli(comando, pedido), APLICADO, comando);
    assert.deepEqual(await c.escritas(), [`3:::SETD^${quadro}`], comando);
  }
});

test('pedido igual ao estado observado não escreve em nenhuma operação', async (t) => {
  const c = await preparar(t);
  for (const [comando, , , igual] of OPERACOES) {
    assert.deepEqual(await c.cli(comando, igual), APLICADO, comando);
  }
  assert.deepEqual(await c.cli('mute', { ...CANAL, saidas: 'aux-1,principal', mute: false }),
    { codigo: 0, resultado: { estado: 'aplicado_simulado', resultados: [
      { saida: 'aux-1', estado: 'aplicado_simulado' }, { saida: 'principal', estado: 'aplicado_simulado' }] } });
  assert.deepEqual(await c.escritas(), []);
});

test('mesa mute silencia o canal nas mixagens pedidas, na ordem', async (t) => {
  const c = await preparar(t);
  const { codigo, resultado } = await c.cli('mute', { ...CANAL, saidas: 'aux-2,aux-1,principal', mute: true });
  assert.deepEqual([codigo, resultado.estado], [0, 'aplicado_simulado']);
  assert.deepEqual(await c.escritas(),
    ['i.0.aux.1.mute^1', 'i.0.aux.0.mute^1', 'i.0.mute^1'].map((quadro) => `3:::SETD^${quadro}`));
});

test('desfazer devolve o nível e o mute observados na mesma sessão', async (t) => {
  const c = await preparar(t);
  await c.cli('ajustar-nivel', { ...AUX, variacao: -10 });
  assert.deepEqual(await c.cli('desfazer'), APLICADO);
  await c.cli('definir-mute', { ...MASTER, mute: true });
  assert.deepEqual(await c.cli('desfazer'), APLICADO);
  assert.deepEqual(await c.escritas(),
    ['i.0.aux.0.value^0.4', 'i.0.aux.0.value^0.5', 'i.0.mute^1', 'i.0.mute^0'].map((quadro) => `3:::SETD^${quadro}`));
});

test('recusa por ACL não abre conexão nem escreve', async (t) => {
  const c = await preparar(t);
  for (const [comando, pedido] of OPERACOES.filter(([, pedido]) => pedido.destino === 'principal' || !pedido.destino)) {
    if (pedido.saida) continue;
    assert.deepEqual(await c.cli(comando, pedido, 'musico'), { codigo: 1, resultado: { estado: 'negado' } }, comando);
  }
  assert.equal(c.simulador.clientes, 0);
  assert.deepEqual(await c.escritas(), []);
});

test('par estéreo do canal ou do AUX é recusado antes de escrever', async (t) => {
  for (const par of [{ 'i.0.stereoIndex': 0, 'i.1.stereoIndex': 1 }, { 'a.0.stereoIndex': 0, 'a.1.stereoIndex': 1 }]) {
    const c = await preparar(t, { sobrescritas: par });
    for (const [comando, pedido] of [['ajustar-nivel', { ...AUX, variacao: 5 }], ['definir-mute', { ...AUX, mute: true }]]) {
      assert.deepEqual(await c.cli(comando, pedido), escopo('vinculo_estereo'), comando);
    }
    assert.deepEqual(await c.escritas(), []);
  }
});

test('AUX em modo matriz é recusado no envio e não impede a principal', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'a.0.matrix': 1 } });
  assert.deepEqual(await c.cli('ajustar-nivel', { ...AUX, variacao: 5 }), escopo('aux_em_modo_matriz'));
  assert.deepEqual(await c.cli('envio mute', { ...ENVIO, mute: true }), escopo('aux_em_modo_matriz'));
  assert.deepEqual(await c.escritas(), []);
  assert.deepEqual(await c.cli('definir-mute', { ...MASTER, mute: true }), APLICADO);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.mute^1']);
});

test('topologia ainda não informada pela mesa é recusada antes de escrever', async (t) => {
  for (const chave of ['i.0.stereoIndex', 'a.0.stereoIndex', 'a.0.matrix', 'i.0.aux.0.value']) {
    const c = await preparar(t, { sobrescritas: { [chave]: null }, prazoObservacaoMs: 150 });
    assert.deepEqual(await c.cli('ajustar-nivel', { ...AUX, variacao: 5 }), escopo('topologia_indisponivel'), chave);
    assert.deepEqual(await c.escritas(), []);
  }
});

test('topologia ou conexão que muda entre a leitura e a escrita termina em conflito sem quadro', async (t) => {
  for (const mudanca of [
    (s) => { s.alterar('i.0.stereoIndex', 0); s.alterar('i.1.stereoIndex', 1); },
    (s) => s.alterar('a.0.matrix', 1),
    (s) => s.alterar('i.0.aux.0.value', 0.2),
    (s) => s.derrubarClientes(),
  ]) {
    for (const [comando, pedido] of [['ajustar-nivel', { ...AUX, variacao: 5 }], ['definir-mute', { ...AUX, mute: true }]]) {
      const c = await preparar(t);
      c.depoisDeObservar(() => mudanca(c.simulador));
      assert.deepEqual(await c.cli(comando, pedido), CONFLITO, `${comando} ${mudanca}`);
      assert.deepEqual(await c.escritas(), []);
    }
  }
});

test('sem o valor repassado pela mesa o resultado é desconhecido e nada é reenviado', async (t) => {
  for (const [comando, pedido, quadro] of [OPERACOES[0], OPERACOES[2]]) {
    const c = await preparar(t, { atrasoMs: 300, prazoConfirmacaoMs: 40 });
    assert.deepEqual(await c.cli(comando, pedido), { codigo: 1, resultado: { estado: 'resultado_desconhecido' } });
    c.simulador.derrubarClientes();
    await esperar(2600);
    assert.deepEqual(await c.escritas(), [`3:::SETD^${quadro}`], comando);
  }
});

test('mesa cadastrada fora do loopback não é aberta por nível nem mute', async (t) => {
  const c = await preparar(t, { endereco: '192.168.0.10' });
  for (const [comando, pedido] of OPERACOES) {
    assert.deepEqual(await c.cli(comando, pedido), escopo('mesa_fora_da_simulacao'), comando);
  }
  const composta = criarComposicaoMesaOperacoes({ consultarConexao: (id) => c.banco.conexaoMesa.consultar(id) });
  assert.equal((await composta.observar(ENVIO)).motivo, 'mesa_fora_da_simulacao');
  assert.equal(await composta.aplicarMute({ alvo: ENVIO, mute: true, revisao: 'r' }), 'conflito');
  assert.equal(c.simulador.clientes, 0);
});

test('o executável ajusta o envio na mesa simulada e encerra o processo', { timeout: 30000 }, async (t) => {
  const c = await preparar(t);
  const filho = spawn(process.execPath, [CLI, 'mesa', 'envio', 'nivel', '--mesa', 'mesa-1', '--canal', 'canal-1',
    '--saida', 'aux-1', '--nivel', '25', '--unidade', 'pontos', '--json'], {
    env: { ...process.env, SOUNDCRAFT_BANCO: c.arquivo }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  filho.stdout.on('data', (x) => { stdout += x; });
  const [codigo] = await once(filho, 'close');
  assert.deepEqual([codigo, JSON.parse(stdout)], [0, APLICADO.resultado]);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.aux.0.value^0.25']);
});
