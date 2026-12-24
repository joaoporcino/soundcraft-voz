---
nome: "Consultar os vínculos com a entrada do computador"
resumo: "Devolve os vínculos salvos com a situação de cada um na descoberta atual."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../dominio/voz/vinculo-entrada-computador.md", "listar-entradas-computador.md"]
---
## Situação atual

- Entregas: VOZ-VINCULO-ENTRADA-COMPUTADOR

# Consultar os vínculos com a entrada do computador

Código: [consultar-entradas-computador.js](../../../../../src/aplicacao/casos-de-uso/voz/consultar-entradas-computador.js). ID de catálogo: `entrada_computador_consultar`.

## Objetivo

Mostrar de onde vem a voz de cada pessoa e se o dispositivo está disponível. Nível: composto.

## Entrada

Nenhum parâmetro. Portas `vinculos`, com `consultar()`, e `descoberta`.

## Fluxo

1. Lê os vínculos e a revisão.
2. Sem vínculos, responde sem chamar a descoberta.
3. Lista as entradas e calcula a [situação](../../../dominio/voz/vinculo-entrada-computador.md#identidade-do-dispositivo) de cada vínculo.

## Autorização

Terminal local, conferido pelo catálogo.

## Resultado e falhas

`lido` com `revisao` e `vinculos`. Sem descoberta, as situações são `nao_verificado` e `descoberta` traz o motivo e a orientação.

## Casos de uso usados

[Listar entradas de áudio do computador](listar-entradas-computador.md).

## Critérios de aceite

- `ENTRADA-COMPUTADOR-SITUACAO`: cada situação é informada e a consulta funciona sem Python.
