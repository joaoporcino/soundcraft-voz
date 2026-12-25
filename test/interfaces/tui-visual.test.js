import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';

// O nível de cor é lido quando o Ink é carregado: por isso a variável vem antes das importações.
process.env.FORCE_COLOR = '1';
const { createElement: h } = await import('react');
const { render, cleanup } = await import('ink-testing-library');
const { Aplicativo } = await import('../../src/interfaces/tui/aplicativo.js');
const { caminho } = await import('../../src/interfaces/tui/navegacao.js');
const { criarTema } = await import('../../src/interfaces/tui/tema.js');
const { iniciarTui } = await import('../../src/interfaces/tui-entrada.js');
const { criarFachadaPiloto } = await import('../../src/interfaces/cli-leitura.js');
const { criarBancoJsonTeste } = await import('../fixtures/banco-local-json.js');

const SETA_BAIXO = '\x1b[B';
const ENTER = '\r';
const ESC = '\x1b';
const APAGAR = '\x7f';
const CTRL_C = '\x03';
/** Cor de texto ou de fundo; negrito, esmaecido e inverso não são cor. */
const COR = new RegExp(`${String.fromCharCode(27)}\\[(?:\\d+;)*(?:3[0-8]|4[0-8]|9[0-7]|10[0-7])(?:;\\d+)*m`);
const NEGRITO = '\x1b[1m';
const MOLDURA = /[┌┐└┘│─]/;
/** ASCII, Latin-1 e os poucos sinais do WGL4 usados pelas telas. */
const FORA_DO_WGL4 = /[^\n\x20-\x7e\u00a0-\u00ff—“”…←→─│┌┐└┘]/u;

const catalogo = [...criarFachadaPiloto().listar('tui')];
const PESSOAS = [
  { id: 'joao', nome: 'João Conceição', ativa: true },
  { id: 'joana', nome: "Joana D'Ávila", ativa: true },
  { id: 'jose', nome: 'José Araújo', ativa: false },
];
const respostasPadrao = {
  pessoa_listar: { estado: 'lido', pessoas: PESSOAS },
  pessoa_consultar: { estado: 'lido', pessoa: { id: 'joao', nome: 'João Conceição', papeis: [], equipamentos: [] } },
  pessoa_cadastrar: { estado: 'recusado', motivo: 'ID já cadastrado: joao' },
  equipe_listar: { estado: 'lido', equipes: [] },
  pessoa_vinculos_consultar: { estado: 'lido', ativo: true, papeis: [], equipamentos: [], equipes: [], eventos: [],
    secoes: [] },
};

function porta(respostas = {}) {
  const pedidos = [];
  return {
    pedidos,
    listar: () => catalogo,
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

async function abrir(t, fronteira = porta(), { colunas = 80, linhas = 30, ...props } = {}) {
  const app = render(h(Aplicativo, { porta: fronteira, ...props }));
  t.after(() => cleanup());
  const redimensionar = (largura, altura) => {
    Object.defineProperty(app.stdout, 'columns', { value: largura, configurable: true });
    Object.defineProperty(app.stdout, 'rows', { value: altura, configurable: true });
    app.stdout.emit('resize');
  };
  redimensionar(colunas, linhas);
  const quadro = () => app.lastFrame() ?? '';
  const tela = () => stripVTControlCharacters(quadro());
  const ver = (padrao) => ate(() => padrao.test(tela()), () => `esperado ${padrao} em:\n${tela()}`);
  /** Digita e espera a tela pedida, com folga para a consulta e o novo manipulador de teclas. */
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await pausa(tecla === ESC ? 60 : 15);
    }
    await ver(padrao);
    await pausa(30);
  }
  await ir(/SOUNDCRAFT/);
  return { fronteira, quadro, tela, ver, ir, redimensionar };
}

const abrirPessoas = async (t, fronteira, opcoes) => {
  const c = await abrir(t, fronteira, opcoes);
  await c.ir(/João|Nenhuma pessoa|ERRO:|Carregando/, '1');
  return c;
};

test('o caminho acompanha a pilha e encurta em tela estreita', async (t) => {
  assert.deepEqual(caminho([{ tela: 'inicio', params: {} }, { tela: 'pessoas', params: {} },
    { tela: 'pessoa', params: { pessoa: { nome: 'Ana\x1b' } } }]), ['Início', 'Pessoas', 'Ana']);
  const c = await abrirPessoas(t);
  await c.ver(/^Início > Pessoas$/m);
  await c.ir(/^Início > Pessoas > João Conceição$/m, SETA_BAIXO, ENTER);
  c.redimensionar(50, 30);
  await c.ver(/^\.\. > João Conceição$/m);
  assert.doesNotMatch(c.tela(), MOLDURA);
});

