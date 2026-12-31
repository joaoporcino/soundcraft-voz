import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { createElement as h } from "react";
import { cleanup, render } from "ink-testing-library";
import { Aplicativo } from "../../src/interfaces/tui/aplicativo.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarCatalogoVozResidente } from "../../src/aplicacao/operacoes/catalogo-voz-residente.js";
import { criarArmazemGravacoes } from "../../src/integracoes/gravacoes-voz-locais.js";
import { acionar } from "../fixtures/menu-tui.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const SETA_CIMA = "\x1b[A";
const SETA_BAIXO = "\x1b[B";
const SETA_DIREITA = "\x1b[C";
const ENTER = "\r";
const ESC = "\x1b";
const DIA = 24 * 3_600_000;

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });
const vezes = (tecla, total) => Array.from({ length: total }, () => tecla);

async function ate(condicao, descrever) {
  for (let i = 0; i < 300; i += 1) {
    if (condicao()) return;
    await pausa(10);
  }
  assert.fail(typeof descrever === "function" ? descrever() : descrever);
}

/**
 * Composição real sobre banco e pasta de gravações temporários. `escutar` troca só a operação `voz_escutar`,
 * para não abrir microfone; `chamadas` registra o que as telas despacharam.
 */
function preparar(t, { escutar } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-tui-dados-voz-"));
  const banco = path.join(dir, "banco.json");
  const pasta = path.join(dir, "gravacoes");
  const cadastros = criarBancoJsonTeste(banco);
  cadastros.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana Souza" });
  cadastros.pessoas.cadastrarPessoa({ id: "bruno", nome: "Bruno Lima" });
  const composta = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_GRAVACOES: pasta } });
  const registros = escutar
    ? [...composta.registros, ...criarCatalogoVozResidente({ escutar }).filter(({ id }) => id === "voz_escutar")]
    : composta.registros;
  const fronteira = criarFronteiraTui({
    fachada: criarFachadaOperacoes(registros), ator: composta.ator,
    contexto: { ...composta.contexto, mostrarFrase: true },
  });
  const chamadas = [];
  const porta = {
    ...fronteira,
    async despachar(operacao, parametros, opcoes) {
      const resposta = await fronteira.despachar(operacao, parametros, opcoes);
      chamadas.push({ operacao, parametros, resposta });
      return resposta;
    },
  };
  t.after(async () => {
    cleanup();
    await porta.pararVoz();
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ }
  });
  const armazem = criarArmazemGravacoes({ pasta });
  const documento = () => JSON.parse(readFileSync(banco, "utf8")).cadastros;
  return { dir, pasta, porta, chamadas, armazem, documento, cadastros: composta.cadastros };
}

/** Grava uma gravação completa, com áudio, e devolve a pasta dela. */
async function gravar(f, id, { pessoa = "ana", idade = 3_600_000, modo = "pedidos", transcricao = "aumenta o meu retorno" } = {}) {
  const dados = {
    versao: "soundcraft.gravacao_voz.v1", gravacao_id: id, modo, situacao: "completa",
    iniciado_em: new Date(Date.now() - idade).toISOString(), pessoa_id: pessoa, via: 1, taxa: 16000, duracao_ms: 100,
    pedidos: [{ pedido_id: `pedido-${id}`, desfecho: { estado: "recusado", motivo: "alvo_indefinido" }, frase: { transcricao } }],
  };
  const caminho = await f.armazem.criar(dados);
  const audio = await f.armazem.abrirAudio(id, { taxa: 16000 });
  await audio.escrever(Buffer.alloc(3200, 1));
  await audio.encerrar();
  return caminho;
}

/** Nome e conteúdo de tudo o que há numa pasta. */
function retrato(pasta) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta, { recursive: true, withFileTypes: true }).filter((item) => item.isFile())
    .map((item) => path.join(item.parentPath, item.name)).sort()
    .map((arquivo) => [path.relative(pasta, arquivo), readFileSync(arquivo).toString("base64")]);
}

