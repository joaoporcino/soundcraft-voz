---
nome: "Executar ajustes supervisionados"
resumo: "Executa uma lista de ajustes em ordem numa única sessão de mesa e a encerra."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md", "../../retorno-texto-acl.md"]
---
## Situação atual

- Entregas: APP-COMPOSICAO

# Executar ajustes supervisionados

Código: [executar-ajustes-supervisionados.js](../../../../../src/aplicacao/casos-de-uso/mesa/executar-ajustes-supervisionados.js). IDs de catálogo: MESA-03. Os contratos estão em [Sessão de ajuste simulado](../../piloto-voz-retorno.md#sessão-de-ajuste-simulado), no trecho do ajuste supervisionado, e em [Operação compartilhada](../../retorno-texto-acl.md#operação-compartilhada).

## Objetivo

Aplicar um ajuste ou um plano interpretado sem reabrir a mesa entre as ações. Nível: composto. `executarAjusteSupervisionado` é a forma de um ajuste só.

## Entrada

`sessao` pronta, `ajustes` (`{ alvo: { pessoa, canal, aux }, nivel }`) e `sinal`. Opcionais: `aoPossuirTransporte` e `despacharAjuste(ajuste, aplicar)`, que permite passar cada posição pela fachada de operações.

## Fluxo

1. Avisar a posse do transporte e iniciar a sessão.
2. Para cada ajuste, na ordem, aguardar a observação do envio.
3. Recusar se houve cancelamento, se não há leitura ou se a geração mudou desde o primeiro ajuste.
4. Enviar o comando `ajustar` à sessão.
5. Parar no primeiro estado diferente de `observado` e `sem_alteracao`.
6. Encerrar a sessão, mesmo após falha.

## Autorização

O caso não decide acesso. A autorização fica na sessão recebida (nas composições de retorno por texto, reavaliada antes de cada escrita) e em `despacharAjuste`.

## Resultado e falhas

`estado`, `resultados` na ordem e `encerramento`. O estado é `sem_alteracao` se nada mudou, `observado` se houve efeito e nada interrompeu, ou o da ação interrompida: `cancelado`, `observacao_indisponivel`, `conexao_indisponivel` ou o que a sessão devolver. Sessão que não inicia dá `conexao_indisponivel`. A forma singular devolve o primeiro resultado com o `encerramento`. Nada é reenviado nem desfeito.

## Casos de uso usados

Nenhum. O comando é executado pela porta da sessão.

## Critérios de aceite

- `AJUSTES-NUMA-SO-SESSAO`: os ajustes seguem a ordem numa única sessão, param na primeira interrupção, sem reenvio, e a sessão é encerrada mesmo após falha.

O comportamento também é exercido pelo critério de quem o chama:

- `REVOGACAO-ANTES-DA-ESCRITA`: a concessão é reavaliada antes da escrita, e o plano revalida antes da segunda, conservando o primeiro efeito.
