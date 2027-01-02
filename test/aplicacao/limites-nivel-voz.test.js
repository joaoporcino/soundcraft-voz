import assert from "node:assert/strict";
import test from "node:test";
import { executarOperacaoMesa } from "../../src/aplicacao/operacoes/executor-operacoes-mesa.js";
import { criarMesaOperacoesSimulada } from "../../src/integracoes/mesa-operacoes-simulada.js";

const LIMITES = { nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10, excecoesAuxiliares: "3=80" };
const capacidade = { unidade: "pontos", minimo: 0, maximo: 100 };

function montar({ niveis = {}, limites = LIMITES, exigido = false, confirmar } = {}) {
  const alvo = (saida) => ({ mesa: "ui", canal: "canal-1", saida });
  const mesa = criarMesaOperacoesSimulada(["principal", "aux-1", "aux-3"].map((saida) => ({
    alvo: alvo(saida), mute: false, nivel: { valor: niveis[saida] ?? 50, unidade: "pontos" }, capacidade,
  })));
  const escritas = [];
  const acesso = { permitido: true, permite: async () => acesso.permitido };
  const historico = new Map();
  const executar = (operacao, parametros) => executarOperacaoMesa({
    operacao, parametros, ator: "ana", acesso, historico,
    mesa: { ...mesa, aplicarNivel(pedido) { escritas.push([pedido.alvo.saida, pedido.nivel.valor]); return mesa.aplicarNivel(pedido); } },
    limitesNivel: { limites, exigido, confirmar },
  });
  return { mesa, acesso, alvo, escritas, desfazer: () => executar("desfazer_ajuste", {}),
    nivel: (destino, ajuste) => executar("ajustar_nivel", { mesa: "ui", canal: "canal-1", destino, ...ajuste }) };
}

test("LIMITES-VOZ: cada saída recusa acima do próprio máximo sem escrever e diz qual é", async () => {
  const c = montar({ niveis: { principal: 74, "aux-1": 66, "aux-3": 74 } });
  assert.deepEqual(await c.nivel("principal", { variacao: 2 }), { estado: "negado", motivo: "nivel_acima_do_maximo", maximo: 75 });
  assert.deepEqual(await c.nivel("aux-1", { valor: 71 }), { estado: "negado", motivo: "nivel_acima_do_maximo", maximo: 70 });
  assert.deepEqual(await c.nivel("aux-3", { valor: 81 }), { estado: "negado", motivo: "nivel_acima_do_maximo", maximo: 80 });
  assert.deepEqual(c.escritas, []);
  assert.equal((await c.nivel("aux-3", { valor: 80 })).estado, "aplicado_simulado");
  assert.deepEqual(c.escritas, [["aux-3", 80]]);
});

test("LIMITES-VOZ: a mudança maior que o passo só acontece confirmada, com os valores de antes e depois", async () => {
  const pedidos = [];
  for (const [confirmar, estado, motivo, escritas] of [
    [async (parametros) => { pedidos.push(parametros); return true; }, "aplicado_simulado", undefined, [["principal", 56]]],
    [async () => false, "negado", "passo_nao_confirmado", []],
    [undefined, "negado", "passo_acima_do_limite", []],
  ]) {
    const c = montar({ confirmar });
    const resultado = await c.nivel("principal", { valor: 56 });
    assert.deepEqual([resultado.estado, resultado.motivo, c.escritas], [estado, motivo, escritas]);
  }
  assert.deepEqual(pedidos, [{ canal: "canal-1", destino: "principal", de: 50, para: 56 }]);
});

test("LIMITES-VOZ: nível mudado ou concessão retirada durante a confirmação impede a escrita", async () => {
  const mudado = montar({ async confirmar() {
    const { revisao } = await mudado.mesa.observar(mudado.alvo("aux-1"));
    await mudado.mesa.aplicarNivel({ alvo: mudado.alvo("aux-1"), nivel: { valor: 30, unidade: "pontos" }, revisao });
    return true;
  } });
  assert.equal((await mudado.nivel("aux-1", { valor: 65 })).estado, "conflito");
  assert.equal((await mudado.mesa.observar(mudado.alvo("aux-1"))).nivel, 30);
  const retirada = montar({ async confirmar() { retirada.acesso.permitido = false; return true; } });
  assert.equal((await retirada.nivel("aux-1", { valor: 65 })).estado, "negado");
  assert.deepEqual(retirada.escritas, []);
});

test("LIMITES-VOZ: na mesa real a saída sem limite definido não recebe ajuste nem desfazer", async () => {
  const semMaximo = montar({ limites: { passoAuxiliares: 10 }, exigido: true });
  assert.deepEqual(await semMaximo.nivel("aux-1", { variacao: 1 }), { estado: "negado", motivo: "limites_de_nivel_ausentes" });
  assert.deepEqual(semMaximo.escritas, []);
  const c = montar({ limites: { nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70 }, exigido: true });
  assert.deepEqual(await c.nivel("aux-1", { variacao: -1 }), { estado: "negado", motivo: "limites_de_nivel_ausentes" });
  assert.equal((await c.nivel("principal", { variacao: 1 })).estado, "aplicado_simulado");
  assert.deepEqual(c.escritas, [["principal", 51]]);
  const ensaio = montar({ limites: {} });
  assert.equal((await ensaio.nivel("aux-1", { valor: 100 })).estado, "aplicado_simulado");
});

test("LIMITES-VOZ: desfazer volta sem confirmar, mas não acima do máximo", async () => {
  const c = montar({ confirmar: async () => true });
  await c.nivel("aux-1", { valor: 20 });
  assert.equal((await c.desfazer()).estado, "aplicado_simulado");
  assert.deepEqual(c.escritas, [["aux-1", 20], ["aux-1", 50]]);
  const alto = montar({ niveis: { "aux-1": 90 }, confirmar: async () => true });
  await alto.nivel("aux-1", { valor: 60 });
  assert.deepEqual(await alto.desfazer(), { estado: "negado", motivo: "nivel_acima_do_maximo", maximo: 70 });
  assert.deepEqual(alto.escritas, [["aux-1", 60]]);
});
