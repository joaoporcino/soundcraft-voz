import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as esperar } from "node:timers/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { criarSessaoEstadoMesa } from "../../src/aplicacao/sessao-estado-mesa.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { criarMesaUiSimulada, ESTADO_BASE } from "../fixtures/mesa-ui-simulada.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const MESA = "mesa-ficticia";
const lerPatch = ["instalacao", "patch", "consultar", "--mesa", MESA, "--json"];

async function aguardar(verificar, mensagem) {
  const inicio = Date.now();
  while (Date.now() - inicio < 12_000) {
    const encontrado = verificar();
    if (encontrado) return encontrado;
    await esperar(20);
  }
  assert.fail(typeof mensagem === "function" ? mensagem() : mensagem);
}

function prepararBanco(arquivo, endereco, legado) {
  const banco = criarBancoLocalSQLite(arquivo, { criar: true });
  try {
    banco.equipamentos.cadastrarEquipamento({ id: MESA, nome: "Mesa fictícia", tipo: "mesa",
      portas: [{ codigo: "entrada-1", nome: "Entrada 1", funcaoAudio: "entrada" }] });
    banco.conexaoMesa.salvar({ mesa: MESA, endereco, adapter: "fork-fixado", revisao: 0 });
    banco.pessoas.cadastrarPessoa({ id: "operador-ficticio", nome: "Operador fictício" });
    if (legado) banco.db.exec("DROP TABLE patch_mesa_local; PRAGMA user_version = 4; UPDATE _soundcraft_identidade"
      + " SET versao=4, identidade='soundcraft-banco-local-v4'");
  } finally { banco.fechar(); }
}

async function preparar(t, { legado = false } = {}) {
  const estado = JSON.parse(readFileSync(ESTADO_BASE, "utf8"));
  delete estado["i.1.src"];
  const quantidadeRotas = Object.keys(estado).filter((chave) => /^(?:i|hwoutaux)\.\d+\.src$/u.test(chave)).length;
  const simulador = criarMesaUiSimulada({ estado, sobrescritas: { "i.0.src": "hw.3", "hwoutaux.0.src": "a.2" } });
  const endereco = "127.0.0.1:" + await simulador.listen();
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-patch-e2e-"));
  const arquivo = join(pasta, "local.sqlite");
  const clientes = [];
  const observadores = [];
  t.after(async () => {
    for (const instante of observadores) {
      if (instante.processo.exitCode === null && instante.processo.signalCode === null) instante.processo.kill();
      await instante.fim;
    }
    for (const cliente of clientes) cliente.close();
    await simulador.close();
    rmSync(pasta, { recursive: true, force: true });
  });
  prepararBanco(arquivo, endereco, legado);
  const env = { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: "operador-ficticio",
    SOUNDCRAFT_BANCO_CRIAR: "0", SOUNDCRAFT_REGISTRO: "" };

  return {
    simulador, arquivo,
    aguardarPatchInicial: (sessao) => aguardar(() => new Set(sessao.mensagens.filter((e) => e.rota)
      .map(({ rota }) => rota.tipo + ":" + rota.destino)).size === quantidadeRotas, "Patch inicial incompleto"),
    consultar: () => JSON.parse(execFileSync(process.execPath, [CLI, ...lerPatch], { env, encoding: "utf8" })).patch,
    async cliente() {
      const socket = new WebSocket("ws://" + endereco);
      clientes.push(socket);
      await once(socket, "open");
      return (chave, valor) => socket.send(`3:::${typeof valor === "number" ? "SETD" : "SETS"}^${chave}^${valor}`);
    },
    iniciar(operador = env.SOUNDCRAFT_OPERADOR) {
      const processo = spawn(process.execPath, [CLI, "mesa", "acompanhar", "--mesa", MESA, "--json"], {
        env: { ...env, SOUNDCRAFT_OPERADOR: operador }, windowsHide: true,
      });
      const fim = once(processo, "close");
      observadores.push({ processo, fim });
      const mensagens = [];
      const erros = [];
      processo.stderr.on("data", (dados) => erros.push(dados.toString()));
      const saida = createInterface({ input: processo.stdout });
      saida.on("line", (linha) => mensagens.push(JSON.parse(linha)));
      const enviar = (comando) => processo.stdin.write(JSON.stringify(comando) + "\n");
      return {
        fim, enviar, mensagens,
        receber: (predicado, desde = 0) => aguardar(() => mensagens.slice(desde).find(predicado),
          () => "Evento esperado não recebido. Últimos estados: " + mensagens.slice(-6)
            .map(({ estado, motivo }) => [estado, motivo].filter(Boolean).join("/")).join(", ") + ". stderr: " + erros.join("")),
        async interagir(comando, predicado) {
          const desde = mensagens.length;
          enviar(comando);
          return this.receber(predicado, desde);
        },
      };
    },
  };
}

