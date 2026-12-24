import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarMesaOperacoesSimulada } from '../../src/integracoes/mesa-operacoes-simulada.js';
import { executarCli, fachadaPiloto } from '../../src/interfaces/cli-leitura.js';

const envio = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'aux-1' });
const canal = Object.freeze({ mesa: 'mesa-1', canal: 'canal-1', saida: 'principal' });
const outroEnvio = Object.freeze({ ...envio, saida: 'aux-2' });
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
  const mesa = criarMesaOperacoesSimulada([envio, canal, outroEnvio].map((alvo) => ({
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

test('CLI e fachada do harness usam o mesmo mute por saídas e conservam os demais destinos', async (t) => {
  const c = preparar(t);
  const esperado = {
    estado: 'aplicado_simulado',
    resultados: [
      { saida: 'principal', estado: 'aplicado_simulado' },
      { saida: 'aux-1', estado: 'aplicado_simulado' },
    ],
  };
  const respostaCli = await c.cli('mesa', 'mute', ...opcoesCanal, '--saidas', 'principal,aux-1', '--mute', 'true', '--json');
  assert.deepEqual([respostaCli.codigo, JSON.parse(respostaCli.stdout)], [0, esperado]);
  assert.equal(c.mesa.consultarParaTeste(canal).mute, true);
  assert.equal(c.mesa.consultarParaTeste(envio).mute, true);
  assert.equal(c.mesa.consultarParaTeste(outroEnvio).revisao, '1');

  const operacao = fachadaPiloto.listar('harness').find(({ id }) => id === 'mute_contribuicoes_mesa').id;
  const respostaHarness = await fachadaPiloto.despachar('harness', {
    ator: { modo: 'execucao_local_piloto' },
    operacao,
    parametros: { mesa: canal.mesa, canal: canal.canal, saidas: ['principal', 'aux-1'], mute: false },
  }, {
    operador: c.operacoesMesa.operador, mesaOperacoes: c.mesa, fabricaAcesso: c.operacoesMesa.fabricaAcesso,
  });
  assert.deepEqual(respostaHarness, { estado: 'executado', resultado: esperado });
  assert.equal(c.mesa.consultarParaTeste(canal).mute, false);
  assert.equal(c.mesa.consultarParaTeste(envio).mute, false);
  assert.equal(c.mesa.consultarParaTeste(outroEnvio).revisao, '1');
});

test('principal exige a mesma concessão no lote e nos caminhos singulares', async (t) => {
  const c = preparar(t, { conceder: [{
    ...regras[0], escopo: canal,
  }] });
  const resposta = await c.cli('mesa', 'mute', ...opcoesCanal, '--saidas', 'principal', '--mute', 'true', '--json');
  assert.deepEqual([resposta.codigo, JSON.parse(resposta.stdout)], [1, {
    estado: 'negado', resultados: [{ saida: 'principal', estado: 'negado' }],
  }]);
  const legado = await c.cli('mesa', 'envio', 'mute', ...opcoesCanal, '--saida', 'principal', '--mute', 'true', '--json');
  assert.deepEqual([legado.codigo, JSON.parse(legado.stdout)], [1, { estado: 'negado', motivo: 'master_fora_do_envio' }]);
  assert.equal(c.mesa.consultarParaTeste(canal).revisao, '1');
});

test('revogação antes da escrita seguinte interrompe o lote e preserva o primeiro mute', async (t) => {
  const c = preparar(t, { conceder: [...regras, { ...regras[0], escopo: outroEnvio }] });
  const observar = c.mesa.observar;
  c.mesa.observar = async (alvo) => {
    const retrato = await observar(alvo);
    if (alvo.saida === 'aux-1') c.banco.acesso.revogar(regras[0]);
    return retrato;
  };
  const r = await c.cli('mesa', 'mute', ...opcoesCanal, '--saidas', 'principal,aux-1,aux-2', '--mute', 'true', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, {
    estado: 'negado',
    resultados: [{ saida: 'principal', estado: 'aplicado_simulado' }, { saida: 'aux-1', estado: 'negado' }],
  }]);
  assert.equal(c.mesa.consultarParaTeste(canal).mute, true);
  assert.equal(c.mesa.consultarParaTeste(envio).revisao, '1');
  assert.equal(c.mesa.consultarParaTeste(outroEnvio).revisao, '1');
});

test('mute em várias saídas recusa opções vazias ou repetidas e interrompe em resultado incerto', async (t) => {
  const c = preparar(t);
  c.mesa.aplicarMute = async () => { throw new Error('resposta da mesa perdida'); };
  for (const lista of ['', 'principal,', 'principal,principal']) {
    const r = await c.cli('mesa', 'mute', ...opcoesCanal, '--saidas', lista, '--mute', 'true', '--json');
    assert.equal(r.codigo, 2);
  }
  const r = await c.cli('mesa', 'mute', ...opcoesCanal, '--saidas', 'principal,aux-1', '--mute', 'true', '--json');
  assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, {
    estado: 'resultado_desconhecido', resultados: [{ saida: 'principal', estado: 'resultado_desconhecido' }],
  }]);
  assert.equal(c.mesa.consultarParaTeste(envio).revisao, '1');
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

test('operações de envio recusam a master sem chamar a mesa, mesmo com concessão de envio sobre ela', async (t) => {
  const deEnvio = ['mute_envio_mesa', 'nivel_envio_mesa']
    .map((permissao) => ({ papel: 'papel-op', permissao, contexto: 'ev-1', escopo: canal }));
  const c = preparar(t, { conceder: [...regras, ...deEnvio] });
  const chamadas = [];
  for (const metodo of ['observar', 'aplicarMute', 'aplicarNivel']) {
    const original = c.mesa[metodo];
    c.mesa[metodo] = (pedido) => { chamadas.push(metodo); return original(pedido); };
  }
  const opcoes = [...opcoesCanal, '--saida', 'principal'];
  for (const argv of [
    ['mesa', 'envio', 'nivel', ...opcoes, '--nivel', '-6', '--unidade', 'db'],
    ['mesa', 'envio', 'mute', ...opcoes, '--mute', 'true'],
  ]) {
    const r = await c.cli(...argv, '--json');
    assert.deepEqual([r.codigo, JSON.parse(r.stdout)], [1, { estado: 'negado', motivo: 'master_fora_do_envio' }]);
  }
  assert.deepEqual(chamadas, []);
  assert.deepEqual(c.mesa.consultarParaTeste(canal), { mute: false, nivel: { valor: 0, unidade: 'db' }, revisao: '1' });
});
