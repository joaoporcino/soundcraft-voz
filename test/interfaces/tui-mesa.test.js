import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import { createElement as h } from 'react';
import { DBToFaderValue } from 'soundcraft-ui-fork';
import { render, cleanup } from 'ink-testing-library';
import { Aplicativo } from '../../src/interfaces/tui/aplicativo.js';
import { nomesDasSaidas, nomesDosCanais } from '../../src/interfaces/tui/mesa-alvos.js';
import { caminhoDaMesa, nomeDaMesa } from '../../src/interfaces/tui/mesa-nomes.js';
import { resultadoDaMesa } from '../../src/interfaces/tui/mesa-desfechos.js';
import { comporPortaTerminal } from '../../src/interfaces/tui-entrada.js';
import { criarCatalogoOperacoesMesa } from '../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js';
import { criarBancoJsonTeste } from '../fixtures/banco-local-json.js';
import { criarMesaUiSimulada } from '../fixtures/mesa-ui-simulada.js';

const SETA_BAIXO = '\x1b[B';
const DIREITA = '\x1b[C';
const ESQUERDA = '\x1b[D';
const SETA_CIMA = '\x1b[A';
const ENTER = '\r';
const ESC = '\x1b';

/** Banco temporário, mesa simulada e a mesma composição de porta que o `soundcraft tui` usa. */
async function preparar(t, {
  atrasoMs, sobrescritas, listas, prazoConfirmacaoMs = 2000, endereco, registrosAdicionais,
} = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'soundcraft-tui-mesa-'));
  const arquivo = path.join(dir, 'instalacao.json');
  const banco = criarBancoJsonTeste(arquivo);
  const simulador = criarMesaUiSimulada({ atrasoMs, sobrescritas, listas });
  const porta = await simulador.listen();
  banco.pessoas.cadastrarPessoa({ id: 'ana', nome: 'Ana' });
  banco.equipamentos.cadastrarEquipamento({
    id: 'mesa-1', nome: 'Mesa do salão', tipo: 'mesa_digital', portas: [{ codigo: 'AUX1', nome: 'AUX1', funcaoAudio: 'saida' }],
  });
  banco.equipamentos.cadastrarEquipamento({
    id: 'mic', nome: 'Microfone da voz', tipo: 'microfone', portas: [{ codigo: 'xlr', nome: 'XLR', funcaoAudio: 'saida' }],
  });
  banco.conexaoMesa.salvar({ mesa: 'mesa-1', endereco: endereco ?? `127.0.0.1:${porta}`, adapter: 'fork-fixado', revisao: 0 });
  banco.eventos.criarEvento({
    id: 'ev-1', nome: 'Evento 1', participantes: [{ id: 'ev-1-ana', evento: 'ev-1', pessoa: 'ana', papeis: [] }],
    usosEquipamento: [{ id: 'uso-mic', evento: 'ev-1', equipamento: 'mic', participante: 'ev-1-ana', canal: 1 }],
  });
  banco.eventos.registrarUltimoEvento('ev-1');
  const composicao = comporPortaTerminal({
    ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_PYTHON_CAPTURA: '' },
    registrosAdicionais, prazoObservacaoMs: 2000, prazoConfirmacaoMs,
  });
  t.after(async () => {
    cleanup();
    await composicao.encerrar();
    await simulador.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  // Um comando ainda em trânsito apareceria aqui antes da conferência de ausência.
  const escritas = async () => { await esperar(60); return [...simulador.comandos]; };
  return { banco, simulador, porta: composicao.porta, escritas };
}

async function abrir(porta, { colunas = 100, linhas = 40 } = {}) {
  const app = render(h(Aplicativo, { porta }));
  Object.defineProperty(app.stdout, 'columns', { value: colunas, configurable: true });
  Object.defineProperty(app.stdout, 'rows', { value: linhas, configurable: true });
  app.stdout.emit('resize');
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? '');
  async function ver(padrao) {
    for (let i = 0; i < 500; i += 1) {
      if (padrao.test(tela())) return;
      await esperar(10);
    }
    assert.fail(`esperado ${padrao} em:\n${tela()}`);
  }
  /** Digita e espera a tela pedida, com folga para a consulta e o novo manipulador de teclas. */
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await esperar(tecla === ESC ? 60 : 20);
    }
    await ver(padrao);
    await esperar(40);
  }
  await ir(/OK: disponível/);
  return { tela, ver, ir };
}

