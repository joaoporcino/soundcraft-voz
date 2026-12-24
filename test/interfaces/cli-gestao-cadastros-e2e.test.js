import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBancoJsonTeste, criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { TERMINAL } from "../fixtures/terminal.js";

function preparar(t, { operadorLocal = 'admin' } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-gestao-'));
  const arquivo = path.join(dir, 'banco.json');
  const aberto = { banco: criarBancoJsonTeste(arquivo) };
  t.after(() => {
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  async function cli(...argv) {
    let stdout = '';
    let stderr = '';
    const codigo = await executarCli([...argv, '--json'], {
      cadastros: aberto.banco,
      terminal: operadorLocal ? TERMINAL : undefined,
      // perfil de fixture: concede tudo; a ACL real é coberta em cli-gestao-acl-e2e
      operacoesMesa: operadorLocal ? { operador: operadorLocal, mesa: undefined, fabricaAcesso: () => ({ permite: async () => true }) } : undefined,
      stdout: { write: (x) => { stdout += x; } },
      stderr: { write: (x) => { stderr += x; } },
    });
    return { codigo, resultado: stdout ? JSON.parse(stdout) : null, stderr };
  }
  return {
    cli,
    reabrir() { aberto.banco = abrirBancoJsonTeste(arquivo); },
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
  let r = await c.cli('evento', 'criar', '--id', 'culto-1', '--nome', 'Evento culto-1', '--pessoa', 'ana', '--papel', 'baixo');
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
  r = await c.cli('evento', 'criar', '--id', 'ev', '--nome', 'Evento ev', '--pessoa', 'fantasma');
  assert.equal(r.resultado.estado, 'recusado');
  assert.equal(c.banco.eventos.consultarEvento('ev'), undefined);
});

test('sem a identidade do terminal a gestão é negada e sem cadastros compostos é indisponível', async (t) => {
  const c = preparar(t, { operadorLocal: null });
  const r = await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  assert.equal(r.codigo, 1);
  assert.equal(r.resultado, null);
  assert.equal(c.banco.pessoas.consultarPessoa('ana'), undefined);

  let stdout = '';
  const codigo = await executarCli(['pessoa', 'consultar', '--id', 'ana', '--json'], {
    terminal: TERMINAL, stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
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
  assert.deepEqual((await c.cli('equipamento', 'listar')).resultado.equipamentos.map(({ id }) => id), ['mesa-topologia', 'mic1']);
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
  await c.cli('evento', 'criar', '--id', 'ev', '--nome', 'Evento ev');
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana', '--papel', 'baixo',
    '--retorno-digital', '8')).codigo, 0);
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'bia')).codigo, 0);
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'fantasma')).resultado.estado, 'recusado');
  let r = await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--pessoa', 'ana');
  assert.equal(r.resultado.evento.usosEquipamento[0].participante, 'ev-ana');
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'zzz')).resultado.estado, 'recusado');
  for (const [pessoa, canal] of [['ana', '10'], ['bia', '20']]) {
    assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--pessoa', pessoa,
      '--canal', canal)).codigo, 0);
  }
  c.reabrir();
  r = await c.cli('evento', 'consultar', '--id', 'ev');
  assert.equal(r.resultado.evento.participantes.length, 2);
  assert.equal(r.resultado.evento.participantes[0].retornoDigital, 8);
  assert.deepEqual(r.resultado.evento.usosEquipamento.map(({ canal, participante }) => [canal, participante]),
    [[undefined, 'ev-ana'], [10, 'ev-ana'], [20, 'ev-bia']]);
  r = await c.cli('evento', 'remover-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--canal', '10');
  assert.deepEqual(r.resultado.evento.usosEquipamento.map(({ canal }) => canal), [undefined, 20]);
  assert.deepEqual((await c.cli('evento', 'listar')).resultado.eventos, [{ id: 'ev', nome: 'Evento ev' }]);
});

