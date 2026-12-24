---
nome: "Conferir a capacidade do envio simulado"
resumo: "Restringe a mesa simulada ao loopback e só suporta o nível com declaração de capacidade válida."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "sessao-controle-retorno.md"]
---
## Situação atual

- Entregas: APP-COMPOSICAO

# Conferir a capacidade do envio simulado

Código: [conferir-capacidade-envio.js](../../../../../src/aplicacao/casos-de-uso/mesa/conferir-capacidade-envio.js). IDs de catálogo: MESA-03. O contrato está em [Verificação de capacidade com mesa simulada](../../piloto-voz-retorno.md#verificação-de-capacidade-com-mesa-simulada).

## Objetivo

Dar à mesa do controle a conferência de nível do envio. Nível: básico.

## Entrada

`config` e o nome do `adapter`. Portas: `consultarCapacidades` (opcional), `resolverCapacidade` e `avaliarCapacidade`.

## Fluxo

1. Recusar configuração inválida ou endereço que não seja `127.0.0.1` com porta de 1 a 65535.
2. A cada nível, resolver a declaração do envio, direção de escrita, na geração pedida.
3. Suportar só com avaliação `candidata` e restrições `linear` com `minimo` e `maximo` entre 0 e 1 que contenham o valor.

## Autorização

Nenhuma: a conferência restringe capacidade, não concede acesso.

## Resultado e falhas

`null` nas recusas do passo 1. A função devolvida responde verdadeiro ou falso; falha da fonte é lançada e a mesa recusa antes de emitir.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CAPACIDADE-NA-COMPOSICAO-SIMULADA`: capacidade inválida recusa sem emitir escrita.
- `CAPACIDADE-VIGENTE-NA-RESTAURACAO`: a restauração exige capacidade atual.
