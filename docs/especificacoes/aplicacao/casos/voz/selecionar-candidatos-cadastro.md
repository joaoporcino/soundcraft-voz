---
nome: "Selecionar candidatos do cadastro por voz"
resumo: "Reduz as operações de cadastro e os candidatos ao que a pessoa que fala pode fazer."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../harness-interpretacao.md", "../../../dominio/acesso/gestao-acesso.md"]
---
## Situação atual

- Entregas: VOZ-CADASTROS

# Selecionar candidatos do cadastro por voz

Código: [selecionar-candidatos-cadastro.js](../../../../../src/aplicacao/casos-de-uso/voz/selecionar-candidatos-cadastro.js). Contrato: [ator e candidatos por voz](../../../harness-interpretacao.md#ator-e-candidatos-por-voz).

## Objetivo

A pessoa que fala recebe somente as operações que a ACL lhe concede e os candidatos que elas citam. Nível: básico.

## Entrada

`operacoes`, projetadas do catálogo para o harness. Portas: `permitido(id)`, que confere `gestao_<id>` do ator, e `listar(tipo)`, que devolve `{ id, rotulo }` dos cadastros ativos.

## Fluxo

1. Mantém as operações concedidas.
2. Sem nenhuma, recusa sem consultar cadastro.
3. Consulta somente os tipos referenciados pelas operações concedidas.

## Autorização

A porta `permitido` usa o ator da entrada de áudio. A execução confere a concessão de novo.

## Resultado e falhas

`selecionado`, com `operacoes` e `cadastros`, ou `recusado` com `nada_concedido`.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-CADASTRO-ATOR-ACL`: sem concessão nada é oferecido nem consultado.