const rota = (tipo, destino, origem) => ({ tipo, destino, origem });
const estado = (esperado) => (evento) => evento.estado === esperado;
const motivo = (esperado) => (evento) => evento.motivo === esperado;
const revisao = (sessao) => sessao.interagir({ acao: "revisar_patch" }, estado("patch_revisado"));
const confirmar = (sessao, proposta, predicado) => sessao.interagir({ acao: "confirmar_patch", proposta }, predicado);

test("sessão contínua recebe mudanças do segundo cliente, reconecta e encerra sem ajustes próprios", { timeout: 48_000 }, async (t) => {
  const { simulador, iniciar, cliente } = await preparar(t);
  const semOperador = iniciar("");
  assert.deepEqual(await semOperador.fim, [1, null]);
  assert.equal(semOperador.mensagens[0].motivo, "acesso_negado");
  assert.equal(simulador.clientes, 0);

  const sessao = iniciar();
  const aberta = await sessao.receber(estado("conectada"));
  await sessao.receber((e) => e.controle?.campo === "fader" && e.controle.canal === 1);
  const app = await cliente();
  const desde = sessao.mensagens.length;
  app("i.0.mix", 0.37);
  app("i.2.mute", 1);
  const fader = await sessao.receber((e) => e.controle?.valor === 0.37, desde);
  assert.equal(fader.controle.geracao, aberta.geracao);
  await sessao.receber((e) => e.controle?.campo === "mute" && e.controle.canal === 3 && e.controle.valor, desde);
  const retrato = await sessao.interagir({ acao: "consultar_estado" }, estado("estado_atual"));
  assert.equal(retrato.patch.observacoes.find((p) => p.tipo === "entrada" && p.destino === 2).situacao, "desconhecido");

  const antesDaQueda = sessao.mensagens.length;
  simulador.derrubarClientes();
  await sessao.receber((e) => e.estado === "desatualizado" && e.geracao === aberta.geracao, antesDaQueda);
  const voltou = await sessao.receber((e) => e.estado === "conectada" && e.geracao !== aberta.geracao, antesDaQueda);
  await sessao.receber((e) => e.controle?.valor === 0.37 && e.controle.geracao === voltou.geracao, antesDaQueda);
  sessao.enviar({ acao: "encerrar" });
  assert.deepEqual(await sessao.fim, [0, null]);
  await aguardar(() => simulador.clientes === 0, "As duas conexões devem estar encerradas");
  assert.deepEqual(simulador.comandos, ["3:::SETD^i.0.mix^0.37", "3:::SETD^i.2.mute^1"]);
});

test("patch revisado só é salvo após confirmação atual e preserva rotas desconhecidas no SQLite", { timeout: 50_000 }, async (t) => {
  const { simulador, arquivo, consultar, iniciar, cliente, aguardarPatchInicial } = await preparar(t, { legado: true });
  const sessao = iniciar();
  await aguardarPatchInicial(sessao);
  const app = await cliente();
  const r1 = await revisao(sessao);
  assert.deepEqual(consultar(), { mesa: MESA, revisao: 0, rotas: [] });
  assert.deepEqual(r1.mudancas.find(({ nova }) => nova.tipo === "entrada" && nova.destino === 1).nova, rota("entrada", 1, 4));
  await confirmar(sessao, "identificador-incorreto", motivo("confirmacao_invalida"));

  let desde = sessao.mensagens.length;
  app("i.0.src", "hw.12");
  await sessao.receber((e) => e.rota?.tipo === "entrada" && e.rota.destino === 1 && e.rota.origem === 13, desde);
  await confirmar(sessao, r1.proposta, motivo("observacao_desatualizada"));
  assert.equal(consultar().revisao, 0);
  const r2 = await revisao(sessao);
  await confirmar(sessao, r2.proposta, estado("patch_salvo"));
  const salvo = consultar();
  assert.equal(salvo.revisao, 1);
  assert.deepEqual(salvo.rotas.find((p) => p.tipo === "entrada" && p.destino === 1), rota("entrada", 1, 13));
  assert.deepEqual(salvo.rotas.find((p) => p.tipo === "aux" && p.destino === 1), rota("aux", 1, 3));
  assert.deepEqual(salvo.rotas.find((p) => p.tipo === "entrada" && p.destino === 21), rota("entrada", 21, null));
  assert.ok(!salvo.rotas.some((p) => p.tipo === "entrada" && p.destino === 2));

  desde = sessao.mensagens.length;
  app("i.0.src", "li.0");
  app("hwoutaux.0.src", "a.8");
  await sessao.receber((e) => e.rota?.tipo === "aux" && e.rota.destino === 1 && e.rota.origem === 9, desde);
  const r3 = await revisao(sessao);
  const outro = criarBancoLocalSQLite(arquivo);
  try {
    assert.equal(outro.db.prepare("PRAGMA user_version").get().user_version, 5);
    assert.equal(outro.pessoas.consultarPessoa("operador-ficticio").nome, "Operador fictício");
    outro.patchMesa.salvar({ mesa: MESA, revisao: 1, revisaoConexao: 1, rotas: salvo.rotas });
  } finally { outro.fechar(); }
  await confirmar(sessao, r3.proposta, motivo("conflito_revisao"));
  const r4 = await revisao(sessao);
  await confirmar(sessao, r4.proposta, estado("patch_salvo"));
  const segundo = consultar();
  assert.equal(segundo.revisao, 3);
  assert.deepEqual(segundo.rotas.find((p) => p.tipo === "entrada" && p.destino === 1), rota("entrada", 1, 13));
  assert.deepEqual(segundo.rotas.find((p) => p.tipo === "aux" && p.destino === 1), rota("aux", 1, 9));

  desde = sessao.mensagens.length;
  app("hwoutaux.0.src", "a.9");
  await sessao.receber((e) => e.rota?.tipo === "aux" && e.rota.destino === 1 && e.rota.origem === 10, desde);
  const r5 = await revisao(sessao);
  const alteracao = criarBancoLocalSQLite(arquivo);
  try {
    const conexao = alteracao.conexaoMesa.consultar(MESA);
    alteracao.conexaoMesa.salvar({ ...conexao, endereco: "127.0.0.1:12345" });
  } finally { alteracao.fechar(); }
  await confirmar(sessao, r5.proposta, motivo("conflito_conexao"));
  assert.deepEqual(consultar(), segundo);
  sessao.enviar({ acao: "encerrar" });
  assert.deepEqual(await sessao.fim, [0, null]);
  assert.deepEqual(simulador.comandos, ["3:::SETS^i.0.src^hw.12", "3:::SETS^i.0.src^li.0", "3:::SETS^hwoutaux.0.src^a.8", "3:::SETS^hwoutaux.0.src^a.9"]);
});

