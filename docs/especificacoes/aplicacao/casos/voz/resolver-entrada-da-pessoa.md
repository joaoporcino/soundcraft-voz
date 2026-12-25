---
nome: "Resolver a entrada do computador da pessoa"
resumo: "Devolve o vínculo da pessoa e a entrada disponível agora, ou recusa com o motivo."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../dominio/voz/vinculo-entrada-computador.md", "listar-entradas-computador.md"]
---
## Situação atual

- Entregas: VOZ-VINCULO-ENTRADA-COMPUTADOR

# Resolver a entrada do computador da pessoa

Código: [resolver-entrada-da-pessoa.js](../../../../../src/aplicacao/casos-de-uso/voz/resolver-entrada-da-pessoa.js). Sem ID de catálogo: é usado por comandos de voz.

## Objetivo

Dizer, na hora de capturar, por qual dispositivo, API e via a voz de uma pessoa entra. Nível: composto.

## Entrada

`pessoa` (ID) e, opcional, `declarado`: `via` e `canalMesa` que outra fonte afirma para a mesma pessoa. Portas `vinculos`, com `consultar()`, e `descoberta`, com `listar()`. Nada é gravado e nenhum fluxo é aberto.

## Fluxo

1. Lê o vínculo da pessoa e confere se ela está ativa.
2. Confere o declarado contra o vínculo, antes de listar dispositivos.
3. Lista as entradas e classifica a [situação](../../../dominio/voz/vinculo-entrada-computador.md#identidade-do-dispositivo).

Sem arquivo do piloto, o residente omite `declarado`. Basta o vínculo da via com a pessoa ativa e a entrada disponível. O `canalMesa` é opcional e não limita os alvos da ACL. Uma pessoa pode falar pelo microfone do notebook e comandar os equipamentos que usa. Com arquivo, continuam as verificações de pessoa, via e canal declarados.

## Autorização

Nenhuma própria: só lê, e o vínculo não concede permissão. Quem chama confere o acesso da pessoa no efeito.

## Resultado e falhas

`disponivel` com `vinculo` e `entrada` (`identificador` e `api` observados agora; o identificador pertence àquela descoberta), ou `recusado` com um `motivo` da [tabela de uso pela voz](../../../dominio/voz/vinculo-entrada-computador.md#uso-pela-voz).

## Casos de uso usados

[Listar entradas de áudio do computador](listar-entradas-computador.md).

## Critérios de aceite

- `ENTRADA-COMPUTADOR-VOZ`: só a situação `disponivel` devolve uma entrada; pessoa inativa, vínculo ausente e declaração divergente recusam.
