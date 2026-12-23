import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { createElement as h } from "react";
import { render, cleanup } from "ink-testing-library";
import { Aplicativo } from "../../src/interfaces/tui/aplicativo.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarComposicaoTerminal } from "../../src/aplicacao/composicao-terminal.js";
import { criarComposicaoInstalacao } from "../../src/aplicacao/composicao-instalacao.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { instanteLocal } from "../../src/dominio/eventos/ocorrencia.js";

const SETA_BAIXO = "\x1b[B";
const ENTER = "\r";
const ESC = "\x1b";
const CONSULTA = "instalacao_topologia_consultar";

/** Levantamento sintético: nenhum dado real da instalação. */
const DOCUMENTO = {
  formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
  mesa: {
    id: "mesa-ficticia", tipo: "mesa_digital", marca: "Acme", modelo: "Console X",
    portas: [{ id: "in-1", tipo: "entrada" }, { id: "out-1", nome: "Aux 1 físico", tipo: "saida" }],
    saidasLogicas: [{ id: "aux-1", tipo: "auxiliar" }],
  },
  equipamentos: [
    { id: "mic", nome: "Microfone azul", tipo: "microfone", portas: [{ id: "xlr", tipo: "saida" }] },
    { id: "med", nome: "Medusa do palco", tipo: "medusa", portas: [{ id: "p1", nome: "Palco 1" }, { id: "m1" }],
      vias: [{ numero: 1, pontoPalco: "p1", pontoLadoMesa: "m1" }, { numero: 2, pontoPalco: "m1", pontoLadoMesa: "p1" }] },
  ],
  conexoesPortas: [
    { extremidadeA: { equipamento: "mic", porta: "xlr" }, extremidadeB: { equipamento: "med", porta: "p1" },
      sentidoSinal: "A_para_B" },
    { extremidadeA: { equipamento: "mesa-ficticia", porta: "in-1" }, extremidadeB: { equipamento: "med", porta: "m1" },
      sentidoSinal: "B_para_A" },
  ],
  fontesNoMixer: [{ equipamento: "mic", canaisMesaInformados: [3, 4] }],
  retornosDeOuvido: [
    { medusa: "med", via: 1, saidaLogicaMesa: "aux-1", portaFisicaMesa: "out-1" },
    { medusa: "med", via: 2, saidaLogicaMesa: null, portaFisicaMesa: null },
  ],
  referencias: { rede: "10.9.8.7" },
  pendencias: [{ assunto: "Patch do retorno", confirmar: "Ver a mesa em 10.9.8.7:80" }],
};
const VAZIO = {
  ...DOCUMENTO, equipamentos: [], conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [], pendencias: [],
};

function pasta(t) {
  const criada = mkdtempSync(path.join(os.tmpdir(), "tui-instalacao-"));
  t.after(() => rmSync(criada, { recursive: true, force: true }));
  return criada;
}

function gravar(t, documento, nome = "instalacao.json") {
  const arquivo = path.join(pasta(t), nome);
  writeFileSync(arquivo, typeof documento === "string" ? documento : JSON.stringify(documento));
  return arquivo;
}

/** A mesma composição e fachada do `soundcraft tui`. */
function fronteira(arquivo, operador = "admin") {
  const { registros, ator, contexto } = criarComposicaoTerminal({
    ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: operador },
  });
  return criarFronteiraTui({ fachada: criarFachadaOperacoes(registros), ator, contexto });
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function abrir(t, porta, { operador = "admin", colunas = 120, linhas = 40 } = {}) {
  const app = render(h(Aplicativo, { porta, operador }));
  t.after(() => cleanup());
  Object.defineProperty(app.stdout, "columns", { value: colunas, configurable: true });
  Object.defineProperty(app.stdout, "rows", { value: linhas, configurable: true });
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
  return { app, tela, ver, ir };
}

