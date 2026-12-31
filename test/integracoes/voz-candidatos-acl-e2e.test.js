import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { prepararDivulgacaoConsulta } from "../../src/aplicacao/casos-de-uso/voz/executar-cadastro-voz.js";
import { CONFIG, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";

test("VOZ-CANDIDATOS: nome não autorizado não revela existência ao provedor", async (t) => {
  const c = await preparar(t);
  const { banco } = c;
  banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  banco.acesso.conceder({ papel: "tocador", permissao: "gestao_pessoa_consultar",
    contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  banco.acesso.conceder({ papel: "tocador", permissao: "ler_pessoa_ativa",
    contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  const consultar = () => c.falar(["pessoa_consultar", {}], {
    pessoa: "musico", frase: "consulta Maria Souza",
  });
  const antes = await readFile(c.documento, "utf8");
  const existente = await consultar();
  assert.equal(await readFile(c.documento, "utf8"), antes);
  banco.pessoas.inativarPessoa("maria-souza");
  const inexistente = await consultar();
  const criterios = (resultado) => resultado.corpos[1].questions.id.criteria;
  assert.deepEqual(criterios(existente), criterios(inexistente));
  assert.ok(Object.keys(criterios(existente)).every((chave) => !/^r\d+$/.test(chave)));

  banco.pessoas.reativarPessoa("maria-souza");
  banco.acesso.conceder({ papel: "tocador", permissao: "ler_pessoa_id",
    contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  const somenteId = await consultar();
  assert.ok(Object.keys(criterios(somenteId)).every((chave) => !/^r\d+$/.test(chave)));
  banco.acesso.conceder({ papel: "tocador", permissao: "ler_pessoa_nome",
    contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  const autorizado = await consultar();
  assert.ok(Object.entries(criterios(autorizado)).some(([chave, valor]) => /^r\d+$/.test(chave) && valor === "Maria Souza"));
  assert.doesNotMatch(JSON.stringify(autorizado.corpos), /maria-souza/);
});

test("VOZ-CANDIDATOS: revogação após a escolha impede enviar opções ao provedor", async (t) => {
  const c = await preparar(t);
  const { banco } = c;
  banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  const regra = (permissao) => ({ papel: "tocador", permissao,
    contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  banco.acesso.conceder(regra("gestao_pessoa_consultar"));
  banco.acesso.conceder(regra("ler_pessoa_nome"));
  banco.acesso.conceder(regra("ler_pessoa_ativa"));
  const laco = criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES),
    limiteBytes: 65536, abrirRegistro: async () => () => {} });
  const corpos = [];
  await laco.interpretar({ config: CONFIG, pessoa: "musico", texto: "consulta Maria Souza",
    autorizarJev: true, prazoMs: 5000, pedidoId: "revogacao-candidatos" }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => {
      corpos.push(JSON.parse(body));
      banco.acesso.revogar(regra("ler_pessoa_nome"));
      return Response.json(responder(corpos.at(-1), "pessoa_consultar"));
    },
  });
  assert.equal(corpos.length, 1);
  assert.ok(!Object.hasOwn(corpos[0].questions, "id"));
});

test("VOZ-CANDIDATOS: sem leitura de atividade não revela se pessoa está ativa", async (t) => {
  const c = await preparar(t);
  c.banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  const conceder = (permissao) => c.banco.acesso.conceder({ papel: "tocador", permissao,
    contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  conceder("gestao_pessoa_consultar");
  conceder("ler_pessoa_nome");
  const consultar = () => c.falar(["pessoa_consultar", {}], { pessoa: "musico", frase: "consulta Maria Souza" });
  const ativa = await consultar();
  c.banco.pessoas.inativarPessoa("maria-souza");
  const inativa = await consultar();
  assert.deepEqual(ativa.corpos[1].questions.id.criteria, inativa.corpos[1].questions.id.criteria);
  assert.ok(Object.keys(ativa.corpos[1].questions.id.criteria).every((chave) => !/^r\d+$/.test(chave)));
  c.banco.pessoas.reativarPessoa("maria-souza");
  conceder("ler_pessoa_ativa");
  const liberada = await consultar();
  assert.ok(Object.keys(liberada.corpos[1].questions.id.criteria).some((chave) => /^r\d+$/.test(chave)));
});

test("VOZ-CONSULTA: listagem sem leitura do filtro não consulta pessoas", async (t) => {
  const c = await preparar(t);
  for (const permissao of ["gestao_pessoa_listar", "ler_pessoa_nome"]) {
    c.banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  let leituras = 0;
  const vigiado = { ...c.banco, pessoas: { ...c.banco.pessoas, listarPessoas(...args) {
    leituras += 1;
    return c.banco.pessoas.listarPessoas(...args);
  } } };
  const { resultado } = await c.falar(["pessoa_listar", "fim"], { pessoa: "musico", frase: "lista pessoas", cadastros: vigiado });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "campos_nao_autorizados"]);
  assert.equal(leituras, 0);
});

test("VOZ-CANDIDATOS: escrita por nome não revela ID sem leitura no resultado", async (t) => {
  const c = await preparar(t);
  c.banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  for (const permissao of ["gestao_pessoa_atualizar", "ler_pessoa_nome", "ler_pessoa_ativa"]) {
    c.banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  const { resultado } = await c.falar(["pessoa_atualizar", { id: "Maria Souza", nome: "Maria Oliveira" }, "fim"], {
    pessoa: "musico", frase: "altera Maria Souza para Maria Oliveira",
  });
  assert.equal(resultado.estado, "concluido", JSON.stringify(resultado));
  assert.equal(c.banco.pessoas.consultarPessoa("maria-souza").nome, "Maria Oliveira");
  assert.doesNotMatch(JSON.stringify(resultado), /maria-souza/);
});

test("VOZ-CANDIDATOS: revogar leitura após escrita oculta ID sem negar o efeito concluído", async (t) => {
  const { banco } = await preparar(t);
  banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  const regra = (permissao) => ({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  for (const permissao of ["gestao_pessoa_atualizar", "ler_pessoa_nome", "ler_pessoa_ativa", "ler_pessoa_id"]) {
    banco.acesso.conceder(regra(permissao));
  }
  const iniciou = Promise.withResolvers();
  const liberar = Promise.withResolvers();
  let historico;
  const laco = criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async (dados) => { historico = dados; iniciou.resolve(); await liberar.promise; } });
  const roteiro = ["pessoa_atualizar", { id: "Maria Souza", nome: "Maria Oliveira" }, "fim"];
  const escolha = await laco.interpretar({ config: CONFIG, pessoa: "musico", texto: "altera Maria Souza para Maria Oliveira",
    autorizarJev: true, prazoMs: 5000, pedidoId: "referencia-revogada" }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  const execucao = laco.executar(escolha.comando);
  await iniciou.promise;
  banco.acesso.revogar(regra("ler_pessoa_id"));
  liberar.resolve();
  const resultado = prepararDivulgacaoConsulta(await execucao);
  assert.equal(resultado.estado, "concluido");
  assert.equal(banco.pessoas.consultarPessoa("maria-souza").nome, "Maria Oliveira");
  assert.doesNotMatch(JSON.stringify([resultado, historico]), /maria-souza/);
});

test("VOZ-CANDIDATOS: confirmação de outra ação não expõe ID sem leitura", async (t) => {
  const { banco } = await preparar(t);
  banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  for (const permissao of ["gestao_pessoa_inativar", "ler_pessoa_nome", "ler_pessoa_ativa"]) {
    banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  const laco = criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async () => {} });
  const roteiro = ["pessoa_inativar", { id: "Maria Souza" }, "fim"];
  const escolha = await laco.interpretar({ config: CONFIG, pessoa: "musico", texto: "inativa Maria Souza",
    autorizarJev: true, prazoMs: 5000, pedidoId: "desafio-sem-id" }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), roteiro.shift())),
  });
  let desafios = 0;
  const resposta = await laco.executar(escolha.comando, undefined, undefined, () => { desafios += 1; return true; });
  assert.deepEqual([resposta.estado, resposta.motivo], ["recusado", "confirmacao_negada"]);
  assert.equal(desafios, 0);
  assert.equal(banco.pessoas.estaAtiva("maria-souza"), true);
});
