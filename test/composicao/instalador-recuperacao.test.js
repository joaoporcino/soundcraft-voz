import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as pausa } from "node:timers/promises";
import { criarPassosInstalacao } from "../../src/aplicacao/casos-de-uso/instalacao/index.js";
import { prepararNode } from "../../src/composicao/inicio-instalador.js";
import { comCausa, criarRegistroFalhas, temArquivoEmUso } from "../../src/integracoes/adapters/instalacao-falhas.js";
import { fichasInstalacao } from "../../src/integracoes/adapters/instalacao-fichas.js";
import { criarModeloInstalacao } from "../../src/integracoes/adapters/instalacao-modelo.js";
import { criarProgramasInstalacao } from "../../src/integracoes/adapters/instalacao-programas.js";

function pasta(t) {
  const raiz = mkdtempSync(join(tmpdir(), "instalador-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  return raiz;
}

const escrever = (raiz, nome, texto = "") => {
  mkdirSync(join(raiz, nome, ".."), { recursive: true });
  writeFileSync(join(raiz, nome), texto);
};

/** Passos com adapters reais e processo simulado; a pasta tem só o que cada caso escreve. */
function montar(raiz, processo, extras = {}) {
  const chamadas = [];
  const programas = criarProgramasInstalacao({ raiz, requirements: ["requisitos.txt"], versaoNode: "22.13.0",
    processo: async (exe, args) => { chamadas.push([exe, ...args]); return processo(exe, args); } });
  const passos = criarPassosInstalacao({ porta: { autorizarInstalacao: async () => true }, programas, modelo: {}, fichas: fichasInstalacao,
    registrarFalha: criarRegistroFalhas({ localAppData: raiz }), ...extras });
  return { passos, programas, chamadas };
}

test("INSTALADOR-RECUPERACAO: arquivo em uso impede o npm ci e a recriação da .venv antes de apagar qualquer coisa", async (t) => {
  const raiz = pasta(t);
  // Um executável rodando fica bloqueado para escrita no Windows e no Linux, como a biblioteca carregada.
  const nativa = join(raiz, "node_modules", "lib", "lib.node");
  const extensao = join(raiz, ".venv", "lib", "lib.pyd");
  for (const arquivo of [nativa, extensao]) {
    mkdirSync(join(arquivo, ".."), { recursive: true });
    copyFileSync(process.execPath, arquivo);
  }
  escrever(raiz, "package-lock.json", '{"packages":{"node_modules/lib":{"version":"2.0.0"}}}');
  escrever(raiz, "requisitos.txt");
  const { passos, programas, chamadas } = montar(raiz, () => assert.fail("npm ou Python executado"));
  const usos = [nativa, extensao].map((arquivo) => spawn(arquivo, ["-e", "console.log('pronto'); setInterval(() => {}, 1000)"]));
  try {
    await Promise.all(usos.map((uso) => once(uso.stdout, "data")));
    assert.equal((await passos.python.consultar()).recriar, true);
    assert.match((await passos.python.executar({ recriar: true })).motivo, /arquivos em uso/);
    await assert.rejects(programas.instalarPython(), { causa: "em_uso" });
    assert.equal(existsSync(extensao), true);
    assert.equal(temArquivoEmUso(join(raiz, "node_modules")), true);
    const resposta = await passos.node.executar();
    assert.equal(resposta.estado, "falhou");
    assert.match(resposta.motivo, /^Há arquivos em uso\. Feche o terminal administrativo/);
    assert.match(await prepararNode({ raiz, localAppData: raiz, versaoNode: "22.13.0", confirmar: () => true,
      processo: () => assert.fail("npm executado") }), /arquivos em uso/);
    assert.equal(existsSync(nativa), true);
    assert.deepEqual(chamadas, []);
  } finally {
    await Promise.all(usos.map((uso) => { const fim = once(uso, "exit"); uso.kill(); return fim; }));
  }
  assert.equal(temArquivoEmUso(join(raiz, "node_modules")), false);
});

test("INSTALADOR-RECUPERACAO: bibliotecas instaladas por npm ci ou npm install são reconhecidas, e a instalação pela metade não", async (t) => {
  const raiz = pasta(t);
  const lock = (versao, integrity = "sha") => JSON.stringify({ packages: { "": {}, "node_modules/lib": { version: versao, integrity } } });
  escrever(raiz, "package-lock.json", lock("1.0.0"));
  escrever(raiz, "node_modules/lib/package.json", "{}");
  const { programas } = montar(raiz, () => ({ stdout: "" }));
  assert.equal(await programas.verificarNode(), false);
  for (const [instalado, esperado] of [[lock("1.0.0"), true], [lock("0.9.0"), false], [lock("1.0.0", "outro"), false], ["{", false], ["{}", false]]) {
    escrever(raiz, "node_modules/.package-lock.json", instalado);
    assert.equal(await programas.verificarNode(), esperado, instalado);
  }
  // O npm não instala o que é de outro sistema, de outra libc ou, com omit=dev, de desenvolvimento.
  const extras = { "node_modules/outro": { optional: true, os: ["outro"] }, "node_modules/musl": { optional: true, libc: ["musl"] }, "node_modules/dev": { dev: true } };
  const comExtras = (itens) => JSON.stringify({ packages: { ...JSON.parse(lock("1.0.0")).packages, ...itens } });
  escrever(raiz, "node_modules/.package-lock.json", lock("1.0.0"));
  escrever(raiz, "package-lock.json", comExtras(extras));
  assert.equal(await programas.verificarNode(), true);
  escrever(raiz, "package-lock.json", comExtras({ "node_modules/faltou": { optional: true } }));
  assert.equal(await programas.verificarNode(), false);
  escrever(raiz, "package-lock.json", lock("1.0.0"));
  rmSync(join(raiz, "node_modules", "lib"), { recursive: true });
  assert.equal(await programas.verificarNode(), false);
});

test("INSTALADOR-RECUPERACAO: a .venv interrompida só é recriada depois do aviso, e a de outra versão é preservada", async (t) => {
  {
    const raiz = pasta(t);
    const python = join(raiz, ".venv", "Scripts", "python.exe");
    escrever(raiz, "requisitos.txt", "lib==1.0.0");
    escrever(raiz, ".venv/pyvenv.cfg");
    let pacotes = [];
    const { passos, chamadas } = montar(raiz, (_exe, args) => {
      if (args.includes("--version")) return { stdout: "Python 3.12.4" };
      if (args.includes("venv")) escrever(raiz, ".venv/Scripts/python.exe");
      if (args.includes("install")) pacotes = [{ name: "lib", version: "1.0.0" }];
      return { stdout: JSON.stringify(pacotes) };
    });
    const aviso = await passos.python.consultar();
    assert.deepEqual([aviso.estado, aviso.recriar], ["falta", true]);
    assert.match(aviso.motivo, /Enter apaga o conteúdo da pasta \.venv e cria outro/);
    assert.deepEqual(await passos.python.executar(), aviso);
    assert.equal(chamadas.some((args) => args.includes("venv")), false);
    assert.equal((await passos.python.executar({ recriar: true })).estado, "pronto");
    assert.deepEqual(chamadas.filter((args) => args.includes("venv")), [["py", "-3.12", "-m", "venv", "--clear", join(raiz, ".venv")]]);
    assert.equal(existsSync(python), true);
  }
  const raiz = pasta(t);
  escrever(raiz, ".venv/Scripts/python.exe");
  const { passos, chamadas } = montar(raiz, () => ({ stdout: "Python 3.14.0" }));
  const resposta = await passos.python.executar({ recriar: true });
  assert.equal(resposta.estado, "falhou");
  assert.match(resposta.motivo, /outra versão do Python\. Renomeie ou apague/);
  assert.equal(chamadas.every((args) => args.includes("--version")), true);
});

test("INSTALADOR-RECUPERACAO: pip ausente é reposto e outro erro do pip é falha, sempre sem apagar a .venv", async (t) => {
  for (const [stderr, estado] of [["No module named pip", "pronto"], ["ERROR: invalid configuration", "falhou"]]) {
    const raiz = pasta(t);
    escrever(raiz, "requisitos.txt", "lib==1.0.0");
    escrever(raiz, ".venv/Scripts/python.exe");
    let pip = false;
    const { passos, chamadas } = montar(raiz, (_exe, args) => {
      if (args[0] === "--version") return { stdout: "Python 3.12.4" };
      if (args.includes("ensurepip")) pip = true;
      else if (!pip) throw Object.assign(new Error("Command failed"), { code: 1, stderr });
      return { stdout: '[{"name":"lib","version":"1.0.0"}]' };
    });
    assert.equal((await passos.python.consultar()).recriar, undefined);
    assert.equal((await passos.python.executar({ recriar: true })).estado, estado);
    assert.equal(chamadas.some((args) => args.includes("--clear")), false);
  }
});

test("INSTALADOR-RECUPERACAO: o passo diz qual biblioteca falta e como instalar o Python ausente", async (t) => {
  const raiz = pasta(t);
  escrever(raiz, "requisitos.txt", "numpy==2.3.5\n# nota\nonnx-asr==0.13.0\nok==1");
  escrever(raiz, ".venv/Scripts/python.exe");
  const { passos } = montar(raiz, (_exe, args) => args.includes("--version") ? { stdout: "Python 3.12.4" }
    : { stdout: '[{"name":"NumPy","version":"2.5.5"},{"name":"ok","version":"1"}]' });
  assert.equal((await passos.python.consultar()).motivo, "Instale as bibliotecas do Python: numpy 2.3.5 (instalada: 2.5.5), onnx-asr 0.13.0.");
  const vazia = pasta(t);
  escrever(vazia, "requisitos.txt");
  const sem = montar(vazia, () => { throw Object.assign(new Error(), { code: "ENOENT" }); }).passos;
  for (const resposta of [await sem.programas.consultar(), await sem.python.executar()]) {
    assert.match(resposta.motivo, /^Instale o Python 3\.12 em https:\/\/www\.python\.org\/downloads\/ .*abra instalar\.cmd outra vez/);
  }
  assert.equal(existsSync(join(vazia, ".venv")), false);
});

test("INSTALADOR-RECUPERACAO: a causa vira orientação e o detalhe fica no arquivo local, sem credencial", async (t) => {
  for (const [erro, causa, orientacao] of [
    [{ code: 1, stderr: `npm error code ENOTFOUND\nnpm error https://${["ana", "segredo@forte"].join(":")}@registro.local/x` }, "sem_rede", /Confira a internet/],
    [{ code: 1, stderr: "npm error code ENOSPC" }, "sem_espaco", /Falta espaço em disco/],
    [{ code: 127, stderr: "npm error code EPERM\nnpm error syscall unlink" }, "em_uso", /arquivos em uso/],
    [{ code: 1, stderr: "npm error code EACCES" }, "sem_permissao", /negou o acesso/],
    [{ code: 1, stderr: "outra coisa" }, undefined, /^Confira a instalação do Node e tente novamente\./],
  ]) {
    const raiz = pasta(t);
    escrever(raiz, "package-lock.json", '{"packages":{}}');
    const { passos } = montar(raiz, () => { throw Object.assign(new Error("Command failed"), erro); });
    const { estado, motivo } = await passos.node.executar();
    const arquivo = join(raiz, "soundcraft", "instalacao.log");
    assert.equal(estado, "falhou");
    assert.match(motivo, orientacao);
    assert.ok(motivo.endsWith(`Detalhes em ${arquivo}`));
    const registro = readFileSync(arquivo, "utf8");
    assert.ok(registro.includes(` node ${causa ?? "sem_causa"}\n`));
    assert.match(registro, /Command failed/);
    assert.doesNotMatch(registro, /ana|segredo|forte/);
  }
  assert.equal(comCausa(new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } })).causa, "sem_rede");
  assert.equal(criarRegistroFalhas({})("node", new Error("x")), undefined);
});

