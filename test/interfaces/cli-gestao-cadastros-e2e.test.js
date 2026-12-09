import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';

function preparar(t, { operadorLocal = 'admin' } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-gestao-'));
  const arquivo = path.join(dir, 'banco.sqlite');
  const aberto = { banco: criarBancoLocalSQLite(arquivo, { criar: true }) };
  t.after(() => {
    aberto.banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  async function cli(...argv) {
    let stdout = '';
    let stderr = '';
    const codigo = await executarCli([...argv, '--json'], {
      cadastros: aberto.banco,
      operadorLocal,
      // perfil de fixture: concede tudo; a ACL real é coberta em cli-gestao-acl-e2e
      operacoesMesa: operadorLocal ? { operador: operadorLocal, mesa: undefined, fabricaAcesso: () => ({ permite: async () => true }) } : undefined,
      stdout: { write: (x) => { stdout += x; } },
      stderr: { write: (x) => { stderr += x; } },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null, stderr };
  }
  return {
    cli,
    reabrir() { aberto.banco.fechar(); aberto.banco = criarBancoLocalSQLite(arquivo); },
    get banco() { return aberto.banco; },
  };
}

test('gestão de papel, pessoa e equipamento: cadastrar, associar, consultar e atualizar', async (t) => {
  const c = preparar(t);
  assert.equal((await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo')).codigo, 0);
  assert.equal((await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana')).resultado.estado, 'pessoa_cadastrada');
  assert.equal((await c.cli('equipamento', 'cadastrar', '--id', 'mic1', '--tipo', 'entrada', '--nome', 'Microfone',
    '--porta', 'p1', '--funcao-audio', 'entrada')).codigo, 0);
  await c.cli('pessoa', 'associar-papel', '--id', 'ana', '--papel', 'baixo');
  await c.cli('pessoa', 'associar-equipamento', '--id', 'ana', '--equipamento', 'mic1');
  let r = await c.cli('pessoa', 'atualizar', '--id', 'ana', '--nome', 'Ana Maria');
  assert.equal(r.resultado.estado, 'pessoa_atualizada');
  r = await c.cli('equipamento', 'atualizar', '--id', 'mic1', '--nome', 'Microfone 2');
  assert.equal(r.resultado.equipamento.nome, 'Microfone 2');
  r = await c.cli('pessoa', 'consultar', '--id', 'ana');
  assert.deepEqual(r.resultado.pessoa, { id: 'ana', nome: 'Ana Maria', papeis: ['baixo'], equipamentos: ['mic1'] });
});

test('gestão de equipe: criar, adicionar integrante, consultar e excluir sem excluir a pessoa', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  assert.equal((await c.cli('equipe', 'criar', '--id', 'louvor', '--codigo', 'LV', '--nome', 'Louvor')).codigo, 0);
  let r = await c.cli('equipe', 'adicionar-integrante', '--id', 'louvor', '--pessoa', 'ana', '--papel', 'baixo');
  assert.equal(r.codigo, 0);
  r = await c.cli('equipe', 'consultar', '--id', 'louvor');
  assert.equal(r.resultado.equipe.integrantes[0].pessoa, 'ana');
  r = await c.cli('equipe', 'excluir', '--id', 'louvor');
  assert.deepEqual(r.resultado, { estado: 'equipe_excluida', id: 'louvor' });
  assert.equal((await c.cli('equipe', 'consultar', '--id', 'louvor')).resultado.estado, 'nao_encontrado');
  assert.equal((await c.cli('pessoa', 'consultar', '--id', 'ana')).codigo, 0);
});

test('gestão de evento: criar com participante, selecionar, consultar e excluir', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  let r = await c.cli('evento', 'criar', '--id', 'culto-1', '--pessoa', 'ana', '--papel', 'baixo');
  assert.equal(r.resultado.estado, 'evento_criado');
  assert.equal((await c.cli('evento', 'selecionar', '--id', 'culto-1')).codigo, 0);
  assert.equal(c.banco.eventos.consultarUltimoEvento(), 'culto-1');
  r = await c.cli('evento', 'consultar', '--id', 'culto-1');
  assert.equal(r.resultado.evento.participantes[0].pessoa, 'ana');
  r = await c.cli('evento', 'excluir', '--id', 'culto-1');
  assert.equal(r.resultado.estado, 'evento_excluido');
  assert.equal(c.banco.eventos.consultarUltimoEvento(), undefined);
  assert.equal((await c.cli('pessoa', 'consultar', '--id', 'ana')).codigo, 0);
});

test('os cadastros sobrevivem ao fechamento e à reabertura do banco', async (t) => {
  const c = preparar(t);
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  c.reabrir();
  assert.equal((await c.cli('pessoa', 'consultar', '--id', 'ana')).resultado.pessoa.nome, 'Ana');
});

test('duplicidade, referência inexistente e consulta ausente são recusadas sem alterar dados', async (t) => {
  const c = preparar(t);
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  let r = await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Outra');
  assert.deepEqual([r.codigo, r.resultado.estado], [1, 'recusado']);
  assert.equal(c.banco.pessoas.consultarPessoa('ana').nome, 'Ana');
  r = await c.cli('pessoa', 'associar-papel', '--id', 'ana', '--papel', 'inexistente');
  assert.deepEqual([r.codigo, r.resultado.estado], [1, 'recusado']);
  r = await c.cli('pessoa', 'consultar', '--id', 'ninguem');
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'nao_encontrado' }]);
  r = await c.cli('evento', 'criar', '--id', 'ev', '--pessoa', 'fantasma');
  assert.equal(r.resultado.estado, 'recusado');
  assert.equal(c.banco.eventos.consultarEvento('ev'), undefined);
});

test('sem operador a gestão é negada e sem cadastros compostos é indisponível', async (t) => {
  const c = preparar(t, { operadorLocal: null });
  const r = await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  assert.equal(r.codigo, 1);
  assert.equal(r.resultado, null);
  assert.equal(c.banco.pessoas.consultarPessoa('ana'), undefined);

  let stdout = '';
  const codigo = await executarCli(['pessoa', 'consultar', '--id', 'ana', '--json'], {
    operadorLocal: 'admin', stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.deepEqual([codigo, JSON.parse(stdout)], [1, { estado: 'cadastros_indisponiveis' }]);
});

test('argumento inválido retorna código 2 e a ajuda lista os grupos', async (t) => {
  const c = preparar(t);
  const r = await c.cli('equipamento', 'cadastrar', '--id', 'x', '--tipo', 't', '--nome', 'n', '--porta', 'p', '--funcao-audio', 'fumaça');
  assert.equal(r.codigo, 2);
  let stdout = '';
  await executarCli(['--help'], { stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} } });
  for (const grupo of ['papel', 'pessoa', 'equipe', 'equipamento', 'evento']) assert.match(stdout, new RegExp(`\\b${grupo}\\b`));
});

test('listar, atualizar completo e remover vínculos', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  await c.cli('pessoa', 'cadastrar', '--id', 'bia', '--nome', 'Bia');
  await c.cli('equipamento', 'cadastrar', '--id', 'mic1', '--tipo', 'entrada', '--nome', 'Mic', '--porta', 'p1', '--funcao-audio', 'entrada');
  await c.cli('equipe', 'criar', '--id', 'lv', '--codigo', 'LV', '--nome', 'Louvor');
  assert.deepEqual((await c.cli('pessoa', 'listar')).resultado.pessoas.map(p => p.id), ['ana', 'bia']);
  assert.equal((await c.cli('equipamento', 'listar')).resultado.equipamentos.length, 1);
  assert.equal((await c.cli('equipe', 'listar')).resultado.equipes[0].id, 'lv');
  assert.equal((await c.cli('equipamento', 'atualizar', '--id', 'mic1', '--tipo', 'saida')).resultado.equipamento.tipo, 'saida');
  assert.equal((await c.cli('equipe', 'atualizar', '--id', 'lv', '--nome', 'Louvor 2')).resultado.equipe.nome, 'Louvor 2');
  await c.cli('pessoa', 'associar-papel', '--id', 'ana', '--papel', 'baixo');
  await c.cli('pessoa', 'associar-equipamento', '--id', 'ana', '--equipamento', 'mic1');
  assert.deepEqual((await c.cli('pessoa', 'remover-papel', '--id', 'ana', '--papel', 'baixo')).resultado.pessoa.papeis, []);
  assert.deepEqual((await c.cli('pessoa', 'remover-equipamento', '--id', 'ana', '--equipamento', 'mic1')).resultado.pessoa.equipamentos, []);
  assert.equal((await c.cli('pessoa', 'remover-papel', '--id', 'ana', '--papel', 'baixo')).codigo, 1);
  await c.cli('equipe', 'adicionar-integrante', '--id', 'lv', '--pessoa', 'ana');
  assert.deepEqual((await c.cli('equipe', 'remover-integrante', '--id', 'lv', '--pessoa', 'ana')).resultado.equipe.integrantes, []);
  assert.equal((await c.cli('pessoa', 'consultar', '--id', 'ana')).codigo, 0);
});

test('evento completo: vários participantes e usos de equipamento, com recusas', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  await c.cli('pessoa', 'cadastrar', '--id', 'bia', '--nome', 'Bia');
  await c.cli('equipamento', 'cadastrar', '--id', 'mic1', '--tipo', 'entrada', '--nome', 'Mic', '--porta', 'p1', '--funcao-audio', 'entrada');
  await c.cli('evento', 'criar', '--id', 'ev');
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana', '--papel', 'baixo')).codigo, 0);
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'bia')).codigo, 0);
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'fantasma')).resultado.estado, 'recusado');
  let r = await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--pessoa', 'ana');
  assert.equal(r.resultado.evento.usosEquipamento[0].participante, 'ev-ana');
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'zzz')).resultado.estado, 'recusado');
  r = await c.cli('evento', 'consultar', '--id', 'ev');
  assert.equal(r.resultado.evento.participantes.length, 2);
  assert.equal(r.resultado.evento.usosEquipamento.length, 1);
  assert.deepEqual((await c.cli('evento', 'listar')).resultado.eventos, ['ev']);
});

