import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { recuperarAdministradorDoEvento } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { TERMINAL } from "../fixtures/terminal.js";

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-admin-acl-"));
  const arquivo = join(pasta, "local.json");
  const banco = criarBancoJsonTeste(arquivo);
  t.after(() => rmSync(pasta, { force: true, recursive: true }));
  banco.pessoas.cadastrarPessoa({ id: "tecnico", nome: "Operador fictício" });
  banco.pessoas.cadastrarPessoa({ id: "dirigente", nome: "Dirigente fictício" });
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "m", nome: "Músico" });
  banco.pessoas.cadastrarPapel({ id: "dirigente", codigo: "d", nome: "Dirigente" });
  banco.equipamentos.cadastrarEquipamento({
    id: "mesa", tipo: "mesa", nome: "Mesa", portas: [{ codigo: "aux", nome: "AUX", funcaoAudio: "saida" }],
  });
  banco.eventos.criarEvento({
    id: "ensaio", nome: "Evento ensaio",
    participantes: [{ id: "ensaio-dirigente", evento: "ensaio", pessoa: "dirigente", papeis: ["dirigente"] }],
    usosEquipamento: [{ id: "uso", evento: "ensaio", equipamento: "mesa" }],
  });
  banco.eventos.criarEvento({ id: "outro", nome: "Evento outro" });
  return { banco, arquivo };
}

async function cli(banco, operadorLocal, ...args) {
  let stdout = "";
  let stderr = "";
  const codigo = await executarCli([...args, "--json"], {
    cadastros: banco, terminal: operadorLocal ? TERMINAL : undefined,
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
  const consulta = await como("tecnico", "consultar", "--papel", "musico");
  const iniciais = ["mute_envio_mesa", "nivel_envio_mesa"].map(permissao => ({ permissao, alcance: "proprio_retorno" }));
  assert.deepEqual(consulta.resultado, { estado: "consultado", regras: iniciais, revisao: 0 });
  const alvo = ["--evento", "ensaio", "--papel", "musico", "--permissao", "mute_envio_mesa", "--alcance", "fixo", "--mesa", "mesa", "--canal", "ch.0"];
  assert.equal((await como("tecnico", "conceder", ...alvo, "--revisao", "0")).resultado.motivo, "escopo_invalido");
  const alterar = (acao, revisao) => como("tecnico", acao, ...alvo, "--saida", "aux.0", "--revisao", revisao);
  assert.deepEqual((await alterar("conceder", "0")).resultado, { estado: "alterada", revisao: 1 });
  assert.equal((await alterar("conceder", "0")).resultado.motivo, "conflito_revisao");
  assert.deepEqual((await alterar("conceder", "1")).resultado, { estado: "inalterada", revisao: 1 });
  const lido = await como("tecnico", "consultar", "--papel", "musico");
  assert.deepEqual(lido.resultado.regras.filter(regra => regra.evento), [{
    evento: "ensaio", permissao: "mute_envio_mesa", alcance: "fixo", mesa: "mesa", canal: "ch.0", saida: "aux.0",
  }]);
  banco.eventos.registrarUltimoEvento("outro");
  assert.deepEqual((await alterar("revogar", "1")).resultado, { estado: "alterada", revisao: 2 });
  const reaberto = abrirBancoJsonTeste(arquivo);
  assert.deepEqual((await cli(reaberto, "tecnico", "acl", "consultar", "--papel", "musico")).resultado,
    { estado: "consultado", regras: iniciais, revisao: 2 });
});

test("CLI protege a autoridade administrativa e o instalador recupera o evento sem administrador ativo", async (t) => {
  const { banco } = preparar(t);
  banco.eventos.registrarUltimoEvento("ensaio");
  const como = (operador, ...args) => cli(banco, operador, ...args);
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "tecnico" }), true);
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "dirigente" }), false);
  assert.deepEqual((await como("tecnico", "acl", "revogar", "--papel", "administrador", "--permissao", "todas",
    "--alcance", "qualquer", "--revisao", "0")).resultado, { estado: "alterada", revisao: 1 });
  assert.deepEqual((await como("tecnico", "acl", "consultar", "--papel", "administrador")).resultado.regras, []);
  assert.equal((await como("tecnico", "papel", "excluir", "--id", "administrador")).resultado.motivo, "ultimo_administrador");
  assert.equal((await como("tecnico", "pessoa", "inativar", "--id", "tecnico")).resultado.motivo, "ultimo_administrador");
  assert.equal((await como("tecnico", "evento", "remover-participante", "--id", "ensaio", "--pessoa", "tecnico"))
    .resultado.motivo, "ultimo_administrador");
  banco.pessoas.inativarPessoa("tecnico");
  // Sem administrador ativo na escala, o terminal continua administrando.
  assert.equal((await como("tecnico", "acl", "consultar", "--papel", "musico")).resultado.estado, "consultado");
  assert.equal(recuperarAdministradorDoEvento({ banco, evento: "ensaio", pessoa: "dirigente" }), true);
  assert.equal((await como("dirigente", "acl", "consultar", "--papel", "musico")).resultado.estado, "consultado");
});

