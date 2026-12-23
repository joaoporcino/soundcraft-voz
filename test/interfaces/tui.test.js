import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { ESLint } from 'eslint';
import { render, cleanup } from 'ink-testing-library';
import { Aplicativo } from '../../src/interfaces/tui/aplicativo.js';
import { criarFronteiraTui } from '../../src/interfaces/tui/fronteira.js';
import { navegar, inicial } from '../../src/interfaces/tui/navegacao.js';
import { classificar } from '../../src/interfaces/tui/desfechos.js';
import { iniciarTui } from '../../src/interfaces/tui-entrada.js';
import { criarFachadaOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { criarOperacoesComuns } from '../../src/aplicacao/composicao-terminal.js';
import { criarFachadaPiloto, executarCli } from '../../src/interfaces/cli-leitura.js';
import { contextoOperadorPiloto } from '../../src/aplicacao/catalogo-operacoes-piloto.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';

const SETA_BAIXO = '\x1b[B';
const SETA_CIMA = '\x1b[A';
const ENTER = '\r';
const ESC = '\x1b';
const APAGAR = '\x7f';
const CTRL_C = '\x03';

const OPERACOES_TUI = ['pessoa_cadastrar', 'pessoa_consultar', 'pessoa_atualizar', 'pessoa_listar',
  'pessoa_inativar', 'pessoa_reativar'];
const catalogo = new Map(criarFachadaPiloto().listar('tui').map((r) => [r.id, r]));

const ANA = { id: 'ana', nome: 'Ana', ativa: true };
const respostasPadrao = {
  pessoa_listar: { estado: 'lido', pessoas: [ANA] },
  pessoa_consultar: { estado: 'lido', pessoa: { id: 'ana', nome: 'Ana', papeis: ['baixo'], equipamentos: [] } },
  pessoa_cadastrar: { estado: 'pessoa_cadastrada' },
  pessoa_atualizar: { estado: 'pessoa_atualizada', pessoa: { id: 'ana', nome: 'Ana Maria' } },
  pessoa_inativar: { estado: 'pessoa_inativada', id: 'ana', ativa: false },
  pessoa_reativar: { estado: 'pessoa_reativada', id: 'ana', ativa: true },
};

/** Fronteira simulada com o contrato real do catálogo; cada resposta pode ser um valor ou uma função. */
function fronteiraSimulada(respostas = {}) {
  const pedidos = [];
  return {
    pedidos,
    escritas: () => pedidos.filter(([id]) => !['pessoa_listar', 'pessoa_consultar'].includes(id)),
    listar: () => [...catalogo.values()],
    async despachar(id, parametros) {
      pedidos.push([id, parametros]);
      const resposta = { ...respostasPadrao, ...respostas }[id];
      return typeof resposta === 'function' ? resposta(parametros) : resposta;
    },
  };
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function ate(condicao, mensagem) {
  for (let i = 0; i < 300; i += 1) {
    if (condicao()) return;
    await pausa(10);
  }
  assert.fail(typeof mensagem === 'function' ? mensagem() : mensagem);
}

function redimensionar(app, colunas, linhas) {
  Object.defineProperty(app.stdout, 'columns', { value: colunas, configurable: true });
  Object.defineProperty(app.stdout, 'rows', { value: linhas, configurable: true });
  app.stdout.emit('resize');
}

async function abrir(t, fronteira, { operador = 'admin' } = {}) {
  const app = render(h(Aplicativo, { porta: fronteira, operador }));
  t.after(() => cleanup());
  redimensionar(app, 100, 40);
  const tela = () => app.lastFrame() ?? '';
  const ver = (padrao) => ate(() => padrao.test(tela()), () => `esperado ${padrao} em:\n${tela()}`);
  async function teclas(...sequencia) {
    for (const tecla of sequencia) {
      app.stdin.write(tecla);
      // Um Esc isolado só é entregue depois de o Ink descartar que seja o início de uma sequência.
      await pausa(tecla === ESC ? 60 : 15);
    }
  }
  await ver(/SOUNDCRAFT/);
  await pausa(30);
  return { app, tela, ver, teclas };
}

async function abrirPessoas(t, fronteira) {
  const c = await abrir(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/PESSOAS/);
  await pausa(30);
  return c;
}

test('início mostra estado desconhecido sem afirmar conexão e recusa áreas indisponíveis', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrir(t, fronteira);
  await c.ver(/Cadastros: disponível/);
  assert.match(c.tela(), /Operador local: admin/);
  assert.match(c.tela(), /Mesa: desconhecido/);
  assert.match(c.tela(), /Áudio e voz: desconhecido/);
  assert.doesNotMatch(c.tela(), /conectad/i);
  for (const area of ['Equipamentos e conexões', 'Equipes e eventos', 'Perfis e acessos', 'Mesa', 'Áudio e voz',
    'Configuração e recuperação']) assert.match(c.tela(), new RegExp(`${area} \\(indisponível\\)`));
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Equipamentos e conexões: ainda não está disponível/);
  assert.deepEqual(fronteira.pedidos, [['pessoa_listar', {}]]);
});

