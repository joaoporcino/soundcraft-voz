---
nome: "Ajustar envio em mesa simulada"
resumo: "Ajusta o nível de um envio, absoluto ou por variação, com autorização antes de ler e de escrever."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../casos-uso-mesa-detalhados.md", "../../../harness-interpretacao.md"]
---
## Situação atual

- Entregas: MESA-FADER-ENVIO-SIMULADO

# Ajustar envio em mesa simulada

Código: [fader-envio-simulado.js](../../../../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js). IDs de catálogo: MESA-03. O contrato está em [MESA-03](../../casos-uso-mesa-detalhados.md#mesa-03--ajustar-nível-de-envio) e na [execução das operações genéricas](../../../harness-interpretacao.md#execução-das-operações-genéricas).

## Objetivo

Ajustar um envio (canal para uma saída) por portas injetadas. Nível: básico.

## Entrada

`ator`, `alvo` (`mesa`, `canal`, `saida`), `nivel` (`valor` ou `variacao`, com `unidade`) e `sinal`. Portas: `acesso.permite` e `mesa` (`observar`, `aplicarNivel`).

O ator pode ser uma pessoa identificada ou uma entrada tipada válida entregue pela composição confiável. A forma da identidade não concede acesso: a porta ACL confirma a origem, a política e o alvo antes da leitura e novamente antes da escrita.

## Fluxo

1. Validar ator, alvo e nível.
2. Conferir cancelamento e acesso.
3. Ler o envio e exigir suporte, revisão, unidade e limites; a variação exige também o nível observado.
4. Somar a variação e criar a intenção pelo domínio.
5. Conferir cancelamento e acesso de novo.
6. Escrever com a revisão observada.

## Autorização

Operação `nivel_envio` sobre o alvo, avaliada antes da leitura e antes da escrita. Só `true` concede; erro do avaliador nega.

## Resultado e falhas

`aplicado_simulado`, `invalido` (inclui valor fora da capacidade, sem corte), `negado`, `cancelado`, `indisponivel`, `conflito` ou `resultado_desconhecido`, este para erro ou resposta inesperada depois da tentativa.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `AUTORIZACAO-FADER-SIMULADO`: só o envio autorizado é alterado, e revogação entre leitura e escrita impede a alteração.
- `VARIACAO-SOBRE-OBSERVADO`: aumentar, diminuir e definir no AUX e na master; variação fora da escala é recusada.
