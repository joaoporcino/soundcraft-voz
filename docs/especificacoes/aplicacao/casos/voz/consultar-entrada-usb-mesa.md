---
nome: "Consultar a entrada USB da mesa"
resumo: "Lê o dispositivo da mesa e calcula as origens de voz do evento atual."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/voz/entrada-usb-mesa.md", "../../../dominio/voz/origem-microfone-mesa.md"]
---
## Situação atual

- Entregas: VOZ-ORIGEM

# Consultar a entrada USB da mesa

Código: [consultar-entrada-usb-mesa.js](../../../../../src/aplicacao/casos-de-uso/voz/consultar-entrada-usb-mesa.js).

## Objetivo

Mostrar no terminal local o dispositivo cadastrado e as [origens do momento](../../../dominio/voz/origem-microfone-mesa.md#origens-do-momento).

## Entrada

A composição fornece o banco, a resolução do evento atual e a descoberta de entradas.

## Fluxo

A consulta e o residente usam a mesma leitura dos cadastros. O evento, o patch e os vínculos vêm do mesmo documento. A consulta confere o dispositivo e as vias com a descoberta, sem abrir captura.

## Autorização

O catálogo exige o terminal local. A origem identifica a pessoa para a avaliação da ACL.

## Resultado e falhas

A resposta traz a revisão, o registro em `entradaUsbMesa`, a situação do dispositivo e as origens. Sem registro, o campo vale `null` e a lista vem vazia. A falha da descoberta preserva a consulta com `nao_verificado`.

## Casos de uso usados

[Listar entradas do computador](listar-entradas-computador.md).

## Critérios de aceite

- `USB-MESA-CADASTRO` e `USB-MESA-VIA` do [contrato](../../../dominio/voz/entrada-usb-mesa.md#critérios-de-aceite).
