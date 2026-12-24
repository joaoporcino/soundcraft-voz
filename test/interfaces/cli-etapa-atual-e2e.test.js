import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const PASSAGEM = "passagem-de-som";

async function cli(banco, ...args) {
  let saida = "";
  const codigo = await executarCli([...args, "--json"], {
    cadastros: banco, terminal: TERMINAL,
    stdout: { write: (parte) => { saida += parte; } }, stderr: { write() {} },
  });
  return { codigo, ...JSON.parse(saida) };
}

const etapa = (banco, ...args) => cli(banco, "evento", "etapa", ...args);
const revisao = async (banco, evento) => {
  const { revisao: atual } = await etapa(banco, "listar", "--evento", evento);
  return ["--encarnacao", String(atual.encarnacao), "--revisao", String(atual.contador)];
};

const ARMAZENAMENTOS = {
  JSON: {
    criar: (pasta) => criarBancoJsonTeste(join(pasta, "banco.json")),
    reabrir: (pasta) => abrirBancoJsonTeste(join(pasta, "banco.json")),
  },
  SQLite: {
    criar: (pasta) => criarBancoLocalSQLite(join(pasta, "banco.sqlite"), { criar: true }),
    reabrir: (pasta) => criarBancoLocalSQLite(join(pasta, "banco.sqlite")),
    selecionar: (banco, id) => banco.eventos.registrarUltimoEvento(id),
  },
};

for (const [nome, armazenamento] of Object.entries(ARMAZENAMENTOS)) {
  test(`${nome}: evento nasce em passagem de som e a etapa atual segue só o pedido explícito`, async (t) => {
    const pasta = mkdtempSync(join(tmpdir(), "soundcraft-etapa-atual-"));
    let banco = armazenamento.criar(pasta);
    t.after(() => {
      banco.fechar?.();
      rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    });
    const selecionar = async (id) => (armazenamento.selecionar
      ? armazenamento.selecionar(banco, id) : cli(banco, "evento", "selecionar", "--id", id));
    for (const id of ["ensaio", "culto"]) banco.eventos.criarEvento({ id, ...(armazenamento.selecionar ? {} : { nome: id }) });

    assert.equal((await etapa(banco, "atual")).motivo, "sem_evento_atual");
    assert.equal((await etapa(banco, "trocar", "--id", PASSAGEM)).motivo, "sem_evento_atual");
    await selecionar("ensaio");
    const inicial = await etapa(banco, "atual");
    assert.deepEqual(inicial.etapa, { id: PASSAGEM, evento: "ensaio", nome: "Passagem de som" });
    assert.match(inicial.efeito, /perfis da participação/);

    // A opção antiga não existe mais: o pedido é recusado sem gravar.
    const comAcesso = await executarCli(["evento", "etapa", "criar", "--evento", "ensaio", "--id", "coral",
      "--nome", "Coral", "--acesso", "restrito", ...await revisao(banco, "ensaio")], {
      cadastros: banco, terminal: TERMINAL, stdout: { write() {} }, stderr: { write() {} },
    });
    assert.equal(comAcesso, 2);
    const criada = await etapa(banco, "criar", "--evento", "ensaio", "--id", "coral", "--nome", "Coral",
      ...await revisao(banco, "ensaio"));
    assert.deepEqual(criada.etapa, { id: "coral", evento: "ensaio", nome: "Coral" });
    assert.equal((await etapa(banco, "atual")).etapa.id, PASSAGEM);
    assert.equal((await etapa(banco, "trocar", "--id", "banda")).motivo, "etapa_nao_encontrada");
    assert.equal((await etapa(banco, "trocar", "--id", "coral", "--evento", "culto")).motivo, "evento_nao_e_o_atual");
    const trocada = await etapa(banco, "trocar", "--id", "coral");
    assert.equal(trocada.estado, "etapa_trocada");
    assert.match(trocada.efeito, /perfis da participação/);
    assert.equal((await etapa(banco, "trocar", "--id", "coral")).estado, "inalterada");

    banco.fechar?.();
    banco = armazenamento.reabrir(pasta);
    assert.equal((await etapa(banco, "atual")).etapa.id, "coral");
    assert.equal((await etapa(banco, "listar", "--evento", "ensaio")).etapaAtual, "coral");
    assert.equal((await etapa(banco, "excluir", "--evento", "ensaio", "--id", "coral",
      ...await revisao(banco, "ensaio"))).motivo, "etapa_atual_em_uso");
    for (const [acao, extras, motivo] of [
      ["criar", ["--nome", "Outra"], "etapa_ja_existe"],
      ["renomear", ["--nome", "Outra"], "etapa_inicial_fixa"],
      ["excluir", [], "etapa_inicial_fixa"],
    ]) {
      const resposta = await etapa(banco, acao, "--evento", "ensaio", "--id", PASSAGEM, ...extras,
        ...await revisao(banco, "ensaio"));
      assert.deepEqual([resposta.codigo, resposta.motivo], [1, motivo], acao);
    }
    // Selecionar de novo o evento atual não muda a etapa; sair dele e voltar começa em passagem de som.
    await selecionar("ensaio");
    assert.equal((await etapa(banco, "atual")).etapa.id, "coral");
    await selecionar("culto");
    await selecionar("ensaio");
    assert.equal((await etapa(banco, "atual")).etapa.id, PASSAGEM);
  });
}

