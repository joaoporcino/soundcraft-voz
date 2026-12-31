import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDescobertaEntradas, criarOperacoesComuns } from "../../src/composicao/terminal.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";
import { TERMINAL } from "../fixtures/terminal.js";

const soundcraft = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const opcoes = { timeout: LIMITE_TRAVAMENTO_MS };
const ENTRADA = { identificador: "3|Windows WASAPI|Interface Fictícia", nome: "Interface Fictícia", api: "Windows WASAPI", canais: 2, taxas: null };

function pastaTemporaria(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-entrada-computador-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  return dir;
}

function preparar(t) {
  const dir = pastaTemporaria(t);
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["ana", "bia", "carlos"]) banco.pessoas.cadastrarPessoa({ id, nome: `${id} fictícia` });
  banco.pessoas.inativarPessoa("carlos");

  // Cada chamada é um processo novo do executável público, sem Python: nenhum dispositivo é enumerado.
  function cli(argumentos, ambienteExtra = {}, grupo = "entrada-computador") {
    const ambiente = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_REGISTRO: "",
      SOUNDCRAFT_PYTHON_CAPTURA: "", SOUNDCRAFT_PYTHON: "", ...ambienteExtra };
    return new Promise((resolver) => {
      execFile(process.execPath, [soundcraft, "audio", grupo, ...argumentos, "--json"],
        { encoding: "utf8", env: ambiente, signal: t.signal }, (erro, stdout, stderr) => {
          resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr });
        });
    });
  }
  const definir = (pessoa, revisao, via, extras = []) => cli(["definir", "--pessoa", pessoa,
    "--dispositivo", "Interface Fictícia", "--api", "WASAPI", "--via", String(via), ...extras, "--revisao", String(revisao)]);
  return { arquivo, banco, cli, definir, usb: (...args) => cli(args, {}, "entrada-usb-mesa"), ler: () => readFileSync(arquivo, "utf8") };
}

/** CLI em processo, com a descoberta injetada. */
async function comDescoberta(banco, entradasComputador, ...argumentos) {
  let stdout = "";
  const codigo = await executarCli(["audio", "entrada-computador", ...argumentos, "--json"], {
    cadastros: banco, terminal: TERMINAL, ambiente: {}, entradasComputador,
    stdout: { write: (parte) => { stdout += parte; } }, stderr: { write: () => {} },
  });
  return { codigo, resultado: JSON.parse(stdout) };
}
const descoberta = (resposta) => ({ listar: async () => resposta });

test("ENTRADA-ADMINISTRATIVA: CLI escolhe e revoga via com revisão e preserva a política na recusa", opcoes, async (t) => {
  const c = preparar(t);
  c.banco.pessoas.cadastrarPapel({ id: "administrador", codigo: "administrador", nome: "Administrador" });
  const entrada = (...args) => c.cli(args, {}, "entrada-administrativa");
  const inicial = (await entrada("consultar")).resultado;
  assert.deepEqual([inicial.estado, inicial.papel, inicial.entradas], ["lido", null, []]);
  const definir = (revisao) => entrada("definir", "--dispositivo", "Interface Fictícia", "--api", "Windows WASAPI",
    "--via", "2", "--papel", "administrador", "--revisao", String(revisao));
  const salvo = await definir(inicial.revisao);
  assert.equal(salvo.resultado.estado, "alterada");
  const documento = c.ler();
  assert.equal((await definir(inicial.revisao)).resultado.motivo, "conflito_revisao");
  assert.equal(c.ler(), documento);
  const atual = (await entrada("consultar")).resultado;
  assert.deepEqual([atual.papel, atual.entradas], ["administrador",
    [{ dispositivo: "Interface Fictícia", api: "Windows WASAPI", via: 2 }]]);
  const removido = await entrada("remover", "--dispositivo", "Interface Fictícia", "--api", "Windows WASAPI",
    "--via", "2", "--revisao", String(atual.revisao));
  assert.equal(removido.resultado.estado, "alterada");
  assert.deepEqual((await entrada("consultar")).resultado.entradas, []);
});

