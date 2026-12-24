import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

const soundcraft = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-lote-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const id of ["cantor", "baixista", "administrador"]) {
    banco.pessoas.cadastrarPapel({ id, codigo: id, nome: id });
  }
  banco.pessoas.cadastrarPessoa({ id: "ana", nome: "Ana", papeis: ["cantor"] });
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "Bia", papeis: ["cantor", "baixista"] });
  banco.pessoas.cadastrarPessoa({ id: "caio", nome: "Caio", papeis: [] });
  banco.pessoas.cadastrarPessoa({ id: "ivo", nome: "Ivo", papeis: [] });
  banco.pessoas.inativarPessoa("ivo");
  for (const id of ["mic", "baixo", "velho"]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "microfone", nome: id,
      portas: [{ codigo: "xlr", nome: "xlr", funcaoAudio: "saida" }] });
  }
  banco.equipamentos.inativarEquipamento("velho");
  banco.equipes.criarEquipe({ id: "louvor", codigo: "lv", nome: "Louvor" });
  banco.eventos.criarEvento({ id: "culto", nome: "Culto",
    participantes: [{ id: "culto-caio", evento: "culto", pessoa: "caio", papeis: ["administrador"] }] });
  banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio" });

  function cli(comando, opcoes = {}) {
    const argumentos = [...comando.split(" "), ...Object.entries(opcoes).flatMap(([nome, valor]) =>
      [`--${nome}`, valor]), "--json"];
    const ambiente = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_REGISTRO: "" };
    return new Promise((resolver) => {
      execFile(process.execPath, [soundcraft, ...argumentos],
        { encoding: "utf8", env: ambiente, signal: t.signal }, (erro, stdout, stderr) => {
          resolver({ codigo: erro ? erro.code : 0, resultado: stdout ? JSON.parse(stdout) : null, stderr });
        });
    });
  }
  return { cli, banco: () => abrirBancoJsonTeste(arquivo), texto: () => readFileSync(arquivo, "utf8") };
}

async function vinculado(c, comando, opcoes, adicionados, removidos = []) {
  const r = await c.cli(comando, opcoes);
  assert.equal(r.codigo, 0, `${comando}: ${JSON.stringify(r.resultado)} ${r.stderr}`);
  assert.deepEqual([r.resultado.adicionados, r.resultado.removidos], [adicionados, removidos]);
  assert.equal(r.resultado.estado, adicionados.length + removidos.length ? "vinculado" : "inalterado");
  return r.resultado;
}

async function recusado(c, comando, opcoes, motivo, id) {
  const antes = c.texto();
  const r = await c.cli(comando, opcoes);
  assert.equal(r.codigo, 1, `${comando}: ${JSON.stringify(r.resultado)}`);
  assert.match(r.resultado.motivo, motivo);
  assert.equal(r.resultado.id, id);
  assert.equal(c.texto(), antes);
}

test("pessoa e evento gravam no mesmo lugar pelos dois lados, com papel habitual e sem repetir",
  { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
    const c = preparar(t);
    const r = await vinculado(c, "evento vincular-pessoas", { id: "culto", adicionar: "ana,bia,caio", "papel-habitual": "true" },
      ["ana", "bia"]);
    assert.deepEqual(r.papeis, [{ id: "ana", papeis: ["cantor"] }, { id: "bia", papeis: [] }]);
    await vinculado(c, "pessoa vincular-eventos", { id: "ana", adicionar: "ensaio,culto" }, ["ensaio"]);
    assert.deepEqual(c.banco().eventos.consultarEvento("ensaio").participantes,
      [{ id: "ensaio-ana", evento: "ensaio", pessoa: "ana", papeis: [] }]);
    const antes = c.texto();
    await vinculado(c, "evento vincular-pessoas", { id: "culto", adicionar: "ana" }, []);
    const semCarimbo = (texto) => texto.replace(/"ultimoPedidoEm": "[^"]*"/u, "");
    assert.equal(semCarimbo(c.texto()), semCarimbo(antes));
    await vinculado(c, "pessoa vincular-eventos", { id: "ana", remover: "culto,ensaio" }, [], ["culto", "ensaio"]);
    assert.deepEqual(c.banco().eventos.consultarEvento("culto").participantes.map(({ pessoa }) => pessoa), ["caio", "bia"]);
  });