test("JSON: evento encerrado, ocorrência seguinte e acesso antigo ignorado e retirado", async (t) => {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-etapa-hora-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  let agora = Date.parse("2026-12-24T10:00:00Z");
  const relogio = { agora: () => agora, fuso: () => "UTC" };
  const arquivo = join(pasta, "banco.json");
  const banco = criarBancoJsonTeste(arquivo, { relogio });
  banco.eventos.criarEvento({ id: "culto", nome: "Culto" });
  for (const [id, inicio, fim] of [["manha", "10:00", "11:00"], ["noite", "19:00", "20:00"]]) {
    banco.calendario.criarOcorrencia({ id, evento: "culto", inicio: `2026-12-24T${inicio}`, fim: `2026-12-24T${fim}` });
  }
  await etapa(banco, "criar", "--evento", "culto", "--id", "coral", "--nome", "Coral", ...await revisao(banco, "culto"));
  const trocar = () => etapa(banco, "trocar", "--id", "coral");

  assert.equal((await trocar()).estado, "etapa_trocada");
  const gravado = readFileSync(arquivo, "utf8");
  agora = Date.parse("2026-12-24T19:30:00Z");
  // Entre as duas ocorrências o culto deixou de ser o atual: a segunda começa em passagem de som, só na leitura.
  assert.equal((await etapa(banco, "atual")).etapa.id, PASSAGEM);
  assert.equal(readFileSync(arquivo, "utf8"), gravado);

  await trocar();
  assert.equal((await cli(banco, "evento", "encerrar")).estado, "evento_encerrado");
  assert.equal((await trocar()).motivo, "sem_evento_atual");
  assert.equal((await etapa(banco, "atual")).motivo, "sem_evento_atual");
  assert.throws(() => banco.etapas.atual("culto"));
  await cli(banco, "evento", "selecionar", "--id", "culto");
  assert.equal((await etapa(banco, "atual")).etapa.id, PASSAGEM);

  const documento = JSON.parse(readFileSync(arquivo, "utf8"));
  documento.cadastros.eventos[0].etapas[0].acesso = "restrito";
  writeFileSync(arquivo, JSON.stringify(documento));
  const antiga = await etapa(banco, "consultar", "--evento", "culto", "--id", "coral");
  assert.deepEqual(antiga.etapa, { id: "coral", evento: "culto", nome: "Coral" });
  assert.match(antiga.efeito, /perfis da participação/);
  assert.match(readFileSync(arquivo, "utf8"), /"acesso": *"restrito"/);
  const renomeada = await etapa(banco, "renomear", "--evento", "culto", "--id", "coral", "--nome", "Coro",
    ...await revisao(banco, "culto"));
  assert.equal(renomeada.estado, "alterada");
  assert.doesNotMatch(readFileSync(arquivo, "utf8"), /"acesso": *"restrito"/);
});