test("instalação: resumo e seções mostram o levantamento com nomes legíveis e sem endereço de rede", async (t) => {
  const arquivo = gravar(t, DOCUMENTO);
  const c = await abrir(t, fronteira(arquivo));
  const vistas = [];
  const ir = async (...passos) => { await c.ir(...passos); vistas.push(c.tela()); };

  await ir(/Marca\s+Acme/, "5");
  for (const padrao of [/Modelo\s+Console X/, /Portas da mesa\s+2/, /Saídas lógicas\s+1/, /Conexões entre portas \(2\)/,
    /Fontes no mixer \(1\)/, /Retornos de ouvido \(2\)/, /Pendências \(1\)/]) assert.match(c.tela(), padrao);

  await ir(/CONEXÕES ENTRE PORTAS/, ENTER);
  assert.match(c.tela(), /Microfone azul · xlr \(saida\)\s+→\s+Medusa do palco · Palco 1/);
  // B_para_A inverte as pontas; a porta sem nome mostra o identificador (e o tipo, quando há).
  assert.match(c.tela(), /Medusa do palco · m1\s+→\s+Mesa Console X · in-1 \(entrada\)/);
  await ir(/Sentido\s+da origem ao destino/, ENTER);
  assert.match(c.tela(), /Origem\s+Microfone azul · xlr/);
  await ir(/Buscar: _/, ESC, "/");
  await ir(/itens 1-1 de 1/, "m", "1");
  await ir(/itens 1-2 de 2/, ESC);
  await ir(/Marca\s+Acme/, ESC);

  await ir(/FONTES NO MIXER/, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /Microfone azul\s+canais 3, 4/);
  await ir(/Marca/, ESC);
  await ir(/RETORNOS DE OUVIDO/, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /Medusa do palco\s+via 1\s+saída aux-1 \(auxiliar\)/);
  assert.match(c.tela(), /Medusa do palco\s+via 2\s+saída não informada/);
  await ir(/Porta física da mesa\s+Aux 1 físico/, ENTER);
  await ir(/RETORNOS DE OUVIDO/, ESC);
  await ir(/Marca/, ESC);
  await ir(/PENDÊNCIAS/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /Patch do retorno\s+Ver a mesa em \[endereço de rede\]/);

  assert.ok(vistas.every((vista) => !vista.includes("10.9.8.7")));
});

test("instalação: cada seção vazia tem texto próprio", async (t) => {
  const c = await abrir(t, fronteira(gravar(t, VAZIO)));
  await c.ir(/Conexões entre portas \(0\)/, "5");
  const secoes = [/Nenhuma conexão entre portas cadastrada\./, /Nenhuma fonte no mixer cadastrada\./,
    /Nenhum retorno de ouvido cadastrado\./, /Nenhuma pendência registrada\./];
  for (const [i, padrao] of secoes.entries()) {
    await c.ir(padrao, ...Array(i).fill(SETA_BAIXO), ENTER);
    await c.ir(/Marca\s+Acme/, ESC);
  }
});

test("instalação: abrir e percorrer a tela não grava nem renova a seleção manual do evento", async (t) => {
  const arquivo = gravar(t, DOCUMENTO);
  let agora = instanteLocal("2026-12-26T10:00", "America/Sao_Paulo");
  const banco = criarComposicaoInstalacao({
    caminhoPadrao: arquivo, relogio: { agora: () => agora, fuso: () => "America/Sao_Paulo" },
  }).banco;
  banco.eventos.criarEvento({ id: "culto", nome: "Culto" });
  banco.calendario.selecionar("culto");
  agora += 3_600_000;
  const antes = readFileSync(arquivo);

  const c = await abrir(t, fronteira(arquivo));
  await c.ir(/Marca\s+Acme/, "5");
  await c.ir(/CONEXÕES ENTRE PORTAS/, ENTER);
  await c.ir(/CONEXÕES ENTRE PORTAS[\s\S]*Microfone azul/, "r");
  await c.ir(/Marca\s+Acme/, ESC);
  await c.ir(/SOUNDCRAFT — INÍCIO/, ESC);

  assert.ok(readFileSync(arquivo).equals(antes));
  assert.deepEqual(readdirSync(path.dirname(arquivo)), ["instalacao.json"]);
});

test("instalação sem operador fica indisponível e não consulta", async (t) => {
  const pedidos = [];
  const real = fronteira(gravar(t, DOCUMENTO), " ");
  const c = await abrir(t, { listar: real.listar, despachar: (id, ...resto) => { pedidos.push(id); return real.despachar(id, ...resto); } },
    { operador: null });
  assert.match(c.tela(), /Instalação \(indisponível\)/);
  await c.ir(/Instalação: exige o operador local/, "5");
  assert.ok(!pedidos.includes(CONSULTA));
});

