// Fichas, tabelas embutidas, seletor múltiplo e campo de referência. A fachada é falsa; as consultas de ficha
// saem da leitura real (`consultarVinculos`) sobre um retrato fictício.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { createElement as h } from 'react';
import { render, cleanup } from 'ink-testing-library';
import { Aplicativo } from '../../src/interfaces/tui/aplicativo.js';
import { criarFachadaPiloto } from '../../src/interfaces/cli-leitura.js';
import { consultarVinculos } from '../../src/aplicacao/casos-de-uso/instalacao/index.js';
import { criarFronteiraTui } from '../../src/interfaces/tui/fronteira.js';
import { criarFachadaOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { criarOperacoesComuns } from '../../src/composicao/terminal.js';
import { contextoOperadorPiloto } from '../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js';
import { efeitoDaEtapa } from '../../src/dominio/eventos/etapa.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { TERMINAL } from '../fixtures/terminal.js';

const SETA_BAIXO = '\x1b[B';
const SETA_CIMA = '\x1b[A';
const ENTER = '\r';
const ESC = '\x1b';
const TAB = '\t';
const APAGAR = '\x7f';

const catalogo = criarFachadaPiloto().listar('tui');

const PESSOAS = [
  { id: 'ana', nome: 'Ana', ativa: true },
  { id: 'bia', nome: 'Bia', ativa: true },
  { id: 'caio', nome: 'Caio', ativa: false },
  { id: 'davi', nome: 'Davi', ativa: false },
  { id: 'eva-1', nome: 'Eva', ativa: true },
  { id: 'eva-2', nome: 'Eva', ativa: true },
];
const PAPEIS = [{ id: 'cantor', nome: 'Cantor', codigo: 'ca' }, { id: 'violao', nome: 'Violão', codigo: 'vi' }];
const EQUIPAMENTOS = [{ id: 'mic-azul', nome: 'Microfone azul', tipo: 'microfone',
  portas: [{ codigo: 'xlr', nome: 'Saída', funcaoAudio: 'saida' }] },
  { id: 'violao', nome: 'Violão', tipo: 'instrumento' }, { id: 'teclado', nome: 'Teclado', tipo: 'instrumento' }];
const participante = (pessoa, papeis = []) => ({ id: `culto-${pessoa}`, evento: 'culto', pessoa, papeis });
const CULTO = {
  id: 'culto', nome: 'Culto de domingo',
  participantes: [participante('ana', ['cantor']), participante('bia', ['violao']), participante('caio')],
  usosEquipamento: [{ id: 'u1', equipamento: 'teclado', canal: 9 },
    { id: 'u2', equipamento: 'mic-azul', participante: 'culto-ana', canal: 3 },
    { id: 'u3', equipamento: 'violao', participante: 'culto-bia', canal: 7 }],
};
const PASSAGEM = { id: 'passagem-de-som', nome: 'Passagem de som' };
const ETAPAS = [PASSAGEM, { id: 'louvor', nome: 'Louvor' }];
function retrato({ pessoas = PESSOAS, eventos = [CULTO], equipes = [], conexoesPortas = [] } = {}) {
  return {
    mesa: 'ui24r', equipamentos: EQUIPAMENTOS, conexoesPortas, fontesNoMixer: [],
    cadastros: {
      pessoas: pessoas.map(({ id, nome }) => ({ id, nome, papeis: id === 'ana' ? ['cantor'] : [],
        equipamentos: id === 'ana' ? ['mic-azul'] : [] })),
      pessoasInativas: pessoas.filter(({ ativa }) => !ativa).map(({ id }) => id),
      equipamentosInativos: [], eventos, equipes, papeis: PAPEIS,
    },
  };
}
/** Consultas de ficha dos cinco tipos sobre o retrato. */
function fichas(dados = retrato(), etapas = ETAPAS) {
  return Object.fromEntries(['pessoa', 'equipamento', 'evento', 'equipe', 'papel'].map((tipo) => [
    `${tipo}_vinculos_consultar`, ({ id }) => consultarVinculos({ retrato: { ler: (consultar) => consultar(dados) },
      eventoAtual: () => 'culto',
      etapas: () => ({ revisao: { encarnacao: 1, contador: 0 }, etapas, etapaAtual: PASSAGEM.id }),
    }, { tipo, id })]));
}
const padrao = {
  ...fichas(),
  pessoa_listar: ({ inativas }) => ({ estado: 'lido', pessoas: PESSOAS.filter((p) => inativas || p.ativa) }),
  pessoa_consultar: ({ id }) => ({ estado: 'lido', pessoa: { id, nome: PESSOAS.find((p) => p.id === id).nome } }),
  papel_listar: () => ({ estado: 'lido', papeis: PAPEIS }),
  equipamento_listar: () => ({ estado: 'lido',
    equipamentos: EQUIPAMENTOS.slice(0, 2).map((item) => ({ ...item, ativo: true })) }),
  equipamento_consultar: () => ({ estado: 'lido', equipamento: EQUIPAMENTOS[0] }),
  evento_listar: () => ({ estado: 'lido', eventos: [{ id: 'culto', nome: 'Culto de domingo' }] }),
  evento_ocorrencia_listar: () => ({ estado: 'lido', ocorrencias: [] }),
  evento_atual: () => ({ estado: 'recuperado', origem: 'padrao' }),
};

function porta(respostas = {}) {
  const pedidos = [];
  return {
    pedidos,
    escritas: () => pedidos.filter(([id]) => !/_(listar|consultar)$|evento_atual|acl_permissoes/.test(id)),
    listar: () => catalogo,
    async despachar(id, parametros) {
      pedidos.push([id, parametros]);
      const resposta = respostas[id] ?? padrao[id];
      return typeof resposta === 'function' ? resposta(parametros) : resposta ?? { estado: 'falha' };
    },
  };
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function abrir(t, fronteira = porta(), { colunas = 100, linhas = 45 } = {}) {
  const app = render(h(Aplicativo, { porta: fronteira }));
  t.after(() => cleanup());
  Object.defineProperty(app.stdout, 'columns', { value: colunas, configurable: true });
  Object.defineProperty(app.stdout, 'rows', { value: linhas, configurable: true });
  app.stdout.emit('resize');
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? '');
  async function ir(padraoDaTela, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await pausa(tecla === ESC ? 60 : 15);
    }
    for (let i = 0; i < 300 && !padraoDaTela.test(tela()); i += 1) await pausa(10);
    assert.match(tela(), padraoDaTela);
    await pausa(30);
  }
  await ir(/SOUNDCRAFT/);
  return { app, fronteira, tela, ir };
}

