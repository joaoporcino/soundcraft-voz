---
nome: "Guarda local da frase"
resumo: "Diz se uma frase com comando escolhido deve virar dúvida por negação ou pedido composto."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: PILOTO-INTERPRETADOR

# Guarda local da frase

Código: [guarda-frase.js](../../../../../src/aplicacao/casos-de-uso/voz/guarda-frase.js). O contrato está em [Guarda local da frase](../../piloto-voz-retorno.md#guarda-local-da-frase). É uma função pura, sem porta nem efeito.

## Objetivo

Impedir que um pedido negado ou composto produza efeito. Nível: básico.

## Entrada

`texto` e `fontes` configuradas (`canal` e `nomes`).

## Fluxo

1. Separar palavras e pontuação, sem distinguir caixa; o acento de "é" distingue a conjunção "e".
2. Procurar negação.
3. Procurar conjunção, artigo após separador, mais de um trecho com ação ou nomes de mais de uma fonte.

## Autorização

Nenhuma.

## Resultado e falhas

`negacao_na_frase`, `pedido_composto` ou `null` quando a frase pode seguir.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `GUARDA-LOCAL-DA-FRASE`: um só pedido segue; negação e mais de uma ação ou alvo viram dúvida.
