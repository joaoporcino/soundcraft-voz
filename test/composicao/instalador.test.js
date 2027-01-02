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

const lockCom = (versao) => JSON.stringify({ packages: { "": { name: "projeto" }, "node_modules/lib": { version: versao, integrity: "sha-" + versao },
  "node_modules/outro-sistema": { version: "1.0.0", optional: true, os: ["sistema-inexistente"] } } });

/** O que o npm deixa depois de instalar o lockfile da raiz. */
function instalarBibliotecas(raiz) {
  mkdirSync(join(raiz, "node_modules", "lib"), { recursive: true });
  const { "node_modules/lib": lib } = JSON.parse(readFileSync(join(raiz, "package-lock.json"), "utf8")).packages;
  writeFileSync(join(raiz, "node_modules", ".package-lock.json"), JSON.stringify({ packages: { "node_modules/lib": lib } }));
}

function terminal(t, segredos, copiarIdentidade = false) {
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
    contexto: { ...contexto, ...(copiarIdentidade && { terminal: { ...contexto.terminal } }), entradasComputador: {
      listar: () => ({ estado: "ok", entradas: [{ nome: "Mic", api: "ASIO", canais: 2 }] }),
    } },
  });
  const porta = {
    ...fronteira,
    despachar(operacao, dados, opcoes) {
      if (operacao !== "instalacao_configuracoes_consultar") chamadas.push([operacao, dados]);
      return fronteira.despachar(operacao, dados, opcoes);
    },
  };
  return { raiz, arquivo, porta, chamadas, banco: contexto.cadastros };
}

