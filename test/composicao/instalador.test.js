import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { prepararNode, comandoLocal } from "../../src/composicao/inicio-instalador.js";
import { criarInstalador } from "../../src/composicao/instalador.js";
import { criarComposicaoTerminal } from "../../src/composicao/terminal.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { criarPassosInstalacao } from "../../src/aplicacao/casos-de-uso/instalacao/index.js";
import { criarModeloInstalacao } from "../../src/integracoes/adapters/instalacao-modelo.js";
import { fichasInstalacao } from "../../src/integracoes/adapters/instalacao-fichas.js";

function pasta(t) {
  const raiz = mkdtempSync(resolve("instalador-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  return raiz;
}

function terminal(t, segredos) {
  const raiz = pasta(t);
  const arquivo = join(raiz, "cadastro.json");
  const cadastro = {
    formato: "soundcraft.cadastro_instalacao.v1", estado: "levantamento",
    mesa: {
      id: "mesa-ficticia", tipo: "mesa_digital", marca: "Acme", modelo: "Console X",
      portas: [{ id: "in-1", tipo: "entrada" }], saidasLogicas: [{ id: "aux-1", tipo: "auxiliar" }],
    },
    equipamentos: [], conexoesPortas: [], fontesNoMixer: [], retornosDeOuvido: [], pendencias: [],
  };
  writeFileSync(arquivo, JSON.stringify(cadastro));
  const { registros, ator, contexto } = criarComposicaoTerminal({ ambiente: { SOUNDCRAFT_BANCO: arquivo }, segredos });
  const chamadas = [];
  const fronteira = criarFronteiraTui({
    fachada: criarFachadaOperacoes(registros), ator,
    contexto: { ...contexto, entradasComputador: {
      listar: () => ({ estado: "ok", entradas: [{ nome: "Mic", api: "ASIO", canais: 2 }] }),
    } },
  });
  const porta = {
    ...fronteira,
    despachar(operacao, dados) {
      if (operacao !== "instalacao_configuracoes_consultar") chamadas.push([operacao, dados]);
      return fronteira.despachar(operacao, dados);
    },
  };
  return { raiz, arquivo, porta, chamadas, banco: contexto.cadastros };
}

test("o início exige Node compatível e aceite para npm ci, repetindo só com lockfile diferente", async (t) => {
  const raiz = pasta(t);
  const lock = join(raiz, "package-lock.json");
  writeFileSync(lock, "primeiro");
  const chamadas = [];
  let aceito = false;
  const opcoes = {
    raiz, versaoNode: "22.13.0",
    confirmar: () => { chamadas.push("pergunta"); return aceito; },
    processo: async (_exe, args) => {
      chamadas.push(args[1]);
      if (args[1] === "ci") mkdirSync(join(raiz, "node_modules"), { recursive: true });
    },
  };
  assert.match(await prepararNode({ ...opcoes, versaoNode: "22.12.0" }), /nodejs.org/);
  assert.deepEqual(chamadas, []);
  assert.match(await prepararNode(opcoes), /cancelada/);
  assert.deepEqual(chamadas, ["pergunta"]);
  aceito = true;
  assert.equal(await prepararNode(opcoes), undefined);
  assert.equal(await prepararNode(opcoes), undefined);
  writeFileSync(lock, "novo");
  assert.equal(await prepararNode(opcoes), undefined);
  assert.deepEqual(chamadas, ["pergunta", "pergunta", "ci", "ls", "ls", "pergunta", "ci", "ls"]);
});

test("o comando local encaminha argumentos e preserva arquivo existente", (t) => {
  const raiz = pasta(t);
  const comando = comandoLocal(raiz);
  const caminho = join(raiz, "soundcraft.cmd");
  assert.equal(comando.existe(), false);
  comando.criar();
  assert.equal(comando.existe(), true);
  assert.match(readFileSync(caminho, "utf8"), /node "%~dp0src\\interfaces\\soundcraft.js" %\*/);
  writeFileSync(caminho, "existente");
  assert.throws(() => comando.criar(), { code: "EEXIST" });
  assert.equal(readFileSync(caminho, "utf8"), "existente");
});

test("as três fichas apontam para campos reais e arquivos da revisão fixada", (t) => {
  const { porta } = terminal(t);
  const { fichas, passos } = criarInstalador({ porta });
  assert.deepEqual(fichas.map(({ tipo, id }) => [tipo, id]), [
    ["mesa", "fork-fixado"], ["interpretacao", "jev"], ["transcricao", "parakeet-local"],
  ]);
  for (const ficha of fichas) {
    const registro = porta.listar().find(({ id }) => id === ficha.operacao);
    assert.ok(ficha.nome && passos[ficha.teste]);
    assert.deepEqual(ficha.campos, registro.parametros.map(({ nome }) => nome)
      .filter((nome) => !["adapter", "revisao", "limpar"].includes(nome)
        && (ficha.tipo === "mesa" || (ficha.tipo === "transcricao") === ["python", "modelo"].includes(nome))));
  }
  assert.deepEqual(fichas[1].segredos, ["jev"]);
  const { arquivos, bibliotecas } = fichas[2].requisitos;
  assert.deepEqual(bibliotecas, ["requirements-parakeet.txt", "requirements-captura.txt"]);
  assert.deepEqual(arquivos.map(({ nome, sha256, tamanho }) => [nome, sha256 ?? tamanho]), [
    ["encoder-model.int8.onnx", "2c5ebaa2c0a67ef05cc20e794a0d61006d4733054d1f469b42c2a9aad0e40710"],
    ["decoder_joint-model.int8.onnx", "c6ff05fd0e7babc0fce036421d3cc7f979cb2e64e3a7afcab95b29b39bc03c5d"],
    ["nemo128.onnx", "a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f"],
    ["vocab.txt", 93939], ["config.json", 91],
  ]);
  for (const { nome, url } of arquivos) {
    assert.equal(url, "https://huggingface.co/alefiury/parakeet-tdt-v3-ptBR-30s-onnx/resolve/467eab0884532adfb9d532c074efa1230962ce34/" + nome);
  }
});

test("programas e bibliotecas conferem versões, lockfile e a venv antes de repetir", async (t) => {
  const { raiz, porta } = terminal(t);
  const lock = join(raiz, "package-lock.json");
  writeFileSync(lock, "primeiro");
  writeFileSync(join(raiz, "requirements-captura.txt"), "sounddevice==0.5.6");
  writeFileSync(join(raiz, "requirements-parakeet.txt"), "onnx-asr==0.13.0");
  const efeitos = [];
  const python = join(raiz, ".venv", "Scripts", "python.exe");
  let versao = "Python 3.11.1";
  let pacotes = [];
  const processo = async (exe, args, { cwd }) => {
    assert.equal(cwd, raiz);
    if (args.includes("--version")) return { stdout: versao };
    if (args.includes("list")) return { stdout: JSON.stringify(pacotes) };
    if (args.includes("ls")) return { stdout: "" };
    if (args.includes("ci")) mkdirSync(join(raiz, "node_modules"), { recursive: true });
    if (args.includes("venv")) {
      mkdirSync(join(raiz, ".venv", "Scripts"), { recursive: true });
      writeFileSync(python, "");
    }
    if (args.includes("install")) pacotes = [{ name: "sounddevice", version: "0.5.6" }, { name: "onnx-asr", version: "0.13.0" }];
    efeitos.push([exe, ...args]);
    return { stdout: "" };
  };
  const criar = (versaoNode) => criarInstalador({ raiz, porta, processo, versaoNode }).passos;
  const passos = criar("22.13.0");
  assert.equal((await criar("22.12.9").programas.consultar()).estado, "falta");
  assert.equal((await passos.programas.consultar()).estado, "falta");
  versao = "Python 3.12.2";
  assert.equal((await passos.programas.consultar()).estado, "pronto");
  for (const passo of [passos.node, passos.python]) {
    assert.equal((await passo.consultar()).estado, "falta");
    assert.equal((await passo.executar()).estado, "pronto");
    assert.equal((await passo.executar()).estado, "pronto");
  }
  assert.deepEqual(efeitos, [
    [process.execPath, join(process.execPath, "..", "node_modules", "npm", "bin", "npm-cli.js"), "ci"],
    ["py", "-3.12", "-m", "venv", join(raiz, ".venv")],
    [python, "-m", "pip", "install", "-r", "requirements-parakeet.txt", "-r", "requirements-captura.txt"],
  ]);
  writeFileSync(lock, "novo");
  assert.equal((await passos.node.consultar()).estado, "falta");
  versao = "Python 3.13.0";
  assert.equal((await passos.python.executar()).estado, "falhou");
  assert.equal(efeitos.length, 3);
});

test("mesa, provedor e microfones preservam o cadastro e só testam por pedido", async (t) => {
  const { porta, chamadas, banco, arquivo } = terminal(t);
  const leituras = [];
  const lerMesa = (alvo) => {
    leituras.push(alvo);
    return { conexao: "OPEN", encerramento: "confirmado", motivo: null };
  };
  const { passos } = criarInstalador({ porta, lerMesa });
  const antes = readFileSync(arquivo);
  for (const passo of [passos.mesa, passos.provedor, passos.microfones]) {
    assert.equal((await passo.consultar()).estado, "falta");
  }
  assert.deepEqual(chamadas, []);
  assert.deepEqual(leituras, []);
  assert.equal((await passos.mesa.executar({ endereco: "https://invalido" })).estado, "falhou");
  assert.deepEqual(leituras, []);
  assert.deepEqual(readFileSync(arquivo), antes);
  const alvo = { mesa: "mesa-ficticia", endereco: "mesa.local" };
  assert.equal((await passos.mesa.executar(alvo)).estado, "pronto");
  assert.equal((await passos.mesa.executar(alvo)).estado, "pronto");
  assert.deepEqual(leituras, [alvo]);
  assert.deepEqual(banco.conexaoMesa.consultar(alvo.mesa), { ...alvo, adapter: "fork-fixado", revisao: 1 });
  assert.equal((await passos.provedor.executar()).estado, "falta");
  for (let i = 0; i < 2; i++) assert.equal((await passos.microfones.executar()).estado, "pronto");
  assert.deepEqual(chamadas.map(([id]) => id), ["conexao_mesa_salvar", "conexao_mesa_salvar", "entrada_computador_listar"]);
  assert.equal(JSON.parse(readFileSync(arquivo)).mesa.id, alvo.mesa);
  assert.equal((await criarInstalador({ porta, lerMesa }).passos.mesa.consultar()).estado, "falta");
  assert.deepEqual(leituras, [alvo]);
  banco.conexaoMesa.salvar({ ...alvo, endereco: "nova.local", adapter: "fork-fixado", revisao: 1 });
  assert.equal((await passos.mesa.consultar()).estado, "falta");
  const semMesa = criarInstalador({ porta, lerMesa: () => ({ conexao: "OPEN", encerramento: "incerto", motivo: null }) });
  assert.equal((await semMesa.passos.mesa.executar()).estado, "falhou");
  assert.equal(banco.conexaoMesa.consultar(alvo.mesa).revisao, 2);
});

function modeloSimulado(raiz, buscar) {
  const arquivo = {
    nome: "peso.onnx", url: "https://exemplo.invalid/peso", tamanho: null,
    sha256: createHash("sha256").update("abcdef").digest("hex"),
  };
  return criarModeloInstalacao({ localAppData: raiz, ficha: { id: "parakeet-local", requisitos: { arquivos: [arquivo] } }, buscar });
}

test("a retomada pede os bytes restantes e só publica o modelo conferido", async (t) => {
  const raiz = pasta(t);
  const pedidos = [];
  const modelo = modeloSimulado(raiz, (url, { headers }) => {
    pedidos.push([url, headers.range]);
    if (pedidos.length === 1) return new Response("abc", { headers: { "content-length": "6" } });
    return new Response("def", { status: 206, headers: { "content-length": "3", "content-range": "bytes 3-5/6" } });
  });
  const destino = join(raiz, "soundcraft", "modelos", "parakeet-local", "peso.onnx");
  const progresso = [];
  assert.equal(await modelo.verificar(), false);
  assert.deepEqual(pedidos, []);
  await assert.rejects(modelo.instalar(), /download_incompleto/);
  assert.equal(existsSync(destino), false);
  assert.equal(readFileSync(destino + ".part", "utf8"), "abc");
  await modelo.instalar((evento) => progresso.push(evento));
  assert.deepEqual(progresso, [{ arquivo: "peso.onnx", bytes: 6, total: 6 }]);
  assert.equal(readFileSync(destino, "utf8"), "abcdef");
  assert.equal(await modelo.verificar(), true);
  await modelo.instalar();
  assert.deepEqual(pedidos, [["https://exemplo.invalid/peso", undefined], ["https://exemplo.invalid/peso", "bytes=3-"]]);
});

test("hash errado impede publicação e gravação dos caminhos até a nova tentativa", async (t) => {
  const { raiz, porta, banco, chamadas } = terminal(t);
  banco.servicoVoz.definir({ revisao: 0, passo: 4 });
  let valor = "errado";
  const modelo = modeloSimulado(raiz, () => new Response(valor, { headers: { "content-length": "6" } }));
  const programas = { python: join(raiz, ".venv", "Scripts", "python.exe"), verificarPython: () => true };
  const passos = criarPassosInstalacao({ porta, programas, modelo, fichas: fichasInstalacao });
  assert.equal((await passos.modelo.executar()).estado, "falhou");
  assert.equal(existsSync(join(modelo.pasta, "peso.onnx")), false);
  assert.deepEqual(chamadas, []);
  assert.equal(banco.servicoVoz.consultar().revisao, 1);
  valor = "abcdef";
  assert.equal((await passos.modelo.executar()).estado, "pronto");
  assert.equal((await passos.modelo.executar()).estado, "pronto");
  const caminhos = { python: programas.python, modelo: modelo.pasta };
  assert.deepEqual(chamadas, [["instalacao_servico_voz_definir", { revisao: 1, ...caminhos }]]);
  assert.deepEqual(banco.servicoVoz.consultar(), {
    revisao: 2, transcricao: { adapter: "parakeet-local", ...caminhos }, interpretacao: { adapter: "jev", passo: 4 },
  });
});

test("provedor valida os limites na operação e consulta a presença sem ler a chave", async (t) => {
  const { porta, banco, chamadas } = terminal(t, { presente: (nome) => nome === "jev" });
  const { provedor } = criarInstalador({ porta }).passos;
  const limites = { "confianca-minima": 0.8, "maximo-acoes": 2, "limiar-sim": 0.9, "limiar-nao": 0.1, passo: 5 };
  assert.equal((await provedor.executar({ ...limites, "limiar-nao": 1 })).estado, "falhou");
  assert.equal(banco.servicoVoz.consultar().revisao, 0);
  assert.equal((await provedor.executar(limites)).estado, "pronto");
  assert.equal((await provedor.executar(limites)).estado, "pronto");
  assert.equal(chamadas.length, 2);
  assert.deepEqual(banco.servicoVoz.consultar().interpretacao, {
    adapter: "jev", confiancaMinima: 0.8, maximoAcoes: 2, limiarSim: 0.9, limiarNao: 0.1, passo: 5,
  });
});

test("faixa divergente preserva o parcial e resposta integral reinicia a transferência", async (t) => {
  const raiz = pasta(t);
  const respostas = [
    new Response("abc", { headers: { "content-length": "6" } }),
    new Response("ef", { status: 206, headers: { "content-length": "2", "content-range": "bytes 4-5/6" } }),
    new Response("abcdef", { headers: { "content-length": "6" } }),
  ];
  const modelo = modeloSimulado(raiz, () => respostas.shift());
  const destino = join(modelo.pasta, "peso.onnx");
  await assert.rejects(modelo.instalar(), /download_incompleto/);
  await assert.rejects(modelo.instalar(), /faixa_invalida/);
  assert.equal(readFileSync(destino + ".part", "utf8"), "abc");
  assert.equal(existsSync(destino), false);
  await modelo.instalar();
  assert.equal(readFileSync(destino, "utf8"), "abcdef");
});

test("conflito durante o download mantém a edição e retoma sem baixar de novo", async (t) => {
  const { raiz, porta, banco, chamadas } = terminal(t);
  let pedidos = 0;
  const modelo = modeloSimulado(raiz, () => {
    pedidos++;
    banco.servicoVoz.definir({ revisao: 0, passo: 8 });
    return new Response("abcdef", { headers: { "content-length": "6" } });
  });
  const programas = { python: "python-local", verificarPython: () => true };
  const passos = criarPassosInstalacao({ porta, programas, modelo, fichas: fichasInstalacao });
  assert.equal((await passos.modelo.consultar()).estado, "falta");
  assert.equal(pedidos, 0);
  assert.equal((await passos.modelo.executar()).estado, "falhou");
  assert.equal(banco.servicoVoz.consultar().transcricao.modelo, undefined);
  assert.equal((await passos.modelo.executar()).estado, "pronto");
  assert.equal(pedidos, 1);
  assert.deepEqual(chamadas.map(([, dados]) => dados.revisao), [0, 1]);
  assert.equal(banco.servicoVoz.consultar().interpretacao.passo, 8);
});

test("vocabulário e configuração exigem o tamanho declarado antes de publicar", async (t) => {
  const raiz = pasta(t);
  const ficha = fichasInstalacao.find(({ tipo }) => tipo === "transcricao");
  const arquivos = ficha.requisitos.arquivos.filter(({ sha256 }) => !sha256);
  const pedidos = [];
  const modelo = criarModeloInstalacao({
    localAppData: raiz, ficha: { id: ficha.id, requisitos: { arquivos } },
    buscar(url) {
      pedidos.push(url);
      const bytes = pedidos.length === 2 ? 90 : arquivos.find((arq) => arq.url === url).tamanho;
      return new Response(new Uint8Array(bytes), { headers: { "content-length": String(bytes) } });
    },
  });
  await assert.rejects(modelo.instalar(), /tamanho_invalido/);
  assert.equal(existsSync(join(modelo.pasta, "config.json")), false);
  assert.equal(await modelo.verificar(), false);
  await modelo.instalar();
  assert.equal(await modelo.verificar(), true);
  assert.deepEqual(pedidos, [arquivos[0].url, arquivos[1].url, arquivos[1].url]);
});
