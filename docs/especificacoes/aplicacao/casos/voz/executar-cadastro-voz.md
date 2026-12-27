---
nome: "Executar cadastro por voz"
resumo: "Executa o plano de cadastro interpretado somente com histórico disponível e registra o desfecho."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../executor-operacoes.md", "../../../dominio/analise/registro-operacional.md"]
---
## Situação atual

- Entregas: VOZ-CADASTROS

# Executar cadastro por voz

Código: [executar-cadastro-voz.js](../../../../../src/aplicacao/casos-de-uso/voz/executar-cadastro-voz.js). A composição do cadastro por voz o usa com a porta [executar ação de cadastro](executar-acao-cadastro.md).

## Objetivo

O pedido de cadastro dito por uma pessoa executa em ordem e deixa o [desfecho consultável](../../../dominio/analise/registro-operacional.md#desfechos-do-cadastro-por-voz). Nível: composto.

## Entrada

`pedidoId`, `iniciadoEm` (UTC), `pessoa` (ID do ator, vindo do contexto confiável), `canal` (canal do microfone, gravado somente no evento padrão), `ciclos` e `plano`: `{ estado: "proposta", acoes: [{ operacao_id, parametros }] }`, `{ estado: "duvida", motivo }` ou outro estado de interpretação. A transcrição não é recebida. Portas: `abrirRegistro()`, que devolve a função de gravação ou lança, e `executar(acao)`, que autoriza, revalida e devolve `{ estado, motivo?, referencias? }`.

## Fluxo

1. Abre o registro. Sem ele, recusa com `registro_indisponivel`.
2. Para dúvida ou interpretação sem proposta, não executa. Se qualquer operação do plano estiver bloqueada por política local conhecida, recusa o plano inteiro antes da primeira ação e informa todas as posições como pendentes.
3. Executa as ações em ordem, conferindo novamente vigência e permissão em cada tentativa. Na primeira recusa, falha, perda de vigência ou cancelamento, as demais ficam pendentes. Uma alteração concluída da conexão da mesa também encerra o plano: o residente precisa ser reiniciado para carregar a nova configuração. Continuar somente ações independentes é uma decisão do usuário ainda pendente de representação e validação das dependências semânticas do pedido.
4. Grava uma linha `cadastro_voz` e devolve o resultado.

## Autorização

Fica na porta `executar`, a cada ação. A abertura do registro exige o terminal local e a leitura do evento atual; sem evento, a linha vai para o [contexto do evento padrão](../../../dominio/analise/registro-operacional.md#cadastro-sem-evento-atual), com o canal de origem. Essa identidade não é o ator do pedido.

## Resultado e falhas

`concluido`, `recusado`, `duvida` ou `falha`, com `motivo`, `pedido_id` e `acoes`. O resultado preserva o primeiro desfecho que interrompeu a execução e informa as posições não tentadas em `pendentes`. O histórico contém somente ações tentadas. Exceção do executor vira `falha` com `resultado_desconhecido`, sem repetição. Falha ao gravar acrescenta `registro: "falha_registro"`.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-CADASTRO-DESFECHOS`: cada desfecho é consultável.
- `VOZ-CADASTRO-SEM-REGISTRO`: sem registro disponível nada é executado.
