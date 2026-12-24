---
nome: "Sessão de estado da mesa"
resumo: "Mantém em memória os controles e as rotas observados, marcados por geração de conexão."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: MESA-SESSAO-CONTINUA

# Sessão de estado da mesa

Código: [sessao-estado-mesa.js](../../../../../src/aplicacao/casos-de-uso/mesa/sessao-estado-mesa.js). Usado por `acompanhar_mesa`. O contrato está em [Sessão contínua de observação](../../piloto-voz-retorno.md#sessão-contínua-de-observação).

## Objetivo

Quem acompanha a mesa consulta o último valor observado sem confundir com o de uma conexão anterior. Nível: básico.

## Entrada

`mesa` (ID cadastrado) e a porta `publicar`. Os eventos chegam por `receber`.

## Fluxo

1. A geração aberta passa a ser a ativa e reinicia a revisão do patch.
2. Ignorar evento de outra geração e valor fora do formato.
3. Guardar controle ou rota e publicar a observação.
4. No encerramento, marcar o que foi observado como desatualizado.

## Autorização

Nenhuma: só lê eventos. A sessão que o chama exige o terminal local.

## Resultado e falhas

`conectada`, `observado`, `desconhecido` e `desatualizado`. `consultar` devolve os 24 canais e o patch, com `desconhecido` no que nunca chegou. Nada é persistido.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `SESSAO-CONTINUA-COM-RECONEXAO`: a sessão reconecta, e evento atrasado não revalida fader nem patch.