const abrirAna = async (c) => {
  await c.ir(/PESSOAS[\s\S]*Ana/, '1');
  await c.ir(/PESSOA: Ana[\s\S]*EVENTOS DE QUE PARTICIPA/, SETA_BAIXO, ENTER);
};
// Tab leva ao bloco seguinte; um passo acima é a linha "+ Adicionar" da tabela de pessoas.
const ADICIONAR_PESSOA = [TAB, TAB, '\x1b[A', ENTER];
const abrirEvento = async (c) => {
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EVENTOS[\s\S]*Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto de domingo[\s\S]*ETAPAS \(2\)/, SETA_BAIXO, ENTER);
};

test('a ficha da pessoa mostra os vínculos com nomes, sem escrever', async (t) => {
  const c = await abrir(t);
  await abrirAna(c);
  assert.match(c.tela(), /PAPÉIS HABITUAIS \(1\)[\s\S]*Cantor[\s\S]*EQUIPAMENTOS QUE PODE USAR \(1\)[\s\S]*Microfone azul/);
  assert.match(c.tela(), /EVENTOS DE QUE PARTICIPA \(1\)[\s\S]*Culto de domingo\s+Cantor\s+atual/);
  assert.match(c.tela(), /EQUIPES \(0\)[\s\S]*Nenhuma equipe\. Enter para escolher\./);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('a ficha do evento mostra pessoas, uso coletivo, etapas com a padrão e ocorrências', async (t) => {
  const c = await abrir(t);
  await abrirEvento(c);
  const quadro = c.tela();
  assert.match(quadro, /EVENTO: Culto de domingo · atual/);
  assert.match(quadro, /PESSOAS \(3\)[\s\S]*Pessoa\s+Papéis\s+Equipamentos[\s\S]*Ana\s+Cantor\s+Microfone azul, canal 3/);
  assert.match(quadro, /Bia\s+Violão\s+Violão, canal 7/);
  assert.match(quadro, /Caio\s+sem papel\s+-\s+\[inativa\]/);
  assert.match(quadro, /\+ Adicionar participante[\s\S]*EQUIPAMENTOS \(3\)[\s\S]*Equipamento\s+Participante\s+Canal/);
  assert.match(quadro, /Teclado\s+uso coletivo\s+canal 9[\s\S]*Microfone azul\s+Ana\s+canal 3/);
  assert.match(quadro, /Etapa\s+Origem\s+Atual/);
  assert.match(quadro, /Passagem de som\s+padrão do evento\s+atual/);
  assert.match(quadro, /Louvor\s[\s\S]*OCORRÊNCIAS \(0\)[\s\S]*Nenhuma ocorrência\./);
});

test('seletor: marcados primeiro, inativo só quando vinculado e homônimos com o identificador', async (t) => {
  const c = await abrir(t);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, ...ADICIONAR_PESSOA);
  assert.match(c.tela(), /\[x\] Ana[\s\S]*\[x\] Bia[\s\S]*\[x\] Caio \[inativo\][\s\S]*\[ \] Eva · eva-1[\s\S]*\[ \] Eva · eva-2/);
  assert.doesNotMatch(c.tela(), /Davi/);
  assert.match(c.tela(), /3 marcadas · \+0 -0 para salvar/);
});

test('seletor: marcar e desmarcar com e sem busca grava uma vez só, no Enter', async (t) => {
  const fronteira = porta({
    evento_vincular_pessoas: { estado: 'vinculado', adicionados: ['eva-1'], removidos: ['ana'] } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, ...ADICIONAR_PESSOA);
  await c.ir(/> \[ \] Ana/, ' ');
  await c.ir(/> \[x\] Ana/, ' ');
  await c.ir(/> \[ \] Ana/, ' ');
  // Na busca, o espaço é texto e o Tab marca.
  await c.ir(/Buscar: eva _[\s\S]*Nada|Buscar: eva _/, '/', 'eva', ' ');
  await c.ir(/> \[x\] Eva · eva-1/, APAGAR, TAB);
  await c.ir(/3 marcadas · \+1 -1 para salvar/, ENTER);
  assert.doesNotMatch(c.tela(), /Buscar:/);
  assert.deepEqual(fronteira.escritas(), []);
  await c.ir(/Lista salva: \+1 -1\.[\s\S]*/, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['evento_vincular_pessoas', { id: 'culto', adicionar: ['eva-1'], remover: ['ana'] }]]);
  assert.match(c.tela(), /EVENTO: Culto de domingo/);
});

test('seletor: Esc limpa a busca e depois descarta, sem gravar', async (t) => {
  const c = await abrir(t);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, ...ADICIONAR_PESSOA);
  await c.ir(/> \[ \] Ana/, ' ');
  await c.ir(/Buscar: bi_/, '/', 'bi');
  await c.ir(/\[ \] Ana[\s\S]*\[x\] Bia/, ESC);
  assert.match(c.tela(), /2 marcadas · \+0 -1 para salvar/);
  await c.ir(/EVENTO: Culto de domingo/, ESC);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('seletor: a recusa mantém as marcas e não reenvia', async (t) => {
  const fronteira = porta({ pessoa_vincular_equipamentos: { estado: 'recusado', motivo: 'equipamento inativo: violao' } });
  const c = await abrir(t, fronteira);
  await abrirAna(c);
  await c.ir(/\[x\] Microfone azul/, TAB, TAB, ENTER);
  await c.ir(/> \[x\] Violão/, SETA_BAIXO, ' ');
  await c.ir(/Recusado: equipamento inativo: violao/, ENTER);
  assert.match(c.tela(), /\[x\] Violão[\s\S]*2 marcados · \+1 -0 para salvar/);
  assert.deepEqual(fronteira.escritas(),
    [['pessoa_vincular_equipamentos', { id: 'ana', adicionar: ['violao'] }]]);
});

test('seletor de eventos da pessoa só pede o papel habitual quando o operador marca', async (t) => {
  const fronteira = porta({ pessoa_vincular_eventos: { estado: 'vinculado', adicionados: ['ensaio'], removidos: [] },
    ...fichas(retrato({ eventos: [{ ...CULTO, participantes: [], usosEquipamento: [] }] })) });
  const c = await abrir(t, fronteira);
  await abrirAna(c);
  await c.ir(/Quem entrar usa o único papel habitual: não/, TAB, TAB, TAB, TAB, ENTER);
  await c.ir(/papel habitual: sim/, 'h');
  await c.ir(/\[x\] Culto de domingo/, ' ');
  await c.ir(/PESSOA: Ana/, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['pessoa_vincular_eventos', { id: 'ana', adicionar: ['culto'], 'papel-habitual': true }]]);
});

test('p no participante escolhe os papéis no evento e grava o conjunto', async (t) => {
  const fronteira = porta({ evento_definir_papeis: { estado: 'vinculado', adicionados: ['violao'], removidos: [] } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/>\s+Ana/, TAB);
  assert.match(c.tela(), /Enter: abrir · p: papéis/);
  await c.ir(/PAPÉIS DE ANA NO EVENTO[\s\S]*\[x\] Cantor[\s\S]*\[ \] Violão/, 'p');
  await c.ir(/\[x\] Violão/, SETA_BAIXO, ' ');
  await c.ir(/EVENTO: Culto de domingo/, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['evento_definir_papeis', { evento: 'culto', pessoa: 'ana', papeis: ['cantor', 'violao'] }]]);
});

test('pessoa abre o evento e Esc volta à pessoa, no mesmo item', async (t) => {
  const c = await abrir(t);
  await abrirAna(c);
  await c.ir(/>\s+Culto de domingo/, TAB, TAB, TAB, TAB, SETA_BAIXO);
  await c.ir(/Início > Pessoas > Ana > Culto de domingo[\s\S]*EVENTO: Culto de domingo/, ENTER);
  await c.ir(/PESSOA: Ana[\s\S]*>\s+Culto de domingo/, ESC);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('equipamento mostra quem pode usar e onde é usado, e abre a pessoa', async (t) => {
  const c = await abrir(t);
  await c.ir(/EQUIPAMENTOS E CONEXÕES[\s\S]*Microfone azul/, '2');
  await c.ir(/EQUIPAMENTO: Microfone azul[\s\S]*PESSOAS QUE PODEM USAR \(1\)/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /EVENTOS EM QUE É USADO \(1\)[\s\S]*Culto de domingo\s+Ana, canal 3\s+atual/);
  assert.match(c.tela(), /PORTAS \(1\)[\s\S]*Nome\s+Função\s+Porta ligada[\s\S]*Saída\s+saida\s+sem conexão/);
  assert.match(c.tela(), /ENTRADA NA MESA \(0\)[\s\S]*CONEXÕES ENTRE PORTAS \(0\)/);
  await c.ir(/PESSOA: Ana/, TAB, SETA_BAIXO, ENTER);
  await c.ir(/EQUIPAMENTO: Microfone azul/, ESC);
});

test('cadastrar nova no seletor volta com o item marcado sem perder as marcas', async (t) => {
  const pessoas = [...PESSOAS];
  const fronteira = porta({
    pessoa_listar: () => ({ estado: 'lido', pessoas: [...pessoas] }),
    pessoa_cadastrar: ({ nome }) => {
      const id = nome.toLowerCase();
      pessoas.push({ id, nome, ativa: true });
      return { estado: 'pessoa_cadastrada', pessoa: { id, nome } };
    },
  });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, ...ADICIONAR_PESSOA);
  await c.ir(/> \[ \] Ana/, ' ');
  await c.ir(/> \+ Cadastrar nova pessoa/, '\x1b[A', '\x1b[A');
  await c.ir(/CADASTRAR PESSOA/, ENTER);
  await c.ir(/Pessoa cadastrada\.[\s\S]*\[x\] Gil|\[x\] Gil[\s\S]*Pessoa cadastrada\./,
    'Gil', ENTER, ENTER);
  assert.match(c.tela(), /\[ \] Ana/);
  assert.match(c.tela(), /3 marcadas · \+1 -1 para salvar/);
  assert.deepEqual(fronteira.escritas(), [['pessoa_cadastrar', { nome: 'Gil' }]]);
});

test('criar um evento pede o nome e abre a ficha com a Passagem de som padrão', async (t) => {
  const vigilia = { id: 'vigilia', nome: 'Vigília', participantes: [], usosEquipamento: [] };
  const fronteira = porta({ evento_criar: { estado: 'evento_criado', evento: { id: 'vigilia', nome: 'Vigília' } },
    ...fichas(retrato({ eventos: [CULTO, vigilia] }), [PASSAGEM]) });
  const c = await abrir(t, fronteira);
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EVENTOS[\s\S]*Cadastrar evento/, SETA_BAIXO, ENTER);
  await c.ir(/CADASTRAR EVENTO/, ENTER);
  assert.doesNotMatch(c.tela(), /Pessoa|Papel/);
  await c.ir(/EVENTO: Vigília[\s\S]*Nenhuma pessoa\.[\s\S]*\+ Adicionar participante[\s\S]*padrão do evento/,
    'Vigília', ENTER, ENTER);
  assert.deepEqual(fronteira.escritas(), [['evento_criar', { nome: 'Vigília' }]]);
  await c.ir(/EVENTOS[\s\S]*Culto de domingo/, ESC);
});

test('identificador derivado repetido faz o campo aparecer, sem perder o nome', async (t) => {
  const fronteira = porta({ pessoa_cadastrar: ({ id, nome }) => (id
    ? { estado: 'pessoa_cadastrada', pessoa: { id, nome } } : { estado: 'recusado', motivo: 'id_duplicado' }),
    pessoa_consultar: ({ id }) => ({ estado: 'lido', pessoa: { id, nome: 'Ana' } }) });
  const c = await abrir(t, fronteira);
  await c.ir(/PESSOAS[\s\S]*Ana/, '1');
  await c.ir(/CADASTRAR PESSOA/, ENTER);
  assert.doesNotMatch(c.tela(), /Identificador/);
  await c.ir(/> Identificador\s+_[\s\S]*já existe um cadastro com o identificador derivado/, 'Ana', ENTER, ENTER);
  assert.match(c.tela(), /Nome \*\s+Ana/);
  await c.ir(/Pessoa cadastrada\./, 'ana-2', ENTER, ENTER, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['pessoa_cadastrar', { nome: 'Ana' }], ['pessoa_cadastrar', { id: 'ana-2', nome: 'Ana' }]]);
});

