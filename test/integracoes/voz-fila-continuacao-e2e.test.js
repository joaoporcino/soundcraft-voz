import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoVozMesa } from "../../src/composicao/voz-mesa.js";
import { acao, FIM, LIMITES, preparar } from "../fixtures/voz-laco-cli.js";

test("VOZ-FILA: recusa de um controle não impede ação independente autorizada na mesa simulada", async (t) => {
  const c = await preparar(t, { sobrescritas: { mgmask: 0, "i.2.solo": 0 } });
  const { laco, config, falha, encerrar } = await criarLacoVozMesa({ arquivo: c.config, banco: c.banco, ambiente: LIMITES });
  assert.equal(falha, undefined);
  t.after(encerrar);
  const roteiro = [...acao("solo_canal_mesa", { canal: "c2", solo: "k1" }),
    ...acao("pan_canal_mesa", { canal: "c1", posicao: "k2" }), ...FIM];
  const corpos = [];
  const escolha = await laco.interpretar({ config, pessoa: "operador", texto: "liga o solo do canal 3 e coloca o pan do violão 30 para a esquerda",
    autorizarJev: true, prazoMs: 5000, pedidoId: "continuacao-som" }, {
    obterCredencial: () => "credencial-de-teste", fetchImpl: async (_url, { body }) => {
      corpos.push(JSON.parse(body));
      return Response.json(roteiro.shift());
    },
  });
  assert.ok(escolha.comando, JSON.stringify({ escolha, corpos }));
  const original = escolha.comando.operacoesMesa;
  escolha.comando.operacoesMesa = { ...original, fabricaAcesso: (revisoes) => {
    const acesso = original.fabricaAcesso(revisoes);
    return { permite: (pedido) => pedido.operacao === "solo_canal_mesa" ? false : acesso.permite(pedido) };
  } };
  const resultado = await laco.executar(escolha.comando);
  assert.equal(resultado.estado, "negado", JSON.stringify(resultado));
  assert.deepEqual(resultado.acoes.map(({ posicao, operacao_id, estado }) => [posicao, operacao_id, estado]), [
    [1, "solo_canal_mesa", "negado"], [2, "pan_canal_mesa", "aplicado_simulado"],
  ]);
  assert.deepEqual(await c.escritas(), ["3:::SETD^i.0.pan^0.35"]);
});
