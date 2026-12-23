---
nome: "Consultar processamentos do canal"
resumo: "Lê gate, compressor, de-esser e equalizador de um canal de entrada, com unidade, faixa e passo."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../executor-operacoes.md", "../../../integracoes/adapters/soundcraft-ui.md"]
---
## Situação atual

- Entregas: SOUNDCRAFT-PROCESSAMENTOS

# Consultar processamentos do canal

Código: [consultar-processamentos.js](../../../../../src/aplicacao/casos-de-uso/mesa/consultar-processamentos.js). Operação de catálogo: `processamentos_canal_mesa`. Contrato: [Processamentos de canal](../../executor-operacoes.md#processamentos-de-canal).

## Objetivo

O operador de mesa vê o estado dos processamentos de um canal antes de ajustar. Nível: básico.

## Entrada

`alvo` com `mesa` e `canal`, e sinal de cancelamento opcional. Portas: `permite(alvo)` e `mesa.observar(alvo)`.

## Fluxo

1. Validar o alvo e autorizar o canal.
2. Observar o canal pela porta.
3. Autorizar de novo antes de devolver.
4. Devolver os valores do canal pedido, o vínculo, os canais do vínculo e os limites de cada campo.

## Autorização

Permissão `processamentos_canal_mesa` em `{mesa, canal}`, antes da leitura e antes da resposta.

## Resultado e falhas

`consultado`, `negado`, `cancelado`, `invalido` ou `indisponivel` com motivo. Campo sem leitura confiável não aparece. Vínculo `desconhecido` é informado e não impede a consulta.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `PROCESSAMENTO-CONSULTA`: a consulta devolve os valores em unidade física com faixa e passo, sem escrever.
