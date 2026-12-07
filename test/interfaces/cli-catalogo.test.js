import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { criarCliCatalogo } from "../../src/interfaces/cli-catalogo.js";
import { DespachanteOperacoes } from "../../src/interfaces/dispatch-operacoes.js";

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
  assert.throws(() => criar([alterarParametros({ ...ajuste.parametros[0], tipo: "lista" })]), /Parâmetro/);
});

test("o executável do piloto lista os comandos e mostra ajuda sem configuração nem subprocesso", () => {
  const executar = (...args) => spawnSync(process.execPath, ["src/interfaces/cli-leitura.js", ...args], {
    encoding: "utf8", timeout: 5000,
  });
  const raiz = executar("--help");
  assert.equal(raiz.status, 0, raiz.stderr);
  for (const comando of ["observar", "simular-ajuste", "simular-sessao", "controlar-retorno"]) {
    assert.ok(raiz.stdout.includes(comando));
  }
  const controle = executar("controlar-retorno", "-h");
  assert.equal(controle.status, 0, controle.stderr);
  assert.match(controle.stdout, /--config.+obrigatório/);
  assert.match(controle.stdout, /--prazo-ms.+faixa 250 a 60000/);
  const errado = executar("controlar-retorno", "--texto", "--prazo-ms", "-100");
  assert.equal(errado.status, 2, errado.stderr);
  assert.equal(errado.stdout, "");
  assert.match(errado.stderr, /Valor inválido para --prazo-ms/);
});
