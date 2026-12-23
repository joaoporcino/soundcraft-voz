import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as esperar } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarServidorWebSocketLocal } from "../fixtures/servidor-websocket-local.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/cli-leitura.js", import.meta.url));
const CLI_SIMULADA = fileURLToPath(new URL("../fixtures/cli-controle-simulado.js", import.meta.url));
const NIVEL = "SETD^i.3.aux.2.value^";
const CANAL_MONO = "SETD^i.3.stereoIndex^-1";
const AUX_MONO = "SETD^a.2.stereoIndex^-1";
const MODO_AUX = "SETD^a.2.matrix^";
const ajustar = (nivel) => ({ acao: "ajustar", pessoa: "ana", fonte: 4, nivel });
const consultar = { acao: "consultar", pessoa: "ana", fonte: 4 };
const desfazer = { acao: "desfazer", pessoa: "ana" };
const alvo = { pessoa: "ana", canal: 4, aux: 3 };
const mutacao = (frame) => /^3:::(SETD|SETS)\^/.test(frame);

function enviarEstado(peer, nivel) {
  peer.enviar([CANAL_MONO, AUX_MONO, `${MODO_AUX}0`, `${NIVEL}${nivel}`]);
}

async function iniciar(t, ws, executavel = CLI_SIMULADA, { canal = 4, aux = 3 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-controle-"));
  const caminho = join(dir, "cenario.json");
  t.after(async () => {
    await rm(caminho, { force: true });
    await rmdir(dir);
  });
  const porta = await ws.listen();
  t.after(() => ws.close());
  await writeFile(caminho, JSON.stringify({
    mesa: { endereco: `127.0.0.1:${porta}`, biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Ana", aux_retorno: aux }],
    fontes: [{ canal, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 10, teto: 60, comandos_por_minuto: 4, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  }));
  const filho = spawn(process.execPath, [executavel, "controlar-retorno", "--config", caminho, "--prazo-ms", "600"], {
    windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
  });
  const encerrado = once(filho, "close");
  const stdout = createInterface({ input: filho.stdout, crlfDelay: Infinity });
  const linhas = stdout[Symbol.asyncIterator]();
  let stderr = "";
  filho.stderr.setEncoding("utf8").on("data", (dados) => { stderr += dados; });
  t.after(async () => {
    if (filho.exitCode === null && filho.signalCode === null) filho.kill();
    await encerrado;
    stdout.close();
  });

  async function ler() {
    const linha = await linhas.next();
    assert.equal(linha.done, false, `CLI encerrou antes da resposta. stderr=${stderr}`);
    return JSON.parse(linha.value);
  }
  const enviar = (...pedidos) => filho.stdin.write(`${pedidos.map((pedido) => JSON.stringify(pedido)).join("\n")}\n`);
  const pedir = (pedido) => { enviar(pedido); return ler(); };

  assert.deepEqual(await ler(), { estado: "sessao_iniciada" });
  return {
    ler, enviar, pedir,
    async aguardarConsulta(estado, nivel, motivo) {
      const limite = performance.now() + 5_000;
      let ultima;
      do {
        ultima = await pedir({ ...consultar, fonte: canal });
        if (ultima.estado === estado && (nivel === undefined || ultima.nivel === nivel)
          && (motivo === undefined || ultima.motivo === motivo)) return ultima;
        await esperar(30);
      } while (performance.now() < limite);
      assert.fail(`Esperava ${estado} ${nivel ?? motivo ?? ""}, recebi ${JSON.stringify(ultima)}`);
    },
    async encerrar(codigo = 1) {
      filho.stdin.end();
      assert.deepEqual(await ler(), { estado: "sessao_encerrada", encerramento: "confirmado" });
      assert.deepEqual(await encerrado, [codigo, null], stderr);
    },
  };
}

test("CLI de controle encerra com código zero após ajuste e restauração observados", { timeout: 15_000 }, async (t) => {
  const mesa = criarMesaUiSimulada({ sobrescritas: { "i.3.aux.2.value": 0.5 }, eco: true });
  const cli = await iniciar(t, mesa);
  await mesa.ativo;
  assert.deepEqual(await cli.pedir(consultar), { estado: "observado", destino: alvo, nivel: 50 });
  assert.deepEqual(await cli.pedir(ajustar(55)), { estado: "observado", destino: alvo, anterior: 50, posterior: 55 });
  assert.equal(mesa.ler("i.3.aux.2.value"), 0.55);
  assert.deepEqual(await cli.pedir(desfazer), { estado: "observado", destino: alvo, anterior: 55, posterior: 50 });
  assert.equal(mesa.ler("i.3.aux.2.value"), 0.5);
  await cli.encerrar(0);
});

test("T5 e T10 simulados usam o fork real, restauram valor fracionário e recusam escopo, revisão e limites", { timeout: 20_000 }, async (t) => {
  let conexao;
  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      conexao = peer;
      setTimeout(() => peer.enviar([CANAL_MONO, AUX_MONO, `${NIVEL}0.5025`]), 40).unref();
    },
    aoReceber(frame, peer) {
      if (frame.startsWith(`3:::${NIVEL}`)) peer.enviar([frame.slice(4)]);
    },
  });
  const cli = await iniciar(t, ws);
  async function provarRecusa(motivo) {
    const escritasAntes = ws.mensagensCliente.filter(mutacao);
    assert.deepEqual(await cli.aguardarConsulta("escopo_negado", undefined, motivo), { estado: "escopo_negado", motivo });
    assert.deepEqual(await cli.pedir(ajustar(55)), { estado: "escopo_negado" });
    assert.deepEqual(ws.mensagensCliente.filter(mutacao), escritasAntes);
  }

  await provarRecusa("topologia_indisponivel");
  conexao.enviar([`${MODO_AUX}0`]);
  await cli.aguardarConsulta("observado", 50.25);

  conexao.enviar([`${MODO_AUX}1`]);
  await provarRecusa("aux_em_modo_matriz");
  conexao.enviar([`${MODO_AUX}0`, "SETD^i.3.stereoIndex^0", "SETD^i.4.stereoIndex^1"]);
  await provarRecusa("vinculo_estereo");
  conexao.enviar([CANAL_MONO, "SETD^i.4.stereoIndex^-1"]);
  await cli.aguardarConsulta("observado", 50.25);
  conexao.enviar(["SETD^a.2.stereoIndex^0", "SETD^a.3.stereoIndex^1", "SETD^a.3.matrix^0"]);
  await provarRecusa("vinculo_estereo");
  conexao.enviar([AUX_MONO, "SETD^a.3.stereoIndex^-1", `${NIVEL}NaN`]);
  await cli.aguardarConsulta("observacao_indisponivel");
  assert.equal((await cli.pedir(ajustar(55))).estado, "observacao_indisponivel");
  conexao.enviar([`${NIVEL}0.5025`]);
  await cli.aguardarConsulta("observado", 50.25);
  conexao.enviar(["SETS^i.3.stereoIndex^-1"]);
  await provarRecusa("divergencia_estado_fork");
  conexao.enviar([CANAL_MONO]);
  await cli.aguardarConsulta("observado", 50.25);

  assert.equal((await cli.pedir(ajustar(39))).estado, "passo_excedido");
  assert.deepEqual(await cli.pedir(ajustar(55)), { estado: "observado", destino: alvo, anterior: 50.25, posterior: 55 });
  assert.equal((await cli.pedir(ajustar(55))).estado, "sem_alteracao");
  assert.equal((await cli.pedir(ajustar(70))).estado, "teto_excedido");
  assert.deepEqual(await cli.pedir(desfazer), { estado: "observado", destino: alvo, anterior: 55, posterior: 50.25 });
  assert.equal((await cli.pedir(ajustar(56))).estado, "observado");
  conexao.enviar([`${NIVEL}0.57`]);
  await cli.aguardarConsulta("observado", 57);
  assert.equal((await cli.pedir(desfazer)).estado, "conflito");
  assert.equal((await cli.pedir(ajustar(58))).estado, "observado");
  assert.equal((await cli.pedir(ajustar(59))).estado, "frequencia_excedida");
  await cli.encerrar();

  assert.deepEqual(ws.mensagensCliente.filter(mutacao),
    [0.55, 0.5025, 0.56, 0.58].map((valor) => `3:::${NIVEL}${valor}`));
});

test("T6 simulado descarta pedidos da geração anterior e uma tentativa sem eco exige nova leitura", { timeout: 20_000 }, async (t) => {
  const novaConexao = Promise.withResolvers();
  const escritas = [];
  const ws = criarServidorWebSocketLocal({
    aoConectar(peer) {
      if (peer.numero === 1) setTimeout(() => enviarEstado(peer, 0.5), 40).unref();
      else novaConexao.resolve(peer);
    },
    aoReceber(frame, peer) {
      if (!mutacao(frame)) return;
      escritas.push([peer.numero, frame]);
      if (peer.numero === 1) peer.derrubar();
      else if (frame !== `3:::${NIVEL}0.57`) peer.enviar([frame.slice(4)]);
    },
  });
  const cli = await iniciar(t, ws);
  await cli.aguardarConsulta("observado", 50);
  cli.enviar(ajustar(55), ajustar(54));
  assert.equal((await cli.ler()).estado, "resultado_desconhecido");
  assert.equal((await cli.ler()).estado, "conexao_indisponivel");

  const peer = await novaConexao.promise;
  await cli.aguardarConsulta("escopo_negado", undefined, "topologia_indisponivel");
  assert.equal((await cli.pedir(ajustar(53))).estado, "escopo_negado");
  enviarEstado(peer, 0.51);
  await cli.aguardarConsulta("observado", 51);
  assert.equal((await cli.pedir(ajustar(56))).estado, "observado");
  assert.equal((await cli.pedir(ajustar(57))).estado, "resultado_desconhecido");
  assert.equal((await cli.pedir(consultar)).estado, "observacao_indisponivel");
  assert.equal((await cli.pedir(ajustar(58))).estado, "observacao_indisponivel");
  peer.enviar([`${NIVEL}0.56`]);
  await cli.aguardarConsulta("observado", 56);
  assert.equal((await cli.pedir(desfazer)).estado, "sem_ajuste_para_desfazer");
  await cli.encerrar();
  assert.deepEqual(escritas, [
    [1, `3:::${NIVEL}0.55`], [2, `3:::${NIVEL}0.56`], [2, `3:::${NIVEL}0.57`],
  ]);
});

for (const [cenario, aplicaAntesDaQueda] of [
  ["mesa aplica o ajuste antes da queda", true],
  ["mesa conserva o nível inicial após a queda", false],
]) {
  test(`T6 simulado: ${cenario}`, { timeout: 20_000 }, async (t) => {
    const inicial = 0.5025;
    const solicitado = 0.55;
    const conexaoOperador = Promise.withResolvers();
    const reconexaoCli = Promise.withResolvers();
    const escritas = [];
    let nivelMesa = inicial;
    const ws = criarServidorWebSocketLocal({
      aoConectar(peer) {
        if (peer.numero === 1) setTimeout(() => enviarEstado(peer, nivelMesa), 40).unref();
        else if (peer.numero === 2) conexaoOperador.resolve(peer);
        else if (peer.numero === 3) reconexaoCli.resolve(peer);
      },
      aoReceber(frame, peer) {
        if (!mutacao(frame)) return;
        escritas.push([peer.numero, frame]);
        if (peer.numero === 1) {
          if (aplicaAntesDaQueda) nivelMesa = Number(frame.slice(`3:::${NIVEL}`.length));
          peer.derrubar();
        } else if (peer.numero === 2) {
          nivelMesa = Number(frame.slice(`3:::${NIVEL}`.length));
          peer.enviar([`${NIVEL}${nivelMesa}`]);
          void reconexaoCli.promise.then((cliente) => cliente.enviar([`${NIVEL}${nivelMesa}`]));
        }
      },
    });

    const cli = await iniciar(t, ws);
    await cli.aguardarConsulta("observado", 50.25);
    const operador = new WebSocket(`ws://127.0.0.1:${ws.server.address().port}`);
    t.after(() => operador.close());
    await once(operador, "open", { signal: AbortSignal.timeout(5_000) });
    const peerOperador = await conexaoOperador.promise;

    async function lerComoOperador(acao) {
      const leitura = once(operador, "message", { signal: AbortSignal.timeout(5_000) });
      acao();
      const [{ data }] = await leitura;
      assert.ok(data.startsWith(`3:::${NIVEL}`));
      return Number(data.slice(`3:::${NIVEL}`.length));
    }
    const lerNivelPelaMesa = () => lerComoOperador(() => peerOperador.enviar([`${NIVEL}${nivelMesa}`]));
    assert.equal(await lerNivelPelaMesa(), inicial);

    cli.enviar(ajustar(55), ajustar(54));
    assert.deepEqual(await cli.ler(), { estado: "resultado_desconhecido" });
    assert.deepEqual(await cli.ler(), { estado: "conexao_indisponivel" });
    const cliente = await reconexaoCli.promise;
    await cli.aguardarConsulta("escopo_negado", undefined, "topologia_indisponivel");
    cliente.enviar([CANAL_MONO, AUX_MONO, `${MODO_AUX}0`]);
    await cli.aguardarConsulta("observacao_indisponivel");
    assert.deepEqual(await cli.pedir(ajustar(54)), { estado: "observacao_indisponivel" });

    const depoisDaQueda = await lerNivelPelaMesa();
    assert.equal(depoisDaQueda, aplicaAntesDaQueda ? solicitado : inicial);
    cliente.enviar([`${NIVEL}${nivelMesa}`]);
    await cli.aguardarConsulta("observado", aplicaAntesDaQueda ? 55 : 50.25);
    assert.deepEqual(await cli.pedir(desfazer), { estado: "sem_ajuste_para_desfazer" });

    const esperadas = [[1, `3:::${NIVEL}${solicitado}`]];
    assert.deepEqual(escritas, esperadas);
    if (depoisDaQueda !== inicial) {
      const restaurar = `3:::${NIVEL}${inicial}`;
      assert.equal(await lerComoOperador(() => operador.send(restaurar)), inicial);
      esperadas.push([2, restaurar]);
    }
    assert.equal(await lerNivelPelaMesa(), inicial);
    await cli.aguardarConsulta("observado", 50.25);
    await cli.encerrar();
    assert.equal(ws.upgradeCount, 3);
    assert.deepEqual(escritas, esperadas);
  });
}

test("a CLI supervisionada lê o nível e impede escrita sem capacidade declarada", { timeout: 15_000 }, async (t) => {
  const campoEnvio = "i.19.aux.9.value";
  const mesa = criarMesaUiSimulada({ sobrescritas: { [campoEnvio]: 0 }, eco: true });
  const cli = await iniciar(t, mesa, CLI, { canal: 20, aux: 10 });
  const observado = await cli.aguardarConsulta("observado", 0);
  assert.deepEqual(observado.destino, { pessoa: "ana", canal: 20, aux: 10 });
  const recusado = await cli.pedir({ ...ajustar(1), fonte: 20 });
  assert.deepEqual(recusado, { estado: "recusado_antes_emissao", motivo: "capacidade_nao_confirmada" });
  assert.deepEqual(mesa.comandos, []);
  assert.equal(mesa.ler(campoEnvio), 0);
  await cli.encerrar();
});