/** Início > Mesa > operação, achada pela busca. */
async function operacao(c, nome, padrao) {
  await c.ir(/NÍVEL E MUTE/, '8');
  await c.ir(new RegExp(`Buscar: ${nome}_`), '/', nome);
  await c.ir(padrao, ENTER);
}

/** O banco de teste traz mais de uma mesa: escolhe a primeira da lista. */
async function escolherMesa(c) {
  await c.ir(/ESCOLHER MESA[\s\S]*mesa-1\s+Mesa do salão/, ENTER);
  await c.ir(/Mesa \*\s+mesa-1 · Mesa do salão/, ENTER);
}

async function escolherCanal1(c) {
  await escolherMesa(c);
  await c.ir(/ESCOLHER CANAL/, ENTER);
  await c.ir(/Canal \*\s+canal 1 · Microfone da voz \(Ana\)/, ENTER);
}

test('a tela Mesa lista as operações do catálogo agrupadas por assunto', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await app.ir(/NÍVEL E MUTE/, '8');
  const quadro = app.tela();
  assert.match(quadro, /Início > Mesa/);
  assert.match(quadro, /> NÍVEL E MUTE\s+9 operações[\s\S]*PROCESSAMENTOS\s+5 operações[\s\S]*CANAL[\s\S]*EFEITOS[\s\S]*MESA INTEIRA/);
  assert.match(quadro, /d: desfazer/);
  assert.match(quadro, /Só a mesa simulada/);
  for (const registro of criarCatalogoOperacoesMesa()) {
    assert.ok(registro.exposicao.tui.mesa, registro.id);
    // Toda operação de hoje tem nome comum, e nenhum se repete.
    assert.notEqual(nomeDaMesa(registro), caminhoDaMesa(registro), registro.id);
  }
  const nomes = criarCatalogoOperacoesMesa().map(nomeDaMesa);
  assert.equal(new Set(nomes).size, nomes.length);
  await app.ir(/MESA: PROCESSAMENTOS[\s\S]*Ver processamentos do canal[\s\S]*Gate[\s\S]*Compressor[\s\S]*De-esser[\s\S]*Equalizador/, SETA_BAIXO, ENTER);
  assert.doesNotMatch(app.tela(), /Pan do canal/);
  await app.ir(/> PROCESSAMENTOS/, ESC);
  assert.deepEqual(await c.escritas(), []);
});

test('o gate ajustado pela tela chega à mesa simulada com o quadro pedido e é desfeito por uma tecla', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'gate', /│ GATE/);
  await escolherCanal1(app);
  await app.ver(/limiar-db\s+_?\s+atual: -infinito dB/);
  // bypass é a escolha em foco; a próxima é o limiar, com vírgula decimal aceita.
  await app.ir(/> limiar-db\s+-42,0_[\s\S]*faixa -90 a 6, passo 0\.1 dB/, SETA_BAIXO, '-42,0');
  await app.ir(/> \[Enviar\]/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5']);
  await app.ver(/atual: -42 dB/);
  await app.ir(/atual: -infinito dB[\s\S]*OK: Aplicado na mesa simulada\./, 'd');
  // -infinito volta como o mínimo da faixa.
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5', '3:::SETD^i.0.gate.thresh^0']);
});

test('a consulta de processamentos mostra os valores com unidade numa leitura rolável', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'processamentos', /VER PROCESSAMENTOS DO CANAL/);
  await escolherCanal1(app);
  await app.ver(/> \[Enviar\]/);
  await app.ir(/vinculo: sem par estéreo[\s\S]*gate[\s\S]*limiar-db: -infinito dB[\s\S]*razao: 1:1[\s\S]*linhas 1-31 de/, ENTER);
  await app.ir(/linhas 2-32 de/, SETA_BAIXO);
  await app.ir(/OK: Consultado na mesa simulada\./, ESC);
  assert.deepEqual(await c.escritas(), []);
});

test('pedido recusado pela tela não escreve na mesa', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'compressor', /│ COMPRESSOR/);
  await escolherCanal1(app);
  await app.ver(/razao\s+_?\s+atual: 1:1/);
  await app.ir(/> razao\s+51_/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, '51');
  await app.ir(/> \[Enviar\]/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO);
  await app.ir(/Recusado: razao: valor fora da faixa\. Nada foi escrito\./, ENTER);
  assert.deepEqual(await c.escritas(), []);
});

