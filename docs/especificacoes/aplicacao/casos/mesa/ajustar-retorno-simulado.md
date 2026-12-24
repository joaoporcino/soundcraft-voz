---
nome: "Ajustar o retorno simulado"
resumo: "Aplica um nível absoluto a um envio do piloto em mesa simulada, depois das travas."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: PILOTO-TRAVAS

# Ajustar o retorno simulado

Código: [ajustar-retorno-simulado.js](../../../../../src/aplicacao/casos-de-uso/mesa/ajustar-retorno-simulado.js). IDs de catálogo: MESA-03. O contrato está em [Primeiro ajuste simulado de envio](../../piloto-voz-retorno.md#primeiro-ajuste-simulado-de-envio).

## Objetivo

Ajustar o envio de uma fonte para o AUX de uma pessoa da configuração. Nível: composto.

## Entrada

`config`, `pessoa`, `fonte` (canal), `nivel` e `nivelSimulado` (inteiros de 0 a 100), com `sinal` e `revisaoEsperada` opcionais. Portas recebidas: `resolverEscopo(fonte, aux)`, que devolve os `pares` alcançados, e `prepararMesa(fonte, aux, nivelSimulado)`. O arquivo também exporta `alvoEnvio`, `envioInicial` e `GERACAO` para a composição.

## Fluxo

1. Validar a configuração, a pessoa, a fonte e os dois níveis.
2. Conferir que o escopo resolve um único par e preparar a mesa.
3. Ler o envio e exigir nível, unidade e revisão válidos.
4. Recusar revisão diferente da esperada, nível acima do `teto` e variação acima de `passo_maximo`.
5. Delegar ao envio simulado, com uma mesa que só entrega a leitura da mesma revisão e um acesso que só concede o par resolvido à própria pessoa.

## Autorização

O acesso é montado no próprio caso: `nivel_envio` para a pessoa e o alvo configurados. Ele é avaliado antes da leitura e antes da escrita pelo envio simulado. A ACL persistida não participa; quem precisa dela usa o autorizador da [sessão de retorno](sessao-retorno.md).

## Resultado e falhas

`aplicado_simulado` com `destino`, `anterior` e `posterior`. Recusas: `configuracao_invalida`, `alvo_ou_nivel_invalido`, `escopo_negado`, `observacao_indisponivel`, `conflito`, `teto_excedido` e `passo_excedido`. Os demais estados vêm do envio simulado, sem alteração. Revisão que muda depois da primeira leitura também retorna `conflito`, sem escrita.

## Casos de uso usados

[Ajustar envio em mesa simulada](fader-envio-simulado.md). Usa também a validação de nível da [sessão de retorno](sessao-retorno.md).

## Critérios de aceite

- `AJUSTE-SIMULADO-POR-PORTAS`: o ajuste exige alvo, teto, passo, escopo e observação válidos, e a CLI retorna os códigos de erro.
