---
nome: "Consultar o evento atual"
resumo: "Resolve o evento atual e sua origem para consulta e para o contexto da ACL, sem gravar."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../dominio/eventos/calendario.md", "../../../dominio/eventos/evento.md"]
---
## Situação atual

- Entregas: PERSIST-EVENTOS

# Consultar o evento atual

Código: [consultar-evento-atual.js](../../../../../src/aplicacao/casos-de-uso/eventos/consultar-evento-atual.js). Operação de catálogo: `evento_atual`. O contrato está em [Resolução do evento atual](../../../dominio/eventos/calendario.md#resolução-do-evento-atual) e [Recuperação do último evento selecionado](../../../dominio/eventos/evento.md#recuperação-do-último-evento-selecionado).

## Objetivo

A CLI, a TUI e a voz consultam o evento atual, e as composições obtêm só o ID para a ACL, o registro e a restauração. Nível: básico.

## Entrada

`consultarEventoAtual(banco, { pedidoEm })` devolve o retrato para a consulta. `idEventoAtual(banco)` devolve só o ID. O `banco` fornece a porta `eventos` e, quando há, a porta `calendario`. `pedidoEm` é opcional e vem do despacho.

## Fluxo

1. Sem `banco.calendario` (SQLite experimental), vale o último evento registrado: `manual`, ou `padrao` sem evento.
2. Com calendário, ler `agora`, `fuso` e os dados, e resolver pelo domínio.
3. Na origem `padrao`, responder sem consultar evento.
4. Senão, consultar o evento pelo ID.
5. Acrescentar `ocorrencia` (`id`, `inicio`, `fim`) e, na seleção manual, `selecionadoEm` e `expiraEm`, quando houver.

## Autorização

O caso não decide acesso. A consulta chega pelo despacho do catálogo, que trata identidade e marca do pedido.

## Resultado e falhas

`consultarEventoAtual` devolve `recuperado` com `origem` (e `evento`, fora do padrão), `selecao_necessaria` com motivo `referencia_invalida`, ou o estado `falha_leitura`, sem o erro do adapter. `idEventoAtual` devolve `undefined` no padrão e **lança** em falha de leitura, para que quem chama negue.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `RECUPERACAO-DO-ULTIMO-EVENTO`: um novo processo recupera o evento selecionado e os vínculos.
- `RECUPERACAO-SEM-EVENTO-VALIDO-SEM-EFEITO`: sem seleção responde o padrão; referência inválida ou banco ilegível falham sem reparar o arquivo nem escolher outro evento.
