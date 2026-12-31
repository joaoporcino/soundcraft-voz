---
nome: "Limpar registros da voz"
resumo: "Mostra e apaga, por período, pessoa e tipo, o que a voz guardou."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["../../avaliacao-comandos-voz.md", "escutar-palavra-de-aviso.md"]
---
## Situação atual

- Entregas: VOZ-REGISTRO-COMANDOS

# Limpar registros da voz

Código: [limpar-registros-voz.js](../../../../../src/aplicacao/casos-de-uso/voz/limpar-registros-voz.js). O contrato está em [registro e gravação](../../avaliacao-comandos-voz.md).

## Objetivo

[Limpar dados antigos](../../avaliacao-comandos-voz.md#limpeza) sem apagar além do que foi mostrado. Nível: objetivo do usuário.

## Entrada

`tipo`, `de`, `ate`, `pessoa`, `gravacao` e `confirmar`, e as portas `registro` e `armazem`.

## Fluxo

1. Recusar filtro inválido ou ausente.
2. Selecionar linhas e gravações e calcular o código da seleção.
3. Sem `confirmar`, devolver a prévia.
4. Com código diferente do atual, devolver `previa_vencida`.
5. Apagar o conteúdo das gravações e depois as linhas, e devolver o que saiu e o que restou.

## Autorização

Terminal local, conferido pelo catálogo.

## Resultado e falhas

`previa`, `limpo`, `limpo_em_parte`, `previa_vencida`, `filtro_obrigatorio`, `filtros_invalidos` ou `falha_registro`. Nada é apagado antes de o código conferir. Gravação em curso não é tocada.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `REGISTRO-LIMPEZA`, do [contrato](../../avaliacao-comandos-voz.md#critérios-de-aceite).
