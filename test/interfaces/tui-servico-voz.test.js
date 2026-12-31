import test from "node:test";
import assert from "node:assert/strict";
import { criarCatalogoVozResidente } from "../../src/aplicacao/operacoes/catalogo-voz-residente.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { criarFronteiraTui } from "../../src/interfaces/tui/fronteira.js";
import { TERMINAL } from "../fixtures/terminal.js";

const ceder = () => new Promise((resolve) => setImmediate(resolve));

test("TUI-VOZ: inicia uma vez, mostra eventos e aguarda a liberação ao parar", async () => {
  const abriu = Promise.withResolvers();
  const liberar = Promise.withResolvers();
  let evento;
  let cancelado = false;
  const catalogo = criarCatalogoVozResidente({ escutar: async (parametros, contexto) => {
    evento = contexto.publicar;
    abriu.resolve(parametros);
    await new Promise((resolve) => contexto.sinalAbortar.addEventListener("abort", () => { cancelado = true; resolve(); }, { once: true }));
    await liberar.promise;
    return { estado: "cancelado" };
  } }).filter(({ id }) => id === "voz_escutar");
  const porta = criarFronteiraTui({ fachada: criarFachadaOperacoes(catalogo), ator: { modo: "terminal" }, contexto: { terminal: TERMINAL } });
  let atual;
  const desobservar = porta.observarVoz((retrato) => { atual = retrato; });
  assert.equal(porta.iniciarVoz({ cadastro: true, encerramento: "explicito" }), true);
  assert.equal(porta.iniciarVoz(), false);
  assert.deepEqual(await abriu.promise, { cadastro: true, encerramento: "explicito" });
  assert.equal(atual.estado, "iniciando");
  evento({ tipo: "escutando" });
  evento({ tipo: "pedido_entendido", pessoa: "Ana", pedido: "Liga\u001b o canal" });
  evento({ tipo: "pedido", estado: "recusado", acoes: [{ posicao: 1, operacao: "mute", resultado: "negado" }],
    pendentes: [{ posicao: 2, operacao: "solo", motivo: "dependencia_nao_concluida" }] });
  assert.equal(atual.estado, "escutando");
  assert.match(atual.linhas.join(" "), /1\. mute: não permitido.*2\. solo: não tentada \(depende de uma ação que não foi concluída\)/);
  assert.equal(atual.linhas.join(" ").includes(String.fromCharCode(27)), false);
  const desafio = evento({ tipo: "confirmacao_solicitada", via: 2, posicao: 1, operacao: "acl_conceder", parametros: { id: "ana" } });
  assert.equal(desafio, false);
  assert.match(atual.linhas.at(-1), /ação recusada/);
  let terminou = false;
  const parada = porta.pararVoz().then(() => { terminou = true; });
  await ceder();
  assert.equal(cancelado, true);
  assert.equal(terminou, false);
  assert.equal(atual.estado, "parando");
  liberar.resolve();
  await parada;
  assert.equal(atual.estado, "parado");
  desobservar();
});

test("TUI-VOZ: terminal sem identidade local é negado sem iniciar captura", async () => {
  let iniciou = false;
  const catalogo = criarCatalogoVozResidente({ escutar: () => { iniciou = true; } }).filter(({ id }) => id === "voz_escutar");
  const porta = criarFronteiraTui({ fachada: criarFachadaOperacoes(catalogo), ator: { modo: "terminal" }, contexto: {} });
  let atual;
  porta.observarVoz((retrato) => { atual = retrato; });
  assert.equal(porta.iniciarVoz(), true);
  await ceder();
  assert.equal(iniciou, false);
  assert.equal(atual.estado, "encerrado");
  assert.match(atual.linhas.join(" "), /A escuta não começou: este terminal não pode iniciar a escuta/);
});
