import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { escolherComandoPessoa } from "../../../../src/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.js";
import { avaliarGuardaFrase } from "../../../../src/aplicacao/casos-de-uso/voz/apoio/guarda-frase.js";

const corpus = JSON.parse(readFileSync(new URL("../../../fixtures/piloto-jev-corpus.json", import.meta.url), "utf8"));
const FONTES = corpus.fontes;
const NEGACAO = "negacao_na_frase";
const COMPOSTO = "pedido_composto";

test("frase com um só pedido segue para o efeito", () => {
  for (const frase of [
    "Aumenta o violão", "AUMENTA O VIOLAO", "Aumente violão no meu retorno, por favor.",
    "mais contrabaixo", "Aumenta o violão, mais um pouco", "Aumenta o violão, só um pouco, por favor",
    "Aumenta o violão, um pouquinho", "Sobe a voz guia no meu retorno.", "O baixo é pouco, aumenta",
    ...corpus.casos.filter(({ escolha }) => !["duvida", "sem_comando"].includes(escolha)).map(({ texto }) => texto),
  ]) assert.equal(avaliarGuardaFrase(frase, FONTES), null, frase);
});

test("negação em qualquer posição, com ou sem acento e maiúsculas, vira dúvida", () => {
  for (const frase of [
    "Não diminua o violão no meu retorno", "nao aumenta o violão", "NÃO AUMENTA O VIOLÃO",
    "Não, aumenta o violão", "Nem mexe no baixo", "Nunca tira o violão", "Jamais muta a voz guia",
    "aumenta o violão não", "Na\u0303o aumenta o violão",
  ]) assert.equal(avaliarGuardaFrase(frase, FONTES), NEGACAO, frase);
});

test("mais de uma ação ou de um alvo vira dúvida", () => {
  for (const frase of [
    "aumenta o violão e diminui o baixo", "Aumenta o violão e o baixo", "Aumenta violão, diminui baixo", "Aumenta o violão, diminui o baixo",
    "Aumenta o violão depois muta o baixo", "Aumenta o violão. Diminui.", "Aumenta o violão também o teclado",
    "Aumenta o violão, o teclado", "Aumenta o violão baixo", "mais violão menos guia, mais um pouco",
    "Aumenta ou diminui o violão", "AUMENTA O VIOLÃO E O PIANO",
  ]) assert.equal(avaliarGuardaFrase(frase, FONTES), COMPOSTO, frase);
});

test("a guarda converte o comando do provedor em dúvida com motivo e preserva as demais escolhas", async () => {
  const config = { fontes: FONTES, pessoas: [{ id: "ana" }] };
  const escolher = (texto, escolha) => escolherComandoPessoa(
    { config, pessoa: "ana", texto, autorizado: true }, { consultar: async () => escolha },
  );
  assert.deepEqual(await escolher("Não diminua o violão no meu retorno", "aumentar_4"), { estado: "duvida", motivo: NEGACAO });
  assert.deepEqual(await escolher("Aumenta o violão e diminui o baixo", "aumentar_4"), { estado: "duvida", motivo: COMPOSTO });
  assert.deepEqual(await escolher("Não desfaz", "desfazer"), { estado: "duvida", motivo: NEGACAO });
  assert.deepEqual(await escolher("não faça nada", "sem_comando"), { estado: "sem_comando" });
});
