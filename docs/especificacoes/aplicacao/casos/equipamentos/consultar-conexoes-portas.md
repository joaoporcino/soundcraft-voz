---
nome: "Consultar as conexões entre portas"
resumo: "Lista as conexões de um equipamento ou de todos, com nomes e atividade."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/instalacao/conexao-portas.md"]
---
## Situação atual

- Entregas: INSTALACAO-CONEXAO-PORTAS

# Consultar as conexões entre portas

Código: [consultar-conexoes-portas.js](../../../../../src/aplicacao/casos-de-uso/equipamentos/consultar-conexoes-portas.js). IDs de catálogo: `conexao_portas_consultar`.

## Objetivo

Ver a que cada porta está ligada. Nível: básico.

## Entrada

`equipamento` opcional. Porta `topologia.ler()`.

## Fluxo

1. Ler equipamentos, inativos e conexões.
2. Recusar equipamento pedido que não existe.
3. Filtrar pelas duas extremidades e completar cada uma com os nomes e a atividade; sentido ausente vale `desconhecido`.

## Autorização

Catálogo de gestão: somente o [terminal local](../acesso/identificar-terminal-local.md).

## Resultado e falhas

`lido` com `conexoes`; `undefined` para equipamento desconhecido, que o catálogo publica como `nao_encontrado`. Não grava.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CONEXAO-PORTAS-CONSULTA`: a consulta alcança as duas extremidades e mostra a inativa.
