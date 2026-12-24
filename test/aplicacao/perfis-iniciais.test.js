import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { concessoesIniciais, semearPerfilAdministrador, semearPerfisIniciais } from '../../src/aplicacao/operacoes/perfis-iniciais.js';

const aux1 = { mesa: 'm', canal: 'c1', saida: 'aux-1' };
const aux2 = { mesa: 'm', canal: 'c1', saida: 'aux-2' };
const canal = { mesa: 'm', canal: 'c1' };
const dados = {
  contexto: 'ev',
  envios: [aux1, aux2],
  canais: [canal],
  retornosDosMusicos: [{ papel: 'musico-bia', alvos: [aux1] }],
};

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-perfis-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'musico-bia', codigo: 'mb', nome: 'Músico da Bia' });
  for (const id of ['ana', 'carla', 'bia', 'davi']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  semearPerfisIniciais({ banco, ...dados });
  banco.eventos.criarEvento({
    id: 'ev',
    participantes: [
      { id: 'p-ana', evento: 'ev', pessoa: 'ana', papeis: ['administrador'] },
      { id: 'p-carla', evento: 'ev', pessoa: 'carla', papeis: ['dirigente'] },
      { id: 'p-bia', evento: 'ev', pessoa: 'bia', papeis: ['musico-bia'] },
      { id: 'p-davi', evento: 'ev', pessoa: 'davi', papeis: [] },
    ],
  });
  banco.eventos.registrarUltimoEvento('ev');
  const permite = (operador, operacao, alvo) => criarComposicaoOperacoesMesa({ banco, mesa: undefined, operador })
    .fabricaAcesso().permite({ ator: operador, operacao, alvo });
  return { banco, permite };
}

test('a semeadura cria os papéis administrador e dirigente e é idempotente', (t) => {
  const { banco } = preparar(t);
  assert.equal(banco.pessoas.consultarPapel('administrador').nome, 'Administrador');
  assert.equal(banco.pessoas.consultarPapel('dirigente').nome, 'Dirigente');
  assert.equal(semearPerfisIniciais({ banco, ...dados }), 0);
  assert.throws(() => semearPerfisIniciais({ banco, ...dados, retornosDosMusicos: [{ papel: 'inexistente', alvos: [aux1] }] }), /papel não cadastrado/);
});

for (const [formato, abrir] of [
  ['JSON', (dir) => criarBancoJsonTeste(path.join(dir, 'instalacao.json'))],
  ['SQLite', (dir) => criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true })],
]) {
  test(`a semeadura em ${formato} grava o lote com uma só revisão e nada quando uma regra é inválida`, (t) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-lote-'));
    const banco = abrir(dir);
    t.after(() => {
      banco.fechar?.();
      try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
    });
    banco.pessoas.cadastrarPapel({ id: 'musico-bia', codigo: 'mb', nome: 'Músico da Bia' });
    const antes = banco.acesso.revisaoAtual();
    const regra = { papel: 'musico-bia', permissao: 'x', contexto: 'ev', escopo: aux1 };
    assert.throws(() => banco.acesso.concederLote([regra, { ...regra, escopo: {} }]), TypeError);
    assert.equal(banco.acesso.revisaoAtual(), antes);
    assert.deepEqual(banco.acesso.listar({ papeis: ['musico-bia'], contexto: 'ev' }), []);

    const unicas = new Set(concessoesIniciais(dados).map((item) => JSON.stringify(item))).size;
    assert.equal(semearPerfisIniciais({ banco, ...dados }), unicas);
    assert.equal(banco.acesso.revisaoAtual(), antes + 1);
    assert.equal(semearPerfisIniciais({ banco, ...dados }), 0);
    assert.equal(banco.acesso.revisaoAtual(), antes + 1);
  });
}

test('músico ajusta volume e mute somente do seu auxiliar', async (t) => {
  const { permite } = preparar(t);
  assert.equal(await permite('bia', 'nivel_envio_mesa', aux1), true);
  assert.equal(await permite('bia', 'mute_envio_mesa', aux1), true);
  assert.equal(await permite('bia', 'nivel_envio_mesa', aux2), false);
  assert.equal(await permite('bia', 'mute_canal_mesa', canal), false);
  assert.equal(await permite('bia', 'gestao_pessoa_cadastrar', { cadastro: 'pessoa' }), false);
});

test('dirigente herda e ajusta volume e mute de todos os auxiliares e gere eventos, pessoas e equipamentos', async (t) => {
  const { permite } = preparar(t);
  for (const aux of [aux1, aux2]) {
    assert.equal(await permite('carla', 'nivel_envio_mesa', aux), true);
    assert.equal(await permite('carla', 'mute_envio_mesa', aux), true);
  }
  for (const grupo of ['evento', 'pessoa', 'equipamento']) {
    assert.equal(await permite('carla', `gestao_${grupo}_listar`, { cadastro: grupo }), true);
  }
  assert.equal(await permite('carla', 'mute_canal_mesa', canal), false);
  assert.equal(await permite('carla', 'gestao_papel_cadastrar', { cadastro: 'papel' }), false);
  assert.equal(await permite('carla', 'gestao_equipe_criar', { cadastro: 'equipe' }), false);
});

test('administrador herda do dirigente e acrescenta canal e toda a gestão', async (t) => {
  const { permite } = preparar(t);
  assert.equal(await permite('ana', 'nivel_envio_mesa', aux2), true);
  assert.equal(await permite('ana', 'nivel_canal_mesa', canal), true);
  assert.equal(await permite('ana', 'mute_canal_mesa', canal), true);
  for (const [grupo, operacao] of [['papel', 'cadastrar'], ['equipe', 'criar'], ['pessoa', 'inativar'], ['evento', 'excluir']]) {
    assert.equal(await permite('ana', `gestao_${grupo}_${operacao}`, { cadastro: grupo }), true);
  }
});

test('pessoa sem perfil no evento ou fora do alvo concedido é negada', async (t) => {
  const { permite } = preparar(t);
  assert.equal(await permite('davi', 'nivel_envio_mesa', aux1), false);
  assert.equal(await permite('ana', 'nivel_envio_mesa', { mesa: 'm', canal: 'c9', saida: 'aux-1' }), false);
});

test('dados inválidos são recusados', () => {
  assert.throws(() => concessoesIniciais({ ...dados, contexto: '' }), /contexto/);
  assert.throws(() => concessoesIniciais({ ...dados, envios: [{ mesa: 'm' }] }), /alvo de envio/);
  assert.throws(() => concessoesIniciais({ ...dados, canais: 'x' }), /lista/);
  assert.throws(() => concessoesIniciais({ ...dados, retornosDosMusicos: [{ alvos: [aux1] }] }), /papel do músico/);
});

test('o perfil de administrador do terminal semeia só as concessões desse papel', (t) => {
  const { banco } = preparar(t);
  const regras = (papel) => banco.acesso.listarComRevisao({ papeis: [papel], contexto: 'outro' }).regras;
  assert.ok(semearPerfilAdministrador(banco, 'outro') > 0);
  assert.ok(regras('administrador').length > 0);
  assert.deepEqual(regras('dirigente'), []);
  assert.deepEqual(regras('musico-bia'), []);
  assert.equal(semearPerfilAdministrador(banco, 'outro'), 0);
});