test("USB-MESA-CADASTRO: CLI preserva o documento antigo, valida a mesa e compartilha a revisão", opcoes, async (t) => {
  const c = preparar(t);
  const antes = c.ler();
  assert.deepEqual((await c.usb("consultar")).resultado, { estado: "lido", revisao: 0, entradaUsbMesa: null, origens: [] });
  assert.equal(c.ler(), antes);
  const definir = (mesa, revisao) => c.usb("definir", "--mesa", mesa, "--dispositivo", "Interface Fictícia",
    "--api", "Windows WASAPI", "--revisao", String(revisao));
  c.banco.equipamentos.cadastrarEquipamento({ id: "mic", tipo: "microfone", nome: "Mic", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }] });
  c.banco.equipamentos.cadastrarEquipamento({ id: "outra", tipo: "mesa", nome: "Outra", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }] });
  c.banco.equipamentos.inativarEquipamento("outra");
  const inicial = c.ler();
  for (const mesa of ["ausente", "mic", "outra"]) {
    const { codigo, resultado } = await definir(mesa, 0);
    assert.deepEqual([codigo, resultado.motivo], [1, "mesa_nao_encontrada_ou_inativa"]);
    assert.equal(c.ler(), inicial);
  }
  const mesa = "mesa-topologia";
  assert.equal((await definir(mesa, 0)).resultado.estado, "vinculo_salvo");
  const salvo = c.ler();
  const { resultado } = await c.usb("consultar");
  assert.deepEqual(resultado.entradaUsbMesa, { mesa, dispositivo: "Interface Fictícia", api: "Windows WASAPI" });
  assert.equal(resultado.situacao, "nao_verificado");
  assert.deepEqual(resultado.origens, [{ microfone: "mic", situacao: "entrada_fisica_nao_definida" }]);
  assert.equal((await definir(mesa, 1)).resultado.estado, "inalterado");
  assert.equal((await definir(mesa, 0)).resultado.motivo, "conflito_revisao");
  assert.equal((await c.definir("ana", 0, 1)).resultado.motivo, "conflito_revisao");
  assert.equal((await c.usb("remover", "--mesa", mesa, "--revisao", "0")).resultado.motivo, "conflito_revisao");
  assert.equal(c.ler(), salvo);
  assert.deepEqual((await c.usb("remover", "--mesa", mesa, "--revisao", "1")).resultado,
    { estado: "vinculo_removido", revisao: 2 });
  assert.equal((await c.usb("consultar")).resultado.entradaUsbMesa, null);
});

test("USB-MESA-CADASTRO: outra mesa ativa é recusada e o USB antigo dela não resolve origem", opcoes, async (t) => {
  const c = preparar(t);
  const { banco } = c;
  banco.equipamentos.cadastrarEquipamento({ id: "outra", tipo: "mesa", nome: "Outra", modelo: "Ui24R",
    portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }] });
  banco.equipamentos.cadastrarEquipamento({ id: "mic", tipo: "microfone", nome: "Mic",
    portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }] });
  banco.vinculosEntrada.definir({ mesa: "mesa-topologia", equipamento: "mic", porta: "p", entrada: 19, revisao: 0 });
  const antes = c.ler();
  const { codigo, resultado } = await c.usb("definir", "--mesa", "outra", "--dispositivo", "Interface Fictícia",
    "--api", "ASIO", "--revisao", "0");
  assert.deepEqual([codigo, resultado], [1, { estado: "recusado", motivo: "mesa_sem_vinculos" }]);
  assert.equal(c.ler(), antes);
  const antigo = JSON.parse(antes);
  antigo.cadastros.entradaUsbMesa = { mesa: "outra", dispositivo: "Interface Fictícia", api: "ASIO" };
  antigo.cadastros.revisaoEntradasComputador = 1;
  writeFileSync(c.arquivo, JSON.stringify(antigo));
  const consulta = (await c.usb("consultar")).resultado;
  assert.deepEqual(consulta.entradaUsbMesa, antigo.cadastros.entradaUsbMesa);
  assert.deepEqual(consulta.origens, []);
  assert.equal((await c.usb("remover", "--mesa", "outra", "--revisao", "1")).resultado.estado, "vinculo_removido");
});

