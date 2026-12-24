---
nome: "Vincular pessoas e eventos"
resumo: "Vincula e desvincula em lote participantes, partindo do evento ou da pessoa."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../vinculos-cadastro.md"]
---
## Situação atual

- Entregas: CADASTRO-VINCULOS

# Vincular pessoas e eventos

Código: [vincular-participantes.js](../../../../../src/aplicacao/casos-de-uso/eventos/vincular-participantes.js). IDs de catálogo: `evento_vincular_pessoas` e `pessoa_vincular_eventos`.

## Objetivo

Montar a escala pelos dois lados, com a mesma regra. Nível: básico.

## Entrada

`id`, `adicionar`, `remover` e `papelHabitual`. Porta: `emLote(executar)`, que entrega as portas do cadastro numa única transação.

## Fluxo

1. Conferir o registro de partida.
2. Remover e depois adicionar, ignorando o que já está como pedido.
3. Ler o registro de partida na mesma transação.

## Autorização

Catálogo de gestão: somente o [terminal local](../acesso/identificar-terminal-local.md).

## Resultado e falhas

`vinculado` ou `inalterado`, com `adicionados` e `removidos`, conforme o [contrato](../../vinculos-cadastro.md#operações-de-vínculo). Recusa pessoa inativa ou inexistente, evento inexistente e a retirada do último administrador. A resposta traz os papéis de quem entrou. Qualquer recusa desfaz o lote inteiro, sem gravar.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VINCULOS-PESSOA-EVENTO`: os dois sentidos gravam em `evento.participantes`, sem duplicar.
