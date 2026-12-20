import test from "node:test";
import assert from "node:assert/strict";
import { criarSessaoRetornoSoundcraftSimulada } from "../../src/aplicacao/composicao-controle-retorno.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";

const campo = "i.3.aux.2.value";
const consulta = { acao: "consultar", pessoa: "ana", fonte: 4 };
const pedido = { ...consulta, acao: "ajustar", nivel: 55 };

const config = (endereco) => ({
  mesa: { endereco, biblioteca: "fork-fixado" },
  pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 10, teto: 60, comandos_por_minuto: 4, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
});

function declaracao(endereco, geracao) {
  return {
    mesa: { tipo: "modelo.equipamento_mesa", id: endereco, escopo: "simulacao" },
    recurso: "envio:4:3",
    operacao: { id: "nivel_envio", direcao: "escrita" },
    contextoAvaliacao: { adapter: "soundcraft-ui-fork", geracao },
    suporteMesa: "suportado",
    suporteAdapter: "suportado",
    restricoes: { unidade: "linear", minimo: 0, maximo: 1 },
    evidencia: [{ origem: "fixture", metodo: "simulacao", afirmacao: "Suporte no simulador", escopo: {} }],
  };
}

async function abrir(t, { registros = (d) => [d], verificarEvidencias = () => true, autorizarAjuste, criarAcessoRestauracao, nivelInicial = 0.5 } = {}) {
  const mesa = criarMesaUiSimulada({ sobrescritas: { [campo]: nivelInicial }, eco: true });
  const endereco = `127.0.0.1:${await mesa.listen()}`;
  let capacidade;
  const sessao = criarSessaoRetornoSoundcraftSimulada({
    config: config(endereco), prazoMs: 2_000,
    consultarCapacidades: () => registros(capacidade),
    verificarEvidencias, autorizarAjuste, criarAcessoRestauracao,
  });
  t.after(async () => {
    try { await sessao.encerrar(); } finally { await mesa.close(); }
  });
  assert.equal(sessao.iniciar(), true);
  const leitura = await sessao.aguardarObservacao({ canal: 4, aux: 3, sinal: AbortSignal.timeout(2_500) });
  assert.equal(leitura?.valor, nivelInicial);
  capacidade = declaracao(endereco, leitura.geracao);
  return { mesa, sessao };
}

test("capacidade simulada recusa destinos fora de loopback", () => {
  for (const endereco of ["192.0.2.1:1234", "localhost:1234", "127.0.0.1:65536", "127.0.0.1:0"]) {
    assert.equal(criarSessaoRetornoSoundcraftSimulada({ config: config(endereco), prazoMs: 500 }), null);
  }
});

test("controle simulado recusa capacidade inválida sem emitir escrita", { timeout: 30_000 }, async (t) => {
  for (const [nome, registros, verificarEvidencias] of [
    ["ausente", () => []],
    ["ambígua", (d) => [d, d]],
    ["geração antiga", (d) => [{ ...d, contextoAvaliacao: { ...d.contextoAvaliacao, geracao: "0" } }]],
    ["outro alvo", (d) => [{ ...d, recurso: "envio:4:2" }]],
    ["somente leitura", (d) => [{ ...d, operacao: { ...d.operacao, direcao: "leitura" } }]],
    ["adapter desconhecido", (d) => [{ ...d, suporteAdapter: "desconhecido" }]],
    ["mesa incompatível", (d) => [{ ...d, suporteMesa: "nao_suportado" }]],
    ["evidência recusada", (d) => [d], () => false],
    ["verificador ausente", (d) => [d], null],
    ["unidade incompatível", (d) => [{ ...d, restricoes: { ...d.restricoes, unidade: "dB" } }]],
    ["faixa ausente", (d) => [{ ...d, restricoes: { unidade: "linear", minimo: 0 } }]],
    ["valor fora da faixa", (d) => [{ ...d, restricoes: { ...d.restricoes, maximo: 0.54 } }]],
    ["fonte indisponível", () => { throw new Error("falha da fonte"); }],
  ]) {
    await t.test(nome, async (subteste) => {
      const { mesa, sessao } = await abrir(subteste, { registros, verificarEvidencias });
      assert.equal((await sessao.executar(consulta)).estado, "observado");
      assert.deepEqual(await sessao.executar(pedido), { estado: "recusado_antes_emissao", motivo: "capacidade_nao_confirmada" });
      assert.deepEqual(mesa.comandos, []);
      assert.equal(mesa.ler(campo), 0.5);
    });
  }
});

test("controle simulado revalida a declaração no envio do frame", { timeout: 10_000 }, async (t) => {
  let consultas = 0;
  const { mesa, sessao } = await abrir(t, { registros: (d) => ++consultas <= 2 ? [d] : [] });
  assert.deepEqual(await sessao.executar(pedido), { estado: "recusado_antes_emissao", motivo: "capacidade_nao_confirmada" });
  assert.equal(consultas, 3);
  assert.deepEqual(mesa.comandos, []);
  assert.equal(mesa.ler(campo), 0.5);
});

test("controle simulado emite um quadro por ajuste ou desfazer com capacidade e efeito observado", { timeout: 10_000 }, async (t) => {
  const { mesa, sessao } = await abrir(t);
  assert.equal((await sessao.executar(pedido)).estado, "observado");
  assert.equal(mesa.ler(campo), 0.55);
  assert.equal((await sessao.executar({ acao: "desfazer", pessoa: "ana" })).estado, "observado");
  assert.equal(mesa.ler(campo), 0.5);
  assert.deepEqual(mesa.comandos, [`3:::SETD^${campo}^0.55`, `3:::SETD^${campo}^0.5`]);
});

test("restauração no WebSocket simulado exige capacidade atual e emite um único quadro", { timeout: 10_000 }, async (t) => {
  let declarada = true;
  const { mesa, sessao } = await abrir(t, {
    registros: (d) => declarada ? [d] : [],
    nivelInicial: 0.5025,
    criarAcessoRestauracao: () => async () => true,
  });
  assert.equal((await sessao.executar(pedido, undefined, "ajuste-original")).estado, "observado");
  declarada = false;
  const restaura = { acao: "restaurar", pessoa: "ana" };
  assert.equal((await sessao.executar(restaura)).estado, "recusado_antes_emissao");
  assert.equal(mesa.comandos.length, 1);
  declarada = true;
  const resultado = await sessao.executar(restaura);
  assert.equal(resultado.posterior, 50.25);
  assert.equal(resultado.pedido_original_id, "ajuste-original");
  assert.equal((await sessao.executar(restaura)).estado, "sem_ajuste_para_desfazer");
  assert.deepEqual(mesa.comandos, ["3:::SETD^" + campo + "^0.55", "3:::SETD^" + campo + "^0.5025"]);
});
