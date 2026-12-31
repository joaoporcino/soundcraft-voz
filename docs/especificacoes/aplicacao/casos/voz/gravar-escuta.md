---
nome: "Gravar a escuta"
resumo: "Guarda frase, contexto e áudio dos pedidos de quem concordou, sem interferir na escuta."
status: "em_construcao"
ultima_alteracao: "2026-12-31"
links_referencia: ["../../avaliacao-comandos-voz.md", "escutar-palavra-de-aviso.md"]
---
## Situação atual

- Entregas: VOZ-GRAVACAO-AVALIACAO

# Gravar a escuta

Código: [gravar-escuta.js](../../../../../src/aplicacao/casos-de-uso/voz/gravar-escuta.js). O contrato está em [registro e gravação](../../avaliacao-comandos-voz.md).

## Objetivo

Guardar o [conteúdo escolhido](../../avaliacao-comandos-voz.md#conteúdo-gravado) enquanto a escuta roda. Nível: subfunção da [escuta](escutar-palavra-de-aviso.md).

## Entrada

`escolhas` (`frase`, `contexto`), `audio` (ausente, `pedidos` ou `sessao`), `minutos`, e as portas `armazem`, `situacao(pessoa, modo)`, `novoId`, `agora` e `aoEvento`. `situacao` devolve `permitido`, `suspenso` ou `revogado`.

## Fluxo

1. `iniciar(vias, pessoaDaVia)`: conferir pasta, espaço e consentimento. Só o pedido de áudio pode recusar o início. `comecar()` conta o tempo a partir da captura aberta.
2. `bloco(via, pcm)`: no modo `sessao`, pôr o bloco na fila da via. Mais de 32 MB à espera do disco encerram o áudio como `incompleta`, com o motivo `disco_lento`.
3. `pedido(dados)`: conferir o consentimento de novo, montar só os tipos escolhidos e gravar. Devolve o `gravacao_id` antes de gravar, para a linha do resultado.
4. `cair(via)`: fechar o arquivo da via como `incompleta`.
5. A cada segundo: conferir quem está na via, consentimento, pedido de parada, tempo e espaço. Só depois os blocos vão ao disco.
6. `encerrar()`: esvaziar a fila com prazo e fechar os arquivos.

## Autorização

O consentimento vigente da pessoa, lido ao iniciar, a cada pedido e a cada segundo. Falha de leitura suspende a gravação e não apaga nada; só `revogado` apaga.

## Resultado e falhas

Nenhuma função lança para a escuta nem espera o disco no caminho dela. Falha encerra a gravação, publica `gravacao_encerrada` com o motivo e marca o que ficou como `incompleta`. Revogação no meio apaga o que esta execução gravou da pessoa.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `GRAVACAO-TEXTO`, `GRAVACAO-DESLIGADA`, `GRAVACAO-PEDIDOS`, `GRAVACAO-CONSENTIMENTO`, `GRAVACAO-NAO-ATRAPALHA` e `GRAVACAO-LIMITES`, do [contrato](../../avaliacao-comandos-voz.md#critérios-de-aceite).