test('início sem operador não oferece Pessoas e não chama cadastros de disponíveis', async (t) => {
  const fronteira = fronteiraSimulada({ pessoa_listar: { estado: 'negado' } });
  const c = await abrir(t, fronteira, { operador: null });
  await c.ver(/Cadastros: desconhecido \(consulta negada\)/);
  assert.match(c.tela(), /Operador local: não configurado/);
  await c.teclas(ENTER);
  await c.ver(/exige o operador local/);
  assert.doesNotMatch(c.tela(), /PESSOAS/);
});

test('navegação por setas, Tab, Enter e Esc leva da lista ao detalhe e volta ao início', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirPessoas(t, fronteira);
  await c.ver(/> \+ Cadastrar pessoa/);
  await c.teclas(SETA_BAIXO);
  await c.ver(/> Ana \(ana\)/);
  await c.teclas(SETA_CIMA);
  await c.ver(/> \+ Cadastrar pessoa/);
  await c.teclas('\t', ENTER);
  await c.ver(/Papéis: baixo/);
  assert.match(c.tela(), /Situação: ativa/);
  assert.match(c.tela(), /Equipamentos: nenhum/);
  assert.deepEqual(fronteira.pedidos.at(-1), ['pessoa_consultar', { id: 'ana' }]);
  await c.teclas(ESC);
  await c.ver(/Somente ativas[\s\S]*Ana \(ana\)/);
  await c.teclas(ESC);
  await c.ver(/SOUNDCRAFT — INÍCIO/);
  assert.deepEqual(fronteira.escritas(), []);
});

test('lista vazia, falha e acesso negado têm mensagens diferentes', async (t) => {
  let resposta = { estado: 'lido', pessoas: [] };
  const fronteira = fronteiraSimulada({ pessoa_listar: () => resposta });
  const c = await abrirPessoas(t, fronteira);
  await c.ver(/Nenhuma pessoa cadastrada/);
  assert.doesNotMatch(c.tela(), /Não foi possível/);

  resposta = { estado: 'recusado', motivo: 'cadastro_ausente' };
  await c.teclas('r');
  await c.ver(/Não foi possível listar\. Recusado: cadastro_ausente/);
  assert.doesNotMatch(c.tela(), /Nenhuma pessoa|Cadastrar pessoa/);

  resposta = { estado: 'negado' };
  await c.teclas('r');
  await c.ver(/Não foi possível listar\. Acesso negado/);
});

