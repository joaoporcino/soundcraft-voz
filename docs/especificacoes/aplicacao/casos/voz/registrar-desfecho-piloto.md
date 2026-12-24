---
nome: "Registrar o desfecho do piloto"
resumo: "Grava no histórico o desfecho de um pedido com as etapas percorridas, sem refazer o efeito."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md", "../../../dominio/analise/registro-operacional.md"]
---
## Situação atual

- Entregas: PILOTO-REGISTRO

# Registrar o desfecho do piloto

Código: [registrar-desfecho-piloto.js](../../../../../src/aplicacao/casos-de-uso/voz/registrar-desfecho-piloto.js). Os contratos estão em [Registro local](../../piloto-voz-retorno.md#registro-local) e [Histórico da invocação de voz](../../piloto-voz-retorno.md#histórico-da-invocação-de-voz).

## Objetivo

Deixar cada pedido consultável. Nível: básico. `iniciarCiclosDoPedido(pedidoId)` abre a lista de etapas e devolve `anotar`.

## Entrada

`origem`, `data`, `pessoa`, `comando`, `resultado`, `ciclos`, `pedidoId` e `evento`, e a porta `gravar`, opcional.

## Fluxo

1. Sem `gravar`, devolver o resultado.
2. Montar a linha só com campos fixos; intenção fora da lista conhecida é omitida.
3. Gravar e devolver o resultado recebido.

Os papéis vigentes da pessoa no evento não passam por este caso: a porta `gravar`, do [histórico local](../../../../../src/aplicacao/operacoes/historico-piloto-local.js), os consulta e acrescenta quando há `pessoa_id`.

## Autorização

Nenhuma para gravar. A abertura e a consulta do histórico têm autorização própria.

## Resultado e falhas

Devolve o `resultado` como veio. Falha da porta acrescenta `registro: "falha_registro"`, sem lançar nem repetir. Texto, áudio, resposta bruta e credenciais não entram na linha. A unidade é `pontos` quando há nível.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `HISTORICO-DO-OPERADOR`: ajuste e recusa gravados, consulta restrita e falha de escrita sem repetir o ajuste.
- `VINCULO-DE-PEDIDOS-NA-RESTAURACAO`: a restauração referencia o pedido original.
- `JSONL-DO-PARAKEET`: pedidos de áudio correlacionados, inclusive sem escrita.
- `EVENTO-DA-CAPTURA-NO-HISTORICO`: o evento vem da captura.
- `JSONL-DO-COMANDO-DE-VOZ`: ajuste, silêncio, cancelamento e recusa consultáveis.