test("arquivo ausente: o início, as listas e a instalação mostram o caminho e orientam, sem criar arquivo", async (t) => {
  const diretorio = pasta(t);
  const arquivo = path.join(diretorio, "nao-existe.json");
  const porta = fronteira(arquivo);
  const texto = `Arquivo de cadastro não encontrado: ${arquivo}. Confira SOUNDCRAFT_BANCO.`;
  for (const [id, parametros] of [["pessoa_listar", {}], ["equipamento_listar", {}], ["equipe_listar", {}],
    ["evento_listar", {}], ["evento_atual", {}], ["papel_listar", {}], [CONSULTA, {}]]) {
    assert.equal((await porta.despachar(id, parametros, { carregamentoDeTela: true })).explicacao, texto, id);
  }

  const c = await abrir(t, porta, { colunas: 400 });
  const tem = () => assert.ok(c.tela().includes(texto), c.tela());
  await c.ir(/Cadastros\s+ERRO: indisponível/);
  tem();
  await c.ir(/PESSOAS/, "1");
  await c.ir(/Não foi possível listar/, ENTER);
  tem();
  assert.doesNotMatch(c.tela(), /cadastro_ausente|Cadastrar pessoa/);
  await c.ir(/SOUNDCRAFT — INÍCIO/, ESC);
  await c.ir(/Não foi possível consultar/, "5");
  tem();
  assert.equal(existsSync(arquivo), false);
  assert.deepEqual(readdirSync(diretorio), []);
});

test("arquivo ilegível e JSON inválido têm texto próprio e a falha alheia ao arquivo não ganha texto", async (t) => {
  const invalido = gravar(t, "{ isto não é json");
  const resposta = await fronteira(invalido).despachar("pessoa_listar");
  assert.equal(resposta.explicacao,
    `O arquivo de cadastro não contém JSON válido: ${invalido}. Confira SOUNDCRAFT_BANCO e o conteúdo do arquivo.`);
  // Um diretório no lugar do arquivo não pode ser lido.
  const diretorio = pasta(t);
  assert.match((await fronteira(diretorio).despachar("pessoa_listar")).explicacao,
    /^O arquivo de cadastro não pôde ser lido: /);
  const valido = gravar(t, DOCUMENTO);
  assert.equal((await fronteira(valido).despachar("pessoa_consultar", { id: "ninguem" })).explicacao, undefined);
});

test("a CLI escreve o mesmo texto no stderr e mantém o JSON do stdout", async (t) => {
  const diretorio = pasta(t);
  const arquivo = path.join(diretorio, "nao-existe.json");
  const composta = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: "admin" } });
  async function cli(argv) {
    let stdout = "";
    let stderr = "";
    const codigo = await executarCli(argv, {
      instalacao: composta.instalacao, cadastros: composta.cadastros, operadorLocal: "admin",
      stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: (parte) => { stderr += parte; } },
    });
    return { codigo, stdout, stderr };
  }
  const texto = (caminho) => `Arquivo de cadastro não encontrado: ${caminho}. Confira SOUNDCRAFT_BANCO.\n`;
  assert.deepEqual(await cli(["instalacao", "ler", "--json"]),
    { codigo: 1, stdout: '{"estado":"cadastro_ausente"}\n', stderr: texto(arquivo) });
  assert.deepEqual(await cli(["pessoa", "listar", "--json"]),
    { codigo: 1, stdout: '{"estado":"recusado","motivo":"cadastro_ausente"}\n', stderr: texto(arquivo) });
  const outro = path.join(diretorio, "outro.json");
  assert.equal((await cli(["instalacao", "ler", "--repositorio", outro, "--json"])).stderr, texto(outro));
  assert.deepEqual(readdirSync(diretorio), []);
});

test("instalação em terminal estreito e baixo mostra a janela da lista sem quebrar", async (t) => {
  const muitas = {
    ...DOCUMENTO,
    pendencias: Array.from({ length: 30 }, (_, i) => ({ assunto: `Item ${i + 1}`, confirmar: "conferir no palco" })),
  };
  const c = await abrir(t, fronteira(gravar(t, muitas)), { colunas: 40, linhas: 12 });
  await c.ir(/INSTALAÇÃO[\s\S]*Acme/, "5");
  await c.ir(/PENDÊNCIAS/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.match(c.tela(), /> Item 1\b/);
  assert.match(c.tela(), /abaixo/);
  assert.ok(c.tela().split("\n").every((linha) => linha.length <= 40), c.tela());
  await c.ir(/Confirmar\s+conferir no palco/, ENTER);
});
