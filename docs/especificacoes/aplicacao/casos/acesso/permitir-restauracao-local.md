---
nome: "Permitir a restauração pelo terminal local"
resumo: "Concede a restauração administrativa ao terminal local enquanto o evento atual não muda."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "identificar-terminal-local.md"]
---
## Situação atual

- Entregas: PILOTO-TRAVAS

# Permitir a restauração pelo terminal local

Código: [permitir-restauracao-local.js](../../../../../src/aplicacao/casos-de-uso/acesso/permitir-restauracao-local.js). O contrato está em [Restauração administrativa](../../piloto-voz-retorno.md#restauração-administrativa).

## Objetivo

Dar à sessão de retorno o autorizador da restauração. Nível: básico.

## Entrada

`terminal`, a identidade criada pela composição do terminal, e a porta `eventoAtual()`, que devolve o ID do evento atual, `undefined` no padrão, ou lança em falha de leitura. Sem cadastro de eventos a porta não é fornecida.

## Fluxo

1. Sem a porta ou sem a identidade do terminal local, não devolver autorizador.
2. Ler o evento atual e guardá-lo como o contexto da sessão.
3. Sem evento, devolver um autorizador que nega, com a recusa `sem_evento_atual`.
4. Senão, devolver um autorizador que lê o evento atual a cada consulta e só concede enquanto ele é o do passo 2.

## Autorização

Só o terminal local. A sessão consulta o autorizador antes da leitura e de novo antes da escrita.

## Resultado e falhas

`undefined` sem porta, sem identidade ou com falha na primeira leitura. Falha de leitura numa consulta posterior é lançada, e quem chama não escreve.

## Casos de uso usados

[Identificar o terminal local](identificar-terminal-local.md).

## Critérios de aceite

- `RESTAURACAO-ADMINISTRATIVA`: o operador restaura após revogação do músico, e a troca de evento ou a falta dele nega.
