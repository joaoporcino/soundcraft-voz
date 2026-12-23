---
nome: "Registrar trocas do evento atual"
resumo: "Leva ao histórico, uma única vez, as trocas de evento percebidas e ainda não confirmadas."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../dominio/eventos/calendario.md", "../../../dominio/analise/registro-operacional.md"]
---
## Situação atual

- Entregas: DOMINIO-CALENDARIO

# Registrar trocas do evento atual

Código: [registrar-trocas-evento.js](../../../../../src/aplicacao/casos-de-uso/eventos/registrar-trocas-evento.js). Não é operação de catálogo: roda no despacho.

## Objetivo

Cada [troca do evento atual](../../../dominio/analise/registro-operacional.md#troca-do-evento-atual) fica consultável no histórico. Nível: básico.

## Entrada

Portas `calendario.trocasPendentes()`, `calendario.confirmarTrocas(ids)` e `registrar(dados)`, que ignora ID já gravado.

## Fluxo

1. Lê as pendências, percebendo antes as transições por horário.
2. Grava cada uma e a confirma depois de gravada.

## Autorização

Nenhuma para gravar: o registro independe de quem fez o pedido. A leitura segue a ACL do histórico.

## Resultado e falhas

`registradas`, com a quantidade. Falha de leitura, gravação ou confirmação lança; a pendência permanece e o pedido não é negado.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CAL-TROCA-REGISTRO`: cada causa é consultável, sem duplicata entre processos, e a falha preserva o pedido.
