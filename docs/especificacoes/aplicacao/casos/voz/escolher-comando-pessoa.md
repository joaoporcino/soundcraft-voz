---
nome: "Escolher o comando da pessoa"
resumo: "Traduz a frase em um comando do catálogo da pessoa, por uma porta de escolha e pela guarda local."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md", "../../../integracoes/adapters/jev.md"]
---
## Situação atual

- Entregas: PILOTO-INTERPRETADOR

# Escolher o comando da pessoa

Código: [escolher-comando-pessoa.js](../../../../../src/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.js). O contrato está em [Catálogo da pessoa e escolha pelo Jev](../../piloto-voz-retorno.md#catálogo-da-pessoa-e-escolha-pelo-jev).

## Objetivo

Obter, da frase de um músico, um comando tipado sobre o próprio retorno, sem executá-lo. Nível: composto. `montarCatalogoComandos` gera os critérios e a tradução local.

## Entrada

`config` já validada por quem chama, `pessoa`, `texto` e `autorizado`. Portas: `consultar(pedido, { signal })` e `sinal`.

## Fluxo

1. Recusar frase vazia, pessoa fora da configuração, falta de autorização e cancelamento.
2. Montar o catálogo e consultar a porta uma vez.
3. Descartar a resposta se houve cancelamento.
4. Devolver `sem_comando` ou `duvida` como vieram.
5. Resolver o ID no catálogo local e passar a frase pela guarda.

## Autorização

Exige `autorizado === true` para enviar a frase ao provedor. A pessoa e o canal do comando vêm da configuração, não da resposta. A autorização do efeito é da execução.

## Resultado e falhas

`comando` (com `intencao`, `pessoa` e `fonte`, ausente em `desfazer`), `sem_comando`, `duvida` (com `motivo` quando vem da guarda), `frase_vazia`, `pessoa_desconhecida`, `provedor_nao_autorizado`, `cancelado` ou `falha_provedor` (erro ou ID fora do catálogo).

## Casos de uso usados

Nenhum. A [guarda local da frase](../../piloto-voz-retorno.md#guarda-local-da-frase) é uma função auxiliar em `apoio/`.

## Critérios de aceite

- `INTERPRETACAO-JEV-PILOTO`: só a frase e o catálogo são enviados, cada escolha vira o comando da pessoa e falha ou cancelamento não geram comando.
- `GUARDA-LOCAL-DA-FRASE`: a guarda converte o comando em dúvida com motivo.