async function abrir(porta) {
  const app = render(h(Aplicativo, { porta }));
  // Largo o bastante para o caminho da pasta não quebrar linha.
  Object.defineProperty(app.stdout, "columns", { value: 260, configurable: true });
  Object.defineProperty(app.stdout, "rows", { value: 60, configurable: true });
  app.stdout.emit("resize");
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? "");
  const ver = (padrao) => ate(() => padrao.test(tela()), () => `esperado ${padrao} em:\n${tela()}`);
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await pausa(tecla === ESC ? 60 : 15);
    }
    await ver(padrao);
    await pausa(30);
  }
  /** Aciona um item do menu pelo rótulo e espera a tela. */
  async function item(padrao, rotulo, vezes) {
    await acionar({ stdin: app.stdin, tela }, rotulo, vezes);
    await ver(padrao);
    await pausa(30);
  }
  await ver(/SOUNDCRAFT/);
  await pausa(30);
  return { tela, ver, ir, item };
}

/** Início → Áudio e voz → Dados da voz (último item da lista). */
async function abrirDados(f) {
  const c = await abrir(f.porta);
  await c.ir(/ÁUDIO E VOZ[\s\S]*Dados da voz/, "6");
  await c.ir(/> Dados da voz/, SETA_CIMA);
  await c.ir(/DADOS DA VOZ[\s\S]*Frase: desligado/, ENTER);
  return c;
}

test("REGISTRO-ESCOLHAS: alternar Frase salva no banco, sobe a revisão e a tela continua aberta", async (t) => {
  const f = preparar(t);
  const c = await abrirDados(f);
  assert.equal(f.documento().registroVoz?.escolhas, undefined);

  await c.ir(/> Frase: desligado/, SETA_BAIXO);
  await c.ir(/DADOS DA VOZ[\s\S]*> Frase: ligado[\s\S]*Frase: ligado\./, ENTER);
  assert.deepEqual(f.documento().registroVoz.escolhas,
    { resultado: true, frase: true, contexto: false, acompanhar: true, revisao: 1 });

  // A segunda alteração só passa se a tela releu a revisão nova.
  await c.ir(/DADOS DA VOZ[\s\S]*> Frase: desligado[\s\S]*Frase: desligado\./, ENTER);
  assert.deepEqual(f.documento().registroVoz.escolhas,
    { resultado: true, frase: false, contexto: false, acompanhar: true, revisao: 2 });
  assert.deepEqual(f.chamadas.filter(({ operacao }) => operacao === "registro_voz_definir").map(({ parametros }) => parametros),
    [{ revisao: 0, frase: true }, { revisao: 1, frase: false }]);
});

test("GRAVACAO-CONSENTIMENTO: registra pela tela; revogar apaga as gravações da pessoa e só as dela", async (t) => {
  const f = preparar(t);
  const daAna = [await gravar(f, "gravacao-ana-1"), await gravar(f, "gravacao-ana-2", { idade: 2 * DIA })];
  const doBruno = await gravar(f, "gravacao-bruno-1", { pessoa: "bruno" });
  const antesBruno = retrato(doBruno);
  const c = await abrirDados(f);

  await c.ir(/> Consentimentos/, ...vezes(SETA_BAIXO, 4));
  await c.ir(/CONSENTIMENTOS[\s\S]*Ana Souza\s+não consentiu/, ENTER);
  await c.ir(/Pessoa\s+Ana Souza[\s\S]*Situação\s+não consentiu[\s\S]*Concordou com frase e contexto/, ENTER);
  assert.doesNotMatch(c.tela(), /Revogar/);
  await c.ir(/Consentimento registrado\./, SETA_BAIXO, ENTER);
  await c.ver(/Ana Souza\s+frase e contexto, áudio dos pedidos/);
  const [consentimento, ...outros] = f.documento().registroVoz.consentimentos;
  assert.deepEqual(outros, []);
  assert.deepEqual({ pessoa: consentimento.pessoa, modos: consentimento.modos, registradoPor: consentimento.registradoPor },
    { pessoa: "ana", modos: ["texto", "pedidos"], registradoPor: "terminal_local" });
  assert.equal(consentimento.revogadoEm, undefined);
  assert.ok(daAna.every((caminho) => existsSync(caminho)));

  await c.ir(/Revogar apaga as gravações desta pessoa\.[\s\S]*Revogar e apagar as gravações/, ENTER);
  await c.ir(/> Revogar e apagar as gravações/, SETA_CIMA);
  await c.ir(/Consentimento revogado\. Gravações apagadas: 2\./, ENTER);
  await c.ver(/Ana Souza\s+revogado/);
  const [revogado] = f.documento().registroVoz.consentimentos;
  assert.deepEqual(revogado.modos, []);
  assert.ok(revogado.revogadoEm);
  assert.ok(daAna.every((caminho) => !existsSync(caminho)));
  assert.deepEqual(retrato(doBruno), antesBruno);
});

