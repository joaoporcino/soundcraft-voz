---
nome: "Consultar controles da mesa"
resumo: "Lê os controles de um canal, envio, efeito ou dos grupos de mute."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../executor-operacoes.md"]
---
## Situação atual

- Entregas: SOUNDCRAFT-CONTROLES, SOUNDCRAFT-CONTROLES-MESA

# Consultar controles da mesa

Código: [consultar-controles.js](../../../../../src/aplicacao/casos-de-uso/mesa/consultar-controles.js). Contrato e operações: [Controles de canal, envio, efeito e grupo de mute](../../executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute).

## Objetivo

O operador de mesa lê o estado dos controles de um alvo, com limites e o que está indisponível. Nível: básico.

## Entrada

`consulta`, `alvo` e sinal de cancelamento. Portas: `permite(alvo)` e `mesa.observarControles(pedido)`.

## Fluxo

1. Validar consulta e alvo.
2. Autorizar o alvo e observar pela porta.
3. Autorizar de novo e projetar valores, limites e indisponíveis.

## Autorização

Permissão da consulta no alvo, antes da leitura e antes de devolver.

## Resultado e falhas

`consultado`, `invalido`, `negado`, `indisponivel` ou `cancelado`. Não escreve.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CONTROLE-CONSULTA`: a consulta devolve valores e limites do alvo autorizado sem escrever.