test("sem --id o cadastro deriva o ID do nome, o código o segue e a colisão é recusada sem gravar",
  { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
    const c = preparar(t);
    const criar = async (comando, opcoes) => {
      const r = await c.cli(comando, opcoes);
      assert.equal(r.codigo, 0, `${comando}: ${JSON.stringify(r.resultado)} ${r.stderr}`);
      return r.resultado;
    };
    assert.equal((await criar("pessoa cadastrar", { nome: "João d'Ávila" })).pessoa.id, "joao-d-avila");
    assert.deepEqual((await criar("papel cadastrar", { nome: "Técnico de Som" })).papel,
      { id: "tecnico-de-som", codigo: "tecnico-de-som", nome: "Técnico de Som" });
    const equipe = (await criar("equipe criar", { nome: "Mídia" })).equipe;
    assert.deepEqual([equipe.id, equipe.codigo], ["midia", "midia"]);
    assert.equal((await criar("evento criar", { nome: "Vigília" })).evento.id, "vigilia");
    assert.equal((await criar("equipamento cadastrar", { nome: "Violão", tipo: "instrumento", porta: "p10",
      "funcao-audio": "saida" })).equipamento.id, "violao");
    for (const [comando, nome, motivo] of [["pessoa cadastrar", "ANA", "id_duplicado"],
      ["evento criar", "!!!", "nome_invalido"], ["papel cadastrar", "Administrador", "privilegio_protegido"]]) {
      const antes = c.texto();
      const r = await c.cli(comando, { nome });
      assert.deepEqual([r.codigo, r.resultado.motivo], [1, comando === "papel cadastrar" ? "id_duplicado" : motivo]);
      assert.equal(c.texto(), antes);
    }
  });

test("lote com ID inexistente, inativo ou protegido não grava nada e aponta o ID",
  { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
    const c = preparar(t);
    await recusado(c, "evento vincular-pessoas", { id: "culto", adicionar: "ana,ivo" }, /inativo/u, "ivo");
    await recusado(c, "evento vincular-pessoas", { id: "culto", adicionar: "ana", remover: "caio" },
      /ultimo_administrador/u, "caio");
    await recusado(c, "pessoa vincular-eventos", { id: "ana", adicionar: "ensaio,fantasma" }, /não encontrado/u, "fantasma");
    await recusado(c, "pessoa vincular-equipamentos", { id: "ana", adicionar: "mic,velho" }, /inativo/u, "velho");
    await recusado(c, "equipamento vincular-pessoas", { id: "mic", adicionar: "ana,ivo" }, /inativo/u, "ivo");
    await recusado(c, "pessoa vincular-papeis", { id: "ana", adicionar: "baixista,administrador" },
      /privilegio_protegido/u, "administrador");
    await recusado(c, "papel vincular-pessoas", { id: "administrador", adicionar: "ana" },
      /privilegio_protegido/u, "administrador");
    await recusado(c, "equipe vincular-pessoas", { id: "louvor", adicionar: "ana,fantasma" }, /não encontrado/u, "fantasma");
    await recusado(c, "pessoa vincular-equipes", { id: "ivo", adicionar: "louvor" }, /inativo/u, "louvor");
    await recusado(c, "evento definir-papeis", { evento: "culto", pessoa: "caio", papeis: "cantor,fantasma" },
      /não encontrado/u, "fantasma");
    await recusado(c, "pessoa vincular-equipamentos", { id: "ana", adicionar: "mic", remover: "mic" },
      /alteracao_invalida/u, undefined);
    await recusado(c, "pessoa vincular-equipamentos", { id: "ana" }, /alteracao_invalida/u, undefined);
  });