test("o início exige Node compatível e aceite para npm ci, repetindo só com lockfile diferente", async (t) => {
  const raiz = pasta(t);
  const lock = join(raiz, "package-lock.json");
  writeFileSync(lock, lockCom("1.0.0"));
  const chamadas = [];
  let aceito = false;
  const opcoes = {
    raiz, localAppData: raiz, versaoNode: "22.13.0", avisar: () => chamadas.push("aviso"),
    confirmar: () => { chamadas.push("pergunta"); return aceito; },
    processo: async (_exe, args) => {
      chamadas.push(args[1]);
      if (args[1] === "ci") instalarBibliotecas(raiz);
    },
  };
  assert.match(await prepararNode({ ...opcoes, versaoNode: "22.12.0" }), /nodejs.org/);
  assert.deepEqual(chamadas, []);
  assert.match(await prepararNode(opcoes), /cancelada/);
  assert.deepEqual(chamadas, ["pergunta"]);
  aceito = true;
  assert.equal(await prepararNode(opcoes), undefined);
  assert.equal(await prepararNode(opcoes), undefined);
  writeFileSync(lock, lockCom("2.0.0"));
  assert.equal(await prepararNode(opcoes), undefined);
  assert.deepEqual(chamadas, ["pergunta", "pergunta", "aviso", "ci", "ls", "ls", "pergunta", "aviso", "ci", "ls"]);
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

test("as quatro fichas apontam para campos reais e arquivos da revisão fixada", (t) => {
  const { porta } = terminal(t);
  const { fichas, passos } = criarInstalador({ porta });
  assert.deepEqual(fichas.map(({ tipo, id }) => [tipo, id]), [
    ["mesa", "fork-fixado"], ["interpretacao", "jev"], ["limites", "limites-da-voz"], ["transcricao", "parakeet-local"],
  ]);
  for (const ficha of fichas) {
    const registro = porta.listar().find(({ id }) => id === ficha.operacao);
    assert.ok(ficha.nome && passos[ficha.teste]);
    assert.deepEqual(ficha.campos, registro.parametros.map(({ nome }) => nome)
      .filter((nome) => !["adapter", "revisao", "limpar", "maximo-acoes"].includes(nome)
        && (ficha.tipo === "mesa" || ficha.tipo === (["python", "modelo"].includes(nome) ? "transcricao"
          : /^(?:nivel|passo|excecoes|atraso|duracao|silencio)-/.test(nome) ? "limites" : "interpretacao"))));
  }
  assert.deepEqual(fichas[1].segredos, ["jev"]);
  const { arquivos, bibliotecas, pasta } = fichas[3].requisitos;
  assert.equal(pasta, "parakeet-tdt-v3-ptbr-int8");
  assert.deepEqual(arquivos.map(({ tamanho }) => tamanho), [654315598, 18309430, 139764, 93939, 91]);
  assert.deepEqual(bibliotecas, ["requirements-parakeet.txt", "requirements-captura.txt"]);
  assert.deepEqual(arquivos.map(({ nome, sha256 }) => [nome, sha256]), [
    ["encoder-model.int8.onnx", "2c5ebaa2c0a67ef05cc20e794a0d61006d4733054d1f469b42c2a9aad0e40710"],
    ["decoder_joint-model.int8.onnx", "c6ff05fd0e7babc0fce036421d3cc7f979cb2e64e3a7afcab95b29b39bc03c5d"],
    ["nemo128.onnx", "a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f"],
    ["vocab.txt", "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d"],
    ["config.json", "6a2577a06b9de8dc201d08722d2fe8b27c5ba13cd5386ed3cf1edaa8807e7102"],
  ]);
  for (const { nome, url } of arquivos) {
    assert.equal(url, "https://huggingface.co/alefiury/parakeet-tdt-v3-ptBR-30s-onnx/resolve/467eab0884532adfb9d532c074efa1230962ce34/" + nome);
  }
});

test("programas e bibliotecas conferem versões, lockfile e a venv antes de repetir", async (t) => {
  const { raiz, porta } = terminal(t);
  const lock = join(raiz, "package-lock.json");
  writeFileSync(lock, lockCom("1.0.0"));
  writeFileSync(join(raiz, "requirements-captura.txt"), "sounddevice==0.5.6");
  writeFileSync(join(raiz, "requirements-parakeet.txt"), "onnx-asr==0.13.0");
  const efeitos = [];
  const python = join(raiz, ".venv", "Scripts", "python.exe");
  let versao = "Python 3.11.1";
  let pacotes = [];
  let semLancador = false;
  const processo = async (exe, args, { cwd }) => {
    assert.equal(cwd, raiz);
    if (exe === "py" && semLancador) throw Object.assign(new Error(), { code: "ENOENT" });
    if (args.includes("--version")) return { stdout: versao };
    if (args.includes("list")) return { stdout: JSON.stringify(pacotes) };
    if (args.includes("ls")) return { stdout: "" };
    if (args.includes("ci")) instalarBibliotecas(raiz);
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
  semLancador = true;
  assert.equal((await passos.programas.consultar()).estado, "pronto");
  writeFileSync(lock, lockCom("2.0.0"));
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
  assert.deepEqual(chamadas, [["entrada_administrativa_consultar", {}]]);
  assert.deepEqual(leituras, []);
  const mudou = { estado: "falhou", motivo: "A conexão mudou. Confira o endereço e tente de novo." };
  assert.deepEqual(await passos.mesa.executar({ endereco: "https://invalido" }), mudou);
  assert.deepEqual(leituras, []);
  assert.deepEqual(readFileSync(arquivo), antes);
  const alvo = { mesa: "mesa-ficticia", endereco: "mesa.local" };
  const conexao = banco.conexaoMesa.salvar({ ...alvo, adapter: "fork-fixado", revisao: 0 });
  for (const dados of [alvo, { ...conexao, mesa: "outra" }, { ...conexao, endereco: "outra.local" },
    { ...conexao, revisao: 0 }]) {
    assert.deepEqual(await passos.mesa.executar(dados), mudou);
  }
  assert.deepEqual(leituras, []);
  assert.equal((await passos.mesa.executar(conexao)).estado, "pronto");
  assert.equal((await passos.mesa.executar(conexao)).estado, "pronto");
  assert.deepEqual(leituras, [alvo]);
  assert.deepEqual(banco.conexaoMesa.consultar(alvo.mesa), { ...alvo, adapter: "fork-fixado", revisao: 1 });
  assert.equal((await passos.provedor.executar()).estado, "falta");
  const semPapel = await passos.microfones.executar();
  assert.equal(semPapel.criarPapel, true);
  assert.equal(banco.pessoas.consultarPapel("administrador"), undefined);
  const proposta = await passos.microfones.executar({ criarPapel: true });
  assert.equal(proposta.estado, "falta");
  assert.deepEqual(proposta.entradas.map(({ nome, api, canais }) => [nome, api, canais]), [["Mic", "ASIO", 2]]);
  const papel = proposta.papeis.find(({ id }) => id === "administrador");
  assert.ok(papel);
  assert.equal((await passos.microfones.executar({ dispositivo: "Mic", api: "ASIO", via: 2,
    papel: papel.id, revisao: proposta.revisao })).estado, "pronto");
  const politica = banco.acesso.consultarPoliticaEntradaPadrao();
  assert.deepEqual([politica.papel, politica.entradas], [papel.id, [{ dispositivo: "Mic", api: "ASIO", via: 2 }]]);
  assert.equal((await passos.microfones.consultar()).estado, "pronto");
  assert.equal(JSON.parse(readFileSync(arquivo)).mesa.id, alvo.mesa);
  assert.equal((await criarInstalador({ porta, lerMesa }).passos.mesa.consultar()).estado, "falta");
  assert.deepEqual(leituras, [alvo]);
  banco.conexaoMesa.salvar({ ...alvo, endereco: "nova.local", adapter: "fork-fixado", revisao: 1 });
  assert.equal((await passos.mesa.consultar()).estado, "falta");
  assert.deepEqual(await passos.mesa.executar(conexao), mudou);
  assert.deepEqual(leituras, [alvo]);
  assert.equal(banco.conexaoMesa.consultar(alvo.mesa).endereco, "nova.local");
  const semMesa = criarInstalador({ porta, lerMesa: () => ({ conexao: "OPEN", encerramento: "incerto", motivo: null }) });
  assert.equal((await semMesa.passos.mesa.executar(banco.conexaoMesa.consultar(alvo.mesa))).estado, "falhou");
  assert.equal(banco.conexaoMesa.consultar(alvo.mesa).revisao, 2);
});

test("INSTALADOR-UI24R-INICIAL: consulta não cria e recusa do catálogo não lê a rede", async () => {
  const chamadas = [];
  const porta = {
    autorizarInstalacao: () => true,
    despachar: async (operacao, dados) => {
      chamadas.push([operacao, dados]);
      return operacao === "instalacao_configuracoes_consultar"
        ? { estado: "lido", configuracoes: { conexoes: [] } } : { estado: "recusado", motivo: "acesso_negado" };
    },
  };
  const { passos } = criarInstalador({ porta, lerMesa: () => assert.fail("não há mesa a ler") });
  const orientacao = {
    estado: "falta", motivo: "Nenhuma mesa ativa. Enter cadastra uma Soundcraft Ui24R; P pula.",
  };
  assert.deepEqual(await passos.mesa.consultar(), orientacao);
  assert.deepEqual(chamadas.map(([op]) => op), ["instalacao_configuracoes_consultar"]);
  assert.deepEqual(await passos.mesa.executar({ mesa: "mesa-anterior", endereco: "mesa.local", revisao: 1 }), {
    estado: "falhou", motivo: "A conexão mudou. Confira o endereço e tente de novo.",
  });
  assert.deepEqual(chamadas.map(([op]) => op), ["instalacao_configuracoes_consultar", "instalacao_configuracoes_consultar"]);
  assert.deepEqual(await passos.mesa.executar(), {
    estado: "falhou", motivo: "Não foi possível cadastrar a Ui24R. Confira os cadastros e tente novamente.",
  });
  assert.deepEqual(chamadas.at(-1), ["equipamento_cadastrar", {
    id: "mesa-ui24r", tipo: "mesa_digital", nome: "Soundcraft Ui24R", fabricante: "Soundcraft", modelo: "Ui24R",
    porta: "INPUT1", "funcao-audio": "entrada",
  }]);
});

test("INSTALADOR-UI24R-INICIAL: cadastra somente a mesa pelo catálogo e pede endereço", async (t) => {
  const { porta, banco, chamadas, arquivo } = terminal(t);
  banco.equipamentos.inativarEquipamento("mesa-ficticia");
  const antesAcl = JSON.parse(readFileSync(arquivo)).cadastros?.acl;
  const { passos } = criarInstalador({ porta, lerMesa: () => assert.fail("não há conexão a ler") });
  assert.equal((await passos.mesa.consultar()).estado, "falta");
  assert.deepEqual(chamadas, []);
  const resultado = await passos.mesa.executar();
  assert.deepEqual(resultado, { estado: "falta", motivo: "Mesa Ui24R cadastrada. Informe o endereço para testar a conexão." });
  assert.deepEqual(chamadas.map(([id]) => id), ["equipamento_cadastrar"]);
  const equipamento = banco.equipamentos.consultarEquipamento("mesa-ui24r");
  assert.deepEqual([equipamento.tipo, equipamento.nome, equipamento.fabricante, equipamento.modelo],
    ["mesa_digital", "Soundcraft Ui24R", "Soundcraft", "Ui24R"]);
  assert.deepEqual(equipamento.portas.map(({ codigo, funcaoAudio }) => [codigo, funcaoAudio]), [["INPUT1", "entrada"]]);
  assert.equal(banco.conexaoMesa.consultar("mesa-ui24r"), undefined);
  assert.deepEqual(JSON.parse(readFileSync(arquivo)).cadastros?.acl, antesAcl);
  assert.equal((await passos.mesa.consultar()).motivo, "Informe o endereço da mesa.");
  assert.deepEqual(chamadas.map(([id]) => id), ["equipamento_cadastrar"]);
});

test("INSTALADOR-UI24R-INICIAL: ID existente inativo impede criação e preserva dados", async (t) => {
  const { porta, banco, arquivo } = terminal(t);
  banco.equipamentos.inativarEquipamento("mesa-ficticia");
  banco.equipamentos.cadastrarEquipamento({ id: "mesa-ui24r", tipo: "mesa_digital", nome: "Mesa antiga",
    portas: [{ codigo: "IN1", nome: "IN1", funcaoAudio: "entrada" }] });
  banco.equipamentos.inativarEquipamento("mesa-ui24r");
  const antes = readFileSync(arquivo);
  const { passos } = criarInstalador({ porta, lerMesa: () => assert.fail("não deve ler a mesa") });
  assert.equal((await passos.mesa.executar()).estado, "falhou");
  assert.deepEqual(readFileSync(arquivo), antes);
});

test("cada passo recusa identidade copiada antes de consultar ou agir", async (t) => {
  const efeitos = [];
  const registrar = (nome) => () => efeitos.push(nome);
  const { porta, arquivo } = terminal(t, { presente: registrar("cofre") }, true);
  const antes = readFileSync(arquivo);
  const programas = {
    verificarProgramas: registrar("programas"), verificarNode: registrar("node"), instalarNode: registrar("npm"),
    verificarPython: registrar("python"), instalarPython: registrar("pip"),
  };
  const passos = criarPassosInstalacao({
    porta: { ...porta, despachar: registrar("catálogo") }, programas, fichas: fichasInstalacao,
    modelo: { verificar: registrar("disco"), instalar: registrar("download") }, lerMesa: registrar("mesa"),
  });
  for (const [nome, passo] of Object.entries(passos)) {
    const resposta = await passo.executar({ mesa: "mesa-ficticia", endereco: "mesa.local", revisao: 1 });
    assert.deepEqual(efeitos, [], nome);
    assert.deepEqual(resposta, { estado: "falhou", motivo: "Acesso negado." }, nome);
    assert.deepEqual(readFileSync(arquivo), antes);
  }
});

function modeloSimulado(raiz, buscar) {
  const arquivo = {
    nome: "peso.onnx", url: "https://exemplo.invalid/peso", tamanho: 6,
    sha256: createHash("sha256").update("abcdef").digest("hex"),
  };
  const ficha = fichasInstalacao.find(({ tipo }) => tipo === "transcricao");
  return criarModeloInstalacao({
    localAppData: raiz, ficha: { ...ficha, requisitos: { ...ficha.requisitos, arquivos: [arquivo] } }, buscar,
  });
}

test("a retomada pede os bytes restantes e só publica o modelo conferido", async (t) => {
  const raiz = pasta(t);
  const pedidos = [];
  const modelo = modeloSimulado(raiz, (url, { headers }) => {
    pedidos.push([url, headers.range]);
    if (pedidos.length === 1) return new Response("abc", { headers: { "content-length": "6" } });
    return new Response("def", { status: 206, headers: { "content-length": "3", "content-range": "bytes 3-5/6" } });
  });
  const destino = join(raiz, "soundcraft", "modelos", "parakeet-tdt-v3-ptbr-int8", "peso.onnx");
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

test("o modelo reaproveita a pasta existente e só troca caminhos divergentes na revisão confirmada", async (t) => {
  const { raiz, porta, banco, chamadas } = terminal(t);
  const pedidos = [];
  const modelo = modeloSimulado(raiz, (url) => pedidos.push(url));
  const pastaModelo = join(raiz, "soundcraft", "modelos", "parakeet-tdt-v3-ptbr-int8");
  mkdirSync(pastaModelo, { recursive: true });
  writeFileSync(join(pastaModelo, "peso.onnx"), "abcdef");
  const programas = { python: "python-local", verificarPython: () => true };
  const passos = criarPassosInstalacao({ porta, programas, modelo, fichas: fichasInstalacao });
  const motivo = "O serviço de voz usa outros caminhos. Enter troca pelos do instalador; P mantém.";
  for (const campo of ["python", "modelo"]) {
    const revisao = banco.servicoVoz.consultar().revisao;
    banco.servicoVoz.definir({ revisao, [campo]: "outro" });
    const antes = banco.servicoVoz.consultar();
    const falta = { estado: "falta", motivo, revisao: antes.revisao };
    assert.deepEqual(await passos.modelo.consultar(), falta);
    assert.deepEqual(await passos.modelo.executar(), falta);
    assert.deepEqual(await passos.modelo.executar({ trocarCaminhos: true, revisao }), falta);
    assert.deepEqual(banco.servicoVoz.consultar(), antes);
    assert.deepEqual(chamadas, []);
    assert.equal((await passos.modelo.executar({ trocarCaminhos: true, revisao: antes.revisao })).estado, "pronto");
    assert.deepEqual(chamadas.splice(0), [["instalacao_servico_voz_definir", {
      revisao: antes.revisao, python: programas.python, modelo: pastaModelo,
    }]]);
    assert.deepEqual(pedidos, []);
  }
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

test("LIMITES-VOZ: o passo só fica pronto com nível e passo da master e dos auxiliares", async (t) => {
  const { banco, porta } = terminal(t);
  const { limites } = criarInstalador({ porta }).passos;
  const campos = { nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10 };
  for (const [revisao, [campo, valor]] of Object.entries(campos).entries()) {
    assert.equal((await limites.consultar()).estado, "falta", campo);
    banco.servicoVoz.definir({ revisao, [campo]: valor });
  }
  assert.equal((await limites.consultar()).estado, "pronto");
});

test("provedor valida os limites na operação e consulta a presença sem ler a chave", async (t) => {
  const { porta, banco, chamadas } = terminal(t, { presente: (nome) => nome === "jev" });
  const { provedor } = criarInstalador({ porta }).passos;
  const limites = { "confianca-minima": 0.8, "limiar-sim": 0.9, "limiar-nao": 0.1, passo: 5 };
  assert.equal((await provedor.executar({ ...limites, "limiar-nao": 1 })).estado, "falhou");
  assert.equal(banco.servicoVoz.consultar().revisao, 0);
  assert.equal((await provedor.executar(limites)).estado, "pronto");
  assert.equal((await provedor.executar(limites)).estado, "pronto");
  assert.equal(chamadas.length, 2);
  assert.deepEqual(banco.servicoVoz.consultar().interpretacao, {
    adapter: "jev", confiancaMinima: 0.8, limiarSim: 0.9, limiarNao: 0.1, passo: 5,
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

test("arquivo sem hash declarado exige o tamanho antes de publicar", async (t) => {
  const raiz = pasta(t);
  const ficha = fichasInstalacao.find(({ tipo }) => tipo === "transcricao");
  const arquivos = ficha.requisitos.arquivos.slice(3).map((arquivo) => ({ ...arquivo, sha256: undefined }));
  const pedidos = [];
  const modelo = criarModeloInstalacao({
    localAppData: raiz, ficha: { ...ficha, requisitos: { ...ficha.requisitos, arquivos } },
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