test('a busca filtra sem acentos nem maiúsculas, trata atalhos como texto e Esc limpa', async (t) => {
  const c = await abrirPessoas(t);
  await c.ver(/\/: buscar[\s\S]*/);
  const consultas = c.fronteira.pedidos.length;
  await c.ir(/Buscar: _/, '/');
  await c.ir(/Buscar: CONCEICAO_/, 'CONCEICAO');
  assert.match(c.tela(), /> João Conceição\s+joao[\s\S]*itens 1-1 de 1/);
  assert.doesNotMatch(c.tela(), /Joana|José|Cadastrar pessoa/);
  await c.ir(/Buscar: _/, ...Array(9).fill(APAGAR));
  await c.ir(/Nada encontrado para "riq"\. Esc limpa a busca\./, 'r', 'i', 'q');
  assert.doesNotMatch(c.tela(), /João|itens/);
  assert.match(c.tela(), /PESSOAS/);
  assert.equal(c.fronteira.pedidos.length, consultas);
  await c.ir(/\+ Cadastrar pessoa[\s\S]*João[\s\S]*Joana[\s\S]*itens 1-3 de 3/, ESC);
  assert.doesNotMatch(c.tela(), /Buscar/);
  await c.ir(/SOUNDCRAFT — INÍCIO/, ESC);
});

test('Enter abre o registro encontrado e a busca é lembrada ao voltar', async (t) => {
  const c = await abrirPessoas(t);
  await c.ir(/Buscar: davila|Buscar: d'av_/, '/', "d'av");
  assert.match(c.tela(), /> Joana D'Ávila/);
  await c.ir(/PESSOA\b[\s\S]*Identificador/, ENTER);
  assert.deepEqual(c.fronteira.pedidos.slice(-2),
    [['pessoa_consultar', { id: 'joana' }], ['pessoa_vinculos_consultar', { id: 'joana' }]]);
  await c.ir(/Buscar: d'av_[\s\S]*> Joana D'Ávila/, ESC);
});

test('atalhos numéricos abrem itens dos menus, explicam o indisponível e não executam ações', async (t) => {
  const fronteira = porta();
  fronteira.listar = () => catalogo.filter(({ id }) => id !== 'instalacao_configuracoes_consultar');
  const c = await abrir(t, fronteira);
  await c.ver(/CADASTROS[\s\S]*> 1\. Pessoas[\s\S]*Quem participa[\s\S]*|> 1\. Pessoas/);
  await c.ir(/AVISO: Configurações da instalação: ainda não está disponível/, '7');
  await c.ir(/EQUIPES E EVENTOS[\s\S]*1\. Equipes[\s\S]*2\. Eventos/, '3');
  await c.ir(/Nenhuma equipe cadastrada\. Enter em “\+ Cadastrar equipe” começa o cadastro\./, '1');
  await c.ir(/EQUIPES E EVENTOS/, ESC);
  await c.ir(/SOUNDCRAFT — INÍCIO/, ESC);
  await c.ir(/João/, '1');
  await c.ir(/AÇÕES[\s\S]*Remover \(inativar\)/, SETA_BAIXO, ENTER);
  await c.ir(/AÇÕES/, '2');
  assert.deepEqual(c.fronteira.pedidos.filter(([id]) => /inativar|atualizar/.test(id)), []);
});

test('carregando, vazio e erro têm apresentações distintas e o erro permite tentar de novo', async (t) => {
  let concluir;
  let resposta = () => new Promise((resolve) => { concluir = resolve; });
  const c = await abrirPessoas(t, porta({ pessoa_listar: () => resposta() }));
  await c.ver(/Carregando…/);
  assert.doesNotMatch(c.tela(), /Nenhuma|ERRO:/);
  concluir({ estado: 'lido', pessoas: [] });
  await c.ver(/Nenhuma pessoa cadastrada nesta lista\. Enter em “\+ Cadastrar pessoa” começa/);
  resposta = () => ({ estado: 'falha' });
  await c.ir(/ERRO: Não foi possível listar\. Falha na consulta\.[\s\S]*r: tentar de novo/, 'r');
  assert.doesNotMatch(c.tela(), /Cadastrar|Nenhuma|buscar/);
  resposta = () => ({ estado: 'lido', pessoas: PESSOAS });
  await c.ir(/João Conceição/, 'r');
});

test('o formulário marca o obrigatório, mostra a ajuda do foco e a recusa em caixa sem perder o digitado', async (t) => {
  const c = await abrirPessoas(t);
  await c.ir(/CADASTRAR PESSOA[\s\S]*> Nome \*\s+_[\s\S]*Nome da pessoa\.[\s\S]*\* obrigatório/, ENTER);
  await c.ir(/│ ERRO: Recusado: ID já cadastrado: joao\s+│[\s\S]*\[Salvar\]/, 'Outro', ENTER, ENTER);
  assert.match(c.tela(), /> Identificador[\s\S]*Nome \*\s+Outro/);
});

test('sem cor não há código de cor e o negrito e os prefixos continuam', async (t) => {
  assert.equal(criarTema({ cor: false }).erro, undefined);
  assert.equal(criarTema().foco, 'cyan');
  const colorido = await abrirPessoas(t);
  assert.match(colorido.quadro(), COR);
  cleanup();
  const c = await abrirPessoas(t, porta(), { cor: false });
  assert.doesNotMatch(c.quadro(), COR);
  assert.ok(c.quadro().includes(NEGRITO));
  assert.match(c.tela(), />[\s\S]*\[inativa\]|> \+ Cadastrar pessoa/);
  await c.ir(/CADASTRAR PESSOA/, ENTER);
  await c.ir(/ERRO: Recusado/, 'joao', ENTER, 'Outro', ENTER, ENTER);
  assert.doesNotMatch(c.quadro(), COR);
});

test('as telas usam só caracteres do conjunto WGL4 e o texto linear não tem moldura', async (t) => {
  for (const linear of [false, true]) {
    const c = await abrir(t, porta(), { linear });
    const quadros = [c.tela()];
    await c.ir(/João/, '1');
    quadros.push(c.tela());
    await c.ir(/AÇÕES/, SETA_BAIXO, ENTER);
    quadros.push(c.tela());
    await c.ir(/itens 1-3 de 3/, ESC);
    await c.ir(/CADASTRAR PESSOA/, '\x1b[A', ENTER);
    await c.ir(/ERRO: Recusado/, 'joao', ENTER, 'Outro', ENTER, ENTER);
    quadros.push(c.tela());
    for (const quadro of quadros) {
      assert.doesNotMatch(quadro, FORA_DO_WGL4);
      assert.equal(MOLDURA.test(quadro), !linear, quadro);
    }
    cleanup();
  }
});

test('no tamanho mínimo as telas cabem no terminal e a lista mostra a janela contada', async (t) => {
  const muitas = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, nome: `Pessoa ${i} de nome comprido`, ativa: true }));
  const c = await abrir(t, porta({ pessoa_listar: { estado: 'lido', pessoas: muitas } }), { colunas: 40, linhas: 12 });
  const cabe = () => assert.ok(c.tela().split('\n').length <= 12, c.tela());
  cabe();
  await c.ir(/itens 1-\d de 30/, '1');
  cabe();
  await c.ir(/itens \d+-\d+ de 30/, ...Array(20).fill(SETA_BAIXO));
  assert.match(c.tela(), /> Pessoa 19/);
  cabe();
  await c.ir(/CADASTRAR PESSOA/, ...Array(20).fill('\x1b[A'), ENTER);
  cabe();
});

