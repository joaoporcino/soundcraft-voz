import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { criarSessaoParakeet } from "../../../src/integracoes/adapters/parakeet-local.js";

function criarProcessoFake({ responder = () => ({ estado: "sem_fala" }), inicio = { estado: "pronto" }, atrasoInicio = 0, falhaStdin = false } = {}) {
  const filho = new EventEmitter();
  filho.exitCode = null;
  filho.signalCode = null;
  filho.stdout = new PassThrough();
  filho.stdin = new PassThrough();
  let corpo = Buffer.alloc(0);
  let tamanho;
  filho.stdin.write = (parte) => {
    if (falhaStdin) {
      setImmediate(() => filho.stdin.emit("error", Object.assign(new Error("EPIPE"), { code: "EPIPE" })));
      return true;
    }
    corpo = Buffer.concat([corpo, Buffer.from(parte)]);
    if (tamanho === undefined && corpo.length >= 4) {
      tamanho = corpo.readUInt32LE(0);
      corpo = corpo.subarray(4);
    }
    if (tamanho !== undefined && corpo.length >= tamanho) {
      const audio = corpo.subarray(0, tamanho);
      corpo = corpo.subarray(tamanho);
      tamanho = undefined;
      Promise.resolve(responder(audio)).then((valor) => filho.stdout.write(`${JSON.stringify(valor)}\n`));
    }
    return true;
  };
  filho.stdin.end = () => {
    setImmediate(() => {
      if (filho.exitCode === null && filho.signalCode === null) {
        filho.exitCode = 0;
        filho.emit("exit", 0, null);
        filho.emit("close", 0, null);
      }
    });
  };
  filho.kill = (sinal) => {
    filho.signalCode = sinal;
    setImmediate(() => {
      filho.emit("exit", null, sinal);
      filho.emit("close", null, sinal);
    });
    return true;
  };
  setTimeout(() => filho.stdout.write(`${JSON.stringify(inicio)}\n`), atrasoInicio);
  return filho;
}

function criarSessao(opcoes = {}) {
  const processos = [];
  const argumentos = [];
  const sessao = criarSessaoParakeet({
    python: "python-test", modelo: ".", ...opcoes,
    spawn: (_python, args) => {
      argumentos.push(args);
      const processo = criarProcessoFake(opcoes);
      processos.push(processo);
      return processo;
    },
  });
  return { sessao, processos, argumentos };
}

test("perfil opcional é passado ao worker e a sessão padrão preserva os argumentos", async (t) => {
  const original = criarSessao();
  const filtrada = criarSessao({ perfilAudio: "ganho-compressao" });
  t.after(() => Promise.all([original.sessao.encerrar(), filtrada.sessao.encerrar()]));
  assert.deepEqual(await original.sessao.iniciar(), { estado: "pronto" });
  assert.deepEqual(await filtrada.sessao.iniciar(), { estado: "pronto" });
  assert.equal(original.argumentos[0].length, 2);
  assert.deepEqual(filtrada.argumentos[0], [...original.argumentos[0], "ganho-compressao"]);
  assert.throws(() => criarSessao({ perfilAudio: "automatico" }), /perfilAudio/);
});

test("perfil adaptativo é aceito e um perfil desconhecido continua recusado", async (t) => {
  const { sessao, argumentos } = criarSessao({ perfilAudio: "adaptativo" });
  t.after(() => sessao.encerrar());
  assert.deepEqual(await sessao.iniciar(), { estado: "pronto" });
  assert.equal(argumentos[0].at(-1), "adaptativo");
  assert.throws(() => criarSessao({ perfilAudio: "adaptativo-2" }), /perfilAudio/);
});

test("iniciar compartilha uma carga e motor reutiliza o processo", async () => {
  const { sessao, processos } = criarSessao({ responder: () => ({ estado: "transcrito", texto: "Olá" }) });
  const [a, b] = await Promise.all([sessao.iniciar(), sessao.iniciar()]);
  assert.deepEqual(a, { estado: "pronto" });
  assert.deepEqual(b, { estado: "pronto" });
  assert.equal(processos.length, 1);
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("wav") }), { estado: "transcrito", texto: "Olá" });
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("wav") }), { estado: "transcrito", texto: "Olá" });
  assert.equal(processos.length, 1);
  await sessao.encerrar();
  await sessao.encerrar();
});

test("não inicia inferência para áudio inválido e recusa inferência simultânea", async () => {
  let responder;
  const { sessao } = criarSessao({ responder: () => new Promise((resolve) => { responder = resolve; }) });
  await sessao.iniciar();
  assert.deepEqual(await sessao.motor({ audio: Buffer.alloc(0) }), { estado: "falha", motivo: "audio_invalido" });
  const primeira = sessao.motor({ audio: Buffer.from("a") });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("b") }), { estado: "falha", motivo: "motor_indisponivel" });
  responder({ estado: "sem_fala" });
  assert.deepEqual(await primeira, { estado: "sem_fala" });
  await sessao.encerrar();
});