test('mesa fora do loopback é dita na tela e nada é escrito', async (t) => {
  const c = await preparar(t, { endereco: '192.168.0.10' });
  const app = await abrir(c.porta);
  await operacao(app, 'de-esser', /│ DE-ESSER/);
  await escolherCanal1(app);
  await app.ver(/Valor atual indisponível\. Recusado: esta tela só opera a mesa simulada/);
  await app.ir(/> \[Enviar\]/, DIREITA, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO);
  await app.ir(/> \[Enviar\][\s\S]*ERRO: Recusado: esta tela só opera a mesa simulada[\s\S]*Nada foi escrito/, ENTER);
  assert.deepEqual(await c.escritas(), []);
});

test('sem confirmação da mesa o resultado é desconhecido e nada é reenviado', async (t) => {
  const c = await preparar(t, { atrasoMs: 400, prazoConfirmacaoMs: 50 });
  const app = await abrir(c.porta);
  await operacao(app, 'gate', /│ GATE/);
  await escolherCanal1(app);
  await app.ver(/atual: -infinito dB/);
  await app.ir(/> limiar-db\s+-42_/, SETA_BAIXO, '-42');
  await app.ir(/> \[Enviar\]/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO);
  await app.ir(/AVISO: Resultado desconhecido[\s\S]*Confira na mesa/, ENTER);
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.gate.thresh^0.5']);
});

test('LEITURA-MESA-NIVEL: a tela consulta o nível e o mute do canal sem escrever', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'i.0.mix': 0.62, 'i.0.mute': 1 } });
  const app = await abrir(c.porta);
  await operacao(app, 'nivel consultar', /VER NÍVEL E MUTE DE UM CANAL/);
  await escolherCanal1(app);
  await app.ir(/ESCOLHER DESTINO[\s\S]*Principal\s+master[\s\S]*AUX 1/, ENTER);
  await app.ir(/Destino \*\s+Principal · master/, ENTER);
  await app.ver(/> \[Enviar\]/);
  await app.ir(/nivel: 62[\s\S]*mute: sim/, ENTER);
  assert.deepEqual(await c.escritas(), []);
});

test('o nível ajustado pela tela chega à mesa simulada e é desfeito por uma tecla', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'i.0.mix': 0.5 } });
  const app = await abrir(c.porta);
  await operacao(app, 'ajustar-nivel', /AUMENTAR, DIMINUIR OU DEFINIR O NÍVEL DE UM CANAL/);
  await escolherMesa(app);
  await app.ir(/ESCOLHER DESTINO[\s\S]*Principal\s+master[\s\S]*AUX 1/, ENTER);
  await app.ir(/Destino \*\s+Principal · master/, ENTER);
  await app.ir(/ESCOLHER CANAL/, ENTER);
  await app.ir(/Canal \*\s+canal 1 · /, ENTER);
  await app.ir(/> Valor \(pontos\)\s+40_/, SETA_BAIXO, '40');
  await app.ir(/> \[Enviar\]/, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.mix^0.4']);
  await app.ir(/OK: Aplicado na mesa simulada\./, 'd');
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.mix^0.4', '3:::SETD^i.0.mix^0.5']);
});

