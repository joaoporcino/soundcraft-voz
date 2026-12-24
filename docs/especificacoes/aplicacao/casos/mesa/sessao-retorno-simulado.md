---
nome: "Sessão sobre a mesa simulada"
resumo: "Monta a sessão de retorno sobre envios simulados em memória, um por pessoa e fonte."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "sessao-retorno.md"]
---
## Situação atual

- Entregas: PILOTO-TRAVAS

# Sessão sobre a mesa simulada

Código: [sessao-retorno-simulado.js](../../../../../src/aplicacao/casos-de-uso/mesa/sessao-retorno-simulado.js). IDs de catálogo: MESA-03. O contrato está em [Sessão de ajuste simulado](../../piloto-voz-retorno.md#sessão-de-ajuste-simulado).

## Objetivo

A CLI e o piloto de voz simulado obtêm uma sessão de retorno sem mesa física. Nível: orquestrador.

## Entrada

`config`, `nivelSimulado` (inteiro de 0 a 100), `agora`, `autorizarAjuste` e `criarAcessoRestauracao`. Portas: `prepararMesa(envios)`, que devolve a mesa em memória, e `ajustar(pedido)`, o ajuste do retorno simulado.

## Fluxo

1. Recusar configuração ou nível inválido e copiar a configuração.
2. Preparar a mesa com um envio no nível simulado por pessoa e fonte.
3. Criar a sessão de retorno com uma porta que observa o envio de 0 a 1 e aplica pelo ajuste simulado, na revisão observada.

## Autorização

Nenhuma própria: a sessão de retorno consulta `autorizarAjuste` e `criarAcessoRestauracao`.

## Resultado e falhas

`null` nas recusas do passo 1. A aplicação devolve a revisão nova; as demais respostas do ajuste passam como vieram.

## Casos de uso usados

[Sessão de controle do retorno](sessao-retorno.md) e [Ajustar o retorno simulado](ajustar-retorno-simulado.md).

## Critérios de aceite

- `VOZ-SIMULADA-COM-TRAVAS`: ajuste pela observação atual, desfazer do último e recusas sem alterar o envio.
- `RESTAURACAO-ADMINISTRATIVA`: o operador restaura após revogação do músico.
