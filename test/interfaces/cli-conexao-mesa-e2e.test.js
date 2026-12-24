import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

const executar = promisify(execFile);
const cli = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const alvo = "ui24r-teste";
const evento = "ensaio";
const regra = { papel: "op", permissao: "restaurar", contexto: evento, escopo: { mesa: alvo } };

async function preparar(t, legado = false) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-conexao-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = join(pasta, legado ? "banco.sqlite" : "banco.json");
  const banco = legado ? criarBancoLocalSQLite(arquivo, { criar: true }) : criarBancoJsonTeste(arquivo);
  try {
    banco.equipamentos.cadastrarEquipamento({
      id: alvo, tipo: "mesa_digital", nome: "Ui24R",
      portas: [{ codigo: "AUX3", nome: "AUX3", funcaoAudio: "saida" }],
    });
    banco.eventos.criarEvento({
      // Só o banco JSON grava o nome do evento.
      id: evento, ...(banco.eventos.atualizarEvento ? { nome: `Evento ${evento}` } : {}), usosEquipamento: [{ id: "uso", evento, equipamento: alvo }],
    });
    banco.acesso.conceder(regra);
    // Equivale ao esquema anterior da reconstrução, com o cadastro e a ACL já preenchidos.
    if (legado) banco.db.exec("DROP TABLE evento_etapa_acesso_local; DROP TABLE evento_etapa_atual_local; DROP TABLE conexao_mesa_local; DROP TABLE evento_etapa_local; DROP TABLE patch_mesa_local; UPDATE _soundcraft_identidade SET identidade = 'soundcraft-banco-local-v2', versao = 2; PRAGMA user_version = 2;");
  } finally {
    banco.fechar?.();
  }

  async function chamar(args, operador = "administrador-local") {
    const env = { ...process.env, SOUNDCRAFT_BANCO: arquivo };
    for (const chave of Object.keys(env)) if (chave.toUpperCase() === "SOUNDCRAFT_OPERADOR") delete env[chave];
    if (operador) env.SOUNDCRAFT_OPERADOR = operador;
    try {
      const { stdout } = await executar(process.execPath, [cli, ...args, "--json"], { env, windowsHide: true, signal: t.signal });
      return { codigo: 0, dados: JSON.parse(stdout) };
    } catch (erro) {
      if (!erro.stdout && erro.code === 1 && /Operação negada/.test(erro.stderr)) return { codigo: 1, dados: { estado: "acesso_negado" } };
      if (!erro.stdout) throw erro;
      return { codigo: erro.code, dados: JSON.parse(erro.stdout) };
    }
  }
  const salvar = (endereco, revisao, id = alvo) => ["instalacao", "conexao", "salvar", "--mesa", id,
    "--endereco", endereco, "--adapter", "fork-fixado", "--revisao", String(revisao)];
  const consultar = ["instalacao", "conexao", "consultar", "--mesa", alvo];
  // A janela é sempre consumida por inteiro e só conta a mesa que abriu dentro dela (`prazo_sem_open`).
  // Este cenário não mede tempo de abertura: a folga cobre a máquina carregada.
  const ler = ["observar", "--mesa", alvo, "--canal", "17", "--aux", "3", "--prazo-ms", "5000"];
  return { arquivo, chamar, salvar, consultar, ler };
}

test("CLI persiste a conexão da mesa, lê pelo ID e preserva vínculos e ACL depois da troca do endereço", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const { arquivo, chamar, salvar, consultar, ler } = await preparar(t);
  const chave = "i.16.aux.2.value";
  const inicial = criarMesaUiSimulada({ sobrescritas: { [chave]: 0.25 } });
  const seguinte = criarMesaUiSimulada({ sobrescritas: { [chave]: 0.75 } });
  t.after(() => inicial.close());
  t.after(() => seguinte.close());
  const enderecoInicial = "127.0.0.1:" + await inicial.listen();
  const enderecoNovo = "127.0.0.1:" + await seguinte.listen();
  assert.equal((await chamar(consultar)).dados.estado, "nao_encontrado");
  const patchVazio = await chamar(["instalacao", "patch", "consultar", "--mesa", alvo]);
  assert.deepEqual(patchVazio.dados.patch, { mesa: alvo, revisao: 0, rotas: [] });
  assert.equal((await chamar(salvar(enderecoInicial, 0))).dados.conexao.revisao, 1);
  const antes = await chamar(ler);
  assert.equal(antes.codigo, 0, JSON.stringify(antes.dados));
  assert.equal(antes.dados.alvo.mesa, alvo);
  assert.equal(antes.dados.observacoes.nivelEnvio.valor, 0.25);
  assert.equal((await chamar(salvar(enderecoNovo, 1))).dados.conexao.revisao, 2);
  assert.deepEqual((await chamar(consultar)).dados.conexao, {
    mesa: alvo, endereco: enderecoNovo, adapter: "fork-fixado", revisao: 2,
  });
  const depois = await chamar(ler);
  assert.equal(depois.codigo, 0, JSON.stringify(depois.dados));
  assert.equal(depois.dados.alvo.mesa, alvo);
  assert.equal(depois.dados.observacoes.nivelEnvio.valor, 0.75);
  assert.deepEqual([...inicial.comandos, ...seguinte.comandos], []);
  const banco = abrirBancoJsonTeste(arquivo);
  assert.equal(banco.eventos.consultarEvento(evento).usosEquipamento[0].equipamento, alvo);
  assert.equal(banco.equipamentos.consultarEquipamento(alvo).portas[0].codigo, "AUX3");
  assert.deepEqual(banco.acesso.listar({ papeis: ["op"], contexto: evento }), [regra]);
  assert.equal(banco.acesso.revisaoAtual(), 1);
});

test("CLI recusa endereço inválido, mesa ausente e revisão vencida", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const { chamar, salvar, consultar, ler } = await preparar(t);
  assert.equal((await chamar(salvar("256.2.3.4", 0))).dados.motivo, "endereco_invalido");
  assert.equal((await chamar(salvar("mesa.local", 0, "ausente"))).dados.motivo, "mesa_nao_encontrada_ou_inativa");
  assert.equal((await chamar(ler)).dados.motivo, "conexao_mesa_indisponivel");
  assert.equal((await chamar([...ler, "--endereco", "mesa.local"])).dados.motivo, "argumentos_invalidos");
  assert.equal((await chamar(salvar("mesa.local", 0))).codigo, 0);
  assert.equal((await chamar(salvar("outra.local", 0))).dados.motivo, "conflito_revisao");
  assert.equal((await chamar(consultar)).dados.conexao.endereco, "mesa.local");
});

test("falha durante migração da conexão desfaz versão e tabela sem alterar o equipamento", async (t) => {
  const { arquivo } = await preparar(t, true);
  const banco = criarBancoLocalSQLite(arquivo);
  try {
    banco.db.exec("CREATE TRIGGER falhar_meta BEFORE UPDATE ON _soundcraft_identidade BEGIN SELECT RAISE(ABORT, 'falha de teste'); END;");
    assert.throws(() => banco.conexaoMesa.salvar({ mesa: alvo, endereco: "mesa.local", adapter: "fork-fixado", revisao: 0 }), /falha de teste/);
    assert.equal(banco.db.prepare("PRAGMA user_version").get().user_version, 2);
    assert.equal(banco.db.prepare("SELECT name FROM sqlite_schema WHERE name = 'conexao_mesa_local'").get(), undefined);
    assert.equal(banco.equipamentos.consultarEquipamento(alvo).nome, "Ui24R");
    banco.db.exec("DROP TRIGGER falhar_meta");
  } finally {
    banco.fechar();
  }
});
