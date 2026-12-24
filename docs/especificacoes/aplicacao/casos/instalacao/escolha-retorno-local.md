---
nome: "Escolha local de retorno"
resumo: "Cadastra músicos e guarda o equipamento e a via de retorno escolhidos por cada um."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../escolha-retorno-local.md"]
---
## Situação atual

- Entregas: ESCOLHA-RETORNO-LOCAL

# Escolha local de retorno

Código: [escolha-retorno-local.js](../../../../../src/aplicacao/casos-de-uso/instalacao/escolha-retorno-local.js). IDs de catálogo: `registrar_musico_local`, `escolher_retorno_local` e `consultar_escolha_retorno_local`. O contrato está em [Contrato da escolha](../../escolha-retorno-local.md#contrato-da-escolha) e [Operações](../../escolha-retorno-local.md#operações).

## Objetivo

O operador local registra o músico e guarda a sua escolha de retorno, sem enviar nada à mesa. Nível: básico.

## Entrada

Porta `repositorio` (`ler`, `atualizar`) e os parâmetros `musico`, `equipamento`, `medusa` e `via`, ou os dados da pessoa no cadastro.

## Fluxo

1. Conferir o cadastro pelo domínio, sob a atualização do repositório.
2. Recusar músico, fonte ou retorno indisponível e retorno já em uso.
3. Substituir a escolha anterior da pessoa e publicar o documento.
4. Na consulta, resolver a situação atual do mapeamento.

## Autorização

Nenhuma no caso. A escolha identifica a pessoa cadastrada; não a autentica nem concede controle.

## Resultado e falhas

`musico_registrado`, `musico_ja_cadastrado`, `escolha_salva`, `lido`, `escolha_ausente`, `musico_nao_cadastrado`, `equipamento_indisponivel`, `retorno_indisponivel`, `retorno_em_uso` e `cadastro_invalido`.

## Casos de uso usados

[Cadastro da instalação](cadastro-instalacao.md), para consultar o documento e a situação do retorno.

## Critérios de aceite

Os de [Escolha local](../../escolha-retorno-local.md#critérios-de-aceite). A entrega ainda não tem `rastreabilidade` por critério.
