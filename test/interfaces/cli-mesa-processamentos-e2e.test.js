import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { criarComposicaoFilaHarness } from '../../src/aplicacao/operacoes/fila-harness.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { cadastrarPerfis, concederEnvios } from '../fixtures/perfis.js';
import { criarComposicaoProcessamentos } from '../../src/composicao/processamentos.js';
import { executarCli, fachadaPiloto } from '../../src/interfaces/cli-leitura.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const CLI = fileURLToPath(new URL('../../src/interfaces/soundcraft.js', import.meta.url));
const ALVO = { mesa: 'mesa-1', canal: 'canal-1' };
const PAR = { 'i.0.stereoIndex': 0, 'i.1.stereoIndex': 1 };

async function preparar(t, {
  sobrescritas = {}, atrasoMs, prazoConfirmacaoMs = 2000, endereco,
} = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-processamentos-'));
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
  cadastrarPerfis(banco);
  concederEnvios(banco, 'ev-1', 'musico', [{ ...ALVO, saida: 'aux-1' }]);
  for (const [pessoa, papel] of [['operador', 'administrador'], ['dirigente', 'dirigente'], ['musico', 'musico']]) {
    banco.eventos.restaurarPapelOperador('ev-1', pessoa, papel);
  }

  const processamentos = criarComposicaoProcessamentos({
    consultarConexao: (mesa) => banco.conexaoMesa.consultar(mesa), prazoObservacaoMs: 2000, prazoConfirmacaoMs,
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
  async function cli(argv, { operador = 'operador', porta: portaDeProcessamento = processamentos } = {}) {
    let stdout = '';
    let stderr = '';
    const codigo = await executarCli([...argv, '--json'], {
      operacoesMesa: composicao(operador), cadastros: banco, processamentos: portaDeProcessamento,
      stdout: { write: (x) => { stdout += x; } }, stderr: { write: (x) => { stderr += x; } },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null, stderr };
  }
  const ajustar = (comando, campos, opcoes, alvo = ALVO) => cli(['mesa', 'canal', comando,
    ...Object.entries({ ...alvo, ...campos }).flatMap(([nome, valor]) => [`--${nome}`, String(valor)])], opcoes);
  // Um comando ainda em trânsito apareceria aqui antes da conferência de ausência.
  const escritas = async () => { await esperar(60); return [...simulador.comandos]; };
  return { dir, arquivo, banco, simulador, porta, processamentos, composicao, cli, ajustar, escritas };
}

const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' }, stderr: '' };
const recusa = (resultado) => ({ codigo: 1, resultado, stderr: '' });

test('operador consulta gate, compressor, de-esser e equalizador com unidade, faixa e passo', async (t) => {
  const c = await preparar(t);
  const { codigo, resultado } = await c.ajustar('processamentos', {});
  assert.equal(codigo, 0);
  assert.equal(resultado.estado, 'consultado');
  assert.deepEqual([resultado.vinculo, resultado.canais], ['sem_vinculo', ['canal-1']]);
  const { gate, compressor, deesser, eq } = resultado.processamentos;
  assert.deepEqual([gate.bypass, gate['limiar-db'], gate['atenuacao-db']], [false, '-infinito', '-infinito']);
  assert.deepEqual([compressor['limiar-db'], compressor.razao, compressor['joelho-suave']], [-6, 1, false]);
  assert.deepEqual([deesser.ativo, deesser.razao], [false, 2.5]);
  assert.equal(eq.bypass, false);
  assert.deepEqual(resultado.limites.gate['limiar-db'], { tipo: 'numero', unidade: 'dB', passo: 0.1, minimo: -90, maximo: 6 });
  assert.deepEqual(await c.escritas(), []);
});

test('cada comando escreve na mesa somente o canal, o campo e o valor pedidos', async (t) => {
  const c = await preparar(t);
  const pedidos = [
    ['gate', { 'limiar-db': -42, 'ataque-ms': 400, 'retencao-ms': 1, 'liberacao-ms': 2000, 'atenuacao-db': -30 },
      ['gate.thresh^0.5', 'gate.attack^1', 'gate.hold^0', 'gate.release^1', 'gate.depth^0.5']],
    ['gate', { bypass: true }, ['gate.bypass^1']],
    ['compressor', { 'limiar-db': -42, razao: 4, 'ganho-db': 12, 'joelho-suave': true },
      ['dyn.threshold^0.5', 'dyn.ratio^0.25', 'dyn.outgain^0.5', 'dyn.softknee^1']],
    ['compressor', { 'ataque-ms': 400, 'liberacao-ms': 2000, bypass: true },
      ['dyn.attack^1', 'dyn.release^1', 'dyn.bypass^1']],
    ['de-esser', { ativo: true, 'frequencia-hz': 15000, 'limiar-db': 6, razao: 2 },
      ['deesser.enabled^1', 'deesser.freq^1', 'deesser.threshold^1', 'deesser.ratio^0.5']],
    ['eq', { 'hpf-frequencia-hz': 20, 'hpf-inclinacao-db': 24, 'banda2-frequencia-hz': 22050, 'banda2-q': 15,
      'banda2-ganho-db': 10, bypass: true },
    ['eq.hpf.freq^0', 'eq.hpf.slope^1', 'eq.b2.freq^1', 'eq.b2.q^1', 'eq.b2.gain^0.75', 'eq.bypass^1']],
  ];
  let antes = 0;
  for (const [comando, campos, esperado] of pedidos) {
    assert.deepEqual(await c.ajustar(comando, campos, undefined, { ...ALVO, canal: 'canal-1' }), APLICADO, comando);
    const escritas = await c.escritas();
    assert.deepEqual(escritas.slice(antes), esperado.map((quadro) => `3:::SETD^i.0.${quadro}`), comando);
    antes = escritas.length;
  }
});

test('pedido igual ao estado observado não escreve', async (t) => {
  const c = await preparar(t);
  assert.deepEqual(await c.ajustar('compressor', { razao: 1 }),
    { codigo: 0, resultado: { estado: 'sem_alteracao' }, stderr: '' });
  assert.deepEqual(await c.escritas(), []);
});

test('músico e dirigente são negados sem leitura nem escrita', async (t) => {
  const c = await preparar(t);
  const chamadas = [];
  const porta = { observar: (alvo) => { chamadas.push(alvo); return c.processamentos.observar(alvo); }, aplicar: c.processamentos.aplicar };
  for (const operador of ['musico', 'dirigente']) {
    for (const [comando, campos] of [['processamentos', {}], ['gate', { 'limiar-db': -20 }],
      ['compressor', { razao: 2 }], ['de-esser', { ativo: true }], ['eq', { bypass: true }]]) {
      assert.deepEqual(await c.ajustar(comando, campos, { operador, porta }), recusa({ estado: 'negado' }));
    }
  }
  assert.deepEqual(chamadas, []);
  assert.deepEqual(await c.escritas(), []);
});

function limitarGate(acesso) {
  assert.equal(acesso.revogar({ papel: 'administrador', permissao: 'todas', contexto: 'todos-os-eventos',
    escopo: { alcance: 'qualquer' } }), true);
  acesso.conceder({ papel: 'administrador', permissao: 'gate_canal_mesa', contexto: 'ev-1', escopo: ALVO });
}

test('a permissão é do canal: sem concessão nele nada é escrito', async (t) => {
  const c = await preparar(t);
  limitarGate(c.banco.acesso);
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -20 }, undefined, { ...ALVO, canal: 'canal-3' }),
    recusa({ estado: 'negado' }));
  assert.deepEqual(await c.escritas(), []);
});