function terminalSimulado() {
  const stdin = new EventEmitter();
  let dado = null;
  Object.assign(stdin, {
    isTTY: true, setEncoding() {}, resume() {}, pause() {}, ref() {}, unref() {}, setRawMode() {},
    read: () => { const atual = dado; dado = null; return atual; },
    digitar(tecla) { dado = tecla; stdin.emit('readable'); },
  });
  const saida = Object.assign(new EventEmitter(), { isTTY: true, columns: 100, rows: 40, texto: '' });
  saida.write = (parte, ...resto) => { saida.texto += parte; resto.find((x) => typeof x === 'function')?.(); return true; };
  return { stdin, stdout: saida, stderr: saida };
}

async function rodarEntrada(t, variaveis) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-visual-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const fluxos = terminalSimulado();
  const banco = path.join(dir, 'banco.json');
  criarBancoJsonTeste(banco);
  const execucao = iniciarTui([], { ...fluxos,
    ambiente: { SOUNDCRAFT_BANCO: banco, ...variaveis } });
  await ate(() => /OK: disponível/.test(stripVTControlCharacters(fluxos.stdout.texto)),
    () => `terminal não abriu:\n${JSON.stringify(fluxos.stdout.texto.slice(-900))}`);
  await pausa(30);
  fluxos.stdin.digitar(CTRL_C);
  assert.equal(await execucao, 0);
  return fluxos.stdout.texto;
}

test('a entrada desliga as cores com NO_COLOR não vazio e pede texto linear ao leitor de tela', async (t) => {
  const comum = await rodarEntrada(t, { NO_COLOR: '' });
  assert.match(comum, COR);
  assert.match(comum, MOLDURA);
  assert.ok(comum.includes('\x1b[?1049h'));

  const semCor = await rodarEntrada(t, { NO_COLOR: '1' });
  assert.doesNotMatch(semCor, COR);
  assert.match(semCor, MOLDURA);

  const linear = await rodarEntrada(t, { INK_SCREEN_READER: 'true' });
  assert.doesNotMatch(linear, MOLDURA);
  assert.ok(!linear.includes('\x1b[?1049h'));
  assert.match(linear, /selecionado: 1\. Pessoas/);
});