test('inativar pessoa e equipamento: saem das listas e de novos vínculos, mantêm os eventos existentes (PU-22)', async (t) => {
  const c = preparar(t);
  await c.cli('papel', 'cadastrar', '--id', 'baixo', '--codigo', 'bx', '--nome', 'Baixo');
  for (const id of ['ana', 'bia']) await c.cli('pessoa', 'cadastrar', '--id', id, '--nome', id);
  for (const id of ['mic1', 'mic2']) await c.cli('equipamento', 'cadastrar', '--id', id, '--tipo', 'entrada', '--nome', id, '--porta', 'p', '--funcao-audio', 'entrada');
  await c.cli('equipe', 'criar', '--id', 'lv', '--codigo', 'LV', '--nome', 'Louvor');
  await c.cli('equipe', 'adicionar-integrante', '--id', 'lv', '--pessoa', 'ana');
  await c.cli('evento', 'criar', '--id', 'ev', '--nome', 'Evento ev');
  await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana');
  await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1', '--pessoa', 'ana');

  let r = await c.cli('pessoa', 'inativar', '--id', 'ana');
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: 'pessoa_inativada', id: 'ana', ativa: false }]);
  r = await c.cli('equipamento', 'inativar', '--id', 'mic1');
  assert.deepEqual([r.codigo, r.resultado.ativo], [0, false]);

  assert.deepEqual((await c.cli('pessoa', 'listar')).resultado.pessoas.map(p => p.id), ['bia']);
  assert.deepEqual((await c.cli('pessoa', 'listar', '--inativas', 'true')).resultado.pessoas.map(p => [p.id, p.ativa]), [['ana', false], ['bia', true]]);
  assert.deepEqual((await c.cli('equipamento', 'listar')).resultado.equipamentos.map(e => e.id), ['mesa-topologia', 'mic2']);
  assert.deepEqual((await c.cli('equipamento', 'listar', '--inativos', 'true')).resultado.equipamentos.map(({ id, ativo }) => [id, ativo]),
    [['mesa-topologia', true], ['mic1', false], ['mic2', true]]);

  // o cadastro e o evento existente permanecem; o equipamento fica sem dono se a pessoa sair da escala
  assert.equal((await c.cli('pessoa', 'consultar', '--id', 'ana')).resultado.pessoa.nome, 'ana');
  const evento = (await c.cli('evento', 'consultar', '--id', 'ev')).resultado.evento;
  assert.deepEqual([evento.participantes.map(p => p.pessoa), evento.usosEquipamento[0].equipamento], [['ana'], 'mic1']);
  r = await c.cli('evento', 'remover-participante', '--id', 'ev', '--pessoa', 'ana');
  assert.equal(r.resultado.evento.usosEquipamento[0].participante, undefined);

  // não é oferecida em novos eventos, equipes e associações
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'criar', '--id', 'ev2', '--nome', 'Evento ev2', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('equipe', 'adicionar-integrante', '--id', 'lv', '--pessoa', 'ana')).resultado.estado, 'recusado');
  assert.equal((await c.cli('evento', 'adicionar-equipamento', '--id', 'ev', '--equipamento', 'mic1')).resultado.estado, 'recusado');
  assert.equal((await c.cli('pessoa', 'associar-equipamento', '--id', 'bia', '--equipamento', 'mic1')).resultado.estado, 'recusado');

  // reativar devolve a pessoa e o equipamento às opções
  assert.equal((await c.cli('pessoa', 'reativar', '--id', 'ana')).resultado.estado, 'pessoa_reativada');
  assert.equal((await c.cli('equipamento', 'reativar', '--id', 'mic1')).resultado.estado, 'equipamento_reativado');
  assert.equal((await c.cli('evento', 'adicionar-participante', '--id', 'ev', '--pessoa', 'ana')).codigo, 0);
  assert.equal((await c.cli('pessoa', 'inativar', '--id', 'ninguem')).resultado.estado, 'recusado');
  assert.deepEqual(c.banco.eventos.papeisDaPessoaNoEvento('ev', 'ana'), []);
});

