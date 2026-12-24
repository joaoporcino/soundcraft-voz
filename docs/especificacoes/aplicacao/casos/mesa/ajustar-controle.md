---
nome: "Ajustar controle da mesa"
resumo: "Altera um controle de canal, envio, efeito ou grupo de mute, com confirmação pela leitura."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../executor-operacoes.md", "../../../integracoes/adapters/soundcraft-ui.md"]
---
## Situação atual

- Entregas: SOUNDCRAFT-CONTROLES, SOUNDCRAFT-CONTROLES-MESA

# Ajustar controle da mesa

Código: [ajustar-controle.js](../../../../../src/aplicacao/casos-de-uso/mesa/ajustar-controle.js). Contrato e operações: [Controles de canal, envio, efeito e grupo de mute](../../executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute).

## Objetivo

O operador de mesa altera um controle de um alvo. Nível: básico.

## Entrada

`alvo` do tipo do controle, `controle`, `valores` por campo, `revisaoEsperada` opcional (desfazer) e sinal de cancelamento. Portas: `permite(alvo)`, `mesa.observarControles(pedido)` e `mesa.aplicarControle(pedido)`.

## Fluxo

1. Validar controle, alvo, nomes e tipos dos campos.
2. Autorizar o alvo pedido e observar pela porta.
3. Recusar controle indisponível; conferir a condição do pedido (`algoritmo`), que não é escrita, e faixa, passo e leitura atual de cada campo.
4. Comparar com a revisão esperada, quando houver.
5. Autorizar todos os alvos alcançados imediatamente antes do efeito.
6. Aplicar pela porta, com a revisão lida, e devolver o desfazer quando os locais tinham o mesmo valor.

Os passos 2, 4, 5 e 6 são os comuns de `apoio/ajuste-confirmado.js`, também usados pelos processamentos.

## Autorização

Permissão do controle no alvo pedido antes da leitura e em cada alvo alcançado antes da escrita.

## Resultado e falhas

`aplicado_simulado`, `sem_alteracao`, `invalido`, `negado`, `escopo_negado`, `indisponivel`, `conflito`, `cancelado` ou `resultado_desconhecido`. Recusas não escrevem. Exceção ou falta de confirmação da porta é `resultado_desconhecido`, sem reenvio.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `CONTROLE-ESCRITA-CONFIRMADA`: a mesa recebe exatamente destino e valor pedidos, em tudo o que a escrita alcança.
- `CONTROLE-RECUSA`: ACL, faixa, passo, vínculo desconhecido e alvo sem suporte recusam sem escrever.
- `CONTROLE-CONCORRENCIA`: mudança externa antes do efeito não escreve, perda de confirmação não reenvia e o desfazer restaura uma vez.