test('uma operação nova do catálogo aparece com o formulário certo sem mudança na tela', async (t) => {
  const recebidos = [];
  const parametro = (nome, tipo, extras = {}) => ({ nome, tipo, descricao: `Campo ${nome}.`, obrigatorio: true, ...extras });
  const ficticia = {
    id: 'pan_ficticio_mesa', descricao: 'Operação fictícia de panorama.',
    parametros: [parametro('mesa', 'texto'), parametro('canal', 'texto'), parametro('saidas', 'lista'),
      parametro('posicao', 'inteiro', { minimo: -100, maximo: 100 }), parametro('modo', 'enum', { valores: ['pre', 'pos'] }),
      parametro('inverter', 'booleano', { obrigatorio: false })],
    exposicao: { tui: { validarParametros: true, mesa: { caminho: ['mesa', 'canal', 'panorama'] } } },
    autorizar: () => true,
    async executar(valores) {
      recebidos.push(valores);
      return { estado: 'aplicado_simulado' };
    },
  };
  const c = await preparar(t, { registrosAdicionais: [ficticia] });
  const app = await abrir(c.porta);
  await app.ir(/NÍVEL E MUTE/, '8');
  await app.ir(/Buscar: panorama_[\s\S]*DEMAIS[\s\S]*canal panorama/, '/', 'panorama');
  await app.ir(/CANAL PANORAMA[\s\S]*Operação fictícia de panorama\./, ENTER);
  await escolherCanal1(app);
  await app.ver(/Mixagens|saidas/);
  await app.ver(/posicao \*[\s\S]*modo \*\s+< escolha >[\s\S]*inverter\s+< manter >/);
  await app.ir(/ESCOLHER MIXAGENS/, ENTER);
  await app.ir(/\[2\]\s+AUX 2[\s\S]*\[Concluir\]|\[Concluir\] 2 marcada[\s\S]*\[1\]\s+AUX 3[\s\S]*/,
    SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER, SETA_CIMA, ENTER);
  await app.ir(/Mixagens \*\s+AUX 3, AUX 2/, ...Array(3).fill(SETA_CIMA), ENTER);
  await app.ir(/> posicao \*\s+-30_/, '-30');
  await app.ir(/modo \*\s+< pos >/, SETA_BAIXO, DIREITA, DIREITA);
  await app.ir(/> \[Enviar\]/, SETA_BAIXO, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(recebidos, [{ mesa: 'mesa-1', canal: 'canal-1', saidas: ['aux-3', 'aux-2'], posicao: -30, modo: 'pos' }]);
});

test('nomes dos alvos juntam equipamento e pessoa e mantêm o número', () => {
  const canais = nomesDosCanais({
    equipamentos: [{ id: 'mic', nome: 'Microfone' }], pessoas: [{ id: 'ana', nome: 'Ana' }, { id: 'bia', nome: 'Bia' }],
    vinculos: [{ equipamento: 'mic', canaisMesaInformados: [2], canaisPatch: [2] }],
    evento: { participantes: [], usosEquipamento: [] },
    entradas: [{ pessoa: 'bia', canalMesa: 7 }, { pessoa: 'ana' }],
  });
  assert.deepEqual([...canais], [['canal-2', 'Microfone'], ['canal-7', 'Bia']]);
  assert.deepEqual([...nomesDasSaidas([{ medusa: 'Medusa 1', via: 2, saida: 'AUX 3', ativo: true },
    { medusa: 'Medusa 2', via: 1, saida: null, ativo: true }])],
  [['principal', 'master'], ['aux-3', 'Medusa 1, via 2']]);
});

test('resultado em linguagem simples separa recusa, parcial e desconhecido', () => {
  assert.deepEqual(resultadoDaMesa({ estado: 'sem_alteracao' }), { tipo: 'info', texto: 'Sem alteração: a mesa já estava assim.' });
  assert.match(resultadoDaMesa({ estado: 'conflito' }).texto, /a mesa mudou desde a leitura\. Nada foi escrito/);
  const parcial = resultadoDaMesa({ estado: 'resultado_desconhecido', resultados: [
    { saida: 'aux-1', estado: 'aplicado_simulado' }, { saida: 'aux-2', estado: 'resultado_desconhecido' }] });
  assert.equal(parcial.tipo, 'aviso');
  assert.match(parcial.texto, /só em parte/);
  assert.equal(parcial.linhas.length, 2);
  for (const resposta of [{ estado: 'falha' }, { estado: 'novidade' }, undefined]) {
    assert.match(resultadoDaMesa(resposta).texto, /Resultado desconhecido.*nada foi reenviado/);
  }
});

/** Abre a operação pelo nome e escolhe a mesa e o canal 1. */
async function noCanal1(c, nome, titulo) {
  const app = await abrir(c.porta);
  await operacao(app, nome, titulo);
  await escolherCanal1(app);
  return app;
}
const baixo = (vezes) => Array(vezes).fill(SETA_BAIXO);

test('o pan do canal é lido, enviado pela tela e desfeito por uma tecla', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'i.0.pan': 0.5 } });
  const app = await noCanal1(c, 'canal pan', /PAN DO CANAL/);
  await app.ver(/posicao \*\s+_?\s+atual: 0 posição/);
  await app.ir(/> \[Enviar\]/, '-20', SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.pan^0.4']);
  await app.ver(/atual: -20 posição/);
  await app.ir(/atual: 0 posição/, 'd');
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.pan^0.4', '3:::SETD^i.0.pan^0.5']);
});

test('o ganho de entrada compartilhada escreve uma vez e a tela diz os canais que mudaram', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'i.0.src': 'hw.5', 'i.1.src': 'hw.5' } });
  const app = await noCanal1(c, 'canal ganho', /GANHO DA ENTRADA/);
  await app.ver(/O ganho é da entrada física[\s\S]*atual: 0 dB/);
  await app.ir(/> \[Enviar\]/, '12', SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\. Mudaram: canal-1, canal-2\./, ENTER);
  assert.deepEqual(await c.escritas(), [`3:::SETD^hw.5.gain^${18 / 63}`]);
});

