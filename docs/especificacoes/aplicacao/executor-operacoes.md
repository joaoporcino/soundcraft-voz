---
nome: "Executor de operações autorizadas"
resumo: "Contrato proposto para aplicar autorização e coordenar operações expostas em qualquer interface."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../dominio/acesso/gestao-acesso.md", "../dominio/acesso/permissao.md", "../dominio/acesso/regra-acesso.md", "../../arquitetura.md"]
---
## Situação atual

- Estado: Contrato de componente proposto; não implementado como proteção geral de todas as operações.
- Integração: Relacionado à [gestão de acesso](../dominio/acesso/gestao-acesso.md), interfaces, casos de uso e adapters; não altera as proteções já existentes no serviço.
- Validação: Revisão documental da decisão discutida; sem testes funcionais, de segurança ou equipamento.

# Executor de operações autorizadas

Componente de aplicação que envolve operações expostas por CMD, API, MCP, interface gráfica, voz ou ferramentas de LLM. Ele coordena autorização e despacho; entidades e casos de uso preservam suas regras próprias. Os campos abaixo representam **dependências conceituais do componente**, não dados de uma entidade ou tabela SQLite.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.executor_operacoes_autorizadas",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/executor-operacoes.md",
  "campos": [
    {
      "nome": "catalogo",
      "tipo": "dependencia de catalogo de operacoes tipadas",
      "restricoes": "operacoes e campos explicitamente cadastrados; contrato e versao pendentes"
    },
    {
      "nome": "avaliadorAcesso",
      "tipo": "dependencia de avaliacao de acesso",
      "restricoes": "avalia identidade, papeis, contexto, campos, alvo e regras aplicaveis; contrato pendente"
    },
    {
      "nome": "despachante",
      "tipo": "dependencia de despacho explicito",
      "restricoes": "mapeia identificador de operacao conhecida para caso de uso; nao executa shell ou callback arbitrario"
    },
    {
      "nome": "confirmacao",
      "tipo": "dependencia de verificacao de confirmacao",
      "restricoes": "quando exigida, vinculada a operacao e alvo; formato, expiracao e garantia ainda pendentes"
    }
  ],
  "referencias_entidades": [
    "modelo.permissao",
    "modelo.regra_acesso"
  ],
  "operacoes": [
    {
      "nome": "executarOperacaoAutorizada",
      "entrada": "solicitacao tipada: identidade autenticada ou origem verificavel, identificador de operacao, alvo, parametros, campos solicitados ou alterados e contexto confiavel; comprovante de confirmacao quando exigido",
      "saida": "resultado tipado da operacao, necessidade de confirmacao ou esclarecimento, negacao ou falha; detalhes e representacao pendentes",
      "regras": "resolver operacao no catalogo; validar identidade, autorizacao e escopo de campos e comando; confirmar e revalidar antes de executar; despachar explicitamente; proteger resultados e distinguir comando enviado de efeito observado"
    }
  ],
  "limitacoes": "Contrato proposto; nao implementado. Identidade, catalogo, escopo, conflitos de ACL, composicao de permissoes, formato de resultado, revisoes, transacoes e confirmacoes exigem definicao e testes."
}
```

## Método proposto: `executarOperacaoAutorizada`

Recebe uma solicitação identificada por operação tipada do catálogo, origem autenticada ou verificável, alvo, parâmetros, campos relevantes e contexto confiável. A forma exata dos tipos e o vínculo da confirmação serão definidos antes da implementação. Identidade, papéis, contexto e escopo devem vir de fontes verificáveis do sistema; valores fornecidos pelo cliente ou LLM não se tornam confiáveis por fazerem parte da solicitação.

1. Resolver a operação no catálogo explícito. Operação desconhecida é recusada; texto do modelo não é executado como shell nem como callback arbitrário.
2. Verificar identidade, papéis, regras aplicáveis e escopo de instância, campo, comando e parâmetros. A ausência de informação ou permissão não concede acesso. Uma LLM não concede autorização.
3. Aplicar as permissões de leitura e alteração a campos e resultados, inclusive listas, busca, exportação e efeitos indiretos. A política de filtrar ou recusar e a composição de permissões por comando ainda devem ser definidas, sem vazamento de dados.
4. Quando exigido, apresentar a ação e aguardar confirmação específica. Cancelamento ou recusa impede a execução. Antes de executar, revalidar identidade, autorização, contexto, alvo, revisão e confirmação, para não usar decisão obsoleta.
5. Despachar somente a operação tipada para o caso de uso. Para alterações locais, verificações de revisão e gravação precisam ser atômicas quando exigidas pela operação. A mesa e o banco não formam uma transação comum; falhas e resultados parciais devem ser relatados sem presumir rollback.
6. Retornar resultado autorizado: distinguir negação, necessidade de esclarecimento ou confirmação, falha e sucesso; para mesa, diferenciar comando enviado de efeito observado. Os formatos e códigos ainda serão especificados.

## Limites da proteção

Interfaces, ferramentas e pontos de entrada expostos devem encaminhar operações protegidas pelo executor ou por uma fronteira equivalente comprovadamente protegida; o código não deve poder contornar a autorização ao chamar serviços diretamente. Não é necessário envolver toda chamada interna entre métodos, mas os caminhos de execução precisam ser delimitados e testados. Operações públicas, execução interna confiável e acesso administrativo ainda exigem definição explícita e não são exceções automáticas.

Verificar autorização não substitui invariantes das entidades, validação, confirmação, permissões de campos ou regras transacionais. A gestão de ACL e a união de concessões são tratadas nos contratos de acesso; negações e conflitos ainda estão em aberto. O token local existente não comprova identidade individual.

## Validação necessária antes de liberar

Testar ausência de identidade, ACL negada, união de papéis, acesso indevido a campos ou instâncias, operação desconhecida, respostas e exportações indiretas, cancelamento, confirmação inadequada, mudança de permissão ou contexto durante a espera, concorrência entre revisão e gravação, falha de adapter e execução por cada interface. Verificar explicitamente que nenhum caminho público contorna a proteção. Usar serviços e mesa simulados; resultado de envio não comprova aplicação física. Esses testes não foram implementados ou executados nesta revisão documental.
