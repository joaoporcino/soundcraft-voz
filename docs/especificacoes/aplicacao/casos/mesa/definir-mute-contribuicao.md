---
nome: "Definir mute da contribuição"
resumo: "Silencia ou reativa um canal nas mixagens selecionadas, um destino por vez."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../mesa/mute-contribuicoes.md", "../../executor-operacoes.md"]
---
## Situação atual

- Entregas: MESA-MUTE-CONTRIBUICOES

# Definir mute da contribuição

Código: [definir-mute-contribuicao.js](../../../../../src/aplicacao/casos-de-uso/mesa/definir-mute-contribuicao.js). IDs de catálogo: MESA-07. O contrato completo, com o pedido tipado e a operação de fachada, está em [Mute da contribuição de canal](../../mesa/mute-contribuicoes.md).

## Objetivo

O operador silencia ou reativa a contribuição de um canal em uma ou mais mixagens. Nível: composto. `definirMuteContribuicoes` coordena os destinos. `normalizarMuteContribuicao`, `prepararMuteContribuicao` e `aplicarMuteContribuicao` são as etapas de um destino.

## Entrada

`mesa`, `canal`, `saidas` (lista ordenada, não vazia, sem repetição) e `mute` (booleano), já resolvidos por quem chama. Portas recebidas: `executarDestino(alvo, mute)` no lote, a leitura `observar(alvo)` na preparação e a escrita `aplicarMute(pedido)` na aplicação.

## Fluxo

1. Validar a lista inteira. Entrada inválida retorna antes de qualquer porta.
2. Para cada saída, na ordem do pedido, chamar `executarDestino`.
3. No destino, preparar: ler capacidade e revisão e criar a intenção pelo domínio.
4. Depois da revalidação feita por quem chama, aplicar a intenção pela porta.
5. Parar no primeiro destino cujo estado difira de `aplicado_simulado`.

## Autorização

O caso não decide acesso. O executor autoriza a leitura e revalida antes de cada escrita, por destino: concessão de canal para `principal` e concessão de envio com o par exato nas demais saídas.

## Resultado e falhas

O lote devolve `estado` e `resultados` na ordem, cada item com a `saida`. Entrada inválida devolve `invalido` com lista vazia. Retrato não confiável devolve `indisponivel`. A escrita devolve `aplicado_simulado` ou `conflito`; resposta inesperada ou falha depois da tentativa devolve `resultado_desconhecido`, sem nova emissão. Efeitos anteriores do lote são conservados.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `PORTA-MUTE-TECNICA`: a porta de mesa não fornece decisões de acesso ou cancelamento, e CLI e fachada do harness aplicam o mesmo mute por saídas sem alterar os demais destinos. [Fronteira da porta](../../mesa/mute-contribuicoes.md#fronteira-da-porta-de-mute)