test('campo de referência escolhe pelo nome, com busca, e envia o identificador', async (t) => {
  const fronteira = porta({ evento_adicionar_equipamento: { estado: 'equipamento_adicionado' } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/ATRIBUIR EQUIPAMENTO/, TAB, TAB, TAB, '\x1b[A', ENTER);
  await c.ir(/ESCOLHER: EQUIPAMENTO[\s\S]*Microfone azul[\s\S]*Violão/, ENTER);
  await c.ir(/Buscar: viol_[\s\S]*> Violão/, '/', 'viol');
  await c.ir(/Equipamento \*\s+\[ Violão \]/, ENTER);
  await c.ir(/ESCOLHER: PESSOA[\s\S]*\(nenhum\)[\s\S]*Ana[\s\S]*Bia/, ENTER);
  await c.ir(/Pessoa\s+\[ Bia \]/, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto de domingo/, ENTER, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['evento_adicionar_equipamento', { id: 'culto', equipamento: 'violao', pessoa: 'bia' }]]);
});

test('falha na consulta dos vínculos não parece lista vazia', async (t) => {
  const c = await abrir(t, porta({ pessoa_vinculos_consultar: { estado: 'falha' } }));
  await c.ir(/PESSOAS[\s\S]*Ana/, '1');
  await c.ir(/PESSOA: Ana[\s\S]*ERRO: Não foi possível consultar\. Falha na consulta\./, SETA_BAIXO, ENTER);
  assert.doesNotMatch(c.tela(), /Nenhum|PAPÉIS/);
});

