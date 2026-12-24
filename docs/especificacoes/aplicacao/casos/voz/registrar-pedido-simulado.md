---
nome: "Registrar o pedido simulado"
resumo: "Entrega à porta de registro um evento por frase da simulação."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: PILOTO-REGISTRO

# Registrar o pedido simulado

Código: [registrar-pedido-simulado.js](../../../../../src/aplicacao/casos-de-uso/voz/registrar-pedido-simulado.js). O contrato está em [Registro por pedido simulado](../../piloto-voz-retorno.md#registro-por-pedido-simulado).

## Objetivo

A composição simulada registra o que cada frase produziu. Nível: básico.

## Entrada

`data`, `pessoa`, `duracaoMs`, `comando`, `resultado` e a porta `registrar`.

## Fluxo

1. Montar o evento de origem `simulacao` com os campos disponíveis; a fonte vem do destino ou do comando.
2. Registrar e devolver o resultado.

## Autorização

Nenhuma: não altera a mesa nem lê o histórico.

## Resultado e falhas

Devolve o `resultado` recebido. Falha da porta acrescenta `registro: "falha_registro"`, sem repetir o comando. Frase, áudio, resposta bruta e credenciais ficam fora.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `REGISTRO-SIMULADO-POR-FRASE`: ajustes, recusas, cancelamento e falha de registro sem repetir o efeito.