test('cadastro mostra no campo os erros devolvidos pela fronteira e envia os valores digitados', async (t) => {
  const erros = [{ campo: 'id', codigo: 'obrigatorio' }, { campo: 'nome', codigo: 'invalido' }];
  const fronteira = fronteiraSimulada({
    pessoa_cadastrar: ({ id }) => (id ? { estado: 'pessoa_cadastrada' } : { estado: 'invalido', erros }),
  });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas(ENTER, ENTER, ENTER);
  await c.ver(/> Identificador: _\s+Erro: Obrigatório\.[\s\S]*Nome:\s+Erro: Valor inválido\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_cadastrar', {}]]);

  await c.teclas('b', 'i', 'x', APAGAR, 'a');
  await c.ver(/Identificador: bia_/);
  await c.teclas(ENTER, 'Bia Conceição q', APAGAR, APAGAR);
  await c.ver(/Nome: Bia Conceição_/);
  await c.teclas(ENTER, ENTER);
  await c.ver(/Pessoa cadastrada\./);
  assert.deepEqual(fronteira.escritas().at(-1), ['pessoa_cadastrar', { id: 'bia', nome: 'Bia Conceição' }]);
});

test('recusa do cadastro aparece no campo e preserva o que foi digitado', async (t) => {
  const fronteira = fronteiraSimulada({ pessoa_cadastrar: { estado: 'recusado', motivo: 'ID já cadastrado: ana' } });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas('ana', ENTER, 'Outra', ENTER, ENTER);
  await c.ver(/CADASTRAR PESSOA[\s\S]*Identificador: ana[\s\S]*Recusado: ID já cadastrado: ana/);
  assert.match(c.tela(), /Nome: Outra/);
  assert.equal(fronteira.escritas().length, 1);
});

test('envio em andamento ignora novas teclas e não repete o pedido', async (t) => {
  let concluir;
  const fronteira = fronteiraSimulada({ pessoa_cadastrar: () => new Promise((resolve) => { concluir = resolve; }) });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas('bia', ENTER, 'Bia', ENTER, ENTER);
  await c.ver(/Salvando…/);
  await c.teclas(ENTER, ENTER, ESC);
  assert.equal(fronteira.escritas().length, 1);
  assert.match(c.tela(), /CADASTRAR PESSOA/);
  concluir({ estado: 'falha' });
  await c.ver(/Efeito desconhecido\. Consulte o cadastro antes de repetir\./);
  assert.equal(fronteira.escritas().length, 1);
});

test('alteração envia o ID fixo com o novo nome e Esc descarta sem pedido', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/> Alterar nome/);
  await c.teclas(ENTER);
  await c.ver(/ALTERAR PESSOA[\s\S]*Identificador: ana[\s\S]*Nome: Ana_/);
  await c.teclas('x', ESC);
  await c.ver(/> Alterar nome/);
  assert.deepEqual(fronteira.escritas(), []);
  await c.teclas(ENTER);
  await c.ver(/Nome: Ana_/);
  await c.teclas(' Maria', ENTER, ENTER);
  await c.ver(/Pessoa alterada\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_atualizar', { id: 'ana', nome: 'Ana Maria' }]]);
});

test('remover inativa a pessoa e a recusa da aplicação mantém o detalhe', async (t) => {
  let resposta = { estado: 'recusado', motivo: 'ultimo_administrador' };
  const fronteira = fronteiraSimulada({ pessoa_inativar: () => resposta });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Remover \(inativar\)/);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Recusado: ultimo_administrador/);
  assert.match(c.tela(), /Identificador: ana/);
  resposta = respostasPadrao.pessoa_inativar;
  await c.teclas(ENTER);
  await c.ver(/Pessoa inativada\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_inativar', { id: 'ana' }], ['pessoa_inativar', { id: 'ana' }]]);
});

test('a tecla i inclui inativas e a pessoa inativa pode ser reativada', async (t) => {
  const fronteira = fronteiraSimulada({
    pessoa_listar: ({ inativas }) => ({ estado: 'lido', pessoas: inativas ? [{ ...ANA, ativa: false }] : [] }),
  });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas('i');
  await c.ver(/Ana \(ana\) \[inativa\]/);
  assert.deepEqual(fronteira.pedidos.at(-1), ['pessoa_listar', { inativas: true }]);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Reativar/);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Pessoa reativada\./);
  assert.deepEqual(fronteira.escritas(), [['pessoa_reativar', { id: 'ana' }]]);
});

test('resposta que chega depois de sair da tela é descartada', async (t) => {
  let concluir;
  const fronteira = fronteiraSimulada({ pessoa_consultar: () => new Promise((resolve) => { concluir = resolve; }) });
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(SETA_BAIXO, ENTER);
  await c.ver(/Carregando…/);
  await c.teclas(ESC);
  await c.ver(/Somente ativas/);
  concluir(respostasPadrao.pessoa_consultar);
  await pausa(50);
  assert.doesNotMatch(c.tela(), /Papéis:/);
  assert.match(c.tela(), /Somente ativas/);
});

test('terminal pequeno mostra aviso, ignora ações e preserva o formulário ao voltar ao tamanho', async (t) => {
  const fronteira = fronteiraSimulada();
  const c = await abrirPessoas(t, fronteira);
  await c.teclas(ENTER);
  await c.ver(/CADASTRAR PESSOA/);
  await c.teclas('bia');
  redimensionar(c.app, 30, 10);
  await c.ver(/Terminal pequeno/);
  assert.doesNotMatch(c.tela(), /CADASTRAR/);
  await c.teclas('z', ENTER, ESC);
  redimensionar(c.app, 100, 40);
  await c.ver(/> Identificador: bia_/);
  assert.deepEqual(fronteira.escritas(), []);
});