test("equipamento, papel e equipe gravam pelos dois lados e os papéis do evento preservam o administrador",
  { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
    const c = preparar(t);
    await vinculado(c, "pessoa vincular-equipamentos", { id: "ana", adicionar: "mic,baixo" }, ["mic", "baixo"]);
    await vinculado(c, "equipamento vincular-pessoas", { id: "mic", adicionar: "bia", remover: "ana" }, ["bia"], ["ana"]);
    assert.deepEqual(c.banco().pessoas.consultarPessoa("ana").equipamentos, ["baixo"]);
    assert.deepEqual(c.banco().pessoas.consultarPessoa("bia").equipamentos, ["mic"]);
    await vinculado(c, "pessoa vincular-papeis", { id: "caio", adicionar: "cantor" }, ["cantor"]);
    await vinculado(c, "papel vincular-pessoas", { id: "baixista", adicionar: "caio", remover: "bia" }, ["caio"], ["bia"]);
    assert.deepEqual(c.banco().pessoas.consultarPessoa("caio").papeis, ["cantor", "baixista"]);
    await vinculado(c, "equipe vincular-pessoas", { id: "louvor", adicionar: "ana,bia" }, ["ana", "bia"]);
    await vinculado(c, "pessoa vincular-equipes", { id: "ana", remover: "louvor" }, [], ["louvor"]);
    assert.deepEqual(c.banco().equipes.consultarEquipe("louvor").integrantes, [{ pessoa: "bia", papeis: [] }]);
    const papeis = () => c.banco().eventos.consultarEvento("culto").participantes[0].papeis;
    await vinculado(c, "evento definir-papeis", { evento: "culto", pessoa: "caio", papeis: "cantor,baixista" },
      ["cantor", "baixista"]);
    await vinculado(c, "evento definir-papeis", { evento: "culto", pessoa: "caio", papeis: "cantor" }, [], ["baixista"]);
    await vinculado(c, "evento definir-papeis", { evento: "culto", pessoa: "caio" }, [], ["cantor"]);
    assert.deepEqual(papeis(), ["administrador"]);
  });

test("lote recusa vínculo repetido com inativo nos dois sentidos e permite retirar",
  { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
    const c = preparar(t);
    const banco = c.banco();
    banco.pessoas.associarOpcaoEquipamento("ana", "mic");
    banco.equipes.adicionarIntegrante("louvor", "ana", []);
    banco.eventos.adicionarParticipante("culto", { id: "p-ana", pessoa: "ana", papeis: ["cantor"] });
    banco.pessoas.inativarPessoa("ana");
    for (const [tipo, plural, id] of [
      ["papel", "papeis", "cantor"], ["equipe", "equipes", "louvor"],
      ["equipamento", "equipamentos", "mic"], ["evento", "eventos", "culto"],
    ]) {
      await recusado(c, tipo + " vincular-pessoas", { id, adicionar: "ana" }, /inativo/u, "ana");
      await recusado(c, "pessoa vincular-" + plural, { id: "ana", adicionar: id }, /inativo/u, id);
    }
    await recusado(c, "evento vincular-pessoas", { id: "culto", adicionar: "bia,ana" }, /inativo/u, "ana");
    await vinculado(c, "evento vincular-pessoas", { id: "culto", remover: "ana" }, [], ["ana"]);
    banco.pessoas.reativarPessoa("ana");
    banco.equipamentos.inativarEquipamento("mic");
    await recusado(c, "pessoa vincular-equipamentos", { id: "ana", adicionar: "mic" }, /inativo/u, "mic");
    await recusado(c, "equipamento vincular-pessoas", { id: "mic", adicionar: "ana" }, /inativo/u, "ana");
    await vinculado(c, "pessoa vincular-equipamentos", { id: "ana", remover: "mic" }, [], ["mic"]);
  });

test("definir papéis de pessoa inativa permite retirar e recusa acrescentar sem gravar", async (t) => {
  const c = preparar(t);
  const banco = c.banco();
  banco.eventos.adicionarParticipante("culto", { id: "p-ana", pessoa: "ana", papeis: ["cantor"] });
  banco.pessoas.inativarPessoa("ana");
  const dados = { evento: "culto", pessoa: "ana" };
  await recusado(c, "evento definir-papeis", { ...dados, papeis: "baixista" }, /inativo/u, "ana");
  await vinculado(c, "evento definir-papeis", dados, [], ["cantor"]);
});