test('faixa, passo, campo sem mapeamento e canal inválido recusam sem escrever', async (t) => {
  const c = await preparar(t);
  for (const [comando, campos, motivo] of [
    ['gate', { 'limiar-db': 6.1 }, 'fora_da_faixa'], ['gate', { 'limiar-db': -20.55 }, 'fora_do_passo'],
    ['compressor', { razao: 51 }, 'fora_da_faixa'], ['de-esser', { 'frequencia-hz': 1999 }, 'fora_da_faixa'],
    ['eq', { 'hpf-inclinacao-db': 18 }, 'fora_da_faixa'],
    // Um campo válido junto de um inválido também não é escrito.
    ['compressor', { 'limiar-db': -20, 'ataque-ms': 401 }, 'fora_da_faixa'],
  ]) {
    const { codigo, resultado } = await c.ajustar(comando, campos);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, 'invalido', motivo], `${comando} ${motivo}`);
  }
  assert.deepEqual(await c.ajustar('gate', {}), recusa({ estado: 'invalido', motivo: 'sem_campos' }));
  for (const [comando, opcao] of [['gate', '--enabled'], ['compressor', '--ganho'], ['compressor', '--retencao-ms']]) {
    const r = await c.cli(['mesa', 'canal', comando, '--mesa', 'mesa-1', '--canal', 'canal-1', opcao, '1']);
    assert.equal(r.codigo, 2);
  }
  for (const campos of [{ enabled: true }, { 'retencao-ms': 10 }]) {
    const resposta = await fachadaPiloto.despachar('cli', {
      operacao: 'compressor_canal_mesa', ator: { modo: 'x' }, parametros: { ...ALVO, ...campos },
    }, { operador: 'operador', fabricaAcesso: c.composicao('operador').fabricaAcesso, processamentos: c.processamentos });
    assert.equal(resposta.resultado.motivo, 'campo_sem_mapeamento');
  }
  assert.deepEqual(await c.escritas(), []);
});