test('a ficha da etapa mostra quem pode o quê e a configuração só quando a consulta as traz', async (t) => {
  const etapa = { estado: 'lido', revisao: { encarnacao: 1, contador: 0 }, atual: false,
    etapa: { id: 'louvor', nome: 'Louvor' } };
  let resposta = etapa;
  const c = await abrir(t, porta({ evento_etapa_consultar: () => resposta }));
  await abrirEvento(c);
  await c.ir(/ETAPA: Louvor/, TAB, TAB, TAB, SETA_BAIXO, ENTER);
  assert.doesNotMatch(c.tela(), /QUEM PODE|CONFIGURAÇÃO DA MESA/);
  const link = (id, rotulo) => ({ id, rotulo, ativo: true });
  resposta = { ...etapa,
    perfis: [{ papel: link('cantor', 'Cantor'), perfil: link('cantor-som', 'Cantor na passagem') }],
    pessoas: [{ pessoa: link('ana', 'Ana'), papeis: [link('cantor', 'Cantor')], perfis: [link('cantor-som', 'Cantor na passagem')],
      alcance: [{ onde: 'proprio_retorno', permissoes: ['nivel_envio_mesa'], alvos: [{ saida: 'aux-3' }] }] },
    { pessoa: link('bia', 'Bia'), papeis: [], perfis: [], alcance: [] }],
    configuracoes: [{ posicao: 1, mesa: link('ui24r', 'Mesa da sala'), tipo: 'snapshot', show: 'Domingo',
      nome: 'Louvor' }] };
  await c.ir(/QUEM PODE O QUÊ NESTA ETAPA \(2\)[\s\S]*CONFIGURAÇÃO DA MESA \(1\)/, 'r');
  assert.match(c.tela(), /Papel\s+Vale como[\s\S]*Cantor\s+Cantor na passagem/);
  assert.match(c.tela(), /Ana\s+Cantor\s+vale Cantor na passagem \(do papel\)\s+aux-3: nivel_envio_mesa/);
  assert.match(c.tela(), /Bia\s+sem papel\s+vale nenhum perfil \(da participação\)\s+sem alcance/);
  assert.match(c.tela(), /Posição\s+Tipo\s+Show\s+Nome\s+Mesa[\s\S]*1\s+snapshot\s+Domingo\s+Louvor\s+Mesa da sala/);
});

test('em 50 colunas e 16 linhas a ficha e o seletor cabem e a janela acompanha o foco', async (t) => {
  const muitas = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, nome: `Pessoa ${String(i).padStart(2, '0')}`,
    ativa: true }));
  const fronteira = porta({ pessoa_listar: { estado: 'lido', pessoas: muitas },
    ...fichas(retrato({ pessoas: muitas, eventos: [{ ...CULTO, usosEquipamento: [],
      participantes: muitas.map(({ id }) => participante(id)) }] })) });
  const c = await abrir(t, fronteira, { colunas: 50, linhas: 16 });
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto[\s\S]*abaixo/, SETA_BAIXO, ENTER);
  const cabe = () => assert.ok(c.tela().split('\n').length <= 16, c.tela());
  cabe();
  await c.ir(/>\s+Pessoa 20/, TAB, ...Array(20).fill(SETA_BAIXO));
  assert.match(c.tela(), /acima[\s\S]*abaixo/);
  cabe();
  // Do fim do bloco seguinte, um passo acima é o "+ Adicionar participante", depois das 40 linhas.
  await c.ir(/\[x\] Pessoa 00/, TAB, '\x1b[A', ENTER);
  cabe();
  await c.ir(/> \[x\] Pessoa 30/, ...Array(30).fill(SETA_BAIXO));
  cabe();
});

