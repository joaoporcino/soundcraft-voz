---
nome: "Vincular pessoas e papéis habituais"
resumo: "Vincula e desvincula em lote os papéis habituais, pelos dois lados."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../vinculos-cadastro.md"]
---
## Situação atual

- Entregas: CADASTRO-VINCULOS

# Vincular pessoas e papéis habituais

Código: [vincular-papeis.js](../../../../../src/aplicacao/casos-de-uso/pessoas/vincular-papeis.js). IDs de catálogo: `pessoa_vincular_papeis` e `papel_vincular_pessoas`.

## Objetivo

Manter os papéis habituais pelos dois lados; papel habitual não concede acesso. Nível: básico.

## Entrada

`id`, `adicionar` e `remover`. Porta: `emLote(executar)`, que entrega as portas do cadastro numa única transação.

## Fluxo

1. Conferir o registro de partida.
2. Remover e depois adicionar, ignorando o que já está como pedido.
3. Ler o registro de partida na mesma transação.

## Autorização

Catálogo de gestão: somente o [terminal local](../acesso/identificar-terminal-local.md).

## Resultado e falhas

`vinculado` ou `inalterado`, com `adicionados` e `removidos`, conforme o [contrato](../../vinculos-cadastro.md#operações-de-vínculo). Recusa registro inexistente, pessoa inativa e, sem a permissão `atribuir_perfil_administrador`, o papel `administrador` (`acesso_negado`). Qualquer recusa desfaz o lote inteiro, sem gravar.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VINCULOS-PESSOA-PAPEL`: os dois sentidos gravam em `pessoa.papeis`.
