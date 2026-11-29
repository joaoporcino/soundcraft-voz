import test from "node:test";
import assert from "node:assert/strict";
import { criarTransporteJev } from "../../../src/integracoes/adapters/jev-transporte.js";

const expectativas = [{ id: "acao", opcoes: ["mute", "outra"] }];
const sucesso = { answers: { acao: { type: "choice", choice: "mute" } } };
const questions = { acao: { type: 'choice', criteria: { mute: 'Silenciar', outra: 'Outra' } } };

function montar(fetchImpl, extras = {}) {
  return criarTransporteJev({
    fetchImpl,
    endpoint: "https://api.typesafe.ai/v1/systemone",
    obterCredencial: async () => "segredo-falso",
    model: "jev-1.14",
    maxBytes: 2048,
    ...extras,
  });
}

test("envia envelope JSON uma vez, injeta Bearer e retorna Choice validado", async () => {
  let chamadas = 0;
  const transportar = montar(async (url, init) => {
    chamadas += 1;
    assert.equal(url, "https://api.typesafe.ai/v1/systemone");
    assert.equal(init.method, "POST");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer segredo-falso");
    assert.equal(init.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(init.body), {
      model: "jev-1.14", state: { pedido: "silencie" }, questions,
    });
    return { ok: true, status: 200, text: async () => JSON.stringify(sucesso) };
  });
  assert.deepEqual(await transportar({
    state: { pedido: "silencie" }, questions, expectativas,
  }), sucesso);
  assert.equal(chamadas, 1);
});

test("encaminha AbortSignal ao fetch", async () => {
  const controller = new AbortController();
  const transportar = montar(async (_url, init) => {
    assert.equal(init.signal, controller.signal);
    return { ok: true, status: 200, text: async () => JSON.stringify(sucesso) };
  });
  await transportar({ state: {}, questions, expectativas }, { signal: controller.signal });
});

test("rejeita endpoint e configuração inválidos", () => {
  for (const endpoint of ["http://example.com", "https://user:pass@example.com/x", "https://example.com/x#frag"]) {
    assert.throws(() => montar(async () => {}, { endpoint }), { message: "jev_transport_error" });
  }
  assert.throws(() => montar(undefined), { message: "jev_transport_error" });
  assert.throws(() => montar(async () => {}, { maxBytes: 0 }), { message: "jev_transport_error" });
});

test("rejeita entrada inválida, segredo vazio e excesso sem chamada", async () => {
  let chamadas = 0;
  const fetchImpl = async () => { chamadas += 1; return { ok: true, status: 200, text: async () => JSON.stringify(sucesso) }; };
  await assert.rejects(montar(fetchImpl)({ state: {}, questions: {}, expectativas }), { message: "jev_transport_error" });
  await assert.rejects(montar(fetchImpl, { obterCredencial: async () => " " })({
    state: {}, questions, expectativas,
  }), { message: "jev_transport_error" });
  await assert.rejects(montar(fetchImpl, { maxBytes: 10 })({
    state: { muito: "grande" }, questions, expectativas,
  }), { message: "jev_transport_error" });
  assert.equal(chamadas, 0);
});

test("sanitiza falhas HTTP, redirect, JSON, Choice e transporte sem repetir", async () => {
  const casos = [
    async () => ({ ok: false, status: 401, text: async () => "segredo na resposta" }),
    async () => { throw new Error("header secreto e corpo"); },
    async () => ({ ok: true, status: 200, text: async () => "{" }),
    async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ answers: { acao: { type: "choice", choice: "fora" } } }) }),
    async () => ({ ok: true, status: 200, text: async () => "x".repeat(2049) }),
  ];
  for (const fetchImpl of casos) {
    let chamadas = 0;
    const transportar = montar(async (...args) => { chamadas += 1; return fetchImpl(...args); });
    await assert.rejects(transportar({ state: {}, questions, expectativas }), (erro) => {
      assert.equal(erro.message, "jev_transport_error");
      assert.doesNotMatch(erro.message, /segredo|header|corpo/);
      return true;
    });
    assert.equal(chamadas, 1);
  }
});

test('não aceita expectativas diferentes dos critérios realmente enviados', async () => {
  let chamadas = 0;
  const transportar = montar(async () => { chamadas++; });
  await assert.rejects(transportar({ state: {}, questions, expectativas: [{ id: 'acao', opcoes: ['mute', 'inventada'] }] }), { message: 'jev_transport_error' });
  assert.equal(chamadas, 0);
});

test('cancelamento durante a leitura da credencial impede chamada', async () => {
  let resolverCredencial, iniciou;
  const iniciada = new Promise(resolve => { iniciou = resolve; });
  let chamadas = 0;
  const transportar = montar(async () => { chamadas++; }, { obterCredencial: () => {
    iniciou(); return new Promise(resolve => { resolverCredencial = resolve; });
  } });
  const controller = new AbortController();
  const pendente = transportar({ state: {}, questions, expectativas }, { signal: controller.signal });
  await iniciada; controller.abort(); resolverCredencial('chave-fixture');
  await assert.rejects(pendente, { message: 'jev_transport_error' });
  assert.equal(chamadas, 0);
});