test("ORIGEM-FIXA: USB substitui o vínculo sem apagá-lo e recusa outra via do mesmo dispositivo", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("ana", 0, 1);
  const mesa = "mesa-topologia";
  await c.usb("definir", "--mesa", mesa, "--dispositivo", "interface fictícia", "--api", "Windows WASAPI", "--revisao", "1");
  const salvo = c.ler();
  const consultar = () => comDescoberta(c.banco, descoberta({ estado: "ok", entradas: [ENTRADA] }), "consultar");
  assert.equal((await consultar()).resultado.vinculos[0].situacao, "substituido_pelo_microfone");
  assert.equal((await c.definir("bia", 2, 2)).resultado.motivo, "dispositivo_da_mesa");
  assert.equal(c.ler(), salvo);
  await c.usb("remover", "--mesa", mesa, "--revisao", "2");
  assert.equal((await consultar()).resultado.vinculos[0].situacao, "disponivel");
});

test("CLI define, consulta em novo processo sem Python e remove o vínculo da entrada do computador", opcoes, async (t) => {
  const c = preparar(t);
  const antes = c.ler();
  let r = await c.cli(["consultar"]);
  assert.deepEqual(r.resultado, { estado: "lido", revisao: 0, vinculos: [] });
  assert.equal(c.ler(), antes, "consultar não altera o documento anterior ao contrato");
  assert.equal(antes.includes("vinculosEntradaComputador"), false);

  r = await c.definir("ana", 0, 2, ["--canal-mesa", "7"]);
  const vinculo = { pessoa: "ana", dispositivo: "Interface Fictícia", api: "WASAPI", via: 2, canalMesa: 7 };
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: "vinculo_salvo", revisao: 1, vinculo }]);
  r = await c.cli(["consultar"]);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(r.resultado.vinculos, [{ ...vinculo, pessoaAtiva: true, situacao: "nao_verificado" }]);
  assert.equal(r.resultado.descoberta.motivo, "python_nao_configurado");
  r = await c.definir("ana", 1, 2, ["--canal-mesa", "7"]);
  assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.revisao], [0, "inalterado", 1]);
  r = await c.cli(["remover", "--pessoa", "ana", "--revisao", "1"]);
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: "vinculo_removido", revisao: 2 }]);
  r = await c.cli(["remover", "--pessoa", "ana", "--revisao", "2"]);
  assert.deepEqual([r.codigo, r.resultado.estado], [1, "nao_encontrado"]);
});

test("CLI recusa pessoa inválida, via ocupada, faixa e revisão vencida sem alterar o documento", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("ana", 0, 1);
  const antes = c.ler();
  // Em sequência: processos simultâneos disputariam a trava do documento.
  for (const [pedido, motivo] of [
    [() => c.definir("bia", 0, 2), "conflito_revisao"],
    [() => c.cli(["remover", "--pessoa", "ana", "--revisao", "0"]), "conflito_revisao"],
    [() => c.definir("bia", 1, 1), "via_ocupada"],
    [() => c.definir("carlos", 1, 2), "pessoa_nao_encontrada_ou_inativa"],
    [() => c.definir("ninguem", 1, 2), "pessoa_nao_encontrada_ou_inativa"],
  ]) {
    const r = await pedido();
    assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.motivo], [1, "recusado", motivo]);
    if (motivo === "via_ocupada") assert.equal(r.resultado.pessoa, "ana");
  }
  for (const [via, extras] of [[0, []], [65, []], [2, ["--canal-mesa", "25"]]]) {
    assert.equal((await c.definir("bia", 1, via, extras)).codigo, 2);
  }
  assert.equal(c.ler(), antes);
});

