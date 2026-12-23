import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";
import { criarCliCatalogo } from "../../src/interfaces/cli-catalogo.js";
import { DespachanteOperacoes } from "../../src/interfaces/dispatch-operacoes.js";

/** Espera o processo sair; `sinal` o encerra se o teste for interrompido. */
function executarNode(argumentos, sinal) {
  return new Promise((resolver) => {
    execFile(process.execPath, argumentos, { encoding: "utf8", signal: sinal }, (erro, stdout, stderr) => {
      resolver({ status: erro ? erro.code : 0, stdout, stderr });
    });
  });
}

const consulta = {
  id: "consulta",
  descricao: "Consulta o estado.",
  parametros: [],
  exposicao: { cli: { caminho: ["mesa", "consultar"] } },
};
const ajuste = {
  id: "ajuste",
  descricao: "Ajusta o envio.",
  exposicao: { cli: { caminho: ["mesa", "ajustar"] } },
  parametros: [
    { nome: "canal", tipo: "texto", descricao: "Identificador de canal.", obrigatorio: true },
    { nome: "passo", tipo: "inteiro", descricao: "Passo.", obrigatorio: true, minimo: -10, maximo: 10 },
    { nome: "teto", tipo: "numero", descricao: "Teto.", obrigatorio: true, minimo: 0, maximo: 1 },
    { nome: "mute", tipo: "booleano", descricao: "Mute.", obrigatorio: true },
    { nome: "modo", tipo: "enum", descricao: "Modo.", obrigatorio: false, valores: ["local", "diagnostico"], valorPadrao: "local" },
  ],
};
const oculto = { ...consulta, id: "privado", exposicao: { ink: { caminho: ["mesa", "privado"] } } };
const opcoes = ["--canal", "canal-4", "--passo", "-3", "--teto", "6.5e-1", "--mute", "false"];
const ator = { id: "operador-da-fixture" };

function montar(registros) {
  const cli = criarCliCatalogo(registros, { programa: "soundcraft" });
  const despachos = [];
  const efeitos = [];
  async function rodar(argv, permitido = true) {
    let stdout = "";
    let stderr = "";
    const codigo = await cli.executar(argv, {
      stdout: { write: (texto) => { stdout += texto; } },
      stderr: { write: (texto) => { stderr += texto; } },
      despachar: (pedido, publicar) => {
        despachos.push(pedido);
        const executor = new DespachanteOperacoes(registros.map(({ id }) => ({
          id,
          autorizar: () => permitido,
          async executar(solicitacao) {
            efeitos.push(solicitacao);
            publicar(solicitacao.parametros);
            return 0;
          },
        })));
        return executor.despachar({ ...pedido, ator });
      },
    });
    return { codigo, stdout, stderr };
  }
  return { rodar, despachos, efeitos };
}

test("uma nova operação exposta gera ajuda e despacha parâmetros tipados pelo mesmo módulo", async () => {
  const inicial = montar([consulta, oculto]);
  assert.doesNotMatch((await inicial.rodar(["mesa", "--help"])).stdout, /ajustar|privado/);

  const nova = montar([consulta, ajuste, oculto]);
  const grupo = await nova.rodar(["mesa", "-h"]);
  assert.equal(grupo.codigo, 0);
  assert.match(grupo.stdout, /consultar[\s\S]*ajustar/);
  assert.doesNotMatch(grupo.stdout, /privado/);
  const ajuda = await nova.rodar(["mesa", "ajustar", "--help"]);
  assert.match(ajuda.stdout, /--passo.+faixa -10 a 10/);
  assert.match(ajuda.stdout, /--modo.+local \| diagnostico.+padrão local/);
  assert.deepEqual(nova.despachos, []);

  const resposta = await nova.rodar(["mesa", "ajustar", ...opcoes, "--json"]);
  const parametros = { canal: "canal-4", passo: -3, teto: 0.65, mute: false, modo: "local" };
  assert.deepEqual(resposta, { codigo: 0, stdout: JSON.stringify(parametros) + "\n", stderr: "" });
  assert.deepEqual(nova.efeitos, [{ ator, operacao: "ajuste", parametros }]);
  const legivel = await nova.rodar(["mesa", "ajustar", ...opcoes]);
  assert.match(legivel.stdout, /passo: -3/);
  assert.equal(legivel.stderr, "");
});

