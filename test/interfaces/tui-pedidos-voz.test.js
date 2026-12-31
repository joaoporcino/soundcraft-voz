import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { createElement as h } from "react";
import { cleanup, render } from "ink-testing-library";
import { Aplicativo } from "../../src/interfaces/tui/aplicativo.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { horaLocal, LIMITE_PEDIDOS } from "../../src/interfaces/tui/pedidos-voz.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarRegistroOperacional } from "../../src/dominio/analise/registro-operacional.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const SETA_BAIXO = "\x1b[B";
const ENTER = "\r";
const ESC = "\x1b";
const HORA = 3_600_000;

const agora = Date.now();
const ha = (horas) => new Date(agora - horas * HORA).toISOString();

const CADASTRO = () => criarRegistroOperacional({
  tipo: "cadastro_voz", pedido_id: "p-cadastro", iniciado_em: ha(3), evento_id: "culto", pessoa_id: "ana",
  resultado: "recusado", motivo: "nome_duplicado", ciclos: [],
  acoes: [
    { posicao: 1, operacao: "evento_adicionar_participante", resultado: "concluido", referencias: { id: "culto", pessoa: "bruno" } },
    { posicao: 2, operacao: "pessoa_cadastrar", resultado: "recusado", motivo: "nome_duplicado", referencias: { id: "sumida" } },
  ],
});
const AJUSTE = () => criarRegistroOperacional({
  pedido_id: "p-ajuste", iniciado_em: ha(2), origem: "cli", evento_id: "culto", pessoa_id: "bruno",
  intencao: "aumentar", resultado: "observado", anterior: 40, posterior: 45, unidade: "pontos",
  alvo: { canal: 3, aux: 1 }, ciclos: [],
});
const TROCA = () => criarRegistroOperacional({
  tipo: "troca_evento", pedido_id: "p-troca", iniciado_em: ha(1), resultado: "evento_trocado", causa: "selecao",
  origem_anterior: "padrao", origem_nova: "manual", evento_novo: "culto", efetivo_em: ha(1), percebido_em: ha(1),
});

const linhas = (registros) => registros.map((registro) => `${JSON.stringify(registro)}\n`).join("");

/** Banco JSON e histórico temporários; `historico: null` deixa o ambiente sem `SOUNDCRAFT_REGISTRO`. */
function preparar(t, { historico = linhas([CADASTRO(), AJUSTE(), TROCA()]), selecionar = true } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-tui-pedidos-"));
  t.after(() => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ } });
  const banco = path.join(dir, "banco.json");
  const cadastros = criarBancoJsonTeste(banco);
  cadastros.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana Souza" });
  cadastros.pessoas.cadastrarPessoa({ id: "bruno", nome: "Bruno Lima" });
  const arquivo = path.join(dir, "historico.jsonl");
  if (historico) writeFileSync(arquivo, historico);
  const composta = criarComposicaoTerminal({
    ambiente: { SOUNDCRAFT_BANCO: banco, ...(historico === null ? {} : { SOUNDCRAFT_REGISTRO: arquivo }) },
  });
  const fachada = criarFachadaOperacoes(composta.registros);
  const porta = criarFronteiraTui({ fachada, ator: composta.ator, contexto: composta.contexto });
  const despachar = async (operacao, parametros) => porta.despachar(operacao, parametros);
  const semear = async () => {
    const criado = await despachar("evento_criar", { id: "culto", nome: "Culto de domingo" });
    assert.equal(criado.estado, "evento_criado", JSON.stringify(criado));
    if (!selecionar) return;
    // Seleciona pelo banco, para o despacho não acrescentar a troca ao histórico da fixture.
    composta.cadastros.calendario.selecionar("culto");
    const pendentes = composta.cadastros.calendario.trocasPendentes();
    if (pendentes.length) composta.cadastros.calendario.confirmarTrocas(pendentes.map(({ id }) => id));
  };
  return { dir, banco, arquivo, porta, semear, composta };
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function abrir(t, porta, { colunas = 120, linhas: altura = 50 } = {}) {
  const app = render(h(Aplicativo, { porta }));
  t.after(() => cleanup());
  Object.defineProperty(app.stdout, "columns", { value: colunas, configurable: true });
  Object.defineProperty(app.stdout, "rows", { value: altura, configurable: true });
  app.stdout.emit("resize");
  const tela = () => stripVTControlCharacters(app.lastFrame() ?? "");
  async function ver(padrao) {
    for (let i = 0; i < 300; i += 1) {
      if (padrao.test(tela())) return;
      await pausa(10);
    }
    assert.fail(`esperado ${padrao} em:\n${tela()}`);
  }
  async function ir(padrao, ...teclas) {
    for (const tecla of teclas) {
      app.stdin.write(tecla);
      await pausa(tecla === ESC ? 60 : 15);
    }
    await ver(padrao);
    await pausa(30);
  }
  await ver(/SOUNDCRAFT/);
  await pausa(30);
  return { tela, ver, ir };
}