test("consulta mostra dispositivo disponível, ausente, ambíguo e pessoa inativada depois do vínculo", opcoes, async (t) => {
  const c = preparar(t);
  await c.definir("ana", 0, 2);
  c.banco.pessoas.inativarPessoa("ana");
  const antes = c.ler();
  for (const [entradas, situacao] of [
    [[ENTRADA], "disponivel"], [[], "ausente"], [[ENTRADA, { ...ENTRADA, identificador: "9|x|y" }], "ambiguo"],
    [[{ ...ENTRADA, canais: 1 }], "via_indisponivel"],
  ]) {
    const r = await comDescoberta(c.banco, descoberta({ estado: "ok", entradas }), "consultar");
    assert.deepEqual([r.codigo, r.resultado.vinculos[0].situacao, r.resultado.vinculos[0].pessoaAtiva], [0, situacao, false]);
  }
  assert.equal(c.ler(), antes);
});

test("listar omite o índice, marca repetidos e orienta quando o backend está indisponível", opcoes, async (t) => {
  const c = preparar(t);
  let r = await comDescoberta(c.banco, descoberta({ estado: "ok", entradas: [ENTRADA, ENTRADA] }), "listar");
  const item = { nome: "Interface Fictícia", api: "Windows WASAPI", canais: 2, ambigua: true };
  assert.deepEqual([r.codigo, r.resultado], [0, { estado: "lido", entradas: [item, item] }]);

  const [padrao, recusa] = [
    { identificador: "1", nome: "Microfone", api: "MME", canais: 1, taxas: null, padrao: true },
    { identificador: "2", nome: "Fixa", api: "ASIO", canais: 2, taxas: [] },
  ];
  r = await comDescoberta(c.banco, descoberta({ estado: "ok", entradas: [recusa, padrao] }), "listar");
  assert.deepEqual(r.resultado.entradas, [
    { nome: "Microfone", api: "MME", canais: 1, ambigua: false, padrao: true },
    { nome: "Fixa", api: "ASIO", canais: 2, ambigua: false, indisponivel: "taxa_nao_suportada" },
  ]);

  r = await comDescoberta(c.banco, descoberta({ estado: "falha", motivo: "backend_indisponivel" }), "listar");
  assert.deepEqual([r.codigo, r.resultado.motivo], [1, "backend_indisponivel"]);
  assert.match(r.resultado.orientacao, /requirements-captura\.txt/);

  // Interpretador inexistente pelo executável: o adapter real não chega a enumerar dispositivo.
  r = await c.cli(["listar"], { SOUNDCRAFT_PYTHON_CAPTURA: path.join(os.tmpdir(), "python-inexistente") });
  assert.deepEqual([r.codigo, r.resultado.estado, r.resultado.motivo], [1, "falha", "backend_indisponivel"]);
});

test("a composição prefere o Python da captura, habilita ASIO e não abre fluxo", async (t) => {
  const pedidos = [];
  const criarBackend = (opcoesBackend) => {
    pedidos.push(opcoesBackend);
    return { listar: async () => [ENTRADA], abrir: () => assert.fail("a listagem não abre fluxo") };
  };
  for (const ambiente of [{ SOUNDCRAFT_PYTHON_CAPTURA: "captura", SOUNDCRAFT_PYTHON: "geral" }, { SOUNDCRAFT_PYTHON: "geral" }]) {
    assert.equal((await criarDescobertaEntradas({ ambiente, criarBackend }).listar()).estado, "ok");
  }
  assert.deepEqual(pedidos, [{ python: "captura", asio: true }, { python: "geral", asio: true }]);
  // Pasta sem .venv, para o resultado não depender da máquina.
  const semVenv = await criarDescobertaEntradas({ ambiente: {}, criarBackend, raiz: pastaTemporaria(t), plataforma: "win32" }).listar();
  assert.deepEqual(semVenv, { estado: "falha", motivo: "python_nao_configurado", comandos: [
    "python -m venv .venv", ".venv\\Scripts\\python -m pip install -r requirements-captura.txt"] });
  assert.equal(pedidos.length, 2);
});

