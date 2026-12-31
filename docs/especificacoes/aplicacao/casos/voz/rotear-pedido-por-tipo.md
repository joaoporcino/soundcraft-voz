---
nome: "Rotear o pedido de voz pelo tipo"
resumo: "Escolhe entre o laço de som e o de cadastro com uma pergunta fechada, sem efeito na dúvida."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["escutar-palavra-de-aviso.md", "executar-pedido-pelo-laco.md", "executar-cadastro-voz.md", "../../../integracoes/adapters/jev.md"]
---
## Situação atual

- Entregas: VOZ-PALAVRA-DE-AVISO, VOZ-CADASTROS

# Rotear o pedido de voz pelo tipo

Código: [rotear-pedido-por-tipo.js](../../../../../src/aplicacao/casos-de-uso/voz/rotear-pedido-por-tipo.js). Sem ID de catálogo: o [residente](escutar-palavra-de-aviso.md#simulação-na-cli) o usa com `--cadastro true`.

## Objetivo

Um pedido é de ajuste de som ou de cadastro, não dos dois. Este caso escolhe o laço antes de qualquer projeção. Nível: composto.

## Entrada

O pedido no formato do [laço](executar-pedido-pelo-laco.md) e o transporte do intérprete. Portas: `escolherTipo(pedido, transporte)`, que devolve `som`, `cadastro` ou `duvida`, e `lacos` (`som` e `cadastro`), cada um com `interpretar` e `executar`.

## Fluxo

1. A porta `escolherTipo` confere no computador se o pedido pode virar cadastro: a pessoa tem alguma operação de cadastro concedida agora e a frase não tem negação. Também escolhe `som` sem perguntar quando o laço de som já responde a frase como [pergunta sobre a mesa](../../leitura-mesa-voz.md#reconhecimento-da-pergunta) e quando o pedido traz a resposta à [pergunta do canal](escutar-palavra-de-aviso.md#pergunta-do-canal), que só o laço de som faz. Se o cadastro não puder atender, escolhe `som` sem perguntar, e o pedido segue como sem `--cadastro`. Se puder, faz a [pergunta do tipo](../../../integracoes/adapters/jev.md#pergunta-do-tipo-do-pedido), só com o texto depois da palavra de aviso.
2. Fora de `som` e `cadastro`, encerra em `duvida` (`tipo_do_pedido_indefinido`). Resposta inválida ou sem resposta encerra em `falha_provedor` (`tipo_do_pedido_sem_resposta`); cancelamento, em `cancelado`.
3. Entrega o pedido somente ao laço escolhido. A recusa dele é o desfecho: o outro laço não é tentado.
4. Na execução, devolve o comando ao mesmo laço. O desfecho que o cadastro já gravou é marcado com `desfechoGravado`, para o chamador não gravar outro.

## Autorização

A escolha do tipo não concede permissão nem substitui a projeção, a conferência local e as concessões do laço escolhido. O ator é a pessoa do vínculo nos dois.

## Resultado e falhas

O do laço escolhido ou os estados do passo 2, todos sem efeito. Nomes cadastrados, IDs e endereço não vão na pergunta do tipo.

## Casos de uso usados

Nenhum: os dois laços chegam por porta.

## Critérios de aceite

- `PALAVRA-TIPO-DE-PEDIDO`: `duvida`, confiança baixa e resposta fora das opções não gravam nem enviam comando, e um pedido de som continua chegando à mesa.
