import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import test from "node:test";
import { criarConferenciaPatch } from "../../src/composicao/conferencia-patch.js";
import { iniciarObservacaoEmProcesso } from "../../src/interfaces/observacao-mesa-processo.js";
import { lerOrigens } from "../../src/aplicacao/casos-de-uso/voz/index.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { criarMesaUiSimulada, ESTADO_BASE } from "../fixtures/mesa-ui-simulada.js";
import { TERMINAL } from "../fixtures/terminal.js";

const MESA = "mesa-topologia";
const semRotas = () => Object.fromEntries(Object.entries(JSON.parse(readFileSync(ESTADO_BASE, "utf8")))
  .filter(([chave]) => !/^(?:i|hwoutaux)\.\d+\.src$/u.test(chave)));
const rota = (destino, origem) => ({ tipo: "entrada", destino, origem });

async function preparar(t, { rotas = [rota(1, 3)], conectar = true, endereco, terminal = TERMINAL } = {}) {
  const pasta = mkdtempSync(path.join(tmpdir(), "soundcraft-conferencia-"));
  const arquivo = path.join(pasta, "instalacao.json");
  const banco = criarBancoJsonTeste(arquivo);
  const simulador = criarMesaUiSimulada({ estado: semRotas(), sobrescritas: { "i.0.src": "hw.2" } });
  const porta = await simulador.listen();
  if (conectar) banco.conexaoMesa.salvar({ mesa: MESA, endereco: endereco ?? `127.0.0.1:${porta}`, adapter: "fork-fixado", revisao: 0 });
  if (conectar && rotas) banco.patchMesa.salvar({ mesa: MESA, revisao: 0, revisaoConexao: 1, rotas });
  const processos = [];
  const conferencia = criarConferenciaPatch({ banco, terminal,
    iniciarFonte: (portas) => iniciarObservacaoEmProcesso({ ...portas, forkProcess: (...args) => {
      const processo = fork(...args);
      processos.push(processo);
      return processo;
    } }) });
  const publicados = [];
  conferencia.observar((resultado, { avisar }) => publicados.push([resultado, avisar]));
  t.after(async () => {
    await conferencia.encerrar();
    await simulador.close();
    rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  async function ate(verificar) {
    const inicio = Date.now();
    while (Date.now() - inicio < 15_000) {
      const atual = conferencia.consultar();
      if (atual && verificar(atual)) return atual;
      await esperar(20);
    }
    assert.fail(JSON.stringify(publicados));
  }
  return { banco, arquivo, simulador, conferencia, publicados, processos, ate, porta,
    estado: (estado) => ate((atual) => atual.estado === estado) };
}

test("PATCH-CONFERENCIA-ACOMPANHA: mudança por outro cliente e reconexão atualizam sem escrever na mesa", async (t) => {
  const c = await preparar(t);
  assert.equal(c.conferencia.iniciar(), true);
  assert.equal(c.conferencia.iniciar(), false);
  assert.deepEqual(await c.estado("conferido"), { estado: "conferido", mesa: MESA, revisao: 1, mudancas: [], naoReconhecidas: [], naoRecebidas: [] });
  assert.ok(c.publicados.every(([, avisar]) => avisar === false));
  c.simulador.alterar("i.0.src", "hw.6");
  assert.deepEqual((await c.estado("divergente")).mudancas, [{ anterior: rota(1, 3), nova: rota(1, 7) }]);
  c.simulador.derrubarClientes();
  await c.estado("nao_conferido");
  await c.estado("divergente");
  assert.equal(c.publicados.filter(([{ estado }, avisar]) => estado === "divergente" && avisar).length, 1);
  c.simulador.alterar("i.0.src", "li.0");
  assert.deepEqual((await c.estado("parcial")).naoReconhecidas, [{ tipo: "entrada", destino: 1 }]);
  assert.deepEqual(c.simulador.comandos, []);
  assert.equal(c.processos.length, 1);
  await c.conferencia.encerrar();
  const total = c.publicados.length;
  assert.notEqual(c.processos[0].exitCode ?? c.processos[0].signalCode, null);
  c.simulador.alterar("i.0.src", "hw.2");
  await esperar(50);
  assert.equal(c.publicados.length, total);
});

test("PATCH-CONFERENCIA-CONFIRMACAO: só a confirmação atual grava, e o resultado passa a conferido", async (t) => {
  const c = await preparar(t);
  c.simulador.alterar("i.0.src", "hw.6");
  c.conferencia.iniciar();
  await c.estado("divergente");
  const antes = readFileSync(c.arquivo, "utf8");
  const vencida = c.conferencia.revisar();
  assert.equal(vencida.estado, "patch_revisado");
  c.simulador.alterar("i.0.src", "hw.7");
  await c.ate(({ mudancas }) => mudancas?.[0]?.nova.origem === 8);
  assert.deepEqual(c.conferencia.confirmar(vencida.proposta), { estado: "recusado", motivo: "observacao_desatualizada" });
  assert.equal(readFileSync(c.arquivo, "utf8"), antes);
  assert.equal(c.conferencia.consultar().estado, "divergente");
  // Outra gravação entre a revisão e a confirmação vence.
  const disputada = c.conferencia.revisar();
  c.banco.patchMesa.salvar({ mesa: MESA, revisao: 1, revisaoConexao: 1, rotas: [rota(1, 9)] });
  assert.deepEqual(c.conferencia.confirmar(disputada.proposta), { estado: "recusado", motivo: "conflito_revisao" });
  assert.deepEqual(c.banco.patchMesa.consultar(MESA).rotas, [rota(1, 9)]);
  assert.equal(c.conferencia.consultar().estado, "divergente");
  const deOutraConexao = c.conferencia.revisar();
  c.banco.conexaoMesa.salvar({ mesa: MESA, endereco: `localhost:${c.porta}`, adapter: "fork-fixado", revisao: 1 });
  assert.deepEqual(c.conferencia.confirmar(deOutraConexao.proposta), { estado: "recusado", motivo: "conexao_alterada" });
  assert.deepEqual(c.banco.patchMesa.consultar(MESA).rotas, [rota(1, 9)]);
  c.conferencia.reconferir();
  await c.ate(({ estado }) => estado !== "divergente");
  await c.estado("divergente");
  assert.equal(c.conferencia.confirmar(c.conferencia.revisar().proposta).estado, "patch_salvo");
  assert.equal(c.conferencia.consultar().estado, "conferido");
  assert.deepEqual(c.banco.patchMesa.consultar(MESA), { mesa: MESA, revisao: 3, rotas: [rota(1, 8)] });
  assert.deepEqual(c.simulador.comandos, []);
});

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: divergência não muda as origens de voz", async (t) => {
  const c = await preparar(t);
  const origens = () => lerOrigens(c.banco, () => undefined);
  const antes = origens();
  c.simulador.alterar("i.0.src", "hw.6");
  c.conferencia.iniciar();
  await c.estado("divergente");
  assert.deepEqual(origens(), antes);
});

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: sem conexão, mesa desligada e sem terminal local", async (t) => {
  const sem = await preparar(t, { conectar: false });
  sem.conferencia.iniciar();
  assert.equal((await sem.estado("nao_conferido")).motivo, "conexao_nao_cadastrada");
  assert.equal(sem.processos.length, 0);
  // A conexão cadastrada depois é usada na próxima conferência.
  sem.banco.conexaoMesa.salvar({ mesa: MESA, endereco: `127.0.0.1:${sem.porta}`, adapter: "fork-fixado", revisao: 0 });
  sem.conferencia.reconferir();
  await sem.estado("sem_patch_salvo");

  const negada = await preparar(t, { terminal: {} });
  assert.equal(negada.conferencia.iniciar(), false);
  assert.deepEqual(negada.conferencia.revisar(), { estado: "recusado", motivo: "acesso_negado" });
  assert.equal(negada.processos.length, 0);

  const desligada = await preparar(t);
  await desligada.simulador.close();
  desligada.conferencia.iniciar();
  assert.equal((await desligada.estado("nao_conferido")).motivo, "mesa_indisponivel");
  const inicio = performance.now();
  await desligada.conferencia.encerrar();
  assert.ok(performance.now() - inicio < 4000);
  assert.notEqual(desligada.processos[0].exitCode ?? desligada.processos[0].signalCode, null);
});