test('tabela de participantes abre o formulário do item, segue a referência e volta à tabela', async (t) => {
  const c = await abrir(t);
  await abrirEvento(c);
  await c.ir(/PARTICIPANTE: Ana[\s\S]*Papéis no evento\s+Cantor[\s\S]*Microfone azul, canal 3/, TAB, ENTER);
  await c.ir(/PESSOA: Ana/, ENTER);
  await c.ir(/PARTICIPANTE: Ana/, ESC);
  await c.ir(/EVENTO: Culto de domingo[\s\S]*>\s+Ana/, ESC);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('a linha de uso abre o formulário e remove a atribuição daquele canal', async (t) => {
  const fronteira = porta({ evento_remover_equipamento: { estado: 'equipamento_removido' } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/EQUIPAMENTO ATRIBUÍDO[\s\S]*Participante\s+Ana[\s\S]*Canal\s+3/, TAB, TAB, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto de domingo/, TAB, ENTER);
  assert.deepEqual(fronteira.escritas(),
    [['evento_remover_equipamento', { id: 'culto', equipamento: 'mic-azul', canal: 3, uso: 'u2' }]]);
});

test('a equipe mostra os integrantes em tabela e o item remove só aquele integrante', async (t) => {
  const equipes = [{ id: 'louvor', codigo: 'lv', nome: 'Louvor',
    integrantes: [{ pessoa: 'ana', papeis: ['cantor'] }, { pessoa: 'bia', papeis: [] }] }];
  const fronteira = porta({ ...fichas(retrato({ equipes })),
    equipe_listar: { estado: 'lido', equipes: [{ id: 'louvor', nome: 'Louvor' }] },
    equipe_consultar: { estado: 'lido', equipe: equipes[0] },
    equipe_remover_integrante: { estado: 'integrante_removido' } });
  const c = await abrir(t, fronteira);
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EQUIPES[\s\S]*Louvor/, ENTER);
  await c.ir(/EQUIPE: Louvor[\s\S]*INTEGRANTES \(2\)[\s\S]*Pessoa\s+Papel habitual[\s\S]*Ana\s+Cantor[\s\S]*Bia\s+sem papel[\s\S]*\+ Adicionar integrante/,
    SETA_BAIXO, ENTER);
  await c.ir(/INTEGRANTE: Ana/, TAB, ENTER);
  await c.ir(/EQUIPE: Louvor/, TAB, ENTER);
  assert.deepEqual(fronteira.escritas(), [['equipe_remover_integrante', { id: 'louvor', pessoa: 'ana' }]]);
});

test('a conexão de rede da mesa aparece como campos na ficha do equipamento', async (t) => {
  const mesa = { id: 'ui24r', nome: 'Mesa', tipo: 'mesa_digital', portas: [] };
  const dados = { ...retrato(), equipamentos: [...EQUIPAMENTOS, mesa] };
  dados.cadastros.conexoesMesa = [{ mesa: 'ui24r', endereco: '10.0.0.2', adapter: 'soundcraft' }];
  const c = await abrir(t, porta({ ...fichas(dados),
    equipamento_listar: { estado: 'lido', equipamentos: [{ ...mesa, ativo: true }] },
    equipamento_consultar: { estado: 'lido', equipamento: mesa } }));
  await c.ir(/EQUIPAMENTOS E CONEXÕES[\s\S]*Mesa/, '2');
  await c.ir(/EQUIPAMENTO: Mesa[\s\S]*CONEXÃO DE REDE DA MESA[\s\S]*Endereço\s+10\.0\.0\.2[\s\S]*Adapter\s+soundcraft/,
    SETA_BAIXO, ENTER);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('em 50 colunas a tabela perde colunas da direita e mantém a identidade', async (t) => {
  const c = await abrir(t, porta(), { colunas: 50, linhas: 40 });
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /Pessoa\s+Papéis\s*\n[\s\S]*Ana\s+Cantor\s*\n/);
  assert.doesNotMatch(c.tela(), /Equipamentos\s*\n\s*Ana/);
  assert.ok(c.tela().split('\n').every((linha) => [...linha].length <= 50), c.tela());
});

test('relação nova na resposta aparece como tabela ou lista, sem código por relação', async (t) => {
  const nova = { relacao: 'pessoa-turno', chave: 'turnos', rotulo: 'Turnos', registro: 'turno', tipo: 'embutida',
    multipla: true, dono: true, edicao: 'leitura', colunas: [{ chave: 'dia', rotulo: 'Dia' }],
    itens: [{ id: 't1', rotulo: 'Abertura', ativo: true, atributos: [{ chave: 'dia', rotulo: 'Dia', valor: 'domingo' }] }] };
  const real = fichas().pessoa_vinculos_consultar;
  const c = await abrir(t, porta({ pessoa_vinculos_consultar: (p) => ({ ...real(p), secoes: [...real(p).secoes, nova] }) }));
  await abrirAna(c);
  assert.match(c.tela(), /TURNOS \(1\)[\s\S]*Nome\s+Dia[\s\S]*Abertura\s+domingo/);
});

test('homônimos levam o identificador no mesmo rótulo na ficha e no seletor', async (t) => {
  const c = await abrir(t, porta(fichas(retrato({ eventos: [{ ...CULTO, usosEquipamento: [],
    participantes: [participante('eva-1'), participante('eva-2')] }] }))));
  await abrirEvento(c);
  assert.match(c.tela(), /Eva · eva-1[\s\S]*Eva · eva-2/);
  await c.ir(/\[x\] Eva · eva-1[\s\S]*\[x\] Eva · eva-2/, ...ADICIONAR_PESSOA);
});

test('troca de etapa relata as tentativas e mantém a etapa anterior sem reenvio', async (t) => {
  const cue = { posicao: 1, tipo: 'cue', show: 'Domingo', nome: 'Abertura', mesa: 'ui24r' };
  const carregada = { ...cue, estado: 'observado' };
  const falha = { ...cue, posicao: 2, tipo: 'snapshot', nome: 'Louvor', estado: 'falhou',
    motivo: 'mesa_fora_da_simulacao' };
  const incerta = { ...cue, posicao: 3, nome: 'Final', estado: 'indeterminado' };
  const respostas = [
    { estado: 'etapa_trocada', tentativas: [carregada], efeitosObservados: [cue] },
    { estado: 'etapa_trocada', tentativas: [carregada, falha], efeitosObservados: [cue] },
    { estado: 'nao_confirmada', etapaConfirmada: 'passagem-de-som', motivo: 'carregamento_nao_confirmado',
      tentativas: [carregada, falha, incerta], efeitosObservados: [cue] },
  ];
  const fronteira = porta({
    evento_etapa_consultar: { estado: 'lido', revisao: { encarnacao: 2, contador: 5 }, etapa: ETAPAS[1] },
    evento_etapa_trocar: () => respostas.shift(),
  });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  const trocar = async (esperado) => {
    await c.ir(/ETAPA: Louvor/, ENTER);
    await c.ir(/> Tornar etapa atual/, TAB);
    await c.ir(esperado, ENTER);
  };
  await c.ir(/>\s+Louvor\s/, TAB, TAB, TAB, SETA_BAIXO);
  await trocar(/OK: Etapa atual definida\.\s+1\. cue Abertura .*carregado/);
  await trocar(/AVISO: Etapa trocada com falhas[\s\S]*Abertura .*carregado[\s\S]*Louvor .*falhou: .*simulador/);
  await trocar(/AVISO: Troca não confirmada.*passagem-de-som continua atual.*Nada foi reenviado/);
  assert.match(c.tela(), /1\. cue Abertura .*carregado\n2\. snapshot Louvor .*falhou: .*simulador.*\n3\. cue Final .*sem confirmação/);
  assert.doesNotMatch(c.tela(), /OK:|Etapa atual definida|Etapa trocada/);
  if (process.env.MOSTRAR_QUADROS) console.log('QUADRO TROCA\n' + c.tela());
  assert.deepEqual(fronteira.escritas(), Array(3).fill(['evento_etapa_trocar', { evento: 'culto', id: 'louvor' }]));
});

test('a ficha do papel distingue as etapas e mostra a recusa da exclusão', async (t) => {
  const etapas = ETAPAS.map((item, i) => ({ ...item, perfis: [
    { papel: 'cantor', perfil: i ? 'violao' : 'voz' }, { papel: i ? 'voz' : 'violao', perfil: 'cantor' },
  ] }));
  const dados = retrato({ eventos: [{ ...CULTO, etapas }] });
  dados.cadastros.papeis = [...PAPEIS, { id: 'voz', nome: 'Voz', codigo: 'vz' }];
  const fronteira = porta({ ...fichas(dados, etapas),
    papel_consultar: { estado: 'lido', papel: PAPEIS[0] },
    acl_consultar: { estado: 'consultado', revisao: 0, regras: [] },
    acl_permissoes: { estado: 'consultado', permissoes: [] },
    papel_excluir: { estado: 'recusado', motivo: 'papel_em_uso_na_etapa',
      etapas: etapas.map(({ id }) => ({ evento: 'culto', etapa: id })) } });
  const c = await abrir(t, fronteira);
  await c.ir(/PERFIS E ACESSOS/, '4');
  await c.ir(/PERFIS[\s\S]*Cantor/, ENTER);
  await c.ir(/PERFIL: Cantor[\s\S]*PERFIS POR ETAPA/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /Culto de domingo\s+Louvor, Violão[^\n]*\n.*Culto de domingo\s+Passagem de som, Voz/);
  assert.match(c.tela(), /PAPÉIS POR ETAPA.*\n.*Culto de domingo\s+Louvor, Voz[^\n]*\n.*Culto de domingo\s+Passagem de som, Violão/);
  await c.ir(/> Excluir perfil/, '\x1b[A');
  await c.ir(/Este papel está em uso nas etapas abaixo, como papel ou perfil\. Remova ou altere os vínculos\s+antes de excluí-lo\.\s+culto \/ passagem-de-som\s+culto \/ louvor/, ENTER);
  assert.deepEqual(fronteira.escritas(), [['papel_excluir', { id: 'cantor' }]]);
});

test('etapa em 50 colunas: a colisão revela o ID e preserva o nome', async (t) => {
  const fronteira = porta({ evento_etapa_criar: ({ id }) => id ? { estado: 'alterada' }
    : { estado: 'recusado', motivo: 'id_duplicado' } });
  const c = await abrir(t, fronteira, { colunas: 50, linhas: 24 });
  await abrirEvento(c);
  await c.ir(/CADASTRAR ETAPA/, TAB, TAB, TAB, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.doesNotMatch(c.tela(), /Identificador|Encarnação|Revisão/);
  await c.ir(/> Identificador\s+_/, 'Louvor', ENTER, ENTER);
  assert.match(c.tela(), /Nome \*\s+Louvor/);
  assert.doesNotMatch(c.tela(), /Acesso/);
  assert.ok(c.tela().split('\n').every((linha) => [...linha].length <= 50));
  await c.ir(/Etapa cadastrada\./, 'louvor-2', ENTER, ENTER, ENTER);
  const pedido = { evento: 'culto', nome: 'Louvor', encarnacao: 1, revisao: 0 };
  assert.deepEqual(fronteira.escritas(), [
    ['evento_etapa_criar', pedido], ['evento_etapa_criar', { ...pedido, id: 'louvor-2' }],
  ]);
});

test('a ficha da mesa mostra as configurações de duas etapas do mesmo evento', async (t) => {
  const mesa = { id: 'ui24r', nome: 'Mesa', tipo: 'mesa_digital', portas: [] };
  const etapas = ETAPAS.map((item, i) => ({ ...item, configuracoes: [
    { mesa: mesa.id, posicao: 1, tipo: 'cue', show: 'Culto', nome: i ? 'Final' : 'Abertura' },
  ] }));
  const dados = { ...retrato({ eventos: [{ ...CULTO, etapas }] }), equipamentos: [...EQUIPAMENTOS, mesa] };
  const c = await abrir(t, porta({ ...fichas(dados, etapas),
    equipamento_listar: { estado: 'lido', equipamentos: [mesa] },
    equipamento_consultar: { estado: 'lido', equipamento: mesa } }));
  await c.ir(/EQUIPAMENTOS E CONEXÕES[\s\S]*Mesa/, '2');
  await c.ir(/CONFIGURAÇÕES POR ETAPA/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /Culto de domingo\s+Louvor, 1, cue, Culto, Final[^\n]*\n.*Culto de domingo\s+Passagem de som, 1, cue, Culto, Abertura/);
  assert.deepEqual(c.fronteira.escritas(), []);
});

/** Banco JSON real e catálogo comum atrás da porta da tela. */
async function real(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-fichas-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const banco = criarBancoJsonTeste(path.join(dir, 'banco.json'));
  const fronteira = criarFronteiraTui({
    fachada: criarFachadaOperacoes(criarOperacoesComuns()),
    ator: contextoOperadorPiloto,
    contexto: { cadastros: banco, terminal: TERMINAL, ator: contextoOperadorPiloto },
  });
  const gravar = async (id, parametros) => {
    const resposta = await fronteira.despachar(id, parametros);
    assert.ok(!['recusado', 'negado', 'falha', 'invalido'].includes(resposta.estado), `${id}: ${JSON.stringify(resposta)}`);
    return resposta;
  };
  const microfone = (id, cor, nome = 'Microfone') => gravar('equipamento_cadastrar',
    { id, tipo: 'microfone', nome, porta: 'xlr', 'funcao-audio': 'saida', ...(cor ? { cor } : {}) });
  await gravar('evento_criar', { id: 'culto', nome: 'Culto de domingo' });
  return { banco, fronteira, gravar, microfone };
}

test('a ficha remove o uso da linha aberta, e não o de identificador parecido', async (t) => {
  const { banco, fronteira, gravar, microfone } = await real(t);
  await microfone('mic', undefined, 'Mic de mão');
  await microfone('mic-3', undefined, 'Mic do coral');
  await gravar('evento_adicionar_equipamento', { id: 'culto', equipamento: 'mic-3' });
  banco.eventos.adicionarUsoEquipamento('culto', { id: 'u2', equipamento: 'mic', canal: 3 });
  const usos = () => banco.eventos.consultarEvento('culto').usosEquipamento.map(({ id }) => id);
  assert.deepEqual(usos(), ['culto-mic-3', 'u2']);
  const c = await abrir(t, fronteira);
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EVENTOS[\s\S]*Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto de domingo[\s\S]*EQUIPAMENTOS \(2\)/, SETA_BAIXO, ENTER);
  await c.ir(/>\s+Mic de mão\s+uso coletivo\s+canal 3/, TAB, TAB, SETA_BAIXO);
  await c.ir(/EQUIPAMENTO ATRIBUÍDO[\s\S]*Canal\s+3/, ENTER);
  await c.ir(/> Remover atribuição/, TAB);
  await c.ir(/Atribuição removida\./, ENTER);
  assert.deepEqual(usos(), ['culto-mic-3']);
});

test('seletor de papéis: o administrador já atribuído é protegido e o aviso conta o que foi gravado', async (t) => {
  const { banco, fronteira, gravar } = await real(t);
  await gravar('pessoa_cadastrar', { id: 'caio', nome: 'Caio' });
  await gravar('papel_cadastrar', { id: 'cantor', nome: 'Cantor', codigo: 'ca' });
  await gravar('evento_adicionar_participante', { id: 'culto', pessoa: 'caio', papel: 'administrador' });
  const c = await abrir(t, fronteira);
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EVENTOS[\s\S]*Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto de domingo[\s\S]*PESSOAS \(1\)/, SETA_BAIXO, ENTER);
  await c.ir(/>\s+Caio/, TAB);
  await c.ir(/PAPÉIS DE CAIO/, 'p');
  await c.ir(/> \[x\] .*\[protegido\]/);
  await c.ir(/Protegido: não é retirado por aqui\./, ' ');
  assert.match(c.tela(), /\[x\] .*\[protegido\]/);
  await c.ir(/> \[x\] Cantor/, SETA_BAIXO, ' ');
  if (process.env.MOSTRAR_QUADROS) console.log('QUADRO PAPEIS\n' + c.tela());
  await c.ir(/Lista salva: \+1 -0\./, ENTER);
  assert.deepEqual(banco.eventos.consultarEvento('culto').participantes[0].papeis.sort(), ['administrador', 'cantor']);
});

test('TUI-ACESSO-LOTE: marcar todos no seletor deixa o administrador de fora e some na busca', async (t) => {
  const papeis = [...PAPEIS, { id: 'administrador', nome: 'Administrador', codigo: 'adm' }];
  const fronteira = porta({ papel_listar: { estado: 'lido', papeis },
    pessoa_vincular_papeis: { estado: 'vinculado', adicionados: ['violao'], removidos: [] } });
  const c = await abrir(t, fronteira);
  await abrirPapeisDaAna(c);
  await c.ir(/> \[-\] Marcar todos \(2\)/, SETA_CIMA);
  await c.ir(/> \[x\] Marcar todos \(2\)[\s\S]*\[ \] Administrador/, ' ');
  await c.ir(/Buscar: vio_/, '/', 'vio');
  assert.doesNotMatch(c.tela(), /Marcar todos/);
  await c.ir(/Marcar todos/, ESC);
  await c.ir(/Lista salva: \+1 -0\./, ENTER);
  assert.deepEqual(fronteira.escritas().map(([, dados]) => dados.adicionar), [['violao']]);
});

test('TUI-ACESSO-LOTE: a lista de pessoas do administrador não oferece marcar todas', async (t) => {
  const { banco, fronteira, gravar } = await real(t);
  await gravar('pessoa_cadastrar', { id: 'caio', nome: 'Caio' });
  await gravar('pessoa_cadastrar', { id: 'duda', nome: 'Duda' });
  await gravar('papel_cadastrar', { id: 'administrador', nome: 'Administrador', codigo: 'adm' });
  await gravar('papel_cadastrar', { id: 'cantor', nome: 'Cantor', codigo: 'ca' });
  const c = await abrir(t, fronteira);
  await c.ir(/PERFIS E ACESSOS/, '4');
  await c.ir(/PERFIS[\s\S]*Administrador/, '1');
  const abrirPessoas = async (perfil) => {
    await focarLinha(c, new RegExp(`> ${perfil}`));
    await c.ir(new RegExp(`PERFIL: ${perfil}`), ENTER);
    await focarLinha(c, />.*(Nenhuma pessoa|PESSOAS)/);
    await c.ir(/Escolher[\s\S]*\[ \] Caio/, ENTER);
  };
  await abrirPessoas('Administrador');
  assert.doesNotMatch(c.tela(), /Marcar todas/);
  await c.ir(/PERFIL: Administrador/, ESC);
  await c.ir(/PERFIS/, ESC);
  await abrirPessoas('Cantor');
  assert.match(c.tela(), /Marcar todas/);
  assert.deepEqual(banco.pessoas.consultarPessoa('caio').papeis, []);
});

async function focarLinha(c, padrao) {
  for (let i = 0; i < 40 && !padrao.test(c.tela()); i += 1) await c.ir(/./, SETA_BAIXO);
  assert.match(c.tela(), padrao);
}

const abrirPapeisDaAna = async (c) => {
  await abrirAna(c);
  await c.ir(/PAPÉIS DE|PAPÉIS HABITUAIS[\s\S]*\[ \] Violão/, TAB, ENTER);
};

test('seletor: marca de registro que sumiu ou voltou com outro nome não é gravada sem revisão', async (t) => {
  let papeis = PAPEIS;
  const fronteira = porta({ papel_listar: () => ({ estado: 'lido', papeis }),
    pessoa_vincular_papeis: { estado: 'vinculado', adicionados: ['violao'], removidos: [] } });
  const c = await abrir(t, fronteira);
  await abrirPapeisDaAna(c);
  await c.ir(/> \[x\] Violão/, SETA_BAIXO, ' ');
  papeis = [PAPEIS[0]];
  await c.ir(/1 marca sumiu ou mudou/, 'r');
  papeis = [PAPEIS[0], { ...PAPEIS[1], nome: 'Baixo' }];
  await c.ir(/\[x\] Baixo/, 'r');
  assert.match(c.tela(), /1 marca sumiu ou mudou/);
  // O primeiro Enter só revê: a marca sai e nada é enviado.
  await c.ir(/\[ \] Baixo/, ENTER);
  assert.doesNotMatch(c.tela(), /sumiu ou mudou/);
  assert.deepEqual(fronteira.escritas(), []);
  await c.ir(/> \[x\] Baixo/, ' ');
  await c.ir(/Lista salva: \+1 -0\./, ENTER);
  assert.deepEqual(fronteira.escritas(), [['pessoa_vincular_papeis', { id: 'ana', adicionar: ['violao'] }]]);
});

test('seletor: vínculo cujo registro foi excluído sai na revisão, sem pedido de remoção', async (t) => {
  let papeis = PAPEIS;
  const c = await abrir(t, porta({ papel_listar: () => ({ estado: 'lido', papeis }) }));
  await abrirPapeisDaAna(c);
  papeis = [PAPEIS[1]];
  await c.ir(/1 marca sumiu ou mudou/, 'r');
  await c.ir(/0 marcados · \+0 -0/, ENTER);
  assert.doesNotMatch(c.tela(), /Cantor/);
  await c.ir(/PESSOA: Ana[\s\S]*Nada mudou\./, ENTER);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('etapa com perfil indicado em 40x12: a rolagem alcança todas as linhas e o texto conta os perfis', async (t) => {
  const link = (id, rotulo) => ({ id, rotulo, ativo: true });
  const etapa = { id: 'louvor', nome: 'Louvor', perfis: [{ papel: 'cantor', perfil: 'tecnico' }] };
  const configuracoes = Array.from({ length: 12 }, (_, i) => ({ posicao: i + 1, tipo: 'cue', show: 'Domingo de manhã',
    nome: `Cena ${String(i + 1).padStart(2, '0')}`, mesa: link('ui24r', 'Mesa') }));
  const c = await abrir(t, porta({ evento_etapa_consultar: { estado: 'lido', atual: false,
    revisao: { encarnacao: 1, contador: 0 }, etapa, efeito: efeitoDaEtapa(etapa),
    perfis: [{ papel: link('cantor', 'Cantor'), perfil: link('tecnico', 'Técnico') }],
    pessoas: [{ pessoa: link('ana', 'Ana'), papeis: [link('cantor', 'Cantor')], perfis: [link('tecnico', 'Técnico')],
      alcance: [] }], configuracoes } }), { colunas: 40, linhas: 12 });
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto/, SETA_BAIXO, ENTER);
  await c.ir(/>\s+Louvor/, TAB, TAB, TAB, SETA_BAIXO);
  await c.ir(/ETAPA: Louvor/, ENTER);
  const quadros = [c.tela()];
  for (let i = 0; i < 90; i += 1) {
    c.app.stdin.write(SETA_BAIXO);
    await pausa();
    quadros.push(c.tela());
  }
  const visto = quadros.join('\n').replace(/\s+/g, ' ');
  for (const { nome } of configuracoes) assert.ok(visto.includes(`Nome: ${nome}`), nome);
  for (const trecho of ['Identificador louvor', 'Evento culto', 'Etapa atual não', 'Cantor Técnico',
    'CONFIGURAÇÃO DA MESA (12)', 'Vincular não carrega nada.', 'Tornar etapa atual', 'Excluir etapa']) {
    assert.ok(visto.includes(trecho), trecho);
  }
  assert.match(visto, /quem tem perfil indicado/);
  assert.doesNotMatch(visto, /só o operador de mesa/);
  assert.ok(quadros.every((quadro) => quadro.split('\n').length <= 12), quadros.find((q) => q.split('\n').length > 12));
  if (process.env.MOSTRAR_QUADROS) {
    console.log('QUADRO ETAPA\n' + quadros.find((q) => /> +.*(Cantor|Vale como)/.test(q)));
    console.log('QUADRO ETAPA CENA\n' + quadros.find((q) => q.includes('Nome: Cena 06')));
  }
});

test('equipamentos homônimos têm no seletor e no campo o mesmo rótulo da ficha', async (t) => {
  const { fronteira, gravar, microfone } = await real(t);
  await microfone('m1', 'azul');
  await microfone('m2', 'vermelha');
  await gravar('pessoa_cadastrar', { id: 'ana', nome: 'Ana' });
  await gravar('pessoa_vincular_equipamentos', { id: 'ana', adicionar: ['m1'] });
  const listados = (await fronteira.despachar('equipamento_listar')).equipamentos;
  assert.deepEqual(listados.filter(({ tipo }) => tipo === 'microfone').map(({ rotulo }) => rotulo),
    ['Microfone (azul)', 'Microfone (vermelha)']);
  const c = await abrir(t, fronteira);
  await c.ir(/PESSOAS[\s\S]*Ana/, '1');
  await c.ir(/PESSOA: Ana[\s\S]*Microfone \(azul\)/, SETA_BAIXO, ENTER);
  await c.ir(/\[x\] Microfone[\s\S]*\[ \] Microfone/, TAB, TAB, ENTER);
  assert.match(c.tela(), /\[x\] Microfone \(azul\)[\s\S]*\[ \] Microfone \(vermelha\)/);
  await c.ir(/PESSOA: Ana/, ESC);
  await c.ir(/PESSOAS/, ESC);
  await c.ir(/SOUNDCRAFT/, ESC);
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EVENTOS[\s\S]*Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/ATRIBUIR EQUIPAMENTO/, TAB, TAB, ENTER);
  await c.ir(/ESCOLHER: EQUIPAMENTO[\s\S]*Microfone \(azul\)[\s\S]*Microfone \(vermelha\)/, ENTER);
});
