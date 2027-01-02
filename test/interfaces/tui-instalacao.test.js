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
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarComposicaoInstalacao } from "../../src/composicao/instalacao.js";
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
function fronteira(arquivo, { ambiente, segredos } = {}) {
  const { registros, ator, contexto } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo, ...ambiente }, segredos });
  return criarFronteiraTui({ fachada: criarFachadaOperacoes(registros), ator, contexto });
}

const pausa = (ms = 15) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function abrir(t, porta, { colunas = 120, linhas = 40 } = {}) {
  const app = render(h(Aplicativo, { porta }));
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
      // Em máquina carregada, uma tela recém-desenhada ainda pode não estar ouvindo o teclado. A seta que não
      // mudou nada se perdeu e é reenviada; as demais teclas vão uma única vez, para não repetir um envio.
      const antes = tela();
      const tentativas = tecla === SETA_BAIXO ? 3 : 1;
      for (let tentativa = 0; tentativa < tentativas && tela() === antes; tentativa += 1) {
        app.stdin.write(tecla);
        for (let i = 0; i < 100 && tela() === antes; i += 1) await pausa(10);
      }
      await pausa(tecla === ESC ? 60 : 30);
    }
    await ver(padrao);
    await pausa(30);
  }
  await ver(/SOUNDCRAFT/);
  await pausa(30);
  return { app, tela, ver, ir };
}

