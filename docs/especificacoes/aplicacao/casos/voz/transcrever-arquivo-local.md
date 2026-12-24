---
nome: "Transcrever um arquivo local"
resumo: "Lê um trecho de áudio local com consentimento e devolve o resultado da porta de transcrição."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../integracoes/adapters/whisper.md", "../../../integracoes/transcritor-audio.md"]
---
## Situação atual

- Entregas: TRANSCRICAO-MOTOR-REAL

# Transcrever um arquivo local

Código: [transcrever-arquivo-local.js](../../../../../src/aplicacao/casos-de-uso/voz/transcrever-arquivo-local.js). Os contratos estão no [comando operacional](../../../integracoes/adapters/whisper.md#comando-operacional) e na [porta de transcrição](../../../integracoes/transcritor-audio.md).

## Objetivo

O operador obtém o texto de um arquivo, sem comando nem efeito. Nível: básico.

## Entrada

`arquivo`, `consentimento` e `signal`. Portas: `gerarSolicitacao`, `lerAudio(arquivo, signal)` e `transcrever(pedido)`.

## Fluxo

1. Gerar o ID da solicitação.
2. Exigir `consentimento === true` e conferir o cancelamento.
3. Ler o áudio.
4. Entregar à porta com o mesmo sinal.

## Autorização

O consentimento explícito da invocação é a única condição; não há ACL.

## Resultado e falhas

`recusado`, sem `solicitacao`; `cancelado`; `falha` com `arquivo_ilegivel` ou `audio_invalido`; ou o resultado da porta. O erro da leitura não é publicado.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `WAV-SINTETICO-NA-CLI`: o comando passa pela CLI e pela porta até o worker, com consentimento, silêncio, falhas e cancelamento distintos.
