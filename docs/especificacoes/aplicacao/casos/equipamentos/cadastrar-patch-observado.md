---
nome: "Cadastrar o patch observado"
resumo: "Mostra a diferença entre o patch cadastrado e o observado e grava após confirmação."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/mesa/roteamento-mesa.md"]
---
## Situação atual

- Entregas: MESA-PATCH-CADASTRO

# Cadastrar o patch observado

Código: [cadastrar-patch-observado.js](../../../../../src/aplicacao/casos-de-uso/equipamentos/cadastrar-patch-observado.js). Não é operação de catálogo própria: os comandos `revisar_patch` e `confirmar_patch` chegam por `acompanhar_mesa`. O contrato está em [Cadastro do patch observado](../../../dominio/mesa/roteamento-mesa.md#cadastro-do-patch-observado).

## Objetivo

O operador local atualiza o patch cadastrado da mesa a partir do que ela informa. Nível: básico.

## Entrada

`conexao` cadastrada, portas `repositorio` (`consultar`, `salvar`), `consultarObservacoes` e `gerarId`.

## Fluxo

1. `revisar` descarta a proposta anterior e compara as rotas observadas com as cadastradas.
2. Com mudanças, guardar a proposta com geração, revisão da observação e revisão do cadastro.
3. `confirmar` aceita uma vez a proposta atual, confere a observação e grava.

## Autorização

A sessão de observação exige o terminal local antes de criar o caso.

## Resultado e falhas

`patch_revisado`, `patch_inalterado`, `patch_salvo` ou `recusado` com `patch_indisponivel`, `mesa_nao_encontrada`, `confirmacao_invalida`, `observacao_desatualizada`, `conflito_revisao`, `conflito_conexao` ou `falha_gravacao`.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CONFIRMACAO-DO-PATCH-OBSERVADO`: só a confirmação atual grava, e a falha preserva o cadastro anterior.
