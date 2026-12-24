// Fichas, seletor múltiplo e campo de referência, com fachada falsa no formato do contrato de vínculos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stripVTControlCharacters } from 'node:util';
import { createElement as h } from 'react';
import { render, cleanup } from 'ink-testing-library';
import { Aplicativo } from '../../src/interfaces/tui/aplicativo.js';
import { criarFachadaPiloto } from '../../src/interfaces/cli-leitura.js';

const SETA_BAIXO = '\x1b[B';
const ENTER = '\r';
const ESC = '\x1b';
const TAB = '\t';
const APAGAR = '\x7f';

const texto = (nome, obrigatorio = true) => ({ nome, tipo: 'texto', obrigatorio });
const lista = (nome) => ({ nome, tipo: 'lista', obrigatorio: false });
const LOTES = ['evento_vincular_pessoas', 'pessoa_vincular_eventos', 'pessoa_vincular_equipamentos',
  'equipamento_vincular_pessoas', 'pessoa_vincular_papeis', 'papel_vincular_pessoas', 'equipe_vincular_pessoas',
  'pessoa_vincular_equipes'];
const NOVAS = [
  ...LOTES.map((id) => ({ id, parametros: [texto('id'), lista('adicionar'), lista('remover'),
    { nome: 'papel-habitual', tipo: 'booleano', obrigatorio: false }] })),
  { id: 'evento_definir_papeis', parametros: [texto('evento'), texto('pessoa'), lista('papeis')] },
  ...['pessoa', 'equipamento', 'evento', 'equipe', 'papel']
    .map((tipo) => ({ id: `${tipo}_vinculos_consultar`, parametros: [texto('id')] })),
];
const catalogo = [...new Map([...criarFachadaPiloto().listar('tui'),
  ...NOVAS.map((op) => ({ ...op, exposicao: { tui: {} } }))].map((op) => [op.id, op])).values()];

const PESSOAS = [
  { id: 'ana', nome: 'Ana', ativa: true },
  { id: 'bia', nome: 'Bia', ativa: true },
  { id: 'caio', nome: 'Caio', ativa: false },
  { id: 'davi', nome: 'Davi', ativa: false },
  { id: 'eva-1', nome: 'Eva', ativa: true },
  { id: 'eva-2', nome: 'Eva', ativa: true },
];
const PAPEIS = [{ id: 'cantor', nome: 'Cantor', codigo: 'ca' }, { id: 'violao', nome: 'Violão', codigo: 'vi' }];
const PARTICIPANTES = [
  { pessoa: 'ana', nome: 'Ana', ativa: true, papeis: [{ id: 'cantor', nome: 'Cantor' }],
    equipamentos: [{ id: 'mic-azul', nome: 'Microfone azul' }] },
  { pessoa: 'bia', nome: 'Bia', ativa: true, papeis: [{ id: 'violao', nome: 'Violão' }],
    equipamentos: [{ id: 'violao', nome: 'Violão', canal: 7 }] },
  { pessoa: 'caio', nome: 'Caio', ativa: false, papeis: [], equipamentos: [] },
];
const EVENTO = {
  estado: 'lido', nome: 'Culto de domingo', atual: true, revisao: { encarnacao: 1, contador: 0 },
  participantes: PARTICIPANTES,
  usos: [{ uso: 'u1', equipamento: 'teclado', nome: 'Teclado', canal: 9 }],
  etapas: [{ id: 'passagem-de-som', nome: 'Passagem de som', acesso: 'liberado', atual: true, padrao: true },
    { id: 'louvor', nome: 'Louvor', acesso: 'restrito', atual: false, padrao: false }],
};
const padrao = {
  pessoa_listar: ({ inativas }) => ({ estado: 'lido', pessoas: PESSOAS.filter((p) => inativas || p.ativa) }),
  pessoa_consultar: ({ id }) => ({ estado: 'lido', pessoa: { id, nome: PESSOAS.find((p) => p.id === id).nome } }),
  pessoa_vinculos_consultar: () => ({ estado: 'lido', papeis: [{ id: 'cantor', nome: 'Cantor' }],
    equipamentos: [{ id: 'mic-azul', nome: 'Microfone azul', tipo: 'microfone', ativo: true }], equipes: [],
    eventos: [{ id: 'culto', nome: 'Culto de domingo', atual: true, papeis: [{ id: 'cantor', nome: 'Cantor' }] }] }),
  papel_listar: () => ({ estado: 'lido', papeis: PAPEIS }),
  equipamento_listar: () => ({ estado: 'lido', equipamentos: [{ id: 'mic-azul', nome: 'Microfone azul',
    tipo: 'microfone', ativo: true }, { id: 'violao', nome: 'Violão', tipo: 'instrumento', ativo: true }] }),
  equipamento_consultar: () => ({ estado: 'lido', equipamento: { id: 'mic-azul', nome: 'Microfone azul',
    tipo: 'microfone', portas: [{ codigo: 'xlr', nome: 'Saída', funcaoAudio: 'saida' }] } }),
  equipamento_vinculos_consultar: () => ({ estado: 'lido', pessoas: [{ id: 'ana', nome: 'Ana', ativa: true }],
    eventos: [{ id: 'culto', nome: 'Culto de domingo', atual: true,
      usos: [{ uso: 'u2', pessoa: 'ana', nome: 'Ana', canal: 3 }] }] }),
  evento_listar: () => ({ estado: 'lido', eventos: [{ id: 'culto', nome: 'Culto de domingo' }] }),
  evento_vinculos_consultar: () => EVENTO,
  evento_ocorrencia_listar: () => ({ estado: 'lido', ocorrencias: [] }),
  evento_atual: () => ({ estado: 'recuperado', origem: 'padrao' }),
};

