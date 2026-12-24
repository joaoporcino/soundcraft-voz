import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { recuperarAdministradorDoEvento } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { TERMINAL } from "../fixtures/terminal.js";

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-etapas-"));
  const arquivo = join(pasta, "local.sqlite");
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  t.after(() => { banco.fechar(); rmSync(pasta, { force: true, recursive: true }); });
  banco.pessoas.cadastrarPessoa({ id: "tecnico", nome: "Operador fictício" });
  banco.pessoas.cadastrarPessoa({ id: "outra-pessoa", nome: "Pessoa fictícia" });
  banco.equipamentos.cadastrarEquipamento({
    id: "mesa", tipo: "mesa", nome: "Mesa", portas: [{ codigo: "aux", nome: "AUX", funcaoAudio: "saida" }],
  });
  banco.conexaoMesa.salvar({ mesa: "mesa", endereco: "127.0.0.1:10001", adapter: "fork-fixado", revisao: 0 });
  for (const evento of ["ensaio", "outro"]) {
    banco.eventos.criarEvento({ id: evento });
    recuperarAdministradorDoEvento({ banco, evento, pessoa: "tecnico" });
  }
  banco.eventos.registrarUltimoEvento("ensaio");
  return { banco, arquivo };
}

async function executar(banco, operadorLocal, ...args) {
  let stdout = "";
  const codigo = await executarCli([...args, "--json"], {
    cadastros: banco, terminal: operadorLocal ? TERMINAL : undefined,
    stdout: { write: (parte) => { stdout += parte; } },
    stderr: { write() {} },
  });
  return { codigo, resultado: stdout ? JSON.parse(stdout) : undefined };
}

async function etapa(banco, evento, acao, ...args) {
  return (await executar(banco, "tecnico", "evento", "etapa", acao, "--evento", evento, ...args)).resultado;
}

function versaoAnterior(arquivo) {
  const db = new DatabaseSync(arquivo);
  try {
    db.exec("DROP TABLE evento_etapa_acesso_local; DROP TABLE evento_etapa_atual_local; DROP TABLE evento_etapa_local; DROP TABLE patch_mesa_local; PRAGMA user_version=3");
    db.prepare("UPDATE _soundcraft_identidade SET identidade = ?, versao = 3").run("soundcraft-banco-local-v3");
  } finally { db.close(); }
}

function comRevisao({ revisao }) {
  return ["--encarnacao", String(revisao.encarnacao), "--revisao", String(revisao.contador)];
}

test("CLI cadastra, renomeia e exclui etapa pelo ID do evento com revisão e persistência", async (t) => {
  const { banco, arquivo } = preparar(t);
  banco.fechar();
  versaoAnterior(arquivo);
  const legado = criarBancoLocalSQLite(arquivo);
  try {
    const inicial = await etapa(legado, "ensaio", "listar");
    assert.deepEqual(inicial.etapas.map(({ id, acesso }) => [id, acesso]), [["passagem-de-som", "liberado"]]);
    assert.equal(legado.db.prepare("PRAGMA user_version").get().user_version, 3);
    const passagem = ["--id", "passagem"];
    const criada = await etapa(legado, "ensaio", "criar", ...passagem, "--nome", "Passagem",
      "--acesso", "liberado", ...comRevisao(inicial));
    assert.equal(criada.estado, "alterada");
    assert.equal(criada.revisao.contador, inicial.revisao.contador + 1);
    assert.equal(legado.db.prepare("PRAGMA user_version").get().user_version, 6);
    assert.equal((await etapa(legado, "outro", "consultar", ...passagem)).motivo, "etapa_nao_encontrada");
    assert.equal((await etapa(legado, "ensaio", "renomear", ...passagem, "--nome", "Teste",
      ...comRevisao(inicial))).motivo, "conflito_revisao");
    const alterada = await etapa(legado, "ensaio", "renomear", ...passagem, "--nome", "Passagem de som",
      ...comRevisao(criada));
    assert.equal(alterada.etapa.nome, "Passagem de som");
    assert.equal(legado.conexaoMesa.consultar("mesa").endereco, "127.0.0.1:10001");
    assert.equal(legado.eventos.consultarUltimoEvento(), "ensaio");
    assert.equal((await executar(legado, "tecnico", "evento", "excluir", "--id", "ensaio")).codigo, 1);
  } finally { legado.fechar(); }

  const reaberto = criarBancoLocalSQLite(arquivo);
  try {
    const cadastrada = await etapa(reaberto, "ensaio", "consultar", "--id", "passagem");
    assert.deepEqual(cadastrada.etapa,
      { id: "passagem", evento: "ensaio", nome: "Passagem de som", acesso: "liberado" });
    assert.equal((await etapa(reaberto, "ensaio", "excluir", "--id", "passagem", ...comRevisao(cadastrada))).estado, "alterada");
    assert.deepEqual((await etapa(reaberto, "ensaio", "listar")).etapas.map(({ id }) => id), ["passagem-de-som"]);
  } finally { reaberto.fechar(); }
});

