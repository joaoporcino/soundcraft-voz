---
nome: "Roteiro do retorno simulado"
resumo: "Leva frase, áudio ou captura até a sessão de retorno e registra o desfecho."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../piloto-voz-retorno.md", "registrar-desfecho-piloto.md"]
---
## Situação atual

- Entregas: PILOTO-TRAVAS

# Roteiro do retorno simulado

Código: [piloto-retorno-simulado.js](../../../../../src/aplicacao/casos-de-uso/voz/piloto-retorno-simulado.js). Os contratos estão em [Integração simulada da frase à sessão](../../piloto-voz-retorno.md#integração-simulada-da-frase-à-sessão) e [Registro por pedido simulado](../../piloto-voz-retorno.md#registro-por-pedido-simulado).

## Objetivo

Atender o pedido de uma pessoa do piloto simulado, por texto, áudio ou trecho capturado. Nível: orquestrador.

## Entrada

`config`, `autorizarAjuste`, `registrar` e `gravarHistorico`. Portas: `criarSessao(config)`, `criarTranscritor()`, `interpretar(pedido)`, `novoPedidoId()` e, opcional, `fonteCaptura`.

## Fluxo

1. Exigir intérprete, autorizador e um dos registros; copiar a configuração e criar a sessão e o transcritor.
2. No áudio, transcrever; sem motor, `motor_indisponivel`. Na captura, usar a pessoa, o sinal e o evento do trecho.
3. Interpretar a frase e, com comando, executar na sessão.
4. Registrar o desfecho, com a pessoa só quando ela está na configuração.

## Autorização

A sessão de retorno consulta o autorizador antes da escrita; a restauração usa o acesso dela.

## Resultado e falhas

O resultado da sessão, da interpretação ou da transcrição. Dependência ausente lança `simulacao_exige_provedor_autorizador_e_registro`; sessão não criada devolve `null`. Falha de registro não repete o efeito.

## Casos de uso usados

[Registrar o desfecho do piloto](registrar-desfecho-piloto.md) e [Registrar o pedido simulado](registrar-pedido-simulado.md).

## Critérios de aceite

- `CICLOS-DA-VOZ-SIMULADA`: ciclos de áudio em ordem, sem conteúdo.
- `CAPTURA-REVALIDADA-ANTES-DA-ESCRITA`: trecho incerto ou reapresentado é recusado antes de transcrever.
