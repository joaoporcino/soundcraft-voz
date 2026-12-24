---
nome: "Trocar a etapa carregando as configurações"
resumo: "Carrega na mesa simulada as cues e snapshots da etapa de destino e só então a torna atual."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/eventos/etapa.md", "../../executor-operacoes.md"]
---
## Situação atual

- Entregas: EVENTO-ETAPA-ATUAL

# Trocar a etapa carregando as configurações

Código: [trocar-etapa-com-configuracoes.js](../../../../../src/aplicacao/casos-de-uso/eventos/trocar-etapa-com-configuracoes.js). ID de catálogo: `evento_etapa_trocar`. O contrato está em [Configurações da mesa na etapa](../../../dominio/eventos/etapa.md#configurações-da-mesa-na-etapa).

## Objetivo

Quem troca a etapa leva a mesa ao que a etapa vinculou. Nível: composto.

## Entrada

`id` da etapa e, opcional, o `evento` que se espera ser o atual. Portas: `etapas` (cadastro já autorizado), `podeCarregar` e `carregar` (executor de mesa, somente simulação em loopback).

## Fluxo

1. Ler a etapa atual e a de destino. Destino já atual ou sem configurações segue a troca comum, sem usar a mesa.
2. Sem porta de mesa, recusar. Conferir a permissão de carregar de todas antes de emitir.
3. Carregar na ordem das posições, mesmo após falha, sem reenviar.
4. Na mesma transação da troca, comparar a lista ordenada do destino (posição, mesa, tipo, show e nome) com a lida, inclusive quando vazia. A comparação é interna e independe da revisão do evento. Confirmar só com a mesma lista e todos os carregamentos observados.
5. Se a lista mudou, devolver `conflito_revisao` sem gravar. Com carregamentos, o estado é `nao_confirmada` e preserva o relato. Sem carregamentos, é `recusado`.

## Autorização

A troca exige a permissão de `evento_etapa_trocar`; cada carregamento, a de `carregar_cue_mesa` ou `carregar_snapshot_mesa` na mesa, conferida antes da primeira emissão e de novo pelo executor em cada uma.

## Resultado e falhas

`etapa_trocada` com `tentativas` e `efeitosObservados`; `nao_confirmada` com `motivo`, `etapaConfirmada` (a anterior), `tentativas` e `efeitosObservados`; ou `recusado` com `mesa_indisponivel`, `negado` ou o motivo do cadastro. O que já entrou na mesa permanece.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `ETAPA-TROCA-CARREGA`: carrega em ordem, confirma só com tudo observado, preserva o que entrou e não reenvia.
