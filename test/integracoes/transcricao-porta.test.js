import test from "node:test";
import assert from "node:assert/strict";
import { criarTranscritorLocal } from "../../src/integracoes/transcricao-porta.js";

test("encaminha payload de áudio opaco somente com consentimento literal", async () => {
  const audio = Object.freeze({ conteudoFixture: Symbol("audio opaco") });
  const chamadas = [];
  const porta = criarTranscritorLocal({
    motor: async (pedido) => {
      chamadas.push(pedido);
      return { estado: "transcrito", texto: "texto reconhecido" };
    },
  });

  assert.deepEqual(await porta.transcrever({ solicitacao: "req-1", audio, consentimento: true }), {
    estado: "transcrito",
    texto: "texto reconhecido",
    solicitacao: "req-1",
  });
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].audio, audio);
  assert.equal(chamadas[0].solicitacao, "req-1");
  assert.equal(Object.hasOwn(chamadas[0], "consentimento"), false);
});

test("recusa sem consentimento literal e não chama o motor", async () => {
  let chamadas = 0;
  const porta = criarTranscritorLocal({ motor: async () => { chamadas += 1; return { estado: "sem_fala" }; } });

  for (const consentimento of [undefined, false, 1, "sim"]) {
    assert.deepEqual(await porta.transcrever({ solicitacao: "req-1", audio: {}, consentimento }), { estado: "recusado" });
  }
  assert.equal(chamadas, 0);
});

test("valida somente presença mínima, sem impor formato ao áudio", async () => {
  let chamadas = 0;
  const porta = criarTranscritorLocal({ motor: async () => { chamadas += 1; return { estado: "sem_fala" }; } });

  for (const entrada of [null, [], {}, { solicitacao: "  ", audio: {} }, { solicitacao: "req-1" }, { solicitacao: "req-1", audio: null }]) {
    assert.deepEqual(await porta.transcrever({ ...entrada, consentimento: true }), { estado: "entrada_invalida" });
  }
  assert.equal(chamadas, 0);
  assert.deepEqual(await porta.transcrever({ solicitacao: "req-2", audio: "qualquer payload opaco", consentimento: true }), {
    estado: "sem_fala",
    solicitacao: "req-2",
  });
  assert.equal(chamadas, 1);
});

test("recusa getters na entrada sem executá-los nem chamar o motor", async () => {
  let chamadas = 0;
  let leituras = 0;
  const porta = criarTranscritorLocal({ motor: async () => { chamadas += 1; return { estado: "sem_fala" }; } });
  const entrada = {
    get solicitacao() { leituras += 1; return "req-1"; },
    audio: {},
    consentimento: true,
  };

  assert.deepEqual(await porta.transcrever(entrada), { estado: "entrada_invalida" });
  assert.equal(leituras, 0);
  assert.equal(chamadas, 0);
});

test("mapeia exceção e retornos fora do contrato para falha", async () => {
  const saidas = [
    async () => { throw new Error("detalhe interno"); },
    async () => ({ estado: "transcrito", texto: "  " }),
    async () => ({ estado: "sem_fala", texto: "inventado" }),
    async () => ({ estado: "transcrito", texto: "ok", extra: true }),
  ];

  for (const motor of saidas) {
    const porta = criarTranscritorLocal({ motor });
    assert.deepEqual(await porta.transcrever({ solicitacao: "req-1", audio: {}, consentimento: true }), {
      estado: "falha",
      solicitacao: "req-1",
    });
  }
});

test("retorno do motor com accessor é falha sem executar getter", async () => {
  let leituras = 0;
  const porta = criarTranscritorLocal({
    motor: async () => ({
      estado: "transcrito",
      get texto() { leituras += 1; return "texto"; },
    }),
  });
  assert.deepEqual(await porta.transcrever({ solicitacao: "req-1", audio: {}, consentimento: true }), {
    estado: "falha",
    solicitacao: "req-1",
  });
  assert.equal(leituras, 0);
});

test("sinal já cancelado não chama o motor", async () => {
  const controller = new AbortController();
  controller.abort();
  let chamadas = 0;
  const porta = criarTranscritorLocal({ motor: async () => { chamadas += 1; return { estado: "sem_fala" }; } });

  assert.deepEqual(await porta.transcrever({ solicitacao: "req-1", audio: {}, consentimento: true, signal: controller.signal }), {
    estado: "cancelado",
    solicitacao: "req-1",
  });
  assert.equal(chamadas, 0);
});

test("descarta resultado tardio se o motor não interromper após cancelamento", async () => {
  const controller = new AbortController();
  let resolverMotor;
  let sinalRecebido;
  const porta = criarTranscritorLocal({
    motor: ({ signal }) => new Promise((resolve) => {
      resolverMotor = resolve;
      sinalRecebido = signal;
    }),
  });
  const pendente = porta.transcrever({ solicitacao: "req-tardio", audio: {}, consentimento: true, signal: controller.signal });
  await Promise.resolve();
  controller.abort();
  resolverMotor({ estado: "transcrito", texto: "tarde" });

  assert.equal(sinalRecebido, controller.signal);
  assert.deepEqual(await pendente, { estado: "cancelado", solicitacao: "req-tardio" });
});

test("abort encerra espera mesmo se motor nunca termina e consome rejeição tardia", async () => {
  const controller = new AbortController();
  let rejeitarMotor;
  let remocoes = 0;
  const removerOriginal = controller.signal.removeEventListener.bind(controller.signal);
  controller.signal.removeEventListener = (...args) => {
    remocoes += 1;
    return removerOriginal(...args);
  };
  const porta = criarTranscritorLocal({
    motor: () => new Promise((_resolve, reject) => { rejeitarMotor = reject; }),
  });

  const pendente = porta.transcrever({ solicitacao: "req-presente", audio: {}, consentimento: true, signal: controller.signal });
  await Promise.resolve();
  controller.abort();
  assert.deepEqual(await pendente, { estado: "cancelado", solicitacao: "req-presente" });
  assert.equal(remocoes, 1);
  rejeitarMotor(new Error("rejeição tardia"));
  await Promise.resolve();
  await Promise.resolve();
});

test("rejeita configuração sem motor executável", () => {
  assert.throws(() => criarTranscritorLocal(), /motor deve ser função/);
  assert.throws(() => criarTranscritorLocal({ motor: {} }), /motor deve ser função/);
});
