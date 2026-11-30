---
nome: "Modelo de especificação"
resumo: "Use este modelo de forma proporcional à mudança. Substitua ou remova seções que não forem relevantes; registre incertezas em vez de inventar resultados. Vincule a especificação ao plano de execução."
status: "nao_avaliado"
ultima_alteracao: "2026-11-30"
links_referencia: []
---
# Modelo de especificação

Use este modelo de forma proporcional à mudança. Substitua ou remova seções que não forem relevantes; registre incertezas em vez de inventar resultados. A especificação descreve contrato e comportamento; estado, nível e evidências ficam somente em [`docs/estado/estado.json`](../estado/README.md).

## Situação atual

- Entregas: ID-DA-ENTREGA, OUTRO-ID

## Problema e objetivo

Descreva a situação atual e o resultado desejado.

## Escopo e fora de escopo

O que será entregue e o que fica para outra etapa.

## Comportamento e integrações

Descreva entradas, saídas, dependências, sequência de operação, falhas, recuperação e compatibilidade relevante.

## Critérios de aceite

- Critério observável e verificável (o cumprimento é registrado como evidência da entrega, não aqui).

## Validação

Indique quais testes automatizados, cenários simulados e testes com usuário ou equipamento comprovam o contrato. Os resultados vão para `evidencias` da entrega.

## Questões abertas e decisões

Liste decisões pendentes; as que dependem do usuário viram pendências `PU-xx` no estado.
