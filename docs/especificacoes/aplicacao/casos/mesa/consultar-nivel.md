---
nome: "Consultar nível e mute"
resumo: "Lê uma vez o nível e o mute de um canal na principal ou num AUX."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["../../leitura-mesa-voz.md", "../../executor-operacoes.md"]
---
## Situação atual

- Entregas: VOZ-LEITURA-MESA

# Consultar nível e mute

Código: [consultar-nivel.js](../../../../../src/aplicacao/casos-de-uso/mesa/consultar-nivel.js). Contrato: [Consulta de nível e mute](../../leitura-mesa-voz.md#consulta-de-nível-e-mute).

## Objetivo

Quem tem a permissão lê o nível e o mute de um canal num destino. Nível: básico.

## Entrada

`alvo` com `mesa`, `canal` e `destino`, e sinal de cancelamento. Portas: `permite(alvo)` e `mesa.observar(alvo)`.

## Fluxo

1. Validar e autorizar o alvo.
2. Observar pela porta uma vez.
3. Autorizar de novo e devolver os valores com o par estéreo sinalizado.

## Autorização

`consultar_nivel_canal_mesa` na principal e `consultar_nivel_envio_mesa` no AUX, antes da leitura e antes de devolver.

## Resultado e falhas

`consultado`, `invalido`, `negado`, `indisponivel`, `escopo_negado` (AUX em modo matriz) ou `cancelado`. Não escreve.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `LEITURA-MESA-NIVEL` e `LEITURA-MESA-ACESSO`, no [contrato](../../leitura-mesa-voz.md#critérios-de-aceite).