test('nome do evento e atributos do equipamento: cadastrar, atualizar, exibir e recusar pela CLI', async (t) => {
  const c = preparar(t);
  await c.cli('equipamento', 'cadastrar', '--id', 'mic', '--tipo', 'microfone', '--nome', 'Voz', '--porta', 'p',
    '--funcao-audio', 'saida', '--cor', 'azul', '--conexao', 'sem_fio', '--modelo', 'SM58', '--fabricante', 'Shure');
  let r = await c.cli('equipamento', 'atualizar', '--id', 'mic', '--cor', 'preto', '--conexao', 'com_fio');
  assert.equal(r.resultado.estado, 'equipamento_atualizado');
  c.reabrir();
  const { cor, conexao, modelo, fabricante } = (await c.cli('equipamento', 'consultar', '--id', 'mic')).resultado.equipamento;
  assert.deepEqual([cor, conexao, modelo, fabricante], ['preto', 'com_fio', 'SM58', 'Shure']);
  assert.equal((await c.cli('equipamento', 'atualizar', '--id', 'mic', '--conexao', 'radio')).codigo, 2);

  assert.equal((await c.cli('evento', 'criar', '--id', 'sem-nome')).codigo, 2);
  assert.equal((await c.cli('evento', 'criar', '--id', 'natal', '--nome', 'Cantata de Natal')).codigo, 0);
  r = await c.cli('evento', 'criar', '--id', 'natal-2', '--nome', 'cantata de natal');
  assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'recusado', motivo: 'nome_duplicado' }]);
  r = await c.cli('evento', 'atualizar', '--id', 'natal', '--nome', 'Cantata 2026');
  assert.deepEqual([r.resultado.estado, r.resultado.evento.nome], ['evento_atualizado', 'Cantata 2026']);
  assert.equal((await c.cli('evento', 'atualizar', '--id', 'fantasma', '--nome', 'Outro')).resultado.estado, 'recusado');
  c.reabrir();
  assert.equal((await c.cli('evento', 'consultar', '--id', 'natal')).resultado.evento.nome, 'Cantata 2026');
  assert.deepEqual((await c.cli('evento', 'listar')).resultado.eventos, [{ id: 'natal', nome: 'Cantata 2026' }]);
});

test('remover-equipamento tira o uso gravado, pelo identificador ou pelo par único', async (t) => {
  const c = preparar(t);
  for (const id of ['mic', 'mic-3']) {
    await c.cli('equipamento', 'cadastrar', '--id', id, '--tipo', 'entrada', '--nome', id, '--porta', 'p', '--funcao-audio', 'entrada');
  }
  await c.cli('evento', 'criar', '--id', 'ev', '--nome', 'Evento ev');
  const usar = (id, equipamento, canal) => c.banco.eventos.adicionarUsoEquipamento('ev',
    { id, equipamento, ...(canal ? { canal } : {}) });
  const remover = (...argv) => c.cli('evento', 'remover-equipamento', '--id', 'ev', ...argv);
  const restantes = () => { c.reabrir(); return c.banco.eventos.consultarEvento('ev').usosEquipamento.map(({ id }) => id); };
  usar('ev-mic-3', 'mic-3');
  usar('u2', 'mic', 3);
  for (const argv of [['--equipamento', 'mic-3', '--canal', '3', '--uso', 'u2'],
    ['--equipamento', 'mic', '--canal', '3', '--uso', 'sumiu'],
    ['--equipamento', 'mic']]) {
    const r = await remover(...argv);
    assert.deepEqual([r.codigo, r.resultado], [1, { estado: 'recusado', motivo: 'uso_nao_encontrado' }], argv.join(' '));
  }
  assert.deepEqual(restantes(), ['ev-mic-3', 'u2']);
  // O identificador que se montaria para o par pertence ao uso de outro equipamento.
  assert.equal((await remover('--equipamento', 'mic', '--canal', '3')).codigo, 0);
  assert.deepEqual(restantes(), ['ev-mic-3']);
  usar('u3', 'mic', 3);
  usar('u4', 'mic', 3);
  assert.deepEqual((await remover('--equipamento', 'mic', '--canal', '3')).resultado,
    { estado: 'recusado', motivo: 'uso_ambiguo' });
  assert.equal((await remover('--equipamento', 'mic', '--canal', '3', '--uso', 'u4')).codigo, 0);
  usar('u5', 'mic');
  assert.equal((await remover('--equipamento', 'mic')).codigo, 0);
  assert.deepEqual(restantes(), ['ev-mic-3', 'u3']);
  assert.equal((await c.cli('evento', 'remover-equipamento', '--id', 'nada', '--equipamento', 'mic')).resultado.estado,
    'nao_encontrado');
});