test('dados com caracteres de controle não chegam ao terminal', async (t) => {
  const fronteira = fronteiraSimulada({
    pessoa_listar: { estado: 'lido', pessoas: [{ id: 'x', nome: 'Nome\x1b[2J\x07ruim', ativa: true }] },
  });
  const c = await abrirPessoas(t, fronteira);
  await c.ver(/Nome\[2Jruim \(x\)/);
  assert.ok(!c.tela().includes('\x07'));
});

test('as telas só alcançam a aplicação pela porta recebida', () => {
  const diretorio = new URL('../../src/interfaces/tui/', import.meta.url);
  for (const nome of readdirSync(diretorio)) {
    const fonte = readFileSync(new URL(nome, diretorio), 'utf8');
    for (const [, origem] of fonte.matchAll(/(?:from|import\()\s*["']([^"']+)["']/g)) {
      assert.match(origem, /^(react|ink|\.\/[a-z-]+\.js)$/, `${nome} importa ${origem}`);
    }
  }
});

test('o lint de fronteiras recusa tela que importa aplicação, integração, módulo nativo ou outro pacote', async () => {
  const eslint = new ESLint({ cwd: fileURLToPath(new URL('../../', import.meta.url)) });
  const analisar = async (codigo) => (await eslint.lintText(codigo, { filePath: 'src/interfaces/tui/exemplo.js' }))[0]
    .messages.map(({ ruleId }) => ruleId);
  for (const origem of ['../../aplicacao/composicao-terminal.js', '../../integracoes/banco-local-json.js',
    '../cli-leitura.js', 'node:fs', 'soundcraft-ui-fork']) {
    assert.deepEqual(await analisar(`import "${origem}";\n`), ['arquitetura/dependencias-entre-camadas'], origem);
  }
  assert.deepEqual(await analisar('import "ink";\nimport "react";\nimport "./contexto.js";\n'), []);
  assert.deepEqual(await analisar('process.exit();\n'), ['no-restricted-globals']);
});

test('a pilha de navegação abre, lembra a lista, volta com aviso e não sai da raiz', () => {
  assert.equal(navegar(inicial, { tipo: 'voltar' }), inicial);
  let estado = navegar(inicial, { tipo: 'abrir', tela: 'pessoas' });
  estado = navegar(estado, { tipo: 'lembrar', visao: { selecionado: 'p:ana' } });
  estado = navegar(estado, { tipo: 'abrir', tela: 'pessoa', params: { pessoa: ANA } });
  assert.deepEqual(estado.pilha.map(({ tela, chave }) => [tela, chave]), [['inicio', 1], ['pessoas', 2], ['pessoa', 3]]);
  estado = navegar(estado, { tipo: 'voltar', aviso: 'Pronto.' });
  assert.deepEqual([estado.pilha.at(-1).aviso, estado.pilha.at(-1).visao], ['Pronto.', { selecionado: 'p:ana' }]);
  assert.equal(navegar(estado, { tipo: 'abrir', tela: 'pessoa' }).pilha.at(-1).chave, 4);
});

test('os desfechos separam vazio, ausência, recusa, conflito, falha e efeito desconhecido', () => {
  const tipo = (resposta, mutacao) => classificar(resposta, { mutacao }).tipo;
  assert.equal(tipo({ estado: 'lido', pessoas: [] }), 'vazio');
  assert.equal(tipo({ estado: 'lido', pessoas: [ANA] }), 'dados');
  assert.equal(tipo({ estado: 'nao_encontrado' }), 'ausente');
  assert.equal(tipo({ estado: 'negado' }), 'recusado');
  assert.equal(tipo({ estado: 'recusado', motivo: 'conflito_revisao' }, true), 'conflito');
  assert.equal(tipo({ estado: 'cadastros_indisponiveis' }), 'indisponivel');
  assert.equal(tipo({ estado: 'falha' }), 'falha');
  assert.equal(tipo({ estado: 'falha' }, true), 'efeito_desconhecido');
  assert.equal(tipo({ estado: 'algo_novo' }, true), 'efeito_desconhecido');
  assert.equal(tipo({ estado: 'algo_novo' }), 'falha');
  assert.equal(classificar({ estado: 'recusado', motivo: "ENOENT: open 'C:/segredo'" }).mensagem,
    'Recusado: a aplicação recusou o pedido');
});

function cadastrosTemporarios(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const arquivo = path.join(dir, 'banco.json');
  return { arquivo, banco: criarBancoJsonTeste(arquivo) };
}

const fronteiraReal = (banco, operador) => criarFronteiraTui({
  fachada: criarFachadaOperacoes(criarOperacoesComuns()),
  ator: contextoOperadorPiloto,
  contexto: { cadastros: banco, operador, ator: contextoOperadorPiloto },
});

test('a fronteira usa o catálogo comum: a projeção é fechada e o efeito é visto pela CLI', async (t) => {
  assert.deepEqual([...catalogo.keys()].sort(), [...OPERACOES_TUI].sort());
  const { banco } = cadastrosTemporarios(t);
  const fronteira = fronteiraReal(banco, 'admin');
  assert.deepEqual(fronteira.listar(), [...catalogo.values()]);
  assert.equal((await fronteira.despachar('pessoa_cadastrar', { id: 'ana', nome: 'Ana' })).estado, 'pessoa_cadastrada');
  let stdout = '';
  await executarCli(['pessoa', 'consultar', '--id', 'ana', '--json'], {
    cadastros: banco, operadorLocal: 'admin', stdout: { write: (x) => { stdout += x; } }, stderr: { write() {} },
  });
  assert.equal(JSON.parse(stdout).pessoa.nome, 'Ana');
  assert.deepEqual(await fronteira.despachar('pessoa_remover_papel', { id: 'ana', papel: 'x' }), { estado: 'negado' });
});

test('a fachada devolve erros por campo sem autorizar nem executar', async (t) => {
  const { arquivo, banco } = cadastrosTemporarios(t);
  const antes = readFileSync(arquivo, 'utf8');
  const resposta = await fronteiraReal(banco, 'admin').despachar('pessoa_cadastrar', { nome: '   ', extra: 'x' });
  assert.deepEqual(resposta, { estado: 'invalido', erros: [
    { campo: 'id', codigo: 'obrigatorio' }, { campo: 'nome', codigo: 'invalido' }, { campo: 'extra', codigo: 'desconhecido' },
  ] });
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
});

test('a fronteira sem operador nega a escrita e não altera o cadastro', async (t) => {
  const { arquivo, banco } = cadastrosTemporarios(t);
  const antes = readFileSync(arquivo, 'utf8');
  const resposta = await fronteiraReal(banco, undefined).despachar('pessoa_cadastrar', { id: 'ana', nome: 'Ana' });
  assert.deepEqual(resposta, { estado: 'negado' });
  assert.equal(readFileSync(arquivo, 'utf8'), antes);
});

function terminalSimulado() {
  const stdin = new EventEmitter();
  const modos = [];
  let dado = null;
  Object.assign(stdin, {
    isTTY: true, setEncoding() {}, resume() {}, pause() {}, ref() {}, unref() {},
    setRawMode: (modo) => { modos.push(modo); },
    read: () => { const atual = dado; dado = null; return atual; },
    digitar(tecla) { dado = tecla; stdin.emit('readable'); },
  });
  const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 40, texto: '' });
  saida.write = (parte, ...resto) => { saida.texto += parte; resto.find((x) => typeof x === 'function')?.(); return true; };
  return { stdin, stdout: saida, stderr: saida, modos };
}

for (const [nome, tecla] of [['Ctrl+C', CTRL_C], ['q', 'q'], ['Esc', ESC]]) {
  test(`o terminal encerra com ${nome} no início e devolve o modo de entrada`, async (t) => {
    const { arquivo } = cadastrosTemporarios(t);
    const { modos, ...fluxos } = terminalSimulado();
    const execucao = iniciarTui([], { ...fluxos, ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: 'admin' } });
    await ate(() => modos.includes(true) && /Cadastros: disponível/.test(fluxos.stdout.texto), 'terminal não abriu');
    await pausa(30);
    fluxos.stdin.digitar(tecla);
    assert.equal(await execucao, 0);
    assert.equal(modos.at(-1), false);
  });
}