const CONTEUDO = "abcdef";
/** Servidor em loopback que entrega três bytes e para; na retomada, entrega o resto. */
async function servidor(t, { parar = true, status } = {}) {
  const faixas = [];
  const http = createServer((pedido, resposta) => {
    faixas.push(pedido.headers.range);
    if (status) return resposta.writeHead(status, { "content-length": 4 }).end("erro");
    const inicio = pedido.headers.range ? 3 : 0;
    resposta.writeHead(inicio ? 206 : 200, { "content-length": 6 - inicio, ...(inicio && { "content-range": "bytes 3-5/6" }) });
    if (inicio || !parar) return resposta.end(CONTEUDO.slice(inicio));
    resposta.write(CONTEUDO.slice(0, 3));
  });
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  t.after(() => { http.closeAllConnections(); http.close(); });
  return { faixas, url: `http://127.0.0.1:${http.address().port}/peso` };
}

function modeloLocal(raiz, url, opcoes) {
  const ficha = fichasInstalacao.find(({ tipo }) => tipo === "transcricao");
  const modelo = criarModeloInstalacao({ localAppData: raiz, ...opcoes,
    ficha: { ...ficha, requisitos: { ...ficha.requisitos, arquivos: [{ nome: "peso.onnx", url, tamanho: 6 }] } } });
  const porta = { autorizarInstalacao: async () => true, despachar: async (operacao) => operacao === "instalacao_configuracoes_consultar"
    ? { estado: "lido", configuracoes: { servico: { revisao: 0, transcricao: {} } } }
    : { estado: "servico_salvo", servico: { transcricao: { python: "python", modelo: modelo.pasta } } } };
  const passos = criarPassosInstalacao({ porta, fichas: fichasInstalacao, modelo, programas: { python: "python", verificarPython: async () => true } });
  return { passo: passos.modelo, destino: join(modelo.pasta, "peso.onnx") };
}

