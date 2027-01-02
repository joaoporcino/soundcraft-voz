import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { createElement as h } from 'react';
import { render, cleanup } from 'ink-testing-library';
import { Aplicativo } from '../../src/interfaces/tui/aplicativo.js';
import { criarFronteiraTui } from '../../src/interfaces/tui/fronteira.js';
import { criarFachadaOperacoes } from '../../src/interfaces/dispatch-operacoes.js';
import { criarOperacoesComuns } from '../../src/composicao/terminal.js';
import { criarFachadaPiloto } from '../../src/interfaces/cli-leitura.js';
import { contextoOperadorPiloto } from '../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { TERMINAL } from '../fixtures/terminal.js';

const SETA_BAIXO = '\x1b[B';
const SETA_CIMA = '\x1b[A';
const DIREITA = '\x1b[C';
const ENTER = '\r';
const ESC = '\x1b';
const APAGAR = '\x7f';
const COR = new RegExp(`${String.fromCharCode(27)}\\[(?:\\d+;)*(?:3[0-8]|4[0-8]|9[0-7]|10[0-7])(?:;\\d+)*m`);

const catalogo = [...criarFachadaPiloto().listar('tui')];
const PESSOAS = [
  { id: 'ana', nome: 'Ana Souza', ativa: true },
  { id: 'bruno', nome: 'Bruno Lima', ativa: true },
  { id: 'caio', nome: 'Caio Reis', ativa: false },
];
const VINCULO = { pessoa: 'ana', dispositivo: 'Interface Fictícia', api: 'ASIO', via: 2, canalMesa: 7,
  pessoaAtiva: true, situacao: 'disponivel' };
const ENTRADAS = [
  { nome: 'Interface Fictícia', api: 'ASIO', canais: 4, ambigua: false },
  { nome: 'Microfone Gêmeo', api: 'MME', canais: 1, ambigua: true },
  { nome: 'Microfone Gêmeo', api: 'MME', canais: 1, ambigua: true },
  { nome: 'Headset Fictício', api: 'Windows WASAPI', canais: 1, ambigua: false },
];
const FALHA = { motivo: 'python_nao_configurado', orientacao: 'Não há Python.\n.venv\\Scripts\\python -m pip install -r requirements-captura.txt' };
const respostasPadrao = {
  pessoa_listar: { estado: 'lido', pessoas: PESSOAS },
  evento_atual: { estado: 'recuperado', origem: 'padrao' },
  entrada_computador_consultar: { estado: 'lido', revisao: 3, vinculos: [VINCULO] },
  entrada_computador_listar: { estado: 'lido', entradas: ENTRADAS },
  entrada_computador_definir: { estado: 'vinculo_salvo', revisao: 4 },
  entrada_computador_remover: { estado: 'vinculo_removido', revisao: 4 },
};

function porta(respostas = {}) {
  const pedidos = [];
  return {
    pedidos,
    escritas: () => pedidos.filter(([id]) => /_(definir|remover)$/.test(id)),
    listar: () => catalogo,
    async despachar(id, parametros) {
      pedidos.push([id, parametros]);
      const resposta = { ...respostasPadrao, ...respostas }[id];
      return typeof resposta === 'function' ? resposta(parametros) : resposta;
    },
  };
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function abrir(t, fronteira = porta(), { colunas = 100, linhas = 40, ...props } = {}) {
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
  async function ver(padrao) {
    for (let i = 0; i < 300; i += 1) {
      if (padrao.test(tela())) return;
      await pausa(10);
    }
    assert.fail(`esperado ${padrao} em:\n${tela()}`);
  }
  /** Digita e espera a tela pedida, com folga para a consulta e o novo manipulador de teclas. */
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await pausa(tecla === ESC ? 60 : 15);
    }
    await ver(padrao);
    await pausa(30);
    if (process.env.MOSTRAR_QUADROS) console.log(tela());
  }
  await ir(/SOUNDCRAFT/);
  await ir(/Painel de escuta|Áudio e voz/, '6');
  // As pessoas vêm depois dos seis itens de voz.
  await ir(/ÁUDIO E VOZ|Áudio e voz/, ...Array(6).fill(SETA_BAIXO));
  return { fronteira, quadro, tela, ver, ir, redimensionar };
}

