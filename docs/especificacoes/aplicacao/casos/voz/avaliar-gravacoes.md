---
nome: "Avaliar gravações"
resumo: "Refaz detecção, transcrição e conferência sobre o que foi gravado e revisado, sem Jev, microfone ou mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["../../avaliacao-comandos-voz.md", "escutar-palavra-de-aviso.md"]
---
## Situação atual

- Entregas: VOZ-GRAVACAO-AVALIACAO

# Avaliar gravações

Código: [avaliar-gravacoes.js](../../../../../src/aplicacao/casos-de-uso/voz/avaliar-gravacoes.js). O contrato está em [registro e gravação](../../avaliacao-comandos-voz.md).

## Objetivo

Comparar configurações de escuta com base no que a pessoa revisou. Nível: objetivo do usuário.

## Entrada

`perfis`, o detector configurado e as portas `armazem`, `criarDetector`, `transcrever(perfil)` e `conferir`.

## Fluxo

1. Ler as gravações com áudio e revisão.
2. Para cada perfil, detectar os trechos, transcrever e retirar a palavra de aviso.
3. Comparar o texto com o que foi dito, segundo a revisão.
4. Refazer a conferência do plano guardado contra o texto obtido e contra a marcação.
5. Somar por perfil.

## Autorização

Terminal local, conferido pelo catálogo.

## Resultado e falhas

`avaliado`, com um relatório por perfil, ou `sem_gravacao_revisada`. Gravação que não pode ser lida entra em `ilegiveis`. Falha da transcrição conta como pedido perdido.

## Casos de uso usados

[Executar pedido pelo laço](executar-pedido-pelo-laco.md), só a conferência do plano.

## Critérios de aceite

- `AVALIACAO-OFFLINE`, do [contrato](../../avaliacao-comandos-voz.md#critérios-de-aceite).
