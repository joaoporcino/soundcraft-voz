---
nome: "Ajustar processamento do canal"
resumo: "Altera campos de um processamento de um canal de entrada, com confirmação pela leitura."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../executor-operacoes.md", "../../../integracoes/adapters/soundcraft-ui.md"]
---
## Situação atual

- Entregas: SOUNDCRAFT-PROCESSAMENTOS

# Ajustar processamento do canal

Código: [ajustar-processamento.js](../../../../../src/aplicacao/casos-de-uso/mesa/ajustar-processamento.js). Operações de catálogo: `gate_canal_mesa`, `compressor_canal_mesa`, `deesser_canal_mesa` e `eq_canal_mesa`. Contrato: [Processamentos de canal](../../executor-operacoes.md#processamentos-de-canal).

## Objetivo

O operador de mesa altera um campo ou alguns campos de um processamento de um canal. Nível: básico.

## Entrada

`alvo` com `mesa` e `canal`, `processamento`, `valores` por campo em unidade física, `revisaoEsperada` opcional (desfazer) e sinal de cancelamento. Portas: `permite(alvo)`, `mesa.observar(alvo)` e `mesa.aplicar(pedido)`.

## Fluxo

1. Validar alvo, processamento, nomes e tipos dos campos.
2. Autorizar o canal e observar pela porta.
3. Recusar vínculo desconhecido; conferir faixa e passo de todos os campos e a leitura atual de cada lado.
4. Comparar com a revisão esperada, quando houver.
5. Autorizar todos os canais do vínculo imediatamente antes do efeito.
6. Aplicar pela porta, com a revisão lida, e devolver o desfazer quando os valores anteriores puderem ser pedidos de volta.

## Autorização

Permissão do processamento em `{mesa, canal}`; no par vinculado, em cada canal. A ACL é consultada antes da leitura e antes da escrita.

## Resultado e falhas

`aplicado_simulado`, `sem_alteracao`, `invalido`, `negado`, `escopo_negado`, `indisponivel`, `conflito`, `cancelado` ou `resultado_desconhecido`. Recusas não escrevem. Exceção ou falta de confirmação da porta é `resultado_desconhecido`, sem reenvio.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `PROCESSAMENTO-ESCRITA-CONFIRMADA`: a mesa recebe exatamente canal, campo e valor pedidos, e o par vinculado recebe os dois lados.
- `PROCESSAMENTO-RECUSA`: ACL, faixa, passo, campo sem mapeamento e vínculo desconhecido recusam sem escrever.
- `PROCESSAMENTO-CONCORRENCIA`: mudança externa ou revogação antes do efeito não escreve, e perda de confirmação não reenvia.