test("timeout invalida sessão e descarta resposta tardia", async () => {
  let responder;
  const { sessao } = criarSessao({ prazoMs: 10, responder: () => new Promise((resolve) => { responder = resolve; }) });
  await sessao.iniciar();
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("a") }), { estado: "falha", motivo: "prazo_excedido" });
  responder?.({ estado: "transcrito", texto: "tarde" });
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("b") }), { estado: "falha", motivo: "motor_indisponivel" });
  await sessao.encerrar();
});

test("aborto invalida worker e permite porta publicar cancelado", async () => {
  let responder;
  const { sessao, processos } = criarSessao({ responder: () => new Promise((resolve) => { responder = resolve; }) });
  await sessao.iniciar();
  const controlador = new AbortController();
  const pedido = sessao.motor({ audio: Buffer.from("a"), signal: controlador.signal });
  await new Promise((resolve) => setImmediate(resolve));
  controlador.abort();
  assert.deepEqual(await pedido, { estado: "falha", motivo: "falha_execucao" });
  assert.equal(processos[0].signalCode, "SIGKILL");
  responder?.({ estado: "transcrito", texto: "tarde" });
  await sessao.encerrar();
});

test("encerrar em inferência ativa descarta uma resposta concorrente", async () => {
  let responder;
  const { sessao } = criarSessao({ responder: () => new Promise((resolve) => { responder = resolve; }) });
  await sessao.iniciar();
  const pedido = sessao.motor({ audio: Buffer.from("a") });
  await new Promise((resolve) => setImmediate(resolve));
  const fechamento = sessao.encerrar();
  responder({ estado: "transcrito", texto: "tarde" });
  await fechamento;
  assert.deepEqual(await pedido, { estado: "falha", motivo: "motor_indisponivel" });
});

test("encerrar após aborto aguarda o fechamento dos canais do worker", async () => {
  const { sessao, processos } = criarSessao({ responder: () => new Promise(() => {}) });
  assert.deepEqual(await sessao.iniciar(), { estado: "pronto" });
  const [processo] = processos;
  processo.kill = (sinal) => {
    processo.signalCode = sinal;
    processo.emit("exit", null, sinal);
    return true;
  };
  const controle = new AbortController();
  const inferencia = sessao.motor({ audio: Buffer.from("wav"), signal: controle.signal });
  controle.abort();
  assert.deepEqual(await inferencia, { estado: "falha", motivo: "falha_execucao" });
  assert.equal(processo.signalCode, "SIGKILL");

  let concluiu = false;
  const encerramento = sessao.encerrar().then(() => { concluiu = true; });
  try {
    await new Promise(setImmediate);
    assert.equal(concluiu, false, "a saída do processo ainda não confirma o fechamento dos canais");
  } finally {
    processo.emit("close", null, processo.signalCode);
    await encerramento;
  }
});

test("prazo de carga encerra o processo e não permite inicialização tardia", async () => {
  const { sessao, processos } = criarSessao({ atrasoInicio: 50, prazoCargaMs: 5 });
  assert.deepEqual(await sessao.iniciar(), { estado: "falha", motivo: "prazo_excedido" });
  assert.deepEqual(await sessao.iniciar(), { estado: "falha", motivo: "motor_indisponivel" });
  assert.equal(processos[0].signalCode, "SIGKILL");
  await sessao.encerrar();
});

test("falha de inicialização impede pedidos e configuração de prazo é validada", async () => {
  const { sessao } = criarSessao({ inicio: { estado: "falha", motivo: "modelo_ausente" } });
  assert.deepEqual(await sessao.iniciar(), { estado: "falha", motivo: "modelo_ausente" });
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("x") }), { estado: "falha", motivo: "motor_indisponivel" });
  await sessao.encerrar();
  assert.throws(() => criarSessaoParakeet({ python: "p", modelo: "m", prazoMs: 0 }), /prazoMs/);
});

test("encerramento antes de iniciar é idempotente e bloqueia nova carga", async () => {
  const { sessao, processos } = criarSessao();
  await sessao.encerrar();
  assert.deepEqual(await sessao.iniciar(), { estado: "falha", motivo: "motor_indisponivel" });
  assert.equal(processos.length, 0);
});

test("spawn ENOENT e falha EPIPE são neutros e não deixam operações pendentes", async () => {
  const ausente = criarSessaoParakeet({
    python: "inexistente", modelo: ".",
    spawn: () => { throw Object.assign(new Error("caminho privado"), { code: "ENOENT" }); },
  });
  assert.deepEqual(await ausente.iniciar(), { estado: "falha", motivo: "motor_indisponivel" });
  await ausente.encerrar();

  const { sessao } = criarSessao({ falhaStdin: true });
  assert.deepEqual(await sessao.iniciar(), { estado: "pronto" });
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("wav") }), { estado: "falha", motivo: "falha_execucao" });
  assert.deepEqual(await sessao.motor({ audio: Buffer.from("wav") }), { estado: "falha", motivo: "motor_indisponivel" });
  await sessao.encerrar();
});
