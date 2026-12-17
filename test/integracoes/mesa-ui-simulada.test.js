import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";

async function conectar(t, porta) {
  const ws = new WebSocket(`ws://127.0.0.1:${porta}/`);
  const recebidas = [];
  ws.addEventListener("message", (e) => recebidas.push(...String(e.data).replace(/^3:::/, "").split("\n")));
  await once(ws, "open");
  t.after(() => ws.close());
  return { ws, recebidas };
}

async function aguardar(condicao, ms = 2000) {
  const fim = Date.now() + ms;
  while (!condicao()) {
    assert.ok(Date.now() < fim, "condição não atendida a tempo");
    await esperar(10);
  }
}

async function iniciar(t, opcoes) {
  const mesa = criarMesaUiSimulada(opcoes);
  const porta = await mesa.listen();
  t.after(() => mesa.close());
  return { mesa, porta };
}

test("despeja o estado base completo na conexão, em frames menores que o limite", async (t) => {
  const { mesa, porta } = await iniciar(t);
  const { recebidas } = await conectar(t, porta);
  const total = Object.keys(mesa.snapshot()).length;
  await aguardar(() => recebidas.length >= total);
  assert.ok(total > 6000);
  assert.ok(recebidas.includes("SETD^i.0.aux.0.value^0"));
  assert.ok(recebidas.includes("SETS^firmware^3.0.7858"));
});

test("SETD grava no estado, repassa aos outros clientes e não ecoa ao emissor", async (t) => {
  const { mesa, porta } = await iniciar(t);
  const a = await conectar(t, porta);
  const b = await conectar(t, porta);
  const total = Object.keys(mesa.snapshot()).length;
  await aguardar(() => a.recebidas.length >= total && b.recebidas.length >= total);
  a.ws.send("3:::SETD^i.3.aux.2.value^0.42");
  await aguardar(() => b.recebidas.includes("SETD^i.3.aux.2.value^0.42"));
  assert.equal(mesa.ler("i.3.aux.2.value"), 0.42);
  await esperar(50);
  assert.equal(a.recebidas.filter((l) => l === "SETD^i.3.aux.2.value^0.42").length, 0);
});

test("eco opcional devolve o comando ao emissor", async (t) => {
  const { mesa, porta } = await iniciar(t, { eco: true });
  const a = await conectar(t, porta);
  const total = Object.keys(mesa.snapshot()).length;
  await aguardar(() => a.recebidas.length >= total);
  a.ws.send("3:::SETD^i.0.mute^1");
  await aguardar(() => a.recebidas.includes("SETD^i.0.mute^1"));
});

test("ignora comandos inválidos e mantém o estado", async (t) => {
  const { mesa, porta } = await iniciar(t);
  const a = await conectar(t, porta);
  a.ws.send("3:::SETD^i.0.mute^abc");
  a.ws.send("3:::ALIVE");
  a.ws.send("3:::SETD^i.0.mute^1");
  await aguardar(() => mesa.ler("i.0.mute") === 1);
  assert.deepEqual(mesa.comandos, ["3:::SETD^i.0.mute^1"]);
});

test("alteração externa chega a todos os clientes", async (t) => {
  const { mesa, porta } = await iniciar(t);
  const a = await conectar(t, porta);
  mesa.alterar("i.1.mix", 0.8);
  await aguardar(() => a.recebidas.includes("SETD^i.1.mix^0.8"));
});

test("derruba a conexão após N comandos e entrega o estado corrente na reconexão", { timeout: 10_000 }, async (t) => {
  const { mesa, porta } = await iniciar(t, {
    derrubarAposComandos: 2, sobrescritas: { "i.0.mute": 0, "i.1.mute": 0 },
  });
  const total = Object.keys(mesa.snapshot()).length;
  const a = await conectar(t, porta);
  await aguardar(() => a.recebidas.length >= total);
  assert.ok(a.recebidas.includes("SETD^i.0.mute^0"));
  assert.ok(a.recebidas.includes("SETD^i.1.mute^0"));
  const fechou = once(a.ws, "close");
  a.ws.send("3:::SETD^i.0.mute^1");
  a.ws.send("3:::SETD^i.1.mute^1");
  await fechou;
  await aguardar(() => mesa.clientes === 0);
  assert.deepEqual([mesa.ler("i.0.mute"), mesa.ler("i.1.mute")], [1, 1]);

  mesa.alterar("i.0.mute", 0);
  const b = await conectar(t, porta);
  await aguardar(() => b.recebidas.length >= total);
  const mutes = b.recebidas.filter((linha) => /^SETD\^i\.[01]\.mute\^/.test(linha)).sort();
  assert.deepEqual(mutes, ["SETD^i.0.mute^0", "SETD^i.1.mute^1"]);
  assert.deepEqual(mesa.comandos, ["3:::SETD^i.0.mute^1", "3:::SETD^i.1.mute^1"]);
});

test("persiste o estado e registra o tráfego em JSONL", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "mesa-ui-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const persistirEm = join(dir, "estado.json");
  const registro = join(dir, "trafego.jsonl");
  const { mesa, porta } = await iniciar(t, { persistirEm, registro });
  const a = await conectar(t, porta);
  a.ws.send("3:::SETD^i.5.aux.1.value^0.3");
  await aguardar(() => mesa.ler("i.5.aux.1.value") === 0.3);

  const salvo = JSON.parse(await readFile(persistirEm, "utf8"));
  assert.equal(salvo["i.5.aux.1.value"], 0.3);

  const proxima = criarMesaUiSimulada({ estado: persistirEm });
  assert.equal(proxima.ler("i.5.aux.1.value"), 0.3);

  const entradas = (await readFile(registro, "utf8")).trim().split("\n").map((l) => JSON.parse(l));
  assert.ok(entradas.some((e) => e.direcao === "entrada" && e.frame === "3:::SETD^i.5.aux.1.value^0.3"));
  assert.ok(entradas.some((e) => e.direcao === "saida"));
});