test('vínculo estéreo desconhecido recusa sem escrever', async (t) => {
  // O par não confirma o vínculo, o índice é inválido e o valor não chegou.
  for (const sobrescritas of [{ 'i.0.stereoIndex': 0, 'i.1.stereoIndex': -1 }, { 'i.0.stereoIndex': 7 },
    { 'i.0.stereoIndex': 'x' }]) {
    const c = await preparar(t, { sobrescritas });
    assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -20 }),
      recusa({ estado: 'escopo_negado', motivo: 'vinculo_desconhecido' }));
    assert.deepEqual(await c.escritas(), []);
  }
});

test('par vinculado escreve e confirma os dois lados', async (t) => {
  const c = await preparar(t, { sobrescritas: PAR });
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -42 }), {
    codigo: 0, resultado: { estado: 'aplicado_simulado', canais: ['canal-1', 'canal-2'] }, stderr: '',
  });
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5', '3:::SETD^i.1.gate.thresh^0.5']);
});

test('par vinculado sem permissão nos dois canais é negado sem escrever', async (t) => {
  const c = await preparar(t, { sobrescritas: PAR });
  limitarGate(c.banco.acesso);
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -42 }), recusa({ estado: 'negado' }));
  assert.deepEqual(await c.escritas(), []);
});

test('mudança na mesa entre a leitura e o efeito é conflito sem escrita', async (t) => {
  const c = await preparar(t);
  const porta = {
    async observar(alvo) {
      const retrato = await c.processamentos.observar(alvo);
      c.simulador.alterar('i.0.gate.thresh', 0.7);
      await esperar(100);
      return retrato;
    },
    aplicar: c.processamentos.aplicar,
  };
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -42 }, { porta }), recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), []);
  assert.equal(c.simulador.ler('i.0.gate.thresh'), 0.7);
});

test('revogação entre a leitura e o efeito nega sem escrever', async (t) => {
  const c = await preparar(t);
  const porta = {
    async observar(alvo) {
      const retrato = await c.processamentos.observar(alvo);
      c.banco.acesso.revogar({ papel: 'administrador', permissao: 'todas', contexto: 'todos-os-eventos',
        escopo: { alcance: 'qualquer' } });
      return retrato;
    },
    aplicar: c.processamentos.aplicar,
  };
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -42 }, { porta }), recusa({ estado: 'negado' }));
  assert.deepEqual(await c.escritas(), []);
});

test('perda de confirmação é resultado desconhecido sem reenvio, mesmo após reconectar', async (t) => {
  const c = await preparar(t, { atrasoMs: 400, prazoConfirmacaoMs: 50 });
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -42 }), recusa({ estado: 'resultado_desconhecido' }));
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5']);
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }));
});

test('desfazer restaura o processamento uma única vez pela mesma sessão', async (t) => {
  const c = await preparar(t);
  await c.ajustar('compressor', { razao: 4, 'limiar-db': -42 });
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), APLICADO);
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'sem_ajuste_para_desfazer' }));
  assert.deepEqual(await c.escritas(), [
    '3:::SETD^i.0.dyn.ratio^0.25', '3:::SETD^i.0.dyn.threshold^0.5',
    '3:::SETD^i.0.dyn.ratio^1', '3:::SETD^i.0.dyn.threshold^0.875',
  ]);
});