/** Início → Áudio e voz → tecla p. */
async function abrirPedidos(t, contexto, padrao, opcoes) {
  const c = await abrir(t, contexto.porta, opcoes);
  await c.ir(/ÁUDIO E VOZ[\s\S]*Pedidos de voz já feitos/, "6");
  await c.ir(padrao, "p");
  return c;
}

const estado = ({ dir }) => readdirSync(dir).sort().map((nome) => [nome, readFileSync(path.join(dir, nome), "utf8")]);

test("lista os três tipos do mais recente ao mais antigo e detalha cada um sem gravar nada", async (t) => {
  const f = preparar(t);
  await f.semear();
  const antes = estado(f);
  const c = await abrirPedidos(t, f, /Cadastro por voz[\s\S]*Evento: Culto de domingo/);
  const lista = c.tela();
  assert.match(lista, /Troca de evento\s+evento trocado[\s\S]*Ajuste de som\s+aplicado[\s\S]*Cadastro por voz\s+recusado/);
  assert.match(lista, new RegExp(`${horaLocal(ha(1))}\\s+sistema`));
  assert.match(lista, /Bruno Lima\s+Ajuste de som/);
  assert.match(lista, /Ana Souza\s+Cadastro por voz/);

  await c.ir(/> .*Cadastro por voz/, SETA_BAIXO, SETA_BAIXO);
  await c.ir(/PEDIDO[\s\S]*Pessoa\s+Ana Souza/, ENTER);
  await c.ir(/Alvo: evento: Culto de domingo; pessoa: Bruno Lima/);
  const detalhe = c.tela();
  assert.match(detalhe, /Motivo\s+já existe um cadastro com este nome/);
  assert.match(detalhe, /1\. [^\n]*participante[\s\S]*Resultado: concluído[\s\S]*2\. [^\n]*pessoa[\s\S]*Resultado: recusado/i);
  assert.match(detalhe, /pessoa: sumida \(não está mais no cadastro\)/);
  assert.match(detalhe, /parou na ação 2\. Ações seguintes, se havia, não foram tentadas/);

  await c.ir(/> .*Cadastro por voz/, ESC);
  await c.ir(/> .*Ajuste de som/, "\x1b[A");
  await c.ir(/Alvo\s+canal 3 no retorno AUX 1[\s\S]*Nível antes\s+40 pontos[\s\S]*Nível depois\s+45 pontos/, ENTER);
  assert.match(c.tela(), /Pedido\s+aumentar o nível/);
  await c.ir(/> .*Ajuste de som/, ESC);
  await c.ir(/> .*Troca de evento/, "\x1b[A");
  await c.ir(/Causa\s+seleção de outro evento[\s\S]*De\s+evento padrão[\s\S]*Para\s+Culto de domingo \(manual\)/, ENTER);
  assert.deepEqual(estado(f), antes);
});

test("a busca filtra por pessoa e tipo", async (t) => {
  const f = preparar(t);
  await f.semear();
  const c = await abrirPedidos(t, f, /Cadastro por voz[\s\S]*Ana Souza|Ana Souza[\s\S]*Cadastro por voz/);
  await c.ir(/Buscar: bruno_[\s\S]*itens 1-1 de 1/, "/", ..."bruno");
  assert.doesNotMatch(c.tela(), /Cadastro por voz/);
});

test("COMANDO-VOZ-RESUMO: sem SOUNDCRAFT_REGISTRO a tela lê o arquivo ao lado do banco, sem criá-lo", async (t) => {
  const f = preparar(t, { historico: null });
  await f.semear();
  const c = await abrirPedidos(t, f, /Nenhum pedido guardado neste evento\./);
  assert.doesNotMatch(c.tela(), /ERRO/);
  assert.ok(!existsSync(f.arquivo) && !existsSync(f.banco + ".registro.jsonl"));
});

test("histórico vazio não cria o arquivo", async (t) => {
  const f = preparar(t, { historico: "" });
  await f.semear();
  await abrirPedidos(t, f, /Nenhum pedido guardado neste evento\./);
  assert.ok(!existsSync(f.arquivo));
});

test("sem evento atual, a lista mostra o evento padrão sem repetir a linha do teste de voz", async (t) => {
  const cadastro = criarRegistroOperacional({
    tipo: "cadastro_voz", pedido_id: "p-padrao", iniciado_em: ha(2), evento_id: "evento-padrao", pessoa_id: "ana",
    canal_origem: 7, resultado: "duvida", motivo: "incompleto", ciclos: [], acoes: [],
  });
  const linhaDoTeste = criarRegistroOperacional({
    pedido_id: "p-padrao", iniciado_em: ha(2), origem: "simulacao", evento_id: "evento-padrao", pessoa_id: "ana",
    resultado: "duvida", ciclos: [],
  });
  const f = preparar(t, { historico: linhas([cadastro, linhaDoTeste, AJUSTE()]), selecionar: false });
  await f.semear();
  const c = await abrirPedidos(t, f, /Evento: evento padrão \(sem evento\)/);
  assert.match(c.tela(), /Cadastro por voz\s+ficou em dúvida[\s\S]*itens 1-1 de 1/);
  await c.ir(/Canal do microfone\s+7[\s\S]*Nenhuma ação foi tentada/, ENTER);
  await c.ir(/PEDIDOS DE VOZ/, ESC);
  await c.ir(/EVENTO DO HISTÓRICO[\s\S]*Culto de domingo[\s\S]*Sem evento \(evento padrão\)/, "e");
  await c.ir(/> Culto de domingo/);
  await c.ir(/Ajuste de som[\s\S]*Evento: Culto de domingo/, ENTER);
});

