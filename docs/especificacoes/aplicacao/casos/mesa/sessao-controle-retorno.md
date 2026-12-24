---
nome: "Sessão sobre a mesa do controle"
resumo: "Confere configuração, biblioteca e prazo e monta a sessão de retorno sobre a mesa do controle."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "sessao-retorno.md"]
---
## Situação atual

- Entregas: APP-COMPOSICAO

# Sessão sobre a mesa do controle

Código: [sessao-controle-retorno.js](../../../../../src/aplicacao/casos-de-uso/mesa/sessao-controle-retorno.js). IDs de catálogo: MESA-03. O contrato está em [Sessão de controle do retorno](../../piloto-voz-retorno.md#sessão-de-controle-do-retorno).

## Objetivo

A CLI, a voz e o piloto simulado obtêm a sessão que consulta e ajusta o retorno na mesa. Nível: composto.

## Entrada

`config`, `prazoMs`, `autorizarAjuste`, `criarAcessoRestauracao`, `nivelEnvioSuportado`, `supervisionada` e `vozSimulada`. Portas: `bibliotecaCompativel(config)` e `criarMesa({ nivelEnvioSuportado })`.

## Fluxo

1. Recusar configuração inválida, biblioteca incompatível ou `prazoMs` fora de 250 a 60000.
2. Criar a mesa pela porta; na supervisionada, nenhum nível é suportado (PU-01).
3. Criar a sessão de retorno e expor `executar`, `iniciar`, `aguardarObservacao`, `encerrar` e, só com `vozSimulada`, `executarVozSimulada`.

## Autorização

Nenhuma própria: a sessão de retorno consulta `autorizarAjuste` e `criarAcessoRestauracao`.

## Resultado e falhas

`null` nas recusas do passo 1, sem criar a mesa.

## Casos de uso usados

[Sessão de controle do retorno](sessao-retorno.md).

## Critérios de aceite

- `COMPOSICAO-RECUSA-CAPACIDADE-AUSENTE`: a sessão supervisionada lê o nível e não escreve.
- `CONTROLE-DE-VOZ-SO-LOOPBACK`: a sessão de voz simulada só existe sobre loopback.
