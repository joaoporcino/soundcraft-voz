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
2. Para dúvida ou interpretação sem proposta, não executa. Uma operação bloqueada por política local conhecida é recusada na sua posição, sem chamá-la; as demais seguem a regra de continuação e dependências.
3. Executa as ações em ordem, conferindo novamente vigência e permissão em cada tentativa. Por decisão do usuário, após uma recusa local comprovadamente sem efeito pode tentar automaticamente as demais que não dependem tecnicamente de ação não concluída. Referências a posições anteriores criam dependências; se a origem não concluiu, a ação fica pendente, inclusive transitivamente. A ausência de referência não prova independência semântica: o usuário autorizou esse critério técnico em 27/12/2026. Falha de efeito desconhecido, cancelamento, confirmação não obtida ou negada, mudança de contexto e conexão interrompem o restante, sem repetir ações. Uma alteração concluída da conexão da mesa também encerra o plano: o residente precisa ser reiniciado para carregar a nova configuração.
4. Grava uma linha `cadastro_voz` e devolve o resultado.

## Autorização

Fica na porta `executar`, a cada ação. A abertura do registro exige o terminal local e a leitura do evento atual; sem evento, a linha vai para o [contexto do evento padrão](../../../dominio/analise/registro-operacional.md#cadastro-sem-evento-atual), com o canal de origem. Essa identidade não é o ator do pedido.

## Resultado e falhas

`concluido`, `recusado`, `duvida` ou `falha`, com `motivo`, `pedido_id` e `acoes`. O resultado conserva a primeira recusa quando o plano termina após tentar ações independentes; uma falha posterior ou outro motivo que interrompa tudo prevalece no resultado geral. Informa posições não tentadas em `pendentes`. O histórico contém somente ações tentadas. Exceção do executor vira `falha` com `resultado_desconhecido`, sem repetição. Falha ao gravar acrescenta `registro: "falha_registro"`.

Identificadores locais só aparecem na resposta quando a leitura de cada ID está autorizada; referências não classificadas são omitidas. A autorização e o retrato são conferidos de novo antes da publicação, e uma alteração posterior oculta as referências sem mudar o desfecho de uma escrita concluída. Neste recorte, o histórico guarda posição, operação e desfecho, mas não IDs de alvo, pois sua consulta ainda não filtra cada campo pela ACL do leitor. O mapa interno do plano conserva os IDs criados necessários às ações seguintes.

## Casos de uso usados

Nenhum.

## Critérios de aceite

- `VOZ-CADASTRO-DESFECHOS`: cada desfecho é consultável.
- `VOZ-CADASTRO-SEM-REGISTRO`: sem registro disponível nada é executado.
