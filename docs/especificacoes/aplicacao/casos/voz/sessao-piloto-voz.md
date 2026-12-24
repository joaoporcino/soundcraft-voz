---
nome: "Sessão do piloto de voz"
resumo: "Carrega a transcrição, conecta a mesa, atende só com a sessão iniciada e encerra as duas uma vez."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "piloto-retorno-simulado.md"]
---
## Situação atual

- Entregas: PILOTO-TRAVAS

# Sessão do piloto de voz

Código: [sessao-piloto-voz.js](../../../../../src/aplicacao/casos-de-uso/voz/sessao-piloto-voz.js). O contrato está em [Piloto de voz com Parakeet sobre WebSocket local](../../piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local).

## Objetivo

Manter o ciclo de vida do piloto de voz. Nível: composto.

## Entrada

Portas: `transcricao` (`iniciar`, `encerrar`), `mesa` (`iniciar`, `aguardarObservacao`, `encerrar`) e `roteiro`, o que atende cada pedido.

## Fluxo

1. `iniciar`, uma vez: carregar a transcrição e, pronta, conectar a mesa.
2. Atender pedidos só entre o início e o encerramento.
3. `encerrar`, uma vez: encerrar a transcrição e a mesa, mesmo que uma falhe.

## Autorização

Nenhuma própria: o roteiro e a sessão de retorno decidem.

## Resultado e falhas

`sessao_nao_iniciada`, `sessao_encerrada`, `conexao_indisponivel` ou `captura_indisponivel`. No encerramento, a parte que falha fica `incerto`, e a mesa não conectada, `nao_iniciada`.

## Casos de uso usados

Nenhum: o roteiro chega por porta.

## Critérios de aceite

- `VOZ-PARAKEET-SOBRE-WEBSOCKET`: pré-carga, ajuste e restauração, e encerramento durante a carga sem iniciar a mesa.