test('desfazer recusa mesa alterada por fora e porta ausente sem escrever', async (t) => {
  const c = await preparar(t);
  await c.ajustar('gate', { 'limiar-db': -42 });
  const composicao = c.composicao('operador');
  const { criarCatalogoOperacoesMesa } = await import('../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js');
  const desfazer = criarCatalogoOperacoesMesa().find(({ id }) => id === 'desfazer_ajuste');
  // Sem a porta de processamentos composta, a fila do harness não registra nem alcança o ajuste.
  assert.ok(criarComposicaoFilaHarness({ operacoesMesa: composicao, revalidarContexto: () => ({ valido: true }) })
    .operacoes.every(({ id }) => !/processamentos|gate|compressor|deesser|eq_canal/.test(id)));
  assert.deepEqual(await desfazer.executar({}, {
    operador: 'operador', mesaOperacoes: {}, fabricaAcesso: composicao.fabricaAcesso, historicoAjustes: composicao.historico,
  }), { estado: 'mesa_indisponivel' });
  c.simulador.alterar('i.0.gate.thresh', 0.2);
  await esperar(100);
  assert.deepEqual(await c.cli(['mesa', 'desfazer']), recusa({ estado: 'conflito' }));
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5']);
});

test('mesa cadastrada fora do loopback não é aberta', async (t) => {
  const c = await preparar(t, { endereco: '192.168.0.10' });
  assert.deepEqual(await c.ajustar('gate', { 'limiar-db': -42 }),
    recusa({ estado: 'indisponivel', motivo: 'mesa_fora_da_simulacao' }));
  assert.deepEqual(await c.escritas(), []);
});

test('o executável ajusta o gate na mesa simulada com a conexão cadastrada', { timeout: 20000 }, async (t) => {
  const c = await preparar(t);
  const filho = spawn(process.execPath, [CLI, 'mesa', 'canal', 'gate', '--mesa', 'mesa-1', '--canal', 'canal-1',
    '--limiar-db', '-42', '--json'], {
    env: { ...process.env, SOUNDCRAFT_BANCO: c.arquivo, SOUNDCRAFT_OPERADOR: 'operador' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  filho.stdout.on('data', (x) => { stdout += x; });
  const [codigo] = await once(filho, 'close');
  assert.deepEqual([codigo, JSON.parse(stdout)], [0, { estado: 'aplicado_simulado' }]);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5']);
});

test('CORTE-GRAVES-AGUDOS: os dois cortes escrevem frequência e inclinação, e o valor inválido recusa sem escrever', async (t) => {
  const c = await preparar(t, { sobrescritas: PAR });
  const lido = (await c.ajustar('processamentos', {})).resultado;
  assert.deepEqual([lido.processamentos.eq['lpf-frequencia-hz'], lido.processamentos.eq['lpf-inclinacao-db']], [22050, 36]);
  assert.deepEqual(lido.limites.eq['lpf-frequencia-hz'], { tipo: 'numero', unidade: 'Hz', passo: 1, minimo: 1000, maximo: 22050 });
  assert.deepEqual(lido.limites.eq['lpf-inclinacao-db'].valores, [12, 24, 36]);
  for (const campos of [{ 'lpf-frequencia-hz': 999 }, { 'lpf-frequencia-hz': 22051 }, { 'lpf-inclinacao-db': 18 },
    { 'hpf-frequencia-hz': 100, 'lpf-frequencia-hz': 999 }]) {
    const { codigo, resultado } = await c.ajustar('eq', campos);
    assert.deepEqual([codigo, resultado.motivo], [1, 'fora_da_faixa'], JSON.stringify(campos));
  }
  assert.deepEqual(await c.escritas(), []);
  // O par vinculado recebe os dois lados; os extremos têm valor normalizado conhecido.
  const { resultado } = await c.ajustar('eq', { 'hpf-frequencia-hz': 20, 'hpf-inclinacao-db': 24, 'lpf-inclinacao-db': 12 });
  assert.deepEqual([resultado.estado, resultado.canais], ['aplicado_simulado', ['canal-1', 'canal-2']]);
  assert.equal((await c.ajustar('eq', { 'lpf-frequencia-hz': 8000 })).resultado.estado, 'aplicado_simulado');
  const escritas = await c.escritas();
  const porLado = (lado) => escritas.filter((quadro) => quadro.startsWith(`3:::SETD^i.${lado}.`)).map((quadro) => quadro.replace(/^.*?i\.\d+\./, ''));
  assert.deepEqual(porLado(0), porLado(1));
  assert.equal(porLado(0).at(-2), 'eq.lpf.slope^0');
  assert.match(porLado(0).at(-1), /^eq\.lpf\.freq\^0\.85/);
  const { eq } = (await c.ajustar('processamentos', {})).resultado.processamentos;
  assert.deepEqual([eq['lpf-frequencia-hz'], eq['lpf-inclinacao-db'], eq['hpf-inclinacao-db']], [8000, 12, 24]);
});
