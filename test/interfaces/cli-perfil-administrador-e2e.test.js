import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarCatalogoGestaoCadastros } from "../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-perfil-admin-"));
  t.after(() => rmSync(pasta, { force: true, recursive: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = join(pasta, "local.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["ana", "bruno", "caio", "davi"]) banco.pessoas.cadastrarPessoa({ id, nome: `${id} fictício` });
  banco.pessoas.inativarPessoa("davi");
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "mus", nome: "Músico" });
  banco.eventos.criarEvento({ id: "culto", nome: "Culto", participantes: [
    { id: "culto-ana", evento: "culto", pessoa: "ana", papeis: ["musico"] },
    { id: "culto-bruno", evento: "culto", pessoa: "bruno", papeis: [] },
  ] });
  const cli = async (...args) => {
    let stdout = "";
    await executarCli([...args, "--json"], {
      cadastros: banco, terminal: TERMINAL,
      stdout: { write: (parte) => { stdout += parte; } }, stderr: { write() {} },
    });
    return JSON.parse(stdout);
  };
  const papeisNoEvento = (pessoa) => abrirBancoJsonTeste(arquivo).eventos.papeisDaPessoaNoEvento("culto", pessoa);
  return { banco, arquivo, cli, papeisNoEvento, documento: () => readFileSync(arquivo, "utf8") };
}

const dar = (pessoa, ...extra) => ["pessoa", "associar-papel", "--id", pessoa, "--papel", "administrador", ...extra];
const tirar = (pessoa, ...extra) => ["pessoa", "remover-papel", "--id", pessoa, "--papel", "administrador", ...extra];
const NO_CULTO = ["--evento", "culto"];

test("CLI dá e retira o perfil Administrador, com e sem evento, e preserva o último administrador", async (t) => {
  const c = preparar(t);
  assert.equal((await c.cli(...dar("ana"))).estado, "papel_associado");
  assert.deepEqual(abrirBancoJsonTeste(c.arquivo).pessoas.consultarPessoa("ana").papeis, ["administrador"]);
  // O registro habitual não concede acesso: a participação continua sem o perfil.
  assert.deepEqual(c.papeisNoEvento("ana"), ["musico"]);

  const regras = (papel) => abrirBancoJsonTeste(c.arquivo).acesso
    .listarComRevisao({ papeis: [papel], contexto: "culto" }).regras;
  assert.deepEqual(regras("administrador").map(item => item.permissao), ["todas"]);
  assert.equal((await c.cli(...dar("ana", ...NO_CULTO))).estado, "papel_associado");
  assert.deepEqual(c.papeisNoEvento("ana"), ["administrador", "musico"]);
  // O evento passa a ter operador com perfil concedido; o dirigente não é semeado.
  assert.ok(regras("administrador").some(({ permissao }) => permissao === "todas"));
  assert.ok(regras("dirigente").every(item => item.contexto === "todos-os-eventos"));
  assert.equal((await c.cli(...dar("ana", ...NO_CULTO))).motivo, "perfil_ja_atribuido");
  assert.equal((await c.cli(...tirar("ana", ...NO_CULTO))).motivo, "ultimo_administrador");
  assert.equal((await c.cli("pessoa", "inativar", "--id", "ana")).motivo, "ultimo_administrador");
  assert.equal((await c.cli("evento", "remover-participante", "--id", "culto", "--pessoa", "ana")).motivo,
    "ultimo_administrador");

  assert.equal((await c.cli(...dar("bruno", ...NO_CULTO))).estado, "papel_associado");
  assert.equal((await c.cli(...tirar("ana", ...NO_CULTO))).estado, "papel_removido");
  assert.deepEqual(c.papeisNoEvento("ana"), ["musico"]);
  assert.deepEqual(c.papeisNoEvento("bruno"), ["administrador"]);
  assert.equal((await c.cli(...tirar("ana", ...NO_CULTO))).motivo, "perfil_nao_atribuido");
  assert.equal((await c.cli(...tirar("ana"))).estado, "papel_removido");
  assert.deepEqual(abrirBancoJsonTeste(c.arquivo).pessoas.consultarPessoa("ana").papeis, []);
});

test("CLI recusa pessoa inexistente, inativa ou fora do evento e o perfil entra com o participante", async (t) => {
  const c = preparar(t);
  const antes = c.documento();
  for (const pessoa of ["ninguem", "davi"]) {
    assert.equal((await c.cli(...dar(pessoa))).motivo, "pessoa_ausente_ou_inativa");
    assert.equal((await c.cli(...dar(pessoa, ...NO_CULTO))).motivo, "pessoa_ausente_ou_inativa");
    assert.equal((await c.cli("evento", "adicionar-participante", "--id", "culto", "--pessoa", pessoa,
      "--papel", "administrador")).motivo, "pessoa_ausente_ou_inativa");
  }
  assert.equal(c.documento(), antes);
  assert.equal((await c.cli(...dar("caio", ...NO_CULTO))).motivo, "pessoa_fora_do_evento");
  assert.equal((await c.cli("pessoa", "associar-papel", "--id", "caio", "--papel", "musico", ...NO_CULTO)).motivo,
    "pessoa_fora_do_evento");
  assert.equal((await c.cli("evento", "adicionar-participante", "--id", "culto", "--pessoa", "caio",
    "--papel", "administrador")).estado, "participante_adicionado");
  assert.deepEqual(c.papeisNoEvento("caio"), ["administrador"]);
  const concedidas = (contexto) => c.banco.acesso.listarComRevisao({ papeis: ["administrador"], contexto }).regras.length;
  assert.ok(concedidas("culto") > 0);
  assert.equal((await c.cli("evento", "criar", "--id", "ensaio", "--nome", "Ensaio", "--pessoa", "ana",
    "--papel", "administrador")).estado, "evento_criado");
  assert.ok(concedidas("ensaio") > 0);
  assert.equal((await c.cli("papel", "excluir", "--id", "administrador")).motivo, "ultimo_administrador");
});

test("CLI dá e retira qualquer perfil na participação do evento, sem mexer no habitual", async (t) => {
  const c = preparar(t);
  const perfil = (acao, pessoa, papel = "dirigente") =>
    c.cli("pessoa", acao, "--id", pessoa, "--papel", papel, ...NO_CULTO);
  c.banco.pessoas.cadastrarPapel({ id: "dirigente", codigo: "dirigente", nome: "Dirigente" });
  const habitual = () => abrirBancoJsonTeste(c.arquivo).pessoas.consultarPessoa("ana").papeis;

  assert.equal((await perfil("associar-papel", "ana")).estado, "papel_associado");
  assert.deepEqual([c.papeisNoEvento("ana"), habitual()], [["dirigente", "musico"], []]);
  assert.equal((await perfil("associar-papel", "ana")).motivo, "perfil_ja_atribuido");
  assert.equal((await perfil("remover-papel", "ana")).estado, "papel_removido");
  assert.deepEqual(c.papeisNoEvento("ana"), ["musico"]);
  assert.equal((await perfil("remover-papel", "ana")).motivo, "perfil_nao_atribuido");

  const antes = c.documento();
  assert.equal((await perfil("associar-papel", "davi")).motivo, "pessoa_ausente_ou_inativa");
  assert.equal((await perfil("associar-papel", "caio")).motivo, "pessoa_fora_do_evento");
  assert.equal(c.documento(), antes);
});

test("a voz, mesmo com a gestão concedida, não dá nem retira o perfil e nada é gravado", async (t) => {
  const c = preparar(t);
  await c.cli(...dar("ana", ...NO_CULTO));
  await c.cli(...dar("bruno", ...NO_CULTO));
  const antes = c.documento();
  const catalogo = criarCatalogoGestaoCadastros();
  for (const [id, parametros] of [
    ["pessoa_associar_papel", { id: "caio", papel: "administrador" }],
    ["pessoa_associar_papel", { id: "ana", papel: "administrador", evento: "culto" }],
    ["pessoa_remover_papel", { id: "ana", papel: "administrador", evento: "culto" }],
    ["evento_adicionar_participante", { id: "culto", pessoa: "caio", papel: "administrador" }],
    ["evento_criar", { id: "novo", nome: "Novo", pessoa: "caio", papel: "administrador" }],
  ]) {
    for (const terminal of [undefined, { ...TERMINAL }]) {
      let publicado;
      await catalogo.find((registro) => registro.id === id).executar(parametros, {
        cadastros: c.banco, terminal, permitirCadastro: () => true, publicar: (resultado) => { publicado = resultado; },
      });
      assert.deepEqual(publicado,
        { estado: "recusado", motivo: "acesso_negado", permissao: "atribuir_perfil_administrador" }, id);
    }
  }
  assert.equal(c.documento(), antes);
});