function porta(respostas = {}) {
  const pedidos = [];
  return {
    pedidos,
    escritas: () => pedidos.filter(([id]) => !/_(listar|consultar)$|evento_atual/.test(id)),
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
  assert.match(quadro, /PESSOAS \(3\)[\s\S]*Ana\s+Cantor\s+Microfone azul/);
  assert.match(quadro, /Bia\s+Violão\s+Violão, canal 7/);
  assert.match(quadro, /Caio\s+sem papel\s+-\s+\[inativa\]/);
  assert.match(quadro, /EQUIPAMENTOS DE USO COLETIVO \(1\)[\s\S]*Teclado\s+canal 9/);
  assert.match(quadro, /Passagem de som\s+liberada\s+padrão do evento\s+atual/);
  assert.match(quadro, /Louvor\s+restrita[\s\S]*OCORRÊNCIAS \(0\)[\s\S]*Nenhuma ocorrência\./);
});

test('seletor: marcados primeiro, inativo só quando vinculado e homônimos com o identificador', async (t) => {
  const c = await abrir(t);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, TAB, ENTER);
  assert.match(c.tela(), /\[x\] Ana[\s\S]*\[x\] Bia[\s\S]*\[x\] Caio \[inativo\][\s\S]*\[ \] Eva \(eva-1\)[\s\S]*\[ \] Eva \(eva-2\)/);
  assert.doesNotMatch(c.tela(), /Davi/);
  assert.match(c.tela(), /3 marcadas · \+0 -0 para salvar/);
});

test('seletor: marcar e desmarcar com e sem busca grava uma vez só, no Enter', async (t) => {
  const fronteira = porta({ evento_vincular_pessoas: { estado: 'vinculado' } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, TAB, ENTER);
  await c.ir(/> \[ \] Ana/, ' ');
  await c.ir(/> \[x\] Ana/, ' ');
  await c.ir(/> \[ \] Ana/, ' ');
  // Na busca, o espaço é texto e o Tab marca.
  await c.ir(/Buscar: eva _[\s\S]*Nada|Buscar: eva _/, '/', 'eva', ' ');
  await c.ir(/> \[x\] Eva \(eva-1\)/, APAGAR, TAB);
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
  await c.ir(/\[x\] Ana/, TAB, ENTER);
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
  const fronteira = porta({ pessoa_vincular_eventos: { estado: 'vinculado' },
    pessoa_vinculos_consultar: { estado: 'lido', papeis: [], equipamentos: [], equipes: [], eventos: [] } });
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
  const fronteira = porta({ evento_definir_papeis: { estado: 'papeis_definidos' } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/>\s+Ana/, TAB, SETA_BAIXO);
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
  assert.match(c.tela(), /PORTAS \(1\)[\s\S]*xlr\s+Saída\s+saida[\s\S]*Conexões entre portas[\s\S]*Entrada na mesa/);
  await c.ir(/PESSOA: Ana/, TAB, SETA_BAIXO, ENTER);
  await c.ir(/EQUIPAMENTO: Microfone azul/, ESC);
});

test('cadastrar nova no seletor volta com o item marcado sem perder as marcas', async (t) => {
  const pessoas = [...PESSOAS];
  const fronteira = porta({
    pessoa_listar: () => ({ estado: 'lido', pessoas: [...pessoas] }),
    pessoa_cadastrar: ({ id, nome }) => {
      pessoas.push({ id, nome, ativa: true });
      return { estado: 'pessoa_cadastrada', pessoa: { id, nome } };
    },
  });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/\[x\] Ana/, TAB, ENTER);
  await c.ir(/> \[ \] Ana/, ' ');
  await c.ir(/> \+ Cadastrar nova pessoa/, '\x1b[A');
  await c.ir(/CADASTRAR PESSOA/, ENTER);
  await c.ir(/Pessoa cadastrada\.[\s\S]*\[x\] Gil|\[x\] Gil[\s\S]*Pessoa cadastrada\./,
    'gil', ENTER, 'Gil', ENTER, ENTER);
  assert.match(c.tela(), /\[ \] Ana/);
  assert.match(c.tela(), /3 marcadas · \+1 -1 para salvar/);
  assert.deepEqual(fronteira.escritas(), [['pessoa_cadastrar', { id: 'gil', nome: 'Gil' }]]);
});

test('criar um evento pede o nome e abre a ficha com a Passagem de som padrão', async (t) => {
  const fronteira = porta({ evento_criar: { estado: 'evento_criado', evento: { id: 'vigilia', nome: 'Vigília' } },
    evento_vinculos_consultar: { ...EVENTO, nome: 'Vigília', atual: false, participantes: [], usos: [],
      etapas: [EVENTO.etapas[0]] } });
  const c = await abrir(t, fronteira);
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/EVENTOS[\s\S]*Cadastrar evento/, SETA_BAIXO, ENTER);
  await c.ir(/CADASTRAR EVENTO/, ENTER);
  assert.doesNotMatch(c.tela(), /Pessoa|Papel/);
  await c.ir(/EVENTO: Vigília[\s\S]*Nenhuma pessoa\. Enter para escolher\.[\s\S]*padrão do evento/,
    'vigilia', ENTER, 'Vigília', ENTER, ENTER);
  await c.ir(/EVENTOS[\s\S]*Culto de domingo/, ESC);
});