test("a ficha guarda a chave oculta no Jev e mantém a variável e o cadastro", async (t) => {
  const arquivo = gravar(t, VAZIO);
  const antes = readFileSync(arquivo);
  const ambiente = { TYPESAFE_API_KEY: "ambiente-ficticio" };
  const entradas = new Map();
  const segredos = {
    presente: (nome) => entradas.has(nome),
    gravar: (nome, valor) => entradas.set(nome, valor),
  };
  const c = await abrir(t, fronteira(arquivo, { ambiente, segredos }));
  const abrirCampo = () => c.ir(/CHAVE DO JEV/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ir(/presente · variável de ambiente[\s\S]*Guardar chave do Jev/, "7");
  await abrirCampo();
  await c.ir(/Chave: \*+_/, "descartada");
  await c.ir(/Guardar chave do Jev/, ESC);
  assert.equal(entradas.size, 0);
  await abrirCampo();
  await c.ir(/Chave: \*+_/, "\x1b[200~ \r\nchave-ficticia\n \x1b[201~");
  await c.ir(/presente · cofre do Windows[\s\S]*Substituir chave do Jev/, ENTER);
  assert.match(c.tela(), /retirar a variável TYPESAFE_API_KEY/);
  assert.deepEqual([...entradas], [["jev", "chave-ficticia"]]);
  assert.equal(ambiente.TYPESAFE_API_KEY, "ambiente-ficticio");
  assert.doesNotMatch(c.app.frames.join(""), /descartada|chave-ficticia|ambiente-ficticio/);
  assert.deepEqual(readFileSync(arquivo), antes);
});

test("a ficha copia a variável com Enter sem expor a chave nem alterar o cadastro", async (t) => {
  const arquivo = gravar(t, VAZIO);
  const antes = readFileSync(arquivo);
  const ambiente = { TYPESAFE_API_KEY: "copia-ficticia" };
  const entradas = new Map();
  const segredos = {
    presente: (nome) => entradas.has(nome),
    gravar: (nome, valor) => entradas.set(nome, valor),
  };
  const c = await abrir(t, fronteira(arquivo, { ambiente, segredos }));
  await c.ir(/Guardar chave do Jev/, "7");
  await c.ir(/Enter copia a chave/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  assert.equal(entradas.size, 0);
  await c.ir(/retirar a variável TYPESAFE_API_KEY/, ENTER);
  assert.deepEqual([...entradas], [["jev", "copia-ficticia"]]);
  assert.equal(ambiente.TYPESAFE_API_KEY, "copia-ficticia");
  assert.doesNotMatch(c.app.frames.join(""), /copia-ficticia/);
  assert.deepEqual(readFileSync(arquivo), antes);
});

test("a ficha mostra ausência e limpa a chave após falha do cofre", async (t) => {
  const arquivo = gravar(t, VAZIO);
  const antes = readFileSync(arquivo);
  const chamadas = [];
  const segredos = {
    presente: () => false,
    gravar: (nome, valor) => { chamadas.push([nome, valor]); throw new Error(valor); },
  };
  const c = await abrir(t, fronteira(arquivo, { segredos }));
  await c.ir(/Chave do Jev\s+ausente[\s\S]*Guardar chave do Jev/, "7");
  await c.ir(/CHAVE DO JEV/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ir(/Digite uma chave válida/, ENTER);
  assert.deepEqual(chamadas, []);
  await c.ir(/Chave: \*+_/, "\x1b[200~chave\nficticia\x1b[201~");
  await c.ir(/Digite uma chave válida/, ENTER);
  assert.deepEqual(chamadas, []);
  await c.ir(/Cofre indisponível/, "chave-ficticia", ENTER);
  assert.match(c.tela(), /Chave: _/);
  assert.deepEqual(chamadas, [["jev", "chave-ficticia"]]);
  assert.doesNotMatch(c.app.frames.join(""), /chave-ficticia/);
  assert.deepEqual(readFileSync(arquivo), antes);
});

test("a ficha da instalação consulta os quatro valores e abre as edições correspondentes", async (t) => {
  const arquivo = gravar(t, VAZIO);
  const { banco } = criarComposicaoInstalacao({ caminhoPadrao: arquivo });
  banco.conexaoMesa.salvar({ mesa: "mesa-ficticia", endereco: "mesa.local", adapter: "fork-fixado", revisao: 0 });
  banco.palavraDeAviso.definir({ palavra: "atenção", revisao: 0 });
  banco.calendario.definirLimite({ horas: 7, revisao: 0 });
  banco.servicoVoz.definir({ python: "python-ficticio", revisao: 0 });
  const c = await abrir(t, fronteira(arquivo));
  await c.ir(/mesa\.local[\s\S]*atenção[\s\S]*7 h[\s\S]*python-ficticio/, "7");
  await c.ir(/SALVAR CONEXÃO DA MESA[\s\S]*mesa\.local/, ENTER);
  await c.ir(/Conexão salva/, ".br", ENTER, ENTER, ENTER);
  assert.deepEqual(banco.conexaoMesa.consultar("mesa-ficticia"), {
    mesa: "mesa-ficticia", endereco: "mesa.local.br", adapter: "fork-fixado", revisao: 2,
  });
  await c.ir(/ALTERAR PALAVRA[\s\S]*atenção/, SETA_BAIXO, ENTER);
  await c.ir(/CONFIGURAÇÕES DA INSTALAÇÃO/, ESC);
  await c.ir(/ALTERAR LIMITE[\s\S]*Horas sem pedido.*7/, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ir(/CONFIGURAÇÕES DA INSTALAÇÃO/, ESC);
  await c.ir(/ALTERAR SERVIÇO DE VOZ[\s\S]*python-ficticio/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ir(/Serviço de voz salvo/, ENTER, "modelo-ficticio", ENTER, "0.4", ENTER, ENTER, ENTER, ENTER, ENTER);
  assert.deepEqual(banco.servicoVoz.consultar(), {
    revisao: 2, transcricao: { adapter: "parakeet-local", python: "python-ficticio", modelo: "modelo-ficticio" },
    interpretacao: { adapter: "jev", confiancaMinima: 0.4 },
  });
});

test("a ficha distingue mesas homônimas e grava a conexão da segunda pelo ID", async (t) => {
  const arquivo = gravar(t, VAZIO);
  const { banco } = criarComposicaoInstalacao({ caminhoPadrao: arquivo });
  banco.equipamentos.cadastrarEquipamento({
    id: "mesa-dois", tipo: "mesa", nome: "Console X", modelo: "Ui24R",
    portas: [{ codigo: "lan", nome: "LAN", funcaoAudio: "ambas" }],
  });
  const c = await abrir(t, fronteira(arquivo));
  await c.ir(/CONFIGURAÇÕES DA INSTALAÇÃO/, "7");
  await c.ver(/Rede de Console X \(Ui24R\)/);
  assert.match(c.tela(), /Rede de Console X \(Console X\)/);
  assert.match(c.tela(), /> Conexão de rede da mesa · Console X \(Ui24R\)/);
  await c.ir(/> Conexão de rede da mesa · Console X \(Console X\)/, SETA_BAIXO);
  await c.ir(/SALVAR CONEXÃO DA MESA/, ENTER);
  await c.ir(/Conexão salva/, "segunda.local", ENTER, "\x1b[C", ENTER, ENTER);
  assert.equal(banco.conexaoMesa.consultar("mesa-ficticia")?.endereco, "segunda.local");
  assert.equal(banco.conexaoMesa.consultar("mesa-dois"), undefined);
});

test("a ficha permite editar só o modelo com confiança mínima de 1e-7 salva pela CLI", async (t) => {
  const arquivo = gravar(t, VAZIO);
  const { banco } = criarComposicaoInstalacao({ caminhoPadrao: arquivo });
  const { terminal } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo } });
  assert.equal(await executarCli(["instalacao", "servico-voz", "definir", "--revisao", "0", "--confianca-minima", "1e-7"], {
    ambiente: {}, cadastros: banco, terminal, stdout: { write() {} }, stderr: { write() {} },
  }), 0);
  const c = await abrir(t, fronteira(arquivo));
  await c.ir(/CONFIGURAÇÕES DA INSTALAÇÃO/, "7");
  await c.ir(/ALTERAR SERVIÇO DE VOZ[\s\S]*0\.0000001/, SETA_BAIXO, SETA_BAIXO, SETA_BAIXO, ENTER);
  await c.ir(/Serviço de voz salvo/, ENTER, "novo-modelo", ENTER, ENTER, ENTER, ENTER, ENTER, ENTER);
  const { transcricao, interpretacao } = banco.servicoVoz.consultar();
  assert.equal(transcricao.modelo, "novo-modelo");
  assert.equal(interpretacao.confiancaMinima, 1e-7);
});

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

test("a Instalação abre sem operador no ambiente", async (t) => {
  const pedidos = [];
  const real = fronteira(gravar(t, DOCUMENTO));
  const c = await abrir(t, { listar: real.listar, despachar: (id, ...resto) => { pedidos.push(id); return real.despachar(id, ...resto); } });
  assert.doesNotMatch(c.tela(), /Instalação \(indisponível\)/);
  await c.ir(/INSTALAÇÃO[\s\S]*Acme/, "5");
  assert.ok(pedidos.includes(CONSULTA));
});

test("arquivo ausente: o início, as listas e a instalação mostram o caminho e orientam, sem criar arquivo", async (t) => {
  const diretorio = pasta(t);
  const arquivo = path.join(diretorio, "nao-existe.json");
  const porta = fronteira(arquivo);
  const texto = `Arquivo de cadastro não encontrado: ${arquivo}. Confira SOUNDCRAFT_BANCO ou abra instalar.cmd para criar o primeiro cadastro.`;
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
  const composta = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo } });
  async function cli(argv) {
    let stdout = "";
    let stderr = "";
    const codigo = await executarCli(argv, {
      instalacao: composta.instalacao, cadastros: composta.cadastros, terminal: composta.terminal,
      stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: (parte) => { stderr += parte; } },
    });
    return { codigo, stdout, stderr };
  }
  const texto = (caminho) => `Arquivo de cadastro não encontrado: ${caminho}. Confira SOUNDCRAFT_BANCO ou abra instalar.cmd para criar o primeiro cadastro.\n`;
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
