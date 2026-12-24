---
nome: "Consulta limitada da mesa"
resumo: "Lê os campos de um canal e de um envio dentro de um prazo e informa se o fechamento foi confirmado."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../piloto-voz-retorno.md"]
---
## Situação atual

- Entregas: APP-COMPOSICAO

# Consulta limitada da mesa

Código: [consulta-limitada-mesa.js](../../../../../src/aplicacao/casos-de-uso/mesa/consulta-limitada-mesa.js). IDs de catálogo: MESA-01. O contrato e a porta de sessão estão em [Composição inicial de leitura](../../piloto-voz-retorno.md#composição-inicial-de-leitura).

## Objetivo

A CLI de leitura obtém uma observação pontual, sem comandos de controle. Nível: básico.

## Entrada

Porta `sessao` de leitura e os prazos `prazoObservacaoMs` e `prazoDesconexaoMs`. O arquivo também exporta `prazoValido`.

## Fluxo

1. Validar a porta e os prazos.
2. Acompanhar o estado do transporte e iniciar a leitura.
3. Chamar `conectar()` uma única vez.
4. Acompanhar os estados durante todo o prazo de observação, salvo falha do acompanhamento ou de `conectar()`.
5. Copiar `mute`, `fader`, `muteEnvio` e `nivelEnvio`. Fora de `OPEN`, ou se o estado mudar na coleta, os observados viram `desatualizado`, sem valor.
6. Somente em `OPEN`, chamar `desconectar()` e aguardar `CLOSE` até o prazo.
7. Parar a leitura e o acompanhamento.

## Autorização

Nenhuma no caso: a operação é somente leitura e a fronteira supervisionada é de quem compõe e chama.

## Resultado e falhas

`observacoes`, `conexao`, `encerramento` (`confirmado` ou `incerto`) e `motivo`: `status_indisponivel`, `leitura_nao_iniciada`, `status_stream_encerrado`, `connect_rejeitado`, `connect_resolvida_sem_status`, `status_alterado`, `prazo_sem_open`, `disconnect_rejeitado`, `connect_pendente`, `prazo_desconexao` ou `null`. Porta ou prazo inválido lança `TypeError` (`dependencias_invalidas`).

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `ENCERRAMENTO-SO-COM-CLOSE`: o encerramento só é confirmado com `CLOSE` depois do pedido; desconexão resolvida ou `CLOSE` sem pedido ficam incertos.
