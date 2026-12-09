import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/composicao-operacoes-mesa.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarMesaOperacoesSimulada } from '../../src/integracoes/mesa-operacoes-simulada.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';

const envio = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' });
const canal = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'principal' });
const capacidade = Object.freeze({ unidade: 'db', minimo: -60, maximo: 10 });
const regras = [
  { papel: 'papel-op', permissao: 'mute_envio_mesa', contexto: 'ev-1', escopo: { mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' } },
  { papel: 'papel-op', permissao: 'nivel_envio_mesa', contexto: 'ev-1', escopo: { mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' } },
  { papel: 'papel-op', permissao: 'mute_canal_mesa', contexto: 'ev-1', escopo: { mesa: 'mesa-1', canal: 'canal-1' } },
  { papel: 'papel-op', permissao: 'nivel_canal_mesa', contexto: 'ev-1', escopo: { mesa: 'mesa-1', canal: 'canal-1' } },
];

function preparar(t, { conceder = regras, operador = 'ana' } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-cli-mesa-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'papel-op', codigo: 'op', nome: 'Operação' });
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.pessoas.cadastrarPessoa({ id: 'bia', nome: 'Bia' });
  banco.eventos.criarEvento({
    id: 'ev-1',
    participantes: [
      { id: 'p-ana', evento: 'ev-1', pessoa: 'ana', papeis: ['papel-op'] },
      { id: 'p-bia', evento: 'ev-1', pessoa: 'bia', papeis: [] },
    ],
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  for (const regra of conceder) banco.acesso.conceder(regra);
  const mesa = criarMesaOperacoesSimulada([envio, canal].map((alvo) => ({
    alvo, mute: false, nivel: { valor: 0, unidade: 'db' }, capacidade,
  })));
  const operacoesMesa = criarComposicaoOperacoesMesa({ banco, mesa, operador });
  async function cli(...argv) {
    let stdout = '';
    let stderr = '';
    const codigo = await executarCli(argv, {
      operacoesMesa,
      stdout: { write: (x) => { stdout += x; } },
      stderr: { write: (x) => { stderr += x; } },
    });
    return { codigo, stdout, stderr };
  }
  return { banco, mesa, cli, operacoesMesa };
}
const opcoesEnvio = ['--mesa', 'mesa-1', '--canal', 'canal-1', '--saida', 'aux-1'];
const opcoesCanal = ['--mesa', 'mesa-1', '--canal', 'canal-1'];

test('a ajuda lista os comandos de mesa sem executar nada', async (t) => {
  const c = preparar(t);
  const { codigo, stdout } = await c.cli('mesa', '--help');
  assert.equal(codigo, 0);
  assert.match(stdout, /envio/);
  assert.match(stdout, /canal/);
  assert.equal(c.mesa.consultarParaTeste(envio).revisao, '1');
});

test('mute e nível de envio e de canal são aplicados com a ACL persistida', async (t) => {
  const c = preparar(t);
  let r = await c.cli('mesa', 'envio', 'mute', ...opcoesEnvio, '--mute', 'true', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [0, { estado: 'aplicado_simulado' }]);
  r = await c.cli('mesa', 'envio', 'nivel', ...opcoesEnvio, '--nivel', '-12.5', '--unidade', 'db', '--json');
  assert.equal(r.codigo, 0);
  r = await c.cli('mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'true', '--json');
  assert.equal(r.codigo, 0);
  r = await c.cli('mesa', 'canal', 'nivel', ...opcoesCanal, '--nivel', '-3', '--unidade', 'db', '--json');
  assert.equal(r.codigo, 0);
  assert.deepEqual(c.mesa.consultarParaTeste(envio), { mute: true, nivel: { valor: -12.5, unidade: 'db' }, revisao: '3' });
  assert.deepEqual(c.mesa.consultarParaTeste(canal), { mute: true, nivel: { valor: -3, unidade: 'db' }, revisao: '3' });
});

test('operação sem concessão persistida é negada sem tocar a mesa', async (t) => {
  const c = preparar(t, { conceder: regras.filter((regra) => regra.permissao !== 'mute_envio_mesa') });
  const r = await c.cli('mesa', 'envio', 'mute', ...opcoesEnvio, '--mute', 'true', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'negado' }]);
  assert.equal(c.mesa.consultarParaTeste(envio).revisao, '1');
});

test('operador sem o papel concedido no evento é negado', async (t) => {
  const c = preparar(t, { operador: 'bia' });
  const r = await c.cli('mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'true', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'negado' }]);
  assert.equal(c.mesa.consultarParaTeste(canal).mute, false);
});

test('concessão revogada no banco vale para a próxima invocação', async (t) => {
  const c = preparar(t);
  assert.equal((await c.cli('mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'true')).codigo, 0);
  c.banco.acesso.revogar(regras[2]);
  const r = await c.cli('mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'false', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'negado' }]);
  assert.equal(c.mesa.consultarParaTeste(canal).mute, true);
});

test('nível fora da capacidade é recusado sem efeito', async (t) => {
  const c = preparar(t);
  const r = await c.cli('mesa', 'canal', 'nivel', ...opcoesCanal, '--nivel', '40', '--unidade', 'db', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'invalido' }]);
  assert.equal(c.mesa.consultarParaTeste(canal).revisao, '1');
});

test('argumentos inválidos retornam código 2 sem despachar', async (t) => {
  const c = preparar(t);
  const r = await c.cli('mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'talvez');
  assert.equal(r.codigo, 2);
  assert.equal(c.mesa.consultarParaTeste(canal).revisao, '1');
});

test('sem composição de mesa e operador a operação é recusada sem efeito', async () => {
  let stdout = '';
  const codigo = await executarCli(['mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'true'], {
    stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.equal(codigo, 1);
  assert.equal(stdout, '');
});

test('topologia não resolvida, vínculo estéreo ou envio em modo matriz negam o escopo sem efeito', async (t) => {
  const c = preparar(t);
  for (const [alteracao, motivo, argv] of [
    [{ estado: 'indisponivel' }, 'topologia_indisponivel', ['mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'true']],
    [{ estado: 'resolvida', vinculo_estereo: true }, 'vinculo_estereo', ['mesa', 'canal', 'mute', ...opcoesCanal, '--mute', 'true']],
  ]) {
    c.mesa.alterarTopologiaParaTeste(canal, { estado: 'resolvida', vinculo_estereo: false, ...alteracao });
    const r = await c.cli(...argv, '--json');
    assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'escopo_negado', motivo }]);
    assert.equal(c.mesa.consultarParaTeste(canal).revisao, '1');
  }
  c.mesa.alterarTopologiaParaTeste(envio, { modo_matriz: true });
  const r = await c.cli('mesa', 'envio', 'nivel', ...opcoesEnvio, '--nivel', '-5', '--unidade', 'db', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'escopo_negado', motivo: 'aux_em_modo_matriz' }]);
  assert.equal(c.mesa.consultarParaTeste(envio).revisao, '1');
  c.mesa.alterarTopologiaParaTeste(envio, { modo_matriz: false });
  assert.equal((await c.cli('mesa', 'envio', 'nivel', ...opcoesEnvio, '--nivel', '-5', '--unidade', 'db')).codigo, 0);
});