test("falha na revisão da etapa desfaz migração e escrita do cadastro", async (t) => {
  const { banco, arquivo } = preparar(t);
  banco.fechar();
  versaoAnterior(arquivo);
  const legado = criarBancoLocalSQLite(arquivo);
  try {
    const inicial = await etapa(legado, "ensaio", "listar");
    legado.db.exec(`CREATE TRIGGER falhar_revisao_etapa BEFORE UPDATE ON evento_revisao_experimental
      BEGIN SELECT RAISE(ABORT, 'falha simulada'); END`);
    const falha = await etapa(legado, "ensaio", "criar", "--id", "passagem", "--nome", "Passagem", "--acesso", "liberado",
      ...comRevisao(inicial));
    assert.deepEqual(falha, { estado: "recusado", motivo: "falha_persistencia" });
    assert.equal(legado.db.prepare("PRAGMA user_version").get().user_version, 3);
    assert.equal(legado.db.prepare("SELECT name FROM sqlite_schema WHERE name = ?").get("evento_etapa_local"), undefined);
    assert.deepEqual(await etapa(legado, "ensaio", "listar"), inicial);
  } finally { legado.fechar(); }
});

test("troca simulada usa posições explícitas, tenta após falha e mantém a última etapa confirmada", async (t) => {
  const { banco, arquivo } = preparar(t);
  const inicial = await etapa(banco, "ensaio", "listar");
  const anterior = await etapa(banco, "ensaio", "criar", "--id", "passagem", "--nome", "Passagem", "--acesso", "liberado",
    ...comRevisao(inicial));
  const destino = await etapa(banco, "ensaio", "criar", "--id", "show", "--nome", "Show", "--acesso", "restrito",
    ...comRevisao(anterior));
  const cenario = join(dirname(arquivo), "cenario.json");
  const configuracoes = [
    { posicao: 30, mesa: "mesa", tipo: "snapshot", referencia: "final", resultado: "observado" },
    { posicao: 10, mesa: "mesa", tipo: "cue", referencia: "inicial", resultado: "observado" },
    { posicao: 20, mesa: "mesa", tipo: "cue", referencia: "falha", resultado: "falhou" },
  ];
  const gravar = () => writeFileSync(cenario, JSON.stringify({ formato: "soundcraft.simulacao_troca_etapa.v1", configuracoes }));
  gravar();
  const argumentos = ["evento", "etapa", "simular-troca", "--evento", "ensaio", "--id", "show",
    "--anterior", "passagem", "--arquivo", cenario];
  const recusa = await executar(banco, undefined, ...argumentos);
  assert.equal(recusa.resultado.motivo, "acesso_negado");
  const { codigo, resultado } = await executar(banco, "tecnico", ...argumentos);
  assert.equal(codigo, 1);
  assert.equal(resultado.estado, "nao_confirmada");
  assert.equal(resultado.etapaConfirmada, "passagem");
  assert.deepEqual(resultado.tentativas.map(({ posicao, estado }) => [posicao, estado]),
    [[10, "observado"], [20, "falhou"], [30, "observado"]]);
  assert.deepEqual(resultado.efeitosObservados.map(({ referencia }) => referencia), ["inicial", "final"]);
  assert.deepEqual((await etapa(banco, "ensaio", "listar")).revisao, destino.revisao);

  configuracoes[2].resultado = "indeterminado";
  gravar();
  const indeterminado = (await executar(banco, "tecnico", ...argumentos)).resultado;
  assert.equal(indeterminado.etapaConfirmada, "passagem");
  assert.equal(indeterminado.tentativas.at(-1).posicao, 30);

  configuracoes[2].resultado = "observado";
  gravar();
  const completa = await executar(banco, "tecnico", ...argumentos);
  assert.equal(completa.codigo, 0);
  assert.equal(completa.resultado.etapaConfirmada, "show");
  assert.equal(completa.resultado.efeitosObservados.length, 3);

  configuracoes[2].posicao = 10;
  gravar();
  assert.deepEqual((await executar(banco, "tecnico", ...argumentos)).resultado,
    { estado: "recusado", motivo: "cenario_invalido" });
  assert.deepEqual((await etapa(banco, "ensaio", "listar")).revisao, destino.revisao);
});