test('excluir pessoa e equipamento esvazia vínculos sem excluir outras entidades (PU-14)', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  for (const id of ['ana', 'bia', 'cris']) await c.cli('pessoa', 'cadastrar', '--id', id, '--nome', id);
  for (const id of ['mic1', 'mic2']) await c.cli('equipamento', 'cadastrar', '--id', id, '--tipo', 'entrada', '--nome', id, '--porta', 'p', '--funcao-audio', 'entrada');
  await c.cli('equipe', 'criar', '--id', 'lv', '--codigo', 'LV', '--nome', 'Louvor');
  for (const id of ['ana', 'bia', 'cris']) await c.cli('equipe', 'adicionar-integrante', '--id', 'lv', '--pessoa', id, '--papel', 'baixo');
  await c.cli('pessoa', 'associar-equipamento', '--id', 'bia', '--equipamento', 'mic1');
  await c.cli('evento', 'criar', '--id', 'ev');
  for (const id of ['ana', 'bia', 'cris']) await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', id);
  await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--pessoa', 'ana');
  await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic2');

  let r = await c.cli('pessoa', 'excluir', '--id', 'ana');
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: 'pessoa_excluida', id: 'ana' }]);
  assert.equal((await c.cli('pessoa', 'consultar', '--id', 'ana')).resultado.estado, 'nao_encontrado');
  assert.deepEqual((await c.cli('equipe', 'consultar', '--id', 'lv')).resultado.equipe.integrantes.map(i => i.pessoa), ['bia', 'cris']);
  const evento = (await c.cli('evento', 'consultar', '--id', 'ev')).resultado.evento;
  assert.deepEqual(evento.participantes.map(p => p.pessoa), ['bia', 'cris']);
  assert.equal(evento.usosEquipamento[0].participante, undefined);
  assert.equal((await c.cli('equipamento', 'consultar', '--id', 'mic1')).codigo, 0);
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('equipe', 'adicionar-integrante', '--id', 'lv', '--pessoa', 'bia')).resultado.estado, 'recusado');

  r = await c.cli('equipamento', 'excluir', '--id', 'mic1');
  assert.equal(r.resultado.estado, 'equipamento_excluido');
  assert.deepEqual((await c.cli('pessoa', 'consultar', '--id', 'bia')).resultado.pessoa.equipamentos, []);
  assert.deepEqual((await c.cli('evento', 'consultar', '--id', 'ev')).resultado.evento.usosEquipamento.map(u => u.equipamento), ['mic2']);
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic2', '--pessoa', 'bia')).resultado.estado, 'recusado');
  assert.equal((await c.cli('pessoa', 'excluir', '--id', 'ninguem')).resultado.estado, 'nao_encontrado');
  assert.equal(c.banco.db.prepare('PRAGMA foreign_key_check').all().length, 0);
  assert.equal(c.banco.pessoas.consultarPapel('baixo').nome, 'Baixo');
});
