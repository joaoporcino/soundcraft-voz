import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizarPalavra, PALAVRA_PADRAO, palavraValida, pedidoDepoisDaPalavra, separarFimDoPedido,
} from "../../../src/dominio/voz/palavra-de-aviso.js";

test("a palavra de aviso tem de uma a cinco palavras e o padrão é mesa de som", () => {
  assert.equal(PALAVRA_PADRAO, "mesa de som");
  for (const valida of ["som", "mesa de som", "ô mesa de som aí", "Mesa,  de som!", "canal 3"]) {
    assert.equal(palavraValida(valida), true, valida);
  }
  for (const invalida of ["", "   ", "?!", "um dois três quatro cinco seis", 3, undefined]) {
    assert.equal(palavraValida(invalida), false, String(invalida));
  }
  assert.equal(normalizarPalavra("  ô   mesa \n de som "), "ô mesa de som");
});

test("o pedido é o que vem depois da palavra no início do trecho, como foi transcrito", () => {
  for (const [texto, pedido] of [
    ["mesa de som, aumenta meu retorno", "aumenta meu retorno"],
    ["Mesa de Som! Aumenta o VIOLÃO.", "Aumenta o VIOLÃO."],
    ["  MÉSA   de... sôm:   aumenta   meu retorno ", "aumenta   meu retorno"],
    ["Mesa-de-som — abaixa o baixo", "abaixa o baixo"],
    ["mesa de som -3 no meu retorno", "-3 no meu retorno"],
    ["mesa de som. mesa de som", "mesa de som"],
    ["mesa de som, aumenta".normalize("NFD"), "aumenta"],
  ]) assert.equal(pedidoDepoisDaPalavra(texto, "mesa de som"), pedido, texto);
  assert.equal(pedidoDepoisDaPalavra("o tecnica aumenta", "Ô, técnica!"), "aumenta");
});

test("palavra parecida, no meio ou sozinha não gera pedido", () => {
  for (const texto of [
    "mesa do som, aumenta meu retorno", "mesa de sons aumenta", "mesa de somar aumenta", "a mesa de som aumenta",
    "ele falou mesa de som, aumenta meu retorno", "mesa som aumenta", "mesade som aumenta", "mesa de som",
    "Mesa de som...", "mesa de", "aumenta meu retorno", "", undefined,
  ]) assert.equal(pedidoDepoisDaPalavra(texto, "mesa de som"), undefined, String(texto));
  assert.equal(pedidoDepoisDaPalavra("qualquer frase", "..."), undefined);
});

test("o fim do pedido só vale como sufixo completo e respeita a expressão da instalação", () => {
  assert.equal(separarFimDoPedido("Reduz o VIOLÃO em -3. Fim do pedido!"), "Reduz o VIOLÃO em -3");
  assert.equal(separarFimDoPedido("Fim do pedido."), "");
  assert.equal(separarFimDoPedido("Encerre, agora!", "encerre agora"), "");
  assert.equal(separarFimDoPedido("Canal 3. PODE, executar!", "pode executar"), "Canal 3");
  assert.equal(separarFimDoPedido("Fim do pedido", "pode executar"), undefined);
  assert.equal(separarFimDoPedido("Fim do pedido e mais um canal"), undefined);
  assert.equal(separarFimDoPedido("Fim do"), undefined);
});