test("linha inválida, de versão desconhecida ou incompleta é contada, sem derrubar a tela nem mudar o arquivo", async (t) => {
  const conteudo = `${linhas([CADASTRO()])}isto não é JSON\n{"versao":"soundcraft.registro_operacional.v9"}\n${linhas([AJUSTE()])}{"versao":`;
  const f = preparar(t, { historico: conteudo });
  await f.semear();
  const c = await abrirPedidos(t, f, /linhas do histórico que não puderam ser lidas: 3\./);
  assert.match(c.tela(), /Ajuste de som[\s\S]*Cadastro por voz/);
  assert.equal(readFileSync(f.arquivo, "utf8"), conteudo);
});

test("histórico grande mostra os mais recentes e diz quantos ficaram de fora; linha vencida não aparece", async (t) => {
  const muitos = Array.from({ length: LIMITE_PEDIDOS + 5 }, (_, i) => ({ ...AJUSTE(), pedido_id: `p-${i}` }));
  const vencido = { ...CADASTRO(), pedido_id: "p-velho", iniciado_em: ha(31 * 24) };
  const conteudo = linhas([vencido, ...muitos]);
  const f = preparar(t, { historico: conteudo });
  await f.semear();
  const c = await abrirPedidos(t, f, /Há mais 5 pedidos antigos; aparecem os 200 mais recentes\./);
  assert.match(c.tela(), new RegExp(`de ${LIMITE_PEDIDOS}`));
  assert.doesNotMatch(c.tela(), /Cadastro por voz/);
  assert.equal(readFileSync(f.arquivo, "utf8"), conteudo);
});

test("a consulta sem a opção de somente leitura continua recusando arquivo com linha ilegível", async (t) => {
  const f = preparar(t, { historico: "isto não é JSON\n" });
  await f.semear();
  assert.deepEqual(await f.composta.contexto.registro.consultar({ evento: "culto" }), { estado: "falha_registro" });
});

test("DUVIDA-MOTIVO: o motivo da dúvida aparece no detalhe e a linha sem motivo continua válida", async (t) => {
  const comMotivo = criarRegistroOperacional({
    pedido_id: "p-duvida", iniciado_em: ha(1), origem: "cli", evento_id: "culto", pessoa_id: "ana",
    resultado: "duvida", motivo: "alvo_indefinido", ciclos: [],
  });
  const semMotivo = criarRegistroOperacional({
    pedido_id: "p-antiga", iniciado_em: ha(2), origem: "cli", evento_id: "culto", pessoa_id: "bruno",
    resultado: "duvida", ciclos: [],
  });
  const f = preparar(t, { historico: linhas([semMotivo, comMotivo]) });
  await f.semear();
  const c = await abrirPedidos(t, f, /Ana Souza[\s\S]*Bruno Lima/);
  await c.ir(/Motivo\s+não identifiquei o canal ou a saída/, ENTER);
  assert.doesNotMatch(c.tela(), /linhas do histórico que não puderam ser lidas/);
});

test("COMANDO-VOZ-RESUMO: a tecla s mostra o resumo em palavras, sem gravar nada", async (t) => {
  const comando = (extras) => criarRegistroOperacional({
    tipo: "comando_voz", pedido_id: "c1", iniciado_em: ha(2), evento_id: "culto", pessoa_id: "ana", tipo_pedido: "som",
    etapa_final: "execucao", resultado: "observado", tempos_ms: { total: 1500 }, chamadas: [], sinal: {},
    acoes: [{ posicao: 1, operacao: "definir_mute", origem: "interprete", resultado: "concluida" }], ...extras,
  });
  const f = preparar(t, { historico: linhas([AJUSTE(), comando(), comando({ pedido_id: "c2", iniciado_em: ha(1),
    resultado: "duvida", motivo: "pedido_ambiguo", etapa_final: "conferencia", acoes: [] })]) });
  await f.semear();
  const antes = estado(f);
  const c = await abrirPedidos(t, f, /Ajuste de som[\s\S]*Evento: Culto de domingo/);
  assert.match(c.tela(), /itens 1-1 de 1/);
  await c.ir(/RESUMO DOS COMANDOS[\s\S]*Pedidos\s+2/, "s");
  assert.match(c.tela(), /Atendidos\s+1[\s\S]*Não entendidos\s+1/);
  assert.match(c.tela(), /1 × o que foi entendido não bateu com o que foi dito[\s\S]*1 × conferência com a frase/);
  assert.match(c.tela(), /1 de 1 concluídos[\s\S]*até 1,5 s/);
  await c.ir(/PEDIDOS DE VOZ/, ESC);
  assert.deepEqual(estado(f), antes);
});