test("erros de uso e operações de outra interface ficam fora do executor", async () => {
  const { rodar, despachos, efeitos } = montar([consulta, ajuste, oculto]);
  const base = ["mesa", "ajustar"];
  for (const argv of [
    ["mesa", "privado"], ["mesa ajustar", ...opcoes], ["mesa", "ajustar", "extra"],
    [...base, "--canal"], [...base, "--canal", "--mute"],
    [...base, ...opcoes.slice(0, -2)], [...base, ...opcoes, "--mute", "true"],
    [...base, ...opcoes.slice(0, -1), "0"], [...base, ...opcoes, "--modo", "externo"],
    [...base, ...opcoes, "--json", "--texto"], [...base, ...opcoes, "--ator", "terceiro"],
    [...base, "--passo", "-11"], [...base, "--teto", "Infinity"],
  ]) {
    const resposta = await rodar(argv);
    assert.equal(resposta.codigo, 2, JSON.stringify(argv));
    assert.equal(resposta.stdout, "");
    assert.ok(resposta.stderr);
  }
  assert.deepEqual(despachos, []);
  assert.deepEqual(efeitos, []);

  const negada = await rodar([...base, ...opcoes, "--json"], false);
  assert.deepEqual(negada, { codigo: 1, stdout: "", stderr: "Operação negada.\n" });
  assert.equal(despachos.length, 1);
  assert.deepEqual(efeitos, []);
});

test("rejeita catálogo inválido antes de produzir ajuda ou aceitar execução", () => {
  const criar = (registros) => criarCliCatalogo(registros, { programa: "soundcraft" });
  const alterarParametros = (...parametros) => ({ ...ajuste, parametros });
  assert.throws(() => criar([consulta, { ...oculto, id: "consulta" }]), /ID.+repetido/);
  assert.throws(() => criar([consulta, { ...consulta, id: "outro" }]), /Caminho.+repetido/);
  assert.throws(() => criar([{ ...consulta, exposicao: { cli: { caminho: ["help"] } } }]), /Exposição/);
  assert.throws(() => criar([alterarParametros(ajuste.parametros[0], ajuste.parametros[0])]), /Opção.+repetida/);
  assert.throws(() => criar([alterarParametros({ ...ajuste.parametros[0], nome: "json" })]), /Parâmetro/);
  assert.throws(() => criar([alterarParametros({ ...ajuste.parametros[1], valorPadrao: 11 })]), /padrão/);
  assert.throws(() => criar([alterarParametros({ ...ajuste.parametros[0], tipo: "objeto" })]), /Parâmetro/);
});

test("o executável do piloto lista os comandos e mostra ajuda sem configuração nem subprocesso", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const executar = (...args) => executarNode(["src/interfaces/cli-leitura.js", ...args], t.signal);
  const raiz = await executar("--help");
  assert.equal(raiz.status, 0, raiz.stderr);
  for (const comando of [
    "observar", "validar-config", "simular-ajuste", "simular-sessao", "controlar-retorno", "testar-jev-retorno",
  ]) {
    assert.ok(raiz.stdout.includes(comando));
  }
  const controle = await executar("controlar-retorno", "-h");
  assert.equal(controle.status, 0, controle.stderr);
  assert.match(controle.stdout, /--config.+obrigatório/);
  assert.match(controle.stdout, /--prazo-ms.+faixa 250 a 60000/);
  const errado = await executar("controlar-retorno", "--texto", "--prazo-ms", "-100");
  assert.equal(errado.status, 2, errado.stderr);
  assert.equal(errado.stdout, "");
  assert.match(errado.stderr, /Valor inválido para --prazo-ms/);
});

