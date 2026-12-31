---
nome: "Consultar a mesa por voz"
resumo: "Responde por escrito uma pergunta sobre a mesa já reconhecida no computador, sem escrever."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["../../leitura-mesa-voz.md", "executar-pedido-pelo-laco.md", "../mesa/consultar-nivel.md"]
---
## Situação atual

- Entregas: VOZ-LEITURA-MESA

# Consultar a mesa por voz

Código: [consultar-mesa-por-voz.js](../../../../../src/aplicacao/casos-de-uso/voz/consultar-mesa-por-voz.js), com a frase em [frase-da-leitura.js](../../../../../src/aplicacao/casos-de-uso/voz/apoio/frase-da-leitura.js). Contrato: [Leitura da mesa por voz](../../leitura-mesa-voz.md).

## Objetivo

Responder o que foi perguntado sobre um alvo da mesa. Nível: composto.

## Entrada

A pergunta reconhecida pela [análise local](../../../../../src/harness/perguntas-mesa.js) e o sinal de cancelamento. Portas: `permitido()`, `vigente()`, `consultar()` e `motivoDaRecusa()`.

## Fluxo

1. Conferir origem, evento e permissão do alvo; sem elas, `negado` sem ler.
2. Consultar uma vez pelo executor.
3. Conferir que nada mudou desde o reconhecimento; se mudou, suprimir os valores.
4. Montar a frase só com o que foi perguntado. O chamador confere de novo antes de publicar.

## Autorização

A permissão da consulta no alvo exato. A composição entrega somente portas de leitura.

## Resultado e falhas

`consultado`, `negado`, `indisponivel`, `escopo_negado`, `cancelado` ou `recusado` (`consulta_nao_autorizada`). Falha de leitura não é repetida nem vira valor.

## Casos de uso usados

[Consultar nível e mute](../mesa/consultar-nivel.md), [consultar processamentos](../mesa/consultar-processamentos.md) e [consultar controles](../mesa/consultar-controles.md), pelo executor.

## Critérios de aceite

- `LEITURA-MESA-FORMAS`, `LEITURA-MESA-SEM-AJUSTE`, `LEITURA-MESA-ACESSO` e `LEITURA-MESA-HISTORICO`, no [contrato](../../leitura-mesa-voz.md#critérios-de-aceite).