test('campo de referência escolhe pelo nome, com busca, e envia o identificador', async (t) => {
  const fronteira = porta({ evento_adicionar_equipamento: { estado: 'equipamento_adicionado' } });
  const c = await abrir(t, fronteira);
  await abrirEvento(c);
  await c.ir(/ATRIBUIR EQUIPAMENTO/, TAB, TAB, ENTER);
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
    etapa: { id: 'louvor', nome: 'Louvor', acesso: 'restrito' } };
  let resposta = etapa;
  const c = await abrir(t, porta({ evento_etapa_consultar: () => resposta }));
  await abrirEvento(c);
  await c.ir(/ETAPA: Louvor/, TAB, TAB, TAB, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.doesNotMatch(c.tela(), /QUEM PODE|CONFIGURAÇÃO DA MESA/);
  resposta = { ...etapa,
    pessoas: [{ pessoa: 'ana', nome: 'Ana', papeis: ['cantor'], perfis: ['cantor'],
      alcance: [{ saida: 'aux-3', permissoes: ['nivel_envio_mesa'], canais: 24 }] },
    { pessoa: 'bia', nome: 'Bia', papeis: [], perfis: [], alcance: [] }],
    configuracoes: [{ posicao: 1, mesa: 'ui24r', tipo: 'snapshot', show: 'Domingo', nome: 'Louvor' }] };
  await c.ir(/QUEM PODE O QUÊ NESTA ETAPA \(2\)[\s\S]*CONFIGURAÇÃO DA MESA \(1\)/, 'r');
  assert.match(c.tela(), /Ana\s+cantor\s+vale cantor\s+aux-3: nivel_envio_mesa: 24 canais/);
  assert.match(c.tela(), /Bia\s+sem papel\s+vale nenhum perfil\s+sem alcance/);
  assert.match(c.tela(), /1\s+snapshot\s+Domingo \/ Louvor\s+ui24r/);
});

test('em 50 colunas e 16 linhas a ficha e o seletor cabem e a janela acompanha o foco', async (t) => {
  const muitas = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, nome: `Pessoa ${String(i).padStart(2, '0')}`,
    ativa: true }));
  const fronteira = porta({ pessoa_listar: { estado: 'lido', pessoas: muitas },
    evento_vinculos_consultar: { ...EVENTO,
      participantes: muitas.map((p) => ({ pessoa: p.id, nome: p.nome, ativa: true, papeis: [], equipamentos: [] })) } });
  const c = await abrir(t, fronteira, { colunas: 50, linhas: 16 });
  await c.ir(/EQUIPES E EVENTOS/, '3');
  await c.ir(/Culto de domingo/, SETA_BAIXO, ENTER);
  await c.ir(/EVENTO: Culto[\s\S]*abaixo/, SETA_BAIXO, ENTER);
  const cabe = () => assert.ok(c.tela().split('\n').length <= 16, c.tela());
  cabe();
  await c.ir(/>\s+Pessoa 20/, TAB, ...Array(21).fill(SETA_BAIXO));
  assert.match(c.tela(), /acima[\s\S]*abaixo/);
  cabe();
  await c.ir(/\[x\] Pessoa 00/, TAB, TAB, '\x1b[Z', '\x1b[Z', ENTER);
  cabe();
  await c.ir(/> \[x\] Pessoa 30/, ...Array(30).fill(SETA_BAIXO));
  cabe();
});
