import test from "node:test";
import assert from "node:assert/strict";
import { consultarTipoDePedidoJev } from "../../../src/integracoes/adapters/jev-tipo-pedido.js";

test("pergunta do tipo informa modelo e tokens e mantém a dúvida abaixo da confiança", async () => {
  const medidas = [];
  const consultar = (confidence) => consultarTipoDePedidoJev({ texto: "exclui a equipe coral" }, {
    confiancaMinima: 0.8, aoMedir: (medida) => medidas.push(medida),
    transportar: async () => ({
      model: "jev-teste", usage: { input_tokens: 120, output_tokens: 3 }, answers: { tipo: { choice: "cadastro", confidence } },
    }),
  });
  assert.equal(await consultar(0.9), "cadastro");
  assert.equal(await consultar(0.5), "duvida");
  assert.deepEqual(medidas, Array(2).fill({ modelo: "jev-teste", tokens_entrada: 120, tokens_saida: 3 }));
});
