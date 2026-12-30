// Preparo e conferências comuns dos e2e dos controles da mesa: CLI, ACL persistida e mesa Ui simulada.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { cadastrarPerfis, concederEnvios } from './perfis.js';
import { criarComposicaoProcessamentos } from '../../src/composicao/processamentos.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { criarBancoJsonTeste } from './banco-local-json.js';
import { criarMesaUiSimulada } from './mesa-ui-simulada.js';

export const ALVO = { mesa: 'mesa-1', canal: 'canal-1' };
export const ENVIO = { ...ALVO, saida: 'aux-1' };
export const PAR_CANAL = { 'i.0.stereoIndex': 0, 'i.1.stereoIndex': 1 };
export const PAR_AUX = { 'a.0.stereoIndex': 0, 'a.1.stereoIndex': 1 };
export const CANAIS = ['canal-1', 'canal-2'];

export async function preparar(t, {
  sobrescritas = {}, atrasoMs, listas, prazoConfirmacaoMs = 2000, endereco, reterAcoes = false,
} = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-controles-'));
  const arquivo = path.join(dir, 'instalacao.json');
  const banco = criarBancoJsonTeste(arquivo);
  const simulador = criarMesaUiSimulada({ sobrescritas, atrasoMs, listas, reterAcoes });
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
  concederEnvios(banco, 'ev-1', 'musico', [ENVIO]);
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

/**
 * Pessoa da escala só com as concessões informadas, para as recusas de quem não alcança tudo: o administrador
 * do preparo tem `todas`. Devolve o operador a passar ao comando.
 */
export function operadorRestrito(c, concessoes, id = 'restrito') {
  if (!c.banco.pessoas.consultarPapel(id)) {
    c.banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
    c.banco.pessoas.cadastrarPessoa({ id, nome: id });
    c.banco.eventos.adicionarParticipante('ev-1', { id: `p-${id}`, pessoa: id, papeis: [id] });
  }
  for (const [permissao, escopo] of concessoes) {
    c.banco.acesso.conceder({ papel: id, permissao, contexto: 'ev-1', escopo });
  }
  return id;
}

export const APLICADO = { codigo: 0, resultado: { estado: 'aplicado_simulado' }, stderr: '' };
export const SEM_ALTERACAO = { codigo: 0, resultado: { estado: 'sem_alteracao' }, stderr: '' };
export const recusa = (resultado) => ({ codigo: 1, resultado, stderr: '' });
export const quadros = (...pares) => pares.map((par) => `3:::SETD^${par}`);

/** Cada comando escreve somente os quadros esperados; repetir o mesmo pedido não escreve. */
export async function conferirEscritas(c, pedidos) {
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
export async function conferirAcl(c, pedidos) {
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
export async function conferirLimites(c, pedidos) {
  for (const [comando, campos, motivo] of pedidos) {
    const { codigo, resultado } = await c.mesa(comando, campos);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, 'invalido', motivo], `${comando} ${motivo}`);
  }
  assert.deepEqual(await c.escritas(), []);
}

/** Sem o repasse da mesa no prazo, o resultado é desconhecido, sem reenvio nem desfazer. */
export async function conferirSemEco(t, pedidos, sobrescritas) {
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
export async function conferirDesfazer(c, pedidos) {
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