test("falha na gravação do patch reverte a migração e mantém a configuração anterior", { timeout: 30_000 }, async (t) => {
  const { arquivo, iniciar, consultar, aguardarPatchInicial } = await preparar(t, { legado: true });
  const sessao = iniciar();
  await aguardarPatchInicial(sessao);
  const { proposta } = await revisao(sessao);
  const banco = new DatabaseSync(arquivo);
  try {
    banco.exec("CREATE TRIGGER falha_patch BEFORE UPDATE ON _soundcraft_identidade BEGIN SELECT RAISE(ABORT, 'falha simulada'); END");
    await confirmar(sessao, proposta, motivo("falha_gravacao"));
    assert.equal(banco.prepare("PRAGMA user_version").get().user_version, 4);
    assert.equal(banco.prepare("SELECT name FROM sqlite_schema WHERE name = 'patch_mesa_local'").get(), undefined);
    banco.exec("DROP TRIGGER falha_patch");
  } finally { banco.close(); }
  assert.deepEqual(consultar(), { mesa: MESA, revisao: 0, rotas: [] });
  sessao.enviar({ acao: "encerrar" });
  assert.deepEqual(await sessao.fim, [0, null]);
});

test("eventos atrasados da geração anterior não revalidam fader nem patch", () => {
  const estadoMesa = criarSessaoEstadoMesa({ mesa: MESA, publicar() {} });
  estadoMesa.receber({ tipo: "geracao_aberta", geracao: "antiga" });
  estadoMesa.receber({ tipo: "controle", geracao: "antiga", campo: "fader", canal: 1, valor: 0.3, recebidoEm: 1 });
  estadoMesa.receber({ tipo: "rota", geracao: "antiga", classe: "aux", destino: 1, origem: 3, recebidoEm: 1 });
  estadoMesa.receber({ tipo: "geracao_encerrada", geracao: "antiga" });
  estadoMesa.receber({ tipo: "geracao_aberta", geracao: "nova" });
  estadoMesa.receber({ tipo: "controle", geracao: "antiga", campo: "fader", canal: 1, valor: 0.7, recebidoEm: 2 });
  estadoMesa.receber({ tipo: "rota", geracao: "antiga", classe: "aux", destino: 1, origem: 5, recebidoEm: 2 });
  const atual = estadoMesa.consultar();
  const fader = atual.controles.find((c) => c.campo === "fader" && c.canal === 1);
  const aux = atual.patch.observacoes.find((p) => p.tipo === "aux" && p.destino === 1);
  assert.deepEqual([fader.situacao, fader.valor, aux.situacao, aux.origem], ["desatualizado", 0.3, "desatualizado", 3]);
});
