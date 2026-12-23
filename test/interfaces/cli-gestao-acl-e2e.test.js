import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { executarCli } from '../../src/interfaces/cli-leitura.js';
import { TERMINAL } from "../fixtures/terminal.js";

function preparar(t, operador = 'admin') {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-gestao2-'));
  const banco = criarBancoJsonTeste(path.join(dir, 'banco.json'));
  t.after(() => {
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  async function cli(...argv) {
    let stdout = '';
    const codigo = await executarCli([...argv, '--json'], {
      cadastros: banco,
      terminal: operador ? TERMINAL : undefined,
      operacoesMesa: { operador, mesa: undefined, fabricaAcesso: () => ({ permite: async () => true }) }, // fixture: a gestão pela CLI não usa a ACL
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
  await c.cli('evento', 'criar', '--id', 'ev', '--nome', 'Evento ev', '--pessoa', 'ana', '--papel', 'baixo');
  assert.deepEqual((await c.cli('papel', 'listar')).resultado.papeis.map(p => p.id), ['baixo', 'voz']);
  assert.equal((await c.cli('papel', 'atualizar', '--id', 'voz', '--nome', 'Vocal')).resultado.papel.nome, 'Vocal');
  assert.equal((await c.cli('papel', 'consultar', '--id', 'voz')).resultado.papel.nome, 'Vocal');
  assert.equal((await c.cli('papel', 'excluir', '--id', 'baixo')).resultado.estado, 'papel_excluido');
  assert.deepEqual((await c.cli('pessoa', 'consultar', '--id', 'ana')).resultado.pessoa.papeis, ['voz']);
  assert.deepEqual((await c.cli('equipe', 'consultar', '--id', 'lv')).resultado.equipe.integrantes[0].papeis, []);
  assert.deepEqual((await c.cli('evento', 'consultar', '--id', 'ev')).resultado.evento.participantes[0].papeis, []);
  assert.equal((await c.cli('papel', 'excluir', '--id', 'baixo')).resultado.estado, 'nao_encontrado');
  assert.equal(c.banco.pessoas.consultarPapel('baixo'), undefined);
});

test('porta de equipamento e remoção isolada de participante e de uso em evento', async (t) => {
  const c = preparar(t);
  const mesa = await c.cli('equipamento', 'atualizar-porta', '--id', 'mesa-topologia', '--porta', 'entrada-1', '--nome', 'Entrada');
  assert.deepEqual(mesa.resultado.equipamento.portas, [{ codigo: 'entrada-1', nome: 'Entrada' }]);
  await c.cli('pessoa', 'cadastrar', '--id', 'ana', '--nome', 'Ana');
  await c.cli('pessoa', 'cadastrar', '--id', 'bia', '--nome', 'Bia');
  await c.cli('equipamento', 'cadastrar', '--id', 'mic1', '--tipo', 'entrada', '--nome', 'Mic', '--porta', 'p1', '--funcao-audio', 'entrada');
  let r = await c.cli('equipamento', 'atualizar-porta', '--id', 'mic1', '--porta', 'p1', '--nome', 'Principal', '--funcao-audio', 'ambas');
  assert.deepEqual(r.resultado.equipamento.portas[0], { codigo: 'p1', nome: 'Principal', funcaoAudio: 'ambas' });
  assert.equal((await c.cli('equipamento', 'atualizar-porta', '--id', 'mic1', '--porta', 'zz', '--nome', 'x')).resultado.estado, 'recusado');
  await c.cli('evento', 'criar', '--id', 'ev', '--nome', 'Evento ev');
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
