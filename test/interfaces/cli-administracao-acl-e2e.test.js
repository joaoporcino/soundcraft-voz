import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { recuperarAdministradorDoEvento } from "../../src/aplicacao/perfis-iniciais.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-admin-acl-"));
  const arquivo = join(pasta, "local.sqlite");
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  t.after(() => { banco.fechar(); rmSync(pasta, { force: true, recursive: true }); });
  banco.pessoas.cadastrarPessoa({ id: "tecnico", nome: "Operador fictício" });
  banco.pessoas.cadastrarPessoa({ id: "dirigente", nome: "Dirigente fictício" });
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "m", nome: "Músico" });
  banco.pessoas.cadastrarPapel({ id: "dirigente", codigo: "d", nome: "Dirigente" });
  banco.equipamentos.cadastrarEquipamento({
    id: "mesa", tipo: "mesa", nome: "Mesa", portas: [{ codigo: "aux", nome: "AUX", funcaoAudio: "saida" }],
  });
  banco.eventos.criarEvento({
    id: "ensaio",
    participantes: [{ id: "ensaio-dirigente", evento: "ensaio", pessoa: "dirigente", papeis: ["dirigente"] }],
    usosEquipamento: [{ id: "uso", evento: "ensaio", equipamento: "mesa" }],
  });
  banco.eventos.criarEvento({ id: "outro" });
  return { banco, arquivo };
}

async function cli(banco, operadorLocal, ...args) {
  let stdout = "";
  let stderr = "";
  const codigo = await executarCli([...args, "--json"], {
    cadastros: banco, operadorLocal,
    stdout: { write: (parte) => { stdout += parte; } },
    stderr: { write: (parte) => { stderr += parte; } },
  });
  return { codigo, stderr, resultado: stdout ? JSON.parse(stdout) : undefined };
}

test("CLI administra concessão no evento atual e preserva revisão, escopo e revogação após reabrir", async (t) => {
  const { banco, arquivo } = preparar(t);
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "tecnico" }), true);
  banco.eventos.registrarUltimoEvento("ensaio");
  const como = (operador, ...args) => cli(banco, operador, "acl", ...args);
  assert.match((await como(undefined, "consultar", "--papel", "musico")).stderr, /Operação negada/);
  assert.equal((await como("dirigente", "consultar", "--papel", "musico")).resultado.motivo, "acesso_negado");
  const consulta = await como("tecnico", "consultar", "--papel", "musico");
  assert.deepEqual(consulta.resultado, { estado: "consultado", evento: "ensaio", regras: [], revisao: 0 });
  const alvo = ["--evento", "ensaio", "--papel", "musico", "--permissao", "mute_envio_mesa", "--mesa", "mesa", "--canal", "ch.0"];
  assert.equal((await como("tecnico", "conceder", ...alvo, "--revisao", "0")).resultado.motivo, "escopo_invalido");
  const alterar = (acao, revisao) => como("tecnico", acao, ...alvo, "--saida", "aux.0", "--revisao", revisao);
  assert.deepEqual((await alterar("conceder", "0")).resultado, { estado: "alterada", revisao: 1 });
  assert.equal((await alterar("conceder", "0")).resultado.motivo, "conflito_revisao");
  assert.deepEqual((await alterar("conceder", "1")).resultado, { estado: "inalterada", revisao: 1 });
  const lido = await como("tecnico", "consultar", "--papel", "musico");
  assert.deepEqual(lido.resultado.regras, [{
    contexto: "ensaio", papel: "musico", permissao: "mute_envio_mesa", escopo: { mesa: "mesa", canal: "ch.0", saida: "aux.0" },
  }]);
  banco.eventos.registrarUltimoEvento("outro");
  assert.equal((await alterar("revogar", "1")).resultado.motivo, "acesso_negado");
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "outro", pessoa: "tecnico" }), true);
  assert.equal((await alterar("revogar", "1")).resultado.motivo, "evento_divergente");
  banco.eventos.registrarUltimoEvento("ensaio");
  assert.deepEqual((await alterar("revogar", "1")).resultado, { estado: "alterada", revisao: 2 });
  banco.fechar();
  const reaberto = criarBancoLocalSQLite(arquivo);
  t.after(() => reaberto.fechar());
  assert.deepEqual((await cli(reaberto, "tecnico", "acl", "consultar", "--papel", "musico")).resultado,
    { estado: "consultado", evento: "ensaio", regras: [], revisao: 2 });
  reaberto.fechar();
});

test("CLI protege a autoridade administrativa e o instalador recupera o evento sem administrador ativo", async (t) => {
  const { banco } = preparar(t);
  banco.eventos.registrarUltimoEvento("ensaio");
  const como = (operador, ...args) => cli(banco, operador, ...args);
  assert.equal((await como("dirigente", "evento", "adicionar-participante", "--id", "ensaio", "--pessoa", "dirigente",
    "--papel", "administrador")).resultado.motivo, "privilegio_protegido");
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "tecnico" }), true);
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "dirigente" }), false);
  assert.equal((await como("tecnico", "acl", "revogar", "--evento", "ensaio", "--papel", "administrador", "--permissao", "mute_canal_mesa",
    "--mesa", "mesa", "--canal", "ch.0", "--revisao", "0")).resultado.motivo, "privilegio_protegido");
  assert.equal((await como("tecnico", "papel", "excluir", "--id", "administrador")).resultado.motivo, "privilegio_protegido");
  assert.equal((await como("tecnico", "pessoa", "inativar", "--id", "tecnico")).resultado.motivo, "ultimo_administrador");
  assert.equal((await como("tecnico", "evento", "remover-participante", "--id", "ensaio", "--pessoa", "tecnico"))
    .resultado.motivo, "ultimo_administrador");
  banco.pessoas.inativarPessoa("tecnico");
  assert.equal((await como("tecnico", "acl", "consultar", "--papel", "musico")).resultado.motivo, "acesso_negado");
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "dirigente" }), true);
  assert.equal((await como("dirigente", "acl", "consultar", "--papel", "musico")).resultado.estado, "consultado");
});