test("CLI lista alcances do catálogo e recusa combinações inválidas sem gravar", async (t) => {
  const { banco, arquivo } = preparar(t);
  const executar = (...args) => cli(banco, "tecnico", "acl", ...args);
  assert.match((await cli(banco, undefined, "acl", "permissoes")).stderr, /Operação negada/);
  const { permissoes } = (await executar("permissoes")).resultado;
  const alcances = (id) => {
    const item = permissoes.find(({ permissao }) => permissao === id);
    assert.ok(item.casoDeUso && item.descricao);
    return item.alcances;
  };
  assert.deepEqual(alcances("mute_envio_mesa"), ["qualquer", "fixo", "proprio_canal", "proprio_retorno"]);
  assert.deepEqual(alcances("nivel_canal_mesa"), ["qualquer", "fixo", "proprio_canal"]);
  assert.deepEqual(alcances("controles_saida_mesa"), ["qualquer", "fixo", "proprio_retorno"]);
  assert.deepEqual(alcances("controles_fx_mesa"), ["qualquer", "fixo"]);
  assert.deepEqual(alcances("controles_gerais_mesa"), ["qualquer", "fixo"]);
  assert.deepEqual(alcances("grupo_mute_mesa"), ["qualquer", "fixo"]);
  assert.deepEqual(alcances("gestao_evento_criar"), ["qualquer"]);
  assert.deepEqual(alcances("todas"), ["qualquer"]);
  assert.deepEqual(alcances("atribuir_perfil_administrador"), ["qualquer"]);
  const alterar = (permissao, alcance, ...args) => executar("conceder", "--papel", "dirigente",
    "--permissao", permissao, "--alcance", alcance, "--revisao", "0", ...args);
  for (const [permissao, alcance] of [["todas", "fixo"], ["gestao_evento_criar", "proprio_retorno"],
    ["controles_saida_mesa", "proprio_canal"], ["mute_envio_mesa", "desconhecido"]]) {
    assert.equal((await alterar(permissao, alcance)).resultado.motivo, "alcance_invalido");
  }
  assert.equal((await alterar("nivel_canal_mesa", "qualquer", "--mesa", "mesa")).resultado.motivo, "escopo_invalido");
  assert.equal(banco.acesso.revisaoAtual(), 0);
  assert.deepEqual((await alterar("nivel_canal_mesa", "proprio_canal")).resultado, { estado: "alterada", revisao: 1 });
  assert.equal((await alterar("atribuir_perfil_administrador", "qualquer")).resultado.motivo, "conflito_revisao");
  const consulta = await cli(abrirBancoJsonTeste(arquivo), "tecnico", "acl", "consultar", "--papel", "dirigente");
  assert.deepEqual(consulta.resultado.regras.filter(r => r.permissao === "nivel_canal_mesa"),
    [{ permissao: "nivel_canal_mesa", alcance: "proprio_canal" }]);
  assert.equal(consulta.resultado.regras.some(r => r.permissao === "atribuir_perfil_administrador"), false);
  const dar = ["--papel", "dirigente", "--permissao", "atribuir_perfil_administrador", "--alcance", "qualquer"];
  assert.deepEqual((await executar("conceder", ...dar, "--revisao", "1")).resultado, { estado: "alterada", revisao: 2 });
  assert.deepEqual((await executar("revogar", ...dar, "--revisao", "2")).resultado, { estado: "alterada", revisao: 3 });
  assert.deepEqual((await executar("revogar", ...dar, "--revisao", "3")).resultado, { estado: "inalterada", revisao: 3 });
  assert.equal((await executar("consultar", "--papel", "dirigente")).resultado.regras
    .some(r => r.permissao === "atribuir_perfil_administrador"), false);
});

test("CLI administra separadamente a leitura de campos básicos das consultas por voz", async (t) => {
  const { banco } = preparar(t);
  const executar = (...args) => cli(banco, "tecnico", "acl", ...args);
  const { permissoes } = (await executar("permissoes")).resultado;
  assert.deepEqual(permissoes.find(({ permissao }) => permissao === "ler_pessoa_nome").alcances, ["qualquer"]);
  const alvo = ["--papel", "dirigente", "--permissao", "ler_pessoa_nome", "--alcance", "qualquer"];
  assert.deepEqual((await executar("conceder", ...alvo, "--revisao", "0")).resultado, { estado: "alterada", revisao: 1 });
  assert.ok((await executar("consultar", "--papel", "dirigente")).resultado.regras
    .some(({ permissao }) => permissao === "ler_pessoa_nome"));
  assert.deepEqual((await executar("revogar", ...alvo, "--revisao", "1")).resultado, { estado: "alterada", revisao: 2 });
});