test("INSTALADOR-DOWNLOAD: interromper conserva o que chegou, e o Enter seguinte pede só o resto", async (t) => {
  const { url, faixas } = await servidor(t);
  const { passo, destino } = modeloLocal(pasta(t), url);
  const controle = new AbortController();
  const resposta = await passo.executar({ sinal: controle.signal, progresso: () => controle.abort() });
  assert.deepEqual(resposta, { estado: "falta", motivo: "Download interrompido. Enter continua de onde parou." });
  assert.equal(existsSync(destino), false);
  assert.equal(readFileSync(destino + ".part", "utf8"), "abc");
  assert.equal((await passo.executar({ sinal: new AbortController().signal })).estado, "pronto");
  assert.equal(readFileSync(destino, "utf8"), CONTEUDO);
  assert.deepEqual(faixas, [undefined, "bytes=3-"]);
});

test("INSTALADOR-DOWNLOAD: conexão parada, erro do servidor e falta de espaço são ditos sem publicar o arquivo", async (t) => {
  const parado = await servidor(t);
  const recusado = await servidor(t, { status: 503 });
  const cheio = await servidor(t, { parar: false });
  for (const [{ url, faixas }, opcoes, orientacao, pedidos] of [
    [parado, { prazoSemDadosMs: 150 }, /Confira a internet/, 1], [recusado, {}, /O servidor recusou o download/, 1],
    [cheio, { espacoLivre: async () => 1024 }, /Falta espaço em disco/, 0],
  ]) {
    const { passo, destino } = modeloLocal(pasta(t), url, opcoes);
    const resposta = await passo.executar();
    assert.equal(resposta.estado, "falhou");
    assert.match(resposta.motivo, orientacao);
    assert.equal(existsSync(destino), false);
    assert.equal(faixas.length, pedidos);
  }
});

test("INSTALADOR-DOWNLOAD: o prazo é só sem receber dados; um download lento termina", async (t) => {
  const http = createServer(async (_pedido, resposta) => {
    resposta.writeHead(200, { "content-length": 6 });
    for (const letra of CONTEUDO) { resposta.write(letra); await pausa(120); }
    resposta.end();
  });
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  t.after(() => http.close());
  const { passo } = modeloLocal(pasta(t), `http://127.0.0.1:${http.address().port}/peso`, { prazoSemDadosMs: 500 });
  assert.equal((await passo.executar()).estado, "pronto");
});