test("sem variável, a composição usa o Python do .venv do projeto e a variável continua tendo preferência", async (t) => {
  for (const [plataforma, partes] of [["win32", [".venv", "Scripts", "python.exe"]], ["linux", [".venv", "bin", "python"]]]) {
    const raiz = pastaTemporaria(t);
    const pedidos = [];
    const criarBackend = (opcoesBackend) => {
      pedidos.push(opcoesBackend.python);
      return { listar: async () => [ENTRADA], abrir: () => assert.fail("a listagem não abre fluxo") };
    };
    const listar = (ambiente) => criarDescobertaEntradas({ ambiente, criarBackend, raiz, plataforma }).listar();
    const descobertaAberta = criarDescobertaEntradas({ ambiente: {}, criarBackend, raiz, plataforma });
    assert.equal((await descobertaAberta.listar()).motivo, "python_nao_configurado");
    const local = path.join(raiz, ...partes);
    mkdirSync(path.dirname(local), { recursive: true });
    writeFileSync(local, "");
    // Criado depois de aberta a composição: vale na próxima listagem.
    assert.equal((await descobertaAberta.listar()).estado, "ok");
    assert.equal((await listar({ SOUNDCRAFT_PYTHON: "geral" })).estado, "ok");
    assert.equal((await listar({ SOUNDCRAFT_PYTHON_CAPTURA: "captura" })).estado, "ok");
    assert.deepEqual(pedidos, [local, "geral", "captura"]);
    assert.equal((await listar({ SOUNDCRAFT_PYTHON_CAPTURA: "" })).motivo, "python_nao_configurado");
    assert.equal(pedidos.length, 3);
  }
});

test("sem a biblioteca, a orientação traz o comando de instalação do Python usado", async (t) => {
  const raiz = pastaTemporaria(t);
  const criarBackend = () => ({ abrir: () => assert.fail("a listagem não abre fluxo"),
    listar: async () => { throw Object.assign(new Error("x"), { motivo: "backend_indisponivel" }); } });
  const orientar = async (ambiente, plataforma) => {
    const descobertaReal = criarDescobertaEntradas({ ambiente, criarBackend, raiz, plataforma });
    const r = await comDescoberta(preparar(t).banco, descobertaReal, "listar");
    return r.resultado.orientacao.split("\n").at(-1);
  };
  assert.equal(await orientar({ SOUNDCRAFT_PYTHON: "C:\\Python 3\\python.exe" }, "win32"),
    '& "C:\\Python 3\\python.exe" -m pip install -r requirements-captura.txt');
  assert.equal(await orientar({ SOUNDCRAFT_PYTHON: "/opt/py/python" }, "linux"),
    '"/opt/py/python" -m pip install -r requirements-captura.txt');
  mkdirSync(path.join(raiz, ".venv", "bin"), { recursive: true });
  writeFileSync(path.join(raiz, ".venv", "bin", "python"), "");
  assert.equal(await orientar({}, "linux"), ".venv/bin/python -m pip install -r requirements-captura.txt");
});

test("somente o terminal local executa as operações, fora da voz e do harness", opcoes, async (t) => {
  const c = preparar(t);
  const antes = c.ler();
  const operacoes = criarOperacoesComuns().filter(({ id }) => id.startsWith("entrada_computador_") || id.startsWith("entrada_usb_mesa_"));
  assert.deepEqual(operacoes.map(({ exposicao }) => Object.keys(exposicao)), Array(7).fill(["cli", "tui"]));
  const fachada = criarFachadaOperacoes(operacoes);
  const contexto = { cadastros: c.banco, publicar: () => assert.fail("sem autorização não há resultado") };
  for (const terminal of [undefined, { ...TERMINAL }]) {
    for (const { id } of operacoes) {
      const resposta = await fachada.despachar("cli", { operacao: id, ator: { modo: "local" },
        parametros: id === "entrada_usb_mesa_definir" ? { mesa: "m", dispositivo: "d", api: "MME", revisao: 0 }
          : id === "entrada_usb_mesa_remover" ? { mesa: "m", revisao: 0 } : id.endsWith("definir") ? { pessoa: "ana", dispositivo: "d", api: "MME", via: 1, revisao: 0 }
          : id.endsWith("remover") ? { pessoa: "ana", revisao: 0 } : {} }, { ...contexto, terminal });
      assert.deepEqual(resposta, { estado: "negado" });
    }
  }
  assert.equal(c.ler(), antes);
});