test("GRAVACAO-REVISAO: a tela mostra a frase e a pasta, salva a marcação e recusa ouviu_errado sem complemento", async (t) => {
  const f = preparar(t);
  const caminho = await gravar(f, "gravacao-ana-1");
  const revisao = path.join(caminho, "revisao.json");
  const c = await abrirDados(f);

  await c.ir(/> Gravações/, ...vezes(SETA_CIMA, 2));
  await c.ir(/GRAVAÇÕES[\s\S]*Ana Souza\s+pedido\s+completa\s+sem revisão/, ENTER);
  await c.ir(/Contém\s+frase, audio[\s\S]*“aumenta o meu retorno”[\s\S]*Revisar pedido 1/, ENTER);
  assert.ok(c.tela().includes(caminho), `pasta ${caminho} ausente em:\n${c.tela()}`);
  assert.match(c.tela(), /1\. recusado \(alvo indefinido\) · sem revisão/);

  await c.ir(/REVISAR[\s\S]*O que aconteceu/, ENTER);
  await c.ir(/< ouviu_errado >/, SETA_DIREITA, SETA_DIREITA);
  await c.ir(/> \[Salvar\]/, ENTER, ENTER);
  await c.ir(/REVISAR[\s\S]*Diga o que foi dito\./, ENTER);
  assert.ok(!existsSync(revisao));

  // O foco vai para o complemento apontado.
  await c.ir(/diminui o meu retorno_/, ..."diminui o meu retorno");
  await c.ir(/> \[Salvar\]/, ENTER);
  await c.ir(/Revisão salva\./, ENTER);
  await c.ver(/· ouviu errado[\s\S]*Certo seria: diminui o meu retorno/);
  const salva = JSON.parse(readFileSync(revisao, "utf8"));
  assert.equal(salva.gravacao_id, "gravacao-ana-1");
  assert.deepEqual(salva.marcacoes.map(({ revisado_em: _em, ...resto }) => resto),
    [{ marcacao: "ouviu_errado", pedido_id: "pedido-gravacao-ana-1", complemento: "diminui o meu retorno" }]);
});

