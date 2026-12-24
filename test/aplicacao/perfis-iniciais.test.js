import { criarCatalogoGestaoCadastros } from '../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js';
import { regrasGeraisIniciais } from '../../src/dominio/acesso/acl-inicial.js';
import { validarRegra } from '../../src/dominio/acesso/regras-acl.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBancoJsonTeste, criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarBancoLocalSQLite } from '../../src/integracoes/banco-local-sqlite.js';
import { criarComposicaoOperacoesMesa } from '../../src/aplicacao/operacoes/acesso-operacoes-mesa.js';
import { cadastrarPerfis, concederEnvios } from '../fixtures/perfis.js';

const aux1 = { mesa: 'm', canal: 'c1', saida: 'aux-1' };
const aux2 = { mesa: 'm', canal: 'c1', saida: 'aux-2' };
const canal = { mesa: 'm', canal: 'c1' };
function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-perfis-'));
  const banco = criarBancoLocalSQLite(path.join(dir, 'banco.sqlite'), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ }
  });
  banco.pessoas.cadastrarPapel({ id: 'musico-bia', codigo: 'mb', nome: 'Músico da Bia' });
  for (const id of ['ana', 'carla', 'bia', 'davi']) banco.pessoas.cadastrarPessoa({ id, nome: id });
  cadastrarPerfis(banco);
  concederEnvios(banco, 'ev', 'musico-bia', [aux1]);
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
  assert.equal(banco.acesso.revisaoAtual(), 1);
  cadastrarPerfis(banco);
  assert.equal(banco.acesso.revisaoAtual(), 1);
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

    assert.equal(concederEnvios(banco, "ev", "musico-bia", [aux1]), 2);
    assert.equal(banco.acesso.revisaoAtual(), antes + 1);
    assert.equal(concederEnvios(banco, "ev", "musico-bia", [aux1]), 0);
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
  assert.equal(await permite('ana', 'nivel_envio_mesa', { mesa: 'm', canal: 'c9', saida: 'aux-1' }), true);
  assert.equal(await permite('bia', 'nivel_envio_mesa', { mesa: 'm', canal: 'c9', saida: 'aux-1' }), false);
});

test('dados inválidos são recusados', () => {
  const regra = regrasGeraisIniciais()[0];
  for (const invalida of [{ contexto: '' }, { escopo: {} }, { escopo: { alcance: 'x' } }, { papel: '' }]) {
    assert.throws(() => validarRegra({ ...regra, ...invalida }), TypeError);
  }
});

test('o perfil de administrador do terminal semeia só as concessões desse papel', (t) => {
  const { banco } = preparar(t);
  const regras = (papel) => banco.acesso.listarComRevisao({ papeis: [papel], contexto: 'outro' }).regras;
  assert.equal(banco.acesso.revisaoAtual(), 1);
  assert.deepEqual(regras('administrador'), [{ papel: 'administrador', contexto: 'todos-os-eventos',
    permissao: 'todas', escopo: { alcance: 'qualquer' } }]);
  assert.ok(regras('dirigente').every(item => item.contexto === 'todos-os-eventos'));
  assert.ok(regras('dirigente').some(item => item.permissao === 'gestao_evento_listar'));
  assert.deepEqual(regras('musico-bia'), []);
  assert.equal(banco.acesso.revisaoAtual(), 1);
});

test('toda permissão inicial existe no catálogo de concessões', () => {
  const registro = criarCatalogoGestaoCadastros().find(({ id }) => id === 'acl_conceder');
  const { valores } = registro.parametros.find(({ nome }) => nome === 'permissao');
  for (const { permissao } of regrasGeraisIniciais()) assert.ok(valores.includes(permissao), permissao);
});

test('JSON antigo reúne regras gerais e do evento e a última retirada sobrevive à reabertura', (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-acl-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const arquivo = path.join(dir, 'instalacao.json');
  criarBancoJsonTeste(arquivo).pessoas.cadastrarPapel({ id: 'musico', codigo: 'm', nome: 'Músico' });
  const documento = JSON.parse(readFileSync(arquivo, 'utf8'));
  const antiga = { papel: 'musico', permissao: 'mute_envio_mesa', contexto: 'ev', escopo: aux1 };
  documento.cadastros.acl = { revisao: 4, regras: [antiga] };
  writeFileSync(arquivo, JSON.stringify(documento));
  const antes = readFileSync(arquivo, 'utf8');
  const { acesso } = abrirBancoJsonTeste(arquivo);
  const consultar = (contexto) => acesso.listar({ papeis: ['musico'], contexto });
  const gerais = consultar('outro');
  assert.equal(gerais.length, 2);
  assert.deepEqual(consultar('ev').filter(r => r.contexto === 'ev'), [antiga]);
  assert.equal(consultar('ev').length, 3);
  assert.equal(acesso.conceder(antiga), false);
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
  assert.equal(acesso.revogar(gerais[0]), true);
  const gravada = JSON.parse(readFileSync(arquivo, 'utf8')).cadastros.acl;
  assert.equal(gravada.revisao, 5);
  assert.ok(gravada.regras.some(r => r.permissao === 'todas'));
  assert.deepEqual(consultar('outro'), [gerais[1]]);
  const parcial = JSON.parse(readFileSync(arquivo, 'utf8'));
  parcial.cadastros.acl.regras = [gerais[1]];
  writeFileSync(arquivo, JSON.stringify(parcial));
  assert.equal(acesso.revogar(gerais[1]), true);
  const reaberto = abrirBancoJsonTeste(arquivo).acesso;
  assert.deepEqual(reaberto.listar({ papeis: ['musico', 'dirigente', 'administrador'], contexto: 'ev' }), []);
  assert.equal(reaberto.revisaoAtual(), 6);
});
