import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/composicao-operacoes-mesa.js';

function preparar(t, operador = 'admin', comAcl = false) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-gestao2-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  async function cli(...argv) {
    let stdout = '';
    const codigo = await executarCli([...argv, '--json'], {
      cadastros: banco,
      operadorLocal: operador,
      operacoesMesa: comAcl
        ? criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador })
        : { operador, mesa: undefined, fabricaAcesso: () => ({ permite: async () => true }) }, // perfil de fixture: concede tudo
      stdout: { write: (x) => { stdout += x; } },
      stderr: { write() {} },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null };
  }
  return { cli, banco };
}

test('papel: consultar, listar, atualizar e excluir removendo-o de opções, equipes e eventos', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  await c.cli('papel', 'cadastrar', '--id', 'voz', '--codigo', 'vz', '--nome', 'Voz');
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  await c.cli('pessoa', 'associar-papel', '--id', 'ana', '--papel', 'baixo');
  await c.cli('pessoa', 'associar-papel', '--id', 'ana', '--papel', 'voz');
  await c.cli('equipe', 'criar', '--id', 'lv', '--codigo', 'LV', '--nome', 'Louvor');
  await c.cli('equipe', 'adicionar-integrante', '--id', 'lv', '--pessoa', 'ana', '--papel', 'baixo');
  await c.cli('evento', 'criar', '--id', 'ev', '--pessoa', 'ana', '--papel', 'baixo');
  assert.deepEqual((await c.cli('papel', 'listar')).resultado.papeis.map(p => p.id), ['baixo', 'voz']);
  assert.equal((await c.cli('papel', 'atualizar', '--id', 'voz', '--nome', 'Vocal')).resultado.papel.nome, 'Vocal');
  assert.equal((await c.cli('papel', 'consultar', '--id', 'voz')).resultado.papel.nome, 'Vocal');
  assert.equal((await c.cli('papel', 'excluir', '--id', 'baixo')).resultado.estado, 'papel_excluido');
  assert.deepEqual((await c.cli('pessoa', 'consultar', '--id', 'ana')).resultado.pessoa.papeis, ['voz']);
  assert.deepEqual((await c.cli('equipe', 'consultar', '--id', 'lv')).resultado.equipe.integrantes[0].papeis, []);
  assert.deepEqual((await c.cli('evento', 'consultar', '--id', 'ev')).resultado.evento.participantes[0].papeis, []);
  assert.equal((await c.cli('papel', 'excluir', '--id', 'baixo')).resultado.estado, 'nao_encontrado');
  assert.equal(c.banco.db.prepare('PRAGMA foreign_key_check').all().length, 0);
});

test('porta de equipamento e remoção isolada de participante e de uso em evento', async (t) => {
  const c = preparar(t);
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  await c.cli('pessoa', 'cadastrar', '--id', 'bia', '--nome', 'Bia');
  await c.cli('equipamento', 'cadastrar', '--id', 'mic1', '--tipo', 'entrada', '--nome', 'Mic', '--porta', 'p1', '--funcao-audio', 'entrada');
  let r = await c.cli('equipamento', 'atualizar-porta', '--id', 'mic1', '--porta', 'p1', '--nome', 'Principal', '--funcao-audio', 'ambas');
  assert.deepEqual(r.resultado.equipamento.portas[0], { codigo: 'p1', nome: 'Principal', funcaoAudio: 'ambas' });
  assert.equal((await c.cli('equipamento', 'atualizar-porta', '--id', 'mic1', '--porta', 'zz', '--nome', 'x')).resultado.estado, 'recusado');
  await c.cli('evento', 'criar', '--id', 'ev');
  await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana');
  await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'bia');
  await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--pessoa', 'ana');
  r = await c.cli('evento', 'remover-participante', '--id', 'ev', '--pessoa', 'ana');
  assert.deepEqual(r.resultado.evento.participantes.map(p => p.pessoa), ['bia']);
  assert.equal(r.resultado.evento.usosEquipamento[0].participante, undefined);
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).codigo, 0);
  assert.equal((await c.cli('evento', 'remover-participante', '--id', 'ev', '--pessoa', 'fantasma')).resultado.estado, 'recusado');
  r = await c.cli('evento', 'remover-equipamento', '--id', 'ev', '--equipamento', 'mic1');
  assert.deepEqual(r.resultado.evento.usosEquipamento, []);
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1')).codigo, 0);
});

test('a gestão é negada sem concessão e exige a permissão gestao_<operação> do papel no evento atual', async (t) => {
  const c = preparar(t, 'ana', true);
  c.banco.pessoas.cadastrarPapel({ id: 'adm', codigo: 'adm', nome: 'Admin' });
  c.banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  c.banco.eventos.criarEvento({ id: 'ev', participantes: [{ id: 'p-ana', evento: 'ev', pessoa: 'ana', papeis: ['adm'] }] });
  c.banco.eventos.registrarUltimoEvento('ev');
  let r = await c.cli('pessoa', 'cadastrar', '--id', 'bia', '--nome', 'Bia');
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'negado' }]);
  assert.equal(c.banco.pessoas.consultarPessoa('bia'), undefined);
  const regra = { papel: 'adm', permissao: 'gestao_pessoa_cadastrar', contexto: 'ev', escopo: { cadastro: 'pessoa' } };
  c.banco.acesso.conceder(regra);
  r = await c.cli('pessoa', 'cadastrar', '--id', 'bia', '--nome', 'Bia');
  assert.deepEqual([r.codigo, r.resultado.estado], [0, 'pessoa_cadastrada']);
  r = await c.cli('pessoa', 'excluir', '--id', 'bia');
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'negado' }]);
  assert.equal(c.banco.pessoas.consultarPessoa('bia').nome, 'Bia');
  c.banco.acesso.revogar(regra);
  r = await c.cli('pessoa', 'cadastrar', '--id', 'cris', '--nome', 'Cris');
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'negado' }]);
  assert.equal(c.banco.pessoas.consultarPessoa('cris'), undefined);
});