test("REGISTRO-LIMPEZA: prévia e Esc não apagam, mudança volta à prévia e só a confirmação apaga", async (t) => {
  const f = preparar(t);
  const antiga = await gravar(f, "gravacao-antiga-1", { idade: 10 * DIA });
  const recente = await gravar(f, "gravacao-recente-1");
  const intacta = retrato(f.pasta);
  const c = await abrirDados(f);

  await c.ir(/> Limpar dados antigos/, SETA_CIMA);
  await c.ir(/LIMPAR DADOS DA VOZ[\s\S]*Período: feitos há mais de 7 dias/, ENTER);
  await c.ir(/> O que: tudo/, ...vezes(SETA_DIREITA, 4));
  const pedirPrevia = async (total) => {
    await c.ir(/> Ver o que sairia/, ...vezes(SETA_BAIXO, 3));
    await c.ir(new RegExp(`Gravações\\s+${total}[\\s\\S]*Não há como desfazer\\.[\\s\\S]*> Cancelar`), ENTER);
  };

  await pedirPrevia(1);
  assert.deepEqual(retrato(f.pasta), intacta);
  await c.ir(/Período: feitos há mais de 7 dias[\s\S]*Ver o que sairia/, ESC);
  assert.doesNotMatch(c.tela(), /Apagar/);
  assert.deepEqual(retrato(f.pasta), intacta);

  await pedirPrevia(1);
  const nova = await gravar(f, "gravacao-antiga-2", { idade: 9 * DIA });
  const comNova = retrato(f.pasta);
  await c.ir(/> Apagar/, SETA_CIMA);
  await c.ir(/Gravações\s+2[\s\S]*O que seria apagado mudou\. Nada foi apagado/, ENTER);
  assert.deepEqual(retrato(f.pasta), comNova);

  await c.ir(/> Apagar/, SETA_CIMA);
  await c.ir(/DADOS DA VOZ/, ENTER);
  await c.ver(/Apagado: 0 registros e 2 gravações\./);
  assert.ok(!existsSync(antiga) && !existsSync(nova));
  assert.ok(existsSync(recente));
  assert.deepEqual(retrato(f.pasta), intacta.filter(([nome]) => nome.includes("gravacao-recente-1")));

  const limpezas = f.chamadas.filter(({ operacao }) => operacao === "registro_voz_limpar");
  assert.deepEqual(limpezas.map(({ resposta }) => resposta.estado), ["previa", "previa", "previa_vencida", "limpo"]);
  // A confirmação repete os filtros da prévia, com o código devolvido por ela.
  const { confirmar, ...filtros } = limpezas.at(-1).parametros;
  assert.equal(confirmar, limpezas.at(-2).resposta.codigo);
  assert.deepEqual(filtros, limpezas[1].parametros);
});

/** Escuta falsa: publica a abertura e fica até ser abortada. */
function escutaFalsa({ aoAbrir = [] } = {}) {
  const inicios = [];
  const falsa = {
    inicios,
    escutar: async (parametros, contexto) => {
      const inicio = { parametros, publicar: contexto.publicar, abortada: false };
      inicios.push(inicio);
      for (const evento of [{ tipo: "escutando" }, ...aoAbrir]) contexto.publicar(evento);
      await new Promise((resolve) => contexto.sinalAbortar.addEventListener("abort", () => {
        inicio.abortada = true;
        resolve();
      }, { once: true }));
      return { estado: "cancelado" };
    },
  };
  return falsa;
}

test("TUI-VOZ-INICIO: o item abre o painel sem captar, o painel inicia uma vez e para, e a situação mostra escutando e gravando", async (t) => {
  const falsa = escutaFalsa({ aoAbrir: [{ tipo: "gravacao", modo: "pedidos", vias: [1] }] });
  const f = preparar(t, falsa);
  const c = await abrir(f.porta);
  await c.ir(/Áudio e voz\s+parada[\s\S]*9\. Iniciar escuta/, "v");
  await c.ir(/PAINEL DE ESCUTA[\s\S]*Estado: parado/, "9");
  assert.equal(falsa.inicios.length, 0);

  await c.item(/PAINEL DE ESCUTA[\s\S]*GRAVANDO só os pedidos[\s\S]*Estado: escutando/, "Iniciar escuta");
  assert.deepEqual(falsa.inicios.map(({ parametros }) => parametros), [{ cadastro: false, encerramento: "automatico" }]);
  await c.ir(/SITUAÇÃO[\s\S]*Áudio e voz\s+escutando · gravando[\s\S]*9\. Acompanhar ou parar a escuta/, ESC);

  await c.ir(/PAINEL DE ESCUTA[\s\S]*Estado: escutando/, "9");
  assert.equal(falsa.inicios.length, 1);
  assert.equal(falsa.inicios[0].abortada, false);
  await c.item(/Estado: parado/, "Parar escuta");
  await c.ir(/Áudio e voz\s+parada\s*(\n|│)/, ESC);
  assert.equal(falsa.inicios[0].abortada, true);
  assert.doesNotMatch(c.tela(), /gravando/);
});

