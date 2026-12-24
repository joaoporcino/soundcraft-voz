---
nome: "Definir os papéis no evento"
resumo: "Substitui os papéis de um participante do evento."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../vinculos-cadastro.md"]
---
## Situação atual

- Entregas: CADASTRO-VINCULOS

# Definir os papéis no evento

Código: [definir-papeis.js](../../../../../src/aplicacao/casos-de-uso/eventos/definir-papeis.js). IDs de catálogo: `evento_definir_papeis`.

## Objetivo

Marcar o que a pessoa faz naquele evento. Nível: básico.

## Entrada

`evento`, `pessoa` e `papeis`. Porta: `emLote(executar)`, que entrega as portas do cadastro numa única transação.

## Fluxo

1. Exigir uma única participação da pessoa.
2. Exigir pessoa ativa para acrescentar qualquer papel. Para pessoa inativa, recusar com o ID da pessoa e permitir somente manter ou retirar papéis.
3. Substituir os papéis pela lista, que vale para todos, inclusive o `administrador`: retirar os que saíram e acrescentar os novos. Dar ou retirar o `administrador` exige a permissão, e o último do evento não sai.

## Autorização

Catálogo de gestão: somente o [terminal local](../acesso/identificar-terminal-local.md).

## Resultado e falhas

`vinculado` ou `inalterado`, com `adicionados` e `removidos`, conforme o [contrato](../../vinculos-cadastro.md#operações-de-vínculo). Recusa `pessoa_fora_do_evento`, `participacao_ambigua`, papel inexistente e, sem a permissão `atribuir_perfil_administrador`, dar ou retirar o `administrador` (`acesso_negado`); o último administrador do evento não é retirado (`ultimo_administrador`). Qualquer recusa desfaz o lote inteiro, sem gravar.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VINCULOS-PAPEIS-NO-EVENTO`: a lista substitui todos os papéis; dar ou retirar o `administrador` exige a permissão, e o último do evento não sai.