test('o aviso do phantom aparece antes do envio, também em tela baixa, sem confirmação extra', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta, { linhas: 24 });
  await app.ir(/Início > Mesa/, '8');
  await app.ir(/Buscar: canal phantom_/, '/', 'canal phantom');
  await app.ir(/PHANTOM \(48 V\)[\s\S]*Atenção: 48 V na entrada física/, ENTER);
  await escolherCanal1(app);
  await app.ver(/Atenção: 48 V[\s\S]*atual: não/);
  await app.ir(/< sim >/, DIREITA);
  await app.ir(/> \[Enviar\]/, SETA_BAIXO);
  assert.deepEqual(await c.escritas(), []);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^hw.0.phantom^1']);
});

test('o envio para efeito é escolhido em lista e enviado pela tela', async (t) => {
  const c = await preparar(t);
  const app = await noCanal1(c, 'envio-fx nivel', /NÍVEL DO ENVIO PARA EFEITO/);
  await app.ir(/ESCOLHER EFEITO[\s\S]*FX 1[\s\S]*FX 4/, ENTER);
  await app.ir(/Efeito \*\s+FX 1/, ENTER);
  await app.ver(/nivel-db \*[\s\S]*atual: /);
  await app.ir(/> \[Enviar\]/, '-10', SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), [`3:::SETD^i.0.fx.0.value^${DBToFaderValue(-10)}`]);
});

test('parâmetro de efeito com algoritmo divergente é recusado e com o da mesa é aplicado', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'efeito parametro', /PARÂMETROS DO EFEITO/);
  await escolherMesa(app);
  await app.ir(/ESCOLHER EFEITO/, ENTER);
  await app.ir(/Efeito \*\s+FX 1/, ENTER);
  await app.ver(/algoritmo \*[\s\S]*atual: reverb[\s\S]*parametro1[\s\S]*atual: 0\.5 linear/);
  // O segundo algoritmo da lista é delay, e o efeito usa reverb.
  await app.ir(/< delay >/, DIREITA, DIREITA);
  await app.ir(/> parametro1\s+0\.25_/, SETA_BAIXO, '0.25');
  await app.ir(/> \[Enviar\]/, ...baixo(6));
  await app.ir(/Recusado: algoritmo: o efeito está usando outro algoritmo\. Nada foi escrito\./, ENTER);
  assert.deepEqual(await c.escritas(), []);
  // O foco volta ao campo recusado.
  await app.ir(/< reverb >/, ESQUERDA);
  await app.ir(/> \[Enviar\]/, ...baixo(7));
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^f.0.par1^0.25']);
});

test('o grupo de mute mostra o estado do grupo escolhido e envia só o seu bit', async (t) => {
  const c = await preparar(t, { sobrescritas: { mgmask: 2 } });
  const app = await abrir(c.porta);
  await operacao(app, 'grupo-mute definir', /LIGAR OU DESLIGAR GRUPO DE MUTE[\s\S]*todos silencia a mesa inteira/);
  await escolherMesa(app);
  await app.ir(/< 1 >/, DIREITA);
  await app.ver(/Mute \*[\s\S]*atual: não/);
  await app.ir(/< sim >/, SETA_BAIXO, DIREITA);
  await app.ir(/> \[Enviar\]/, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^mgmask^3']);
});

test('controle sem valor na mesa diz o motivo em linguagem simples, no formulário e na consulta', async (t) => {
  const c = await preparar(t, { sobrescritas: { 'i.0.src': 'ub.13' } });
  const app = await noCanal1(c, 'canal ganho', /GANHO DA ENTRADA/);
  await app.ver(/Valor atual indisponível: o canal não está ligado a uma entrada física/);
  await app.ir(/NÍVEL E MUTE|Início > Mesa/, ESC);
  await app.ir(/Buscar: canal controles_/, ESC, '/', 'canal controles');
  await app.ir(/VER CONTROLES DO CANAL/, ENTER);
  // Mesa e canal vêm lembrados da operação anterior.
  await app.ir(/> \[Enviar\]/, SETA_BAIXO, SETA_BAIXO);
  await app.ir(/pan_canal[\s\S]*ganho_canal: indisponível, o canal não está ligado[\s\S]*phantom_canal: indisponível/, ENTER);
  assert.deepEqual(await c.escritas(), []);
});


test('automix e EQ gráfico aparecem na tela com o valor atual e chegam à mesa simulada', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'saida eq-grafico', /EQUALIZADOR GRÁFICO DA SAÍDA/);
  await escolherMesa(app);
  await app.ir(/ESCOLHER DESTINO/, ENTER);
  await app.ir(/Destino \*\s+Principal · master/, ENTER);
  await app.ver(/bypass\s+< manter >\s+atual: não/);
  await app.ir(/> banda1-ganho-db\s+-3_/, SETA_BAIXO, '-3');
  await app.ir(/> \[Enviar\]/, ...Array(31).fill(SETA_BAIXO));
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^m.eq.peak.l.0^0.4', '3:::SETD^m.eq.peak.r.0^0.4']);
});