test("TUI-VOZ-ACOMPANHAR: Mostrar etapas salva e as etapas novas deixam de aparecer, sem esconder pedido e desfecho", async (t) => {
  const falsa = escutaFalsa();
  const f = preparar(t, falsa);
  const c = await abrir(f.porta);
  await c.ir(/PAINEL DE ESCUTA/, "9");
  await c.item(/Estado: escutando[\s\S]*Mostrar etapas +sim/, "Iniciar escuta");
  await ate(() => f.chamadas.some(({ operacao }) => operacao === "registro_voz_consultar"), "escolhas não consultadas");
  await pausa(30);
  const { publicar } = falsa.inicios[0];

  publicar({ tipo: "etapa", etapa: "transcricao", duracao_ms: 1200 });
  await c.ver(/Transcrição: 1,2 s/);

  await c.item(/Mostrar etapas +não/, "Mostrar etapas");
  assert.equal(f.documento().registroVoz.escolhas.acompanhar, false);
  assert.equal(f.documento().registroVoz.escolhas.revisao, 1);

  publicar({ tipo: "etapa", etapa: "interprete", duracao_ms: 3400 });
  publicar({ tipo: "pedido_entendido", pessoa: "Ana", pedido: "liga o canal" });
  publicar({ tipo: "pedido", pessoa: "Ana", estado: "concluido" });
  await c.ver(/Pedido de Ana: liga o canal[\s\S]*Resultado do pedido de Ana: concluído\./);
  assert.doesNotMatch(c.tela(), /Jev: 3,4 s/);
});

test("TUI-VOZ-GRAVAR: o áudio escolhido vale para uma escuta só, e Parar gravação encerra só o áudio", async (t) => {
  const falsa = escutaFalsa();
  const f = preparar(t, falsa);
  const parada = path.join(f.pasta, "parada.json");
  const c = await abrir(f.porta);
  await c.ir(/ÁUDIO E VOZ[\s\S]*Painel de escuta/, "6");
  await c.ir(/> Painel de escuta/, SETA_CIMA, SETA_CIMA);
  await c.ir(/PAINEL DE ESCUTA[\s\S]*Gravar áudio +não/, ENTER);

  await c.item(/Gravar áudio +só os pedidos[\s\S]*Só de quem concordou/, "Gravar áudio");
  await c.item(/Gravar áudio +sessão, 20 min[\s\S]*Capta também quem estiver perto/, "Gravar áudio");
  await c.item(/Gravar áudio +não/, "Gravar áudio");
  await c.item(/Gravar áudio +sessão, 20 min/, "Gravar áudio", 2);
  assert.equal(falsa.inicios.length, 0);

  await c.item(/Estado: escutando/, "Iniciar escuta");
  assert.deepEqual(falsa.inicios[0].parametros,
    { cadastro: false, encerramento: "automatico", gravar: "sessao", "gravar-minutos": 20 });
  const { publicar } = falsa.inicios[0];
  publicar({ tipo: "gravacao", modo: "sessao", vias: [1, 2], termina_em: new Date(Date.now() + 20 * 60_000).toISOString() });
  await c.ver(/GRAVANDO sessão inteira[^\n]*via 1, 2 · 20 min restantes/);

  assert.ok(!existsSync(parada));
  await c.item(/Estado: escutando/, "Parar gravação");
  await ate(() => existsSync(parada), "parada da gravação não pedida");
  assert.deepEqual(f.chamadas.filter(({ operacao }) => operacao === "gravacao_voz_parar")
    .map(({ parametros, resposta }) => [parametros, resposta.estado]), [[{}, "parada_pedida"]]);
  assert.equal(falsa.inicios[0].abortada, false);
  publicar({ tipo: "gravacao_encerrada", motivo: "parada_pedida" });
  await c.ver(/Gravação encerrada: parada pedida\. A escuta segue\./);
  assert.doesNotMatch(c.tela(), /GRAVANDO/);

  await c.item(/Estado: parado[\s\S]*Gravar áudio +não/, "Parar escuta");
  await c.item(/Estado: escutando/, "Iniciar escuta");
  assert.deepEqual(falsa.inicios[1].parametros, { cadastro: false, encerramento: "automatico" });
});