test('lista mostra de qual entrada vem cada voz, as pessoas sem vínculo e a busca', async (t) => {
  const c = await abrir(t);
  await c.ir(/Ana Souza\s+Interface Fictícia \(ASIO\) via 2\s+disponível\s+canal 7/);
  assert.match(c.tela(), /Bruno Lima\s+sem vínculo/);
  assert.doesNotMatch(c.tela(), /Caio Reis/);
  await c.ir(/Buscar: brun_/, '/', 'brun');
  assert.doesNotMatch(c.tela(), /Ana Souza/);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('lista traduz cada situação e mantém a pessoa inativa vinculada, sem passar pela mesa', async (t) => {
  const vinculo = (pessoa, situacao) => ({ pessoa, dispositivo: 'Mic', api: 'MME', via: 1, situacao });
  const c = await abrir(t, porta({ entrada_computador_consultar: { estado: 'lido', revisao: 1,
    vinculos: [vinculo('ana', 'ausente'), vinculo('bruno', 'ambiguo'), vinculo('caio', 'via_indisponivel')] } }));
  await c.ir(/Ana Souza\s+Mic \(MME\) via 1\s+dispositivo ausente\s+não passa pela mesa/);
  assert.match(c.tela(), /Bruno Lima.+nome repetido/);
  assert.match(c.tela(), /Caio Reis.+via indisponível.+\[inativa\]/);
});

test('definir escolhe o dispositivo da descoberta, a via dentro da quantidade e o canal opcional', async (t) => {
  const c = await abrir(t);
  await c.ir(/> Ana Souza/);
  await c.ir(/> Bruno Lima/, SETA_BAIXO);
  await c.ir(/Entrada\s+sem vínculo[\s\S]*> Definir entrada/, ENTER);
  assert.doesNotMatch(c.tela(), /Remover vínculo/);
  await c.ir(/ESCOLHER DISPOSITIVO[\s\S]*> Interface Fictícia\s+ASIO\s+4 vias/, ENTER);
  await c.ir(/Vias deste dispositivo: 1 a 4\./, ENTER);
  await c.ir(/< 4 >/, DIREITA, DIREITA, DIREITA, DIREITA);
  await c.ir(/> Canal da mesa/, ENTER);
  await c.ir(/Vínculo salvo\./, '9', ENTER, ENTER);
  assert.deepEqual(c.fronteira.escritas(), [['entrada_computador_definir',
    { pessoa: 'bruno', dispositivo: 'Interface Fictícia', api: 'ASIO', revisao: 3, via: 4, 'canal-mesa': 9 }]]);
});

test('trocar parte da via e do canal declarados e apagar o canal o retira', async (t) => {
  const c = await abrir(t);
  await c.ir(/> Ana Souza/);
  await c.ir(/Canal da mesa\s+canal 7[\s\S]*> Trocar entrada/, ENTER);
  await c.ir(/> Interface Fictícia/, ENTER);
  await c.ir(/Via do dispositivo \*\s+< 2 >[\s\S]*Canal da mesa\s+7/, ENTER);
  await c.ir(/> Canal da mesa/, ENTER);
  await c.ir(/Vínculo salvo\./, APAGAR, ENTER, ENTER);
  assert.deepEqual(c.fronteira.escritas(), [['entrada_computador_definir',
    { pessoa: 'ana', dispositivo: 'Interface Fictícia', api: 'ASIO', revisao: 3, via: 2 }]]);
});

test('remover envia um único pedido sem confirmação e volta à lista', async (t) => {
  const c = await abrir(t);
  await c.ir(/> Ana Souza/);
  await c.ir(/> Trocar entrada/, ENTER);
  await c.ir(/> Remover vínculo/, SETA_BAIXO);
  await c.ir(/OK: Vínculo removido\.[\s\S]*r: recarregar/, ENTER);
  assert.deepEqual(c.fronteira.escritas(), [['entrada_computador_remover', { pessoa: 'ana', revisao: 3 }]]);
});

test('via ocupada mostra o nome de quem ocupa e preserva o formulário sem reenviar', async (t) => {
  const c = await abrir(t, porta({ entrada_computador_definir: { estado: 'recusado', motivo: 'via_ocupada', pessoa: 'ana' } }));
  await c.ir(/> Ana Souza/);
  await c.ir(/> Definir entrada/, SETA_BAIXO, ENTER);
  await c.ir(/> Interface Fictícia/, ENTER);
  await c.ir(/Vias deste dispositivo/, ENTER);
  await c.ir(/< 2 >/, DIREITA, DIREITA);
  await c.ir(/ERRO: Recusado: via ocupada por Ana Souza\./, ENTER, ENTER, ENTER);
  assert.match(c.tela(), /< 2 >/);
  assert.equal(c.fronteira.escritas().length, 1);
});

test('dispositivo com nome repetido aparece e não pode ser escolhido; uma via só já vem preenchida', async (t) => {
  const c = await abrir(t);
  await c.ir(/> Ana Souza/);
  await c.ir(/> Definir entrada/, SETA_BAIXO, ENTER);
  await c.ir(/Microfone Gêmeo\s+MME\s+1 via\s+\[nome repetido\]/, ENTER);
  await c.ir(/AVISO: Nome repetido/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /ESCOLHER DISPOSITIVO/);
  await c.ir(/> Headset Fictício/, SETA_BAIXO, SETA_BAIXO);
  await c.ir(/< 1 >/, ENTER);
  await c.ir(/ESCOLHER DISPOSITIVO/, ESC);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('descoberta com falha mostra motivo e comando, sem travar consulta nem remoção', async (t) => {
  const c = await abrir(t, porta({
    entrada_computador_consultar: { estado: 'lido', revisao: 3,
      vinculos: [{ ...VINCULO, situacao: 'nao_verificado' }], descoberta: FALHA },
    entrada_computador_listar: { estado: 'falha', ...FALHA },
  }));
  await c.ir(/não verificado[\s\S]*AVISO: entradas não verificadas\.[\s\S]*Motivo: python_nao_configurado/);
  assert.match(c.tela(), /\n.*\.venv\\Scripts\\python -m pip install -r requirements-captura\.txt/);
  await c.ir(/> Trocar entrada/, ENTER);
  await c.ir(/ESCOLHER DISPOSITIVO[\s\S]*ERRO: Não foi possível listar[\s\S]*requirements-captura[\s\S]*r: tentar de novo/, ENTER);
  await c.ir(/> Trocar entrada/, ESC);
  await c.ir(/OK: Vínculo removido\./, SETA_BAIXO, ENTER);
  assert.deepEqual(c.fronteira.escritas(), [['entrada_computador_remover', { pessoa: 'ana', revisao: 3 }]]);
});

test('a espera da descoberta não bloqueia a navegação e a resposta tardia é descartada', async (t) => {
  const pendentes = [];
  const lenta = () => new Promise((resolver) => { pendentes.push(resolver); });
  const c = await abrir(t, porta({ entrada_computador_consultar: lenta, entrada_computador_listar: lenta }));
  await c.ir(/Ana Souza\s+procurando dispositivos…/);
  await c.ir(/> Bruno Lima/, SETA_BAIXO);
  await c.ir(/ENTRADA DE ÁUDIO[\s\S]*procurando dispositivos…/, ENTER);
  await c.ir(/SOUNDCRAFT — INÍCIO/, ESC, ESC);
  for (const resolver of pendentes) resolver(respostasPadrao.entrada_computador_consultar);
  await pausa(40);
  assert.match(c.tela(), /SOUNDCRAFT — INÍCIO/);
  assert.doesNotMatch(c.tela(), /Interface Fictícia/);
});

test('terminal pequeno e sem cor mantém nome e situação, sem cor, e avisa abaixo do mínimo', async (t) => {
  const c = await abrir(t, porta(), { colunas: 44, linhas: 14, cor: false });
  await c.ir(/> Ana Souza\s+disponível/);
  assert.match(c.tela(), /Bruno Lima\s+sem vínculo/);
  assert.doesNotMatch(c.quadro(), COR);
  assert.ok(c.tela().split('\n').every((linha) => linha.length <= 44), c.tela());
  c.redimensionar(30, 8);
  await c.ver(/Terminal pequeno/);
  c.redimensionar(44, 14);
  await c.ver(/> Ana Souza/);
});

test('com a fronteira real, a tela define e remove sobre o JSON sem enumerar dispositivo real', async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-voz-'));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* handles do Windows */ } });
  const banco = criarBancoJsonTeste(path.join(dir, 'banco.json'));
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana Souza' });
  const entradas = [{ identificador: '1|ASIO|Interface Fictícia', nome: 'Interface Fictícia', api: 'ASIO', canais: 2, taxas: null }];
  const fronteira = criarFronteiraTui({
    fachada: criarFachadaOperacoes(criarOperacoesComuns()),
    ator: contextoOperadorPiloto,
    contexto: { cadastros: banco, terminal: TERMINAL, ator: contextoOperadorPiloto,
      entradasComputador: { listar: async () => ({ estado: 'ok', entradas }) } },
  });
  const c = await abrir(t, fronteira);
  await c.ir(/> Ana Souza\s+sem vínculo/);
  await c.ir(/> Definir entrada/, ENTER);
  await c.ir(/> Interface Fictícia/, ENTER);
  await c.ir(/Vias deste dispositivo/, ENTER);
  await c.ir(/Situação\s+disponível[\s\S]*OK: Vínculo salvo\./, DIREITA, ENTER, ENTER, ENTER);
  assert.deepEqual(banco.entradasComputador.consultar(),
    { revisao: 1, vinculos: [{ pessoa: 'ana', dispositivo: 'Interface Fictícia', api: 'ASIO', via: 1, pessoaAtiva: true }] });
});

test('ORIGEM-SEM-PESSOA: a TUI mostra a via repetida para cada microfone', async (t) => {
  const c = await abrir(t, porta({
    entrada_usb_mesa_consultar: { estado: 'lido', revisao: 1, situacao: 'disponivel',
      entradaUsbMesa: { mesa: 'ui', dispositivo: 'Mesa', api: 'ASIO' },
      origens: ['verde', 'azul'].map(microfone => ({ microfone, via: 29, situacao: 'via_repetida' })) },
  }));
  await c.ir(/> Ana Souza/);
  await c.ir(/> USB da mesa/, SETA_CIMA, SETA_CIMA);
  await c.ir(/verde\s+via 29 · — · via repetida[\s\S]*azul\s+via 29 · — · via repetida/, ENTER);
});

test('USB-MESA-CADASTRO: a TUI define, consulta as origens e remove o USB pela fronteira real', async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-usb-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const banco = criarBancoJsonTeste(path.join(dir, 'banco.json'));
  banco.equipamentos.cadastrarEquipamento({
    id: 'mic', nome: 'Mic', tipo: 'microfone', portas: [{ codigo: 'p', nome: 'p', funcaoAudio: 'saida' }],
  });
  const fronteira = criarFronteiraTui({
    fachada: criarFachadaOperacoes(criarOperacoesComuns()), ator: contextoOperadorPiloto,
    contexto: { cadastros: banco, terminal: TERMINAL, ator: contextoOperadorPiloto,
      entradasComputador: { listar: async () => ({ estado: 'ok', entradas: ENTRADAS }) } },
  });
  const c = await abrir(t, fronteira);
  await c.ir(/> USB da mesa/, SETA_CIMA, SETA_CIMA);
  await c.ir(/sem vínculo[\s\S]*> Definir USB da mesa/, ENTER);
  await c.ir(/DEFINIR USB DA MESA/, ENTER);
  await c.ir(/> Mesa base/, ENTER);
  await c.ir(/> Dispositivo/, ENTER);
  await c.ir(/USB da mesa salvo/, 'Interface Fictícia', ENTER, 'ASIO', ENTER, ENTER);
  await c.ir(/mesa-topologia · Interface Fictícia \(ASIO\) · disponível[\s\S]*mic\s+sem via · — · entrada física não definida/);
  assert.equal(banco.entradasComputador.consultar().revisao, 1);
  await c.ir(/> Remover USB da mesa/, SETA_BAIXO);
  await c.ir(/USB da mesa removido/, ENTER);
  assert.deepEqual(banco.entradasComputador.consultar(), { revisao: 2, vinculos: [] });
});

test('a palavra de aviso mostra o padrão e é alterada com a revisão consultada', async (t) => {
  const c = await abrir(t, porta({
    instalacao_palavra_aviso_consultar: { estado: 'lido', aviso: { palavra: 'mesa de som', revisao: 0, origem: 'padrao' } },
    instalacao_palavra_aviso_definir: { estado: 'palavra_salva' },
  }));
  await c.ir(/> Ana Souza/);
  await c.ir(/> Palavra de aviso/, SETA_CIMA, SETA_CIMA, SETA_CIMA);
  await c.ir(/Palavra\s+mesa de som[\s\S]*Origem\s+padrão[\s\S]*Fim no modo explícito\s+fim do pedido/, ENTER);
  await c.ir(/ALTERAR PALAVRA/, ENTER);
  await c.ir(/Palavra salva\./, ' aí', ENTER, ENTER, ENTER);
  assert.deepEqual(c.fronteira.escritas(),
    [['instalacao_palavra_aviso_definir', { revisao: 0, palavra: 'mesa de som aí' }]]);
  await c.ir(/ALTERAR PALAVRA/, ENTER);
  await c.ir(/Palavra salva\./, ENTER, 'pode executar', ENTER, ENTER);
  assert.deepEqual(c.fronteira.escritas().at(-1),
    ['instalacao_palavra_aviso_definir', { revisao: 0, palavra: 'mesa de som', fim: 'pode executar' }]);
});

test('Áudio e voz mostra as faltas e envia a limpeza e os limites pela ficha do serviço', async (t) => {
  const servico = {
    revisao: 2, transcricao: { adapter: 'parakeet-local', python: 'p' },
    interpretacao: { adapter: 'jev', maximoAcoes: 3 }, credencialJev: 'ausente',
    efetiva: { transcricao: { python: 'python-efetivo' }, interpretacao: {} },
    faltam: { escutar: ['modelo', 'confiancaMinima', 'credencialJev', 'passo'],
      cadastrar: ['modelo', 'confiancaMinima', 'credencialJev', 'limiarSim', 'limiarNao'] },
  };
  const c = await abrir(t, porta({
    instalacao_servico_voz_consultar: { estado: 'lido', servico },
    instalacao_servico_voz_definir: { estado: 'servico_salvo' },
  }));
  await c.ir(/> Serviço de voz/, SETA_CIMA);
  await c.ir(/python-efetivo[\s\S]*Chave do Jev\s+ausente[\s\S]*Modelo \(escutar e cadastrar\)[\s\S]*Passo \(pontos\) \(só escutar\)[\s\S]*Limiar de não \(só cadastrar\)[\s\S]*Inicie e acompanhe pelo painel de escuta/, ENTER);
  assert.doesNotMatch(c.tela(), /Máximo de ações/);
  await c.ir(/ALTERAR SERVIÇO DE VOZ/, ENTER);
  assert.doesNotMatch(c.tela(), /Máximo de ações/);
  await c.ir(/Serviço de voz salvo/, APAGAR, ENTER, 'modelo-ficticio', ENTER, '0.5', ENTER, ENTER, ENTER, ENTER, ENTER);
  assert.deepEqual(c.fronteira.escritas(), [['instalacao_servico_voz_definir', {
    revisao: 2, limpar: ['python'], modelo: 'modelo-ficticio', 'confianca-minima': 0.5,
  }]]);
});

test('TUI-VOZ: painel inicia o residente escolhido, mostra eventos e solicita parada', async (t) => {
  const servico = { revisao: 0, transcricao: {}, interpretacao: {}, credencialJev: 'ausente',
    faltam: { escutar: [], cadastrar: [] } };
  const fronteira = porta({ instalacao_servico_voz_consultar: { estado: 'lido', servico } });
  const pedidos = [];
  let observar;
  fronteira.observarVoz = (funcao) => { observar = funcao; funcao({ estado: 'parado', linhas: [] }); return () => {}; };
  fronteira.iniciarVoz = (parametros) => {
    pedidos.push(['iniciar', parametros]);
    observar({ estado: 'escutando', linhas: ['pedido · ana · concluido'] });
  };
  fronteira.pararVoz = async () => { pedidos.push(['parar']); observar({ estado: 'parado', linhas: [] }); };
  const c = await abrir(t, fronteira);
  await c.ir(/> Serviço de voz/, SETA_CIMA);
  await c.ir(/> Alterar serviço/, ENTER);
  await c.ir(/> Painel de escuta/, SETA_BAIXO, SETA_BAIXO);
  await c.ir(/PAINEL DE ESCUTA[\s\S]*Estado: parado/, ENTER);
  await c.ir(/O que ouvir +som e cadastros/, SETA_BAIXO, ENTER);
  await c.ir(/Fim do pedido +falado/, SETA_BAIXO, ENTER);
  await c.ir(/> Iniciar escuta/, SETA_CIMA, SETA_CIMA);
  await c.ir(/Estado: escutando[\s\S]*pedido · ana · concluido/, ENTER);
  await c.ir(/> Parar escuta/, SETA_BAIXO, SETA_BAIXO);
  await c.ir(/Estado: parado/, ENTER);
  assert.deepEqual(pedidos, [['iniciar', { cadastro: true, encerramento: 'explicito' }], ['parar']]);
});

test('LIMITES-VOZ: a tela parte do que foi gravado, mostra o padrão dos tempos e só grava ao salvar', async (t) => {
  const servico = { revisao: 4, transcricao: {}, interpretacao: {}, credencialJev: 'ausente', faltam: { escutar: [], cadastrar: [] },
    limites: { nivelMaster: 80 }, limitesSugeridos: { nivelMaster: 75, passoMaster: 5, atrasoMaximoS: 15 } };
  const c = await abrir(t, porta({ instalacao_servico_voz_consultar: { estado: 'lido', servico } }));
  await c.ir(/> Serviço de voz/, SETA_CIMA);
  await c.ir(/> Alterar serviço/, ENTER);
  assert.match(c.tela(), /Descartar pedido após \(s\) +15 \(padrão\)/);
  assert.match(c.tela(), /não definido/);
  await c.ir(/> Alterar limites da voz/, SETA_BAIXO);
  await c.ir(/LIMITES DA VOZ[\s\S]*Master: nível máximo +80/, ENTER);
  assert.doesNotMatch(c.tela(), /Sugestões/);
  assert.doesNotMatch(c.tela(), /Master: mudança[^\n]* 5/);
  await c.ir(/> Alterar serviço/, ESC);
  assert.deepEqual(c.fronteira.escritas(), []);
});

test('CAPTURA-TAXA: a escolha do dispositivo marca o padrão do Windows e não escolhe a entrada indisponível', async (t) => {
  const entradas = [
    { nome: 'Microfone do computador', api: 'MME', canais: 1, ambigua: false, padrao: true },
    { nome: 'Interface Fixa', api: 'ASIO', canais: 2, ambigua: false, indisponivel: 'taxa_nao_suportada' },
  ];
  const c = await abrir(t, porta({ entrada_computador_listar: { estado: 'lido', entradas } }));
  await c.ir(/> Ana Souza/);
  await c.ir(/> Definir entrada|> Trocar entrada/, SETA_BAIXO, ENTER);
  await c.ir(/> Microfone do computador\s+MME\s+1 via\s+\[padrão do Windows\][\s\S]*\[indisponível: taxa não aceita\]/, ENTER);
  await c.ir(/AVISO: Indisponível: o dispositivo recusou 16000, 48000 e 44100 Hz/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /ESCOLHER DISPOSITIVO/);
  assert.deepEqual(c.fronteira.escritas(), []);
});