test('o nome, o dim e o modo matriz chegam à mesa simulada pela tela, com o aviso antes do envio', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'matriz modo', /TROCAR ENTRE AUX E MATRIZ[\s\S]*Atenção: trocar o modo[\s\S]*não há desfazer/);
  await escolherMesa(app);
  await app.ir(/ESCOLHER SAÍDA/, ENTER);
  await app.ir(/> matriz \*\s+< manter >/, ENTER);
  await app.ir(/> matriz \*\s+< sim >/, DIREITA);
  await app.ir(/> \[Enviar\]/, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\. Não há desfazer\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^a.0.matrix^1']);
});

test('o snapshot é escolhido da lista da mesa, com o aviso antes do envio e sem desfazer depois', async (t) => {
  const c = await preparar(t, { listas: { shows: { Culto: { snapshots: ['Abertura', 'Louvor'], cues: [] } } } });
  const app = await abrir(c.porta);
  await operacao(app, 'shows snapshot', /CARREGAR SNAPSHOT[\s\S]*Atenção: carregar troca o estado da mesa inteira/);
  await escolherMesa(app);
  // A lista só existe depois da leitura da mesa, que também traz o valor atual.
  await app.ver(/Show \*\s+< escolha >\s+atual:/);
  await app.ir(/> Show \*\s+< Culto >/, DIREITA);
  await app.ir(/> Snapshot \*\s+< Louvor >/, SETA_BAIXO, DIREITA, DIREITA);
  await app.ir(/> \[Enviar\]/, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\. Não há desfazer\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::LOADSNAPSHOT^Culto^Louvor']);
  await app.ir(/Não há ajuste desta sessão para desfazer\./, 'd');
  assert.deepEqual(await c.escritas(), ['3:::LOADSNAPSHOT^Culto^Louvor']);
});

test('o player e o soundcheck são comandados pela tela, com o aviso do soundcheck antes do envio', async (t) => {
  const c = await preparar(t, { sobrescritas: {
    'var.currentState': 0, 'var.mtk.soundcheck': 0, 'settings.shuffle': 0, 'settings.playMode': 0,
  }, listas: { playlists: {} } });
  const app = await abrir(c.porta);
  await operacao(app, 'player estado', /TOCAR, PAUSAR OU PARAR/);
  await escolherMesa(app);
  await app.ver(/Estado \*\s+< escolha >\s+atual: parado/);
  await app.ir(/> Estado \*\s+< tocando >/, DIREITA);
  await app.ir(/> \[Enviar\]/, SETA_BAIXO);
  await app.ir(/OK: Aplicado na mesa simulada\. Não há desfazer\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::MEDIA_PLAY']);
  // O primeiro Esc volta à lista com a busca anterior e o segundo a limpa.
  await app.ir(/Buscar: player estado_/, ESC);
  await app.ir(/Buscar: gravacao soundcheck_/, ESC, '/', 'gravacao soundcheck');
  await app.ir(/LIGAR OU DESLIGAR O SOUNDCHECK[\s\S]*Atenção: o soundcheck troca a fonte dos canais/, ENTER);
});

test('o DigiTech é ligado pela tela no canal 1', async (t) => {
  const c = await preparar(t);
  const app = await abrir(c.porta);
  await operacao(app, 'canal digitech', /DIGITECH \(ENTRADAS 1 E 2\)/);
  await escolherCanal1(app);
  await app.ver(/ligado[^\n]*atual: não/);
  await app.ir(/> ligado\s+< sim >/, DIREITA);
  await app.ir(/> \[Enviar\]/, ...Array(6).fill(SETA_BAIXO));
  await app.ir(/OK: Aplicado na mesa simulada\./, ENTER);
  assert.deepEqual(await c.escritas(), ['3:::SETD^i.0.digitech.enabled^1']);
});
