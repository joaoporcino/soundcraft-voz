---
nome: "Simular a troca de etapa"
resumo: "Percorre as configurações fictícias de uma etapa e informa se a troca seria confirmada."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/eventos/etapa.md"]
---
## Situação atual

- Entregas: CADASTRO-EVENTOS

# Simular a troca de etapa

Código: [simular-troca-etapa.js](../../../../../src/aplicacao/casos-de-uso/eventos/simular-troca-etapa.js). ID de catálogo: `simular_troca_etapa`. O contrato está em [Troca de etapa em simulação](../../../dominio/eventos/etapa.md#troca-de-etapa-em-simulação).

## Objetivo

O operador exercita a troca de etapa sem efeito na mesa. Nível: básico.

## Entrada

`anterior` (opcional), `destino` e o `cenario` fictício já lido.

## Fluxo

1. Recusar cenário fora do formato ou com posição repetida.
2. Tentar as configurações na ordem das posições, mesmo após falha.
3. Confirmar o destino só quando todas forem observadas.

A ordem e a confirmação (passos 2 e 3) ficam em [conclusao-troca.js](../../../../../src/aplicacao/casos-de-uso/eventos/apoio/conclusao-troca.js), partilhadas com a [troca que carrega na mesa](trocar-etapa-com-configuracoes.md).

## Autorização

O caso não decide acesso. Quem chama confere o terminal local e as etapas cadastradas.

## Resultado e falhas

`simulada` ou `nao_confirmada`, com `etapaConfirmada`, `tentativas` e `efeitosObservados`; ou `recusado` com `cenario_invalido`.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `TROCA-SIMULADA-APOS-FALHA`: segue após falha e mantém a última etapa confirmada.