test("validar-config roda sem acesso à rede e publica só os pares e travas de controle", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-config-"));
  const arquivo = join(dir, "cenario.json");
  t.after(async () => {
    await rm(arquivo, { force: true });
    await rmdir(dir);
  });
  const bloquearRede = encodeURIComponent(`
    import { Socket } from "node:net";
    Socket.prototype.connect = () => process.exit(97);
    globalThis.WebSocket = class { constructor() { process.exit(97); } };
  `);
  const executar = (...args) => executarNode([
    "--import", `data:text/javascript,${bloquearRede}`, "src/interfaces/cli-leitura.js", "validar-config", ...args,
  ], t.signal);
  const conteudoPrivado = "conteudo-sentinela-ficticio";
  const config = {
    mesa: { endereco: `${conteudoPrivado}.invalid`, biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: conteudoPrivado, aux_retorno: 3 }, { id: "bia", nome: "Bia", aux_retorno: 5 }],
    fontes: [{ canal: 4, nomes: ["violão"] }, { canal: 8, nomes: ["teclado"] }],
    travas: { passo: 5, passo_maximo: 10, teto: 60, comandos_por_minuto: 4, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };

  const args = ["--config", arquivo];
  const ajuda = await executar("--help");
  assert.equal(ajuda.status, 0, ajuda.stderr);
  assert.match(ajuda.stdout, /--config.+obrigatório/);
  assert.match(ajuda.stdout, /--json/);
  const semArquivo = await executar("--json");
  assert.equal(semArquivo.status, 2, semArquivo.stderr);
  assert.equal(semArquivo.stdout, "");
  assert.match(semArquivo.stderr, /--config/);
  const ilegivel = await executar(...args, "--json");
  assert.equal(ilegivel.status, 1, ilegivel.stderr);
  assert.equal(ilegivel.stderr, "");
  assert.deepEqual(JSON.parse(ilegivel.stdout), { estado: "arquivo_ilegivel" });

  await writeFile(arquivo, JSON.stringify(config));
  const legivel = await executar(...args);
  assert.equal(legivel.status, 0, legivel.stderr);
  assert.equal(legivel.stderr, "");
  assert.match(legivel.stdout, /pessoa: 'ana'[\s\S]*canal: 4, aux: 3/);
  assert.match(legivel.stdout, /pessoa: 'bia'[\s\S]*canal: 8, aux: 5/);
  assert.match(legivel.stdout, /teto: 60, passo_maximo: 10, comandos_por_minuto: 4/);
  assert.ok(!legivel.stdout.includes(conteudoPrivado));

  const json = await executar(...args, "--json");
  assert.equal(json.status, 0, json.stderr);
  assert.equal(json.stderr, "");
  assert.deepEqual(JSON.parse(json.stdout), {
    estado: "configuracao_valida",
    pessoas: [
      { pessoa: "ana", pares: [{ canal: 4, aux: 3 }, { canal: 8, aux: 3 }] },
      { pessoa: "bia", pares: [{ canal: 4, aux: 5 }, { canal: 8, aux: 5 }] },
    ],
    travas: { teto: 60, passo_maximo: 10, comandos_por_minuto: 4 },
  });

  async function recusar(conteudo, esperado) {
    await writeFile(arquivo, conteudo);
    const resultado = await executar(...args, "--json");
    assert.equal(resultado.status, 1, resultado.stderr);
    assert.equal(resultado.stderr, "");
    assert.deepEqual(JSON.parse(resultado.stdout), esperado);
  }
  await recusar(`{"registro":"${conteudoPrivado}"`, { estado: "json_invalido" });
  await recusar(JSON.stringify({ ...config, fontes: [...config.fontes, { canal: 9, nomes: ["VIOLAO"] }] }), {
    estado: "campo_invalido", campo: "fontes[2].nomes[0]",
  });
  await recusar(JSON.stringify({ ...config, mesa: { ...config.mesa, biblioteca: conteudoPrivado } }), {
    estado: "campo_invalido", campo: "mesa.biblioteca",
  });
  await recusar(JSON.stringify({ ...config, mesa: { ...config.mesa, biblioteca: "7.0.3" } }), {
    estado: "biblioteca_incompativel", campo: "mesa.biblioteca",
  });
  const erroLegivel = await executar(...args);
  assert.equal(erroLegivel.status, 1, erroLegivel.stderr);
  assert.match(erroLegivel.stdout, /biblioteca_incompativel.+mesa\.biblioteca/);
});