test("PATCH-CONFERENCIA-ACOMPANHA: releituras seguidas durante o encerramento abrem uma só observação", async (t) => {
  const c = await preparar(t);
  let abertas = 0;
  const conferencia = criarConferenciaPatch({ banco: c.banco, terminal: TERMINAL, iniciarFonte: () => () => {
    abertas += 1;
    return () => esperar(50);
  } });
  t.after(() => conferencia.encerrar());
  conferencia.iniciar();
  await esperar(10);
  c.banco.conexaoMesa.salvar({ mesa: MESA, endereco: `localhost:${c.porta}`, adapter: "fork-fixado", revisao: 1 });
  for (let i = 0; i < 3; i += 1) { conferencia.reconferir(); await esperar(5); }
  await esperar(150);
  assert.equal(abertas, 2);
});

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: queda do observador avisa, e a conexão alterada abre outra observação", async (t) => {
  const c = await preparar(t);
  c.conferencia.iniciar();
  await c.estado("conferido");
  c.processos[0].kill();
  assert.equal((await c.estado("nao_conferido")).motivo, "falha_consulta");
  c.conferencia.reconferir();
  await c.estado("conferido");
  c.banco.conexaoMesa.salvar({ mesa: MESA, endereco: `localhost:${c.porta}`, adapter: "fork-fixado", revisao: 1 });
  c.conferencia.reconferir();
  await c.ate(({ estado }) => estado === "conferindo" || estado === "nao_conferido");
  await c.estado("conferido");
  assert.equal(c.processos.length, 3);
  assert.notEqual(c.processos[1].exitCode ?? c.processos[1].signalCode, null);
});
