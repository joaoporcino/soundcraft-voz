---
nome: "Equipamento"
resumo: "Contrato de Equipamento com portas físicas embutidas e referência ao cadastro SQLite existente."
status: "nao_avaliado"
ultima_alteracao: "2026-11-27"
links_referencia: ["../../../../sistema-anterior/src/registry.js", "equipamento-entrada.md", "equipamento-saida.md"]
---
## Situação atual

- Estado: Contrato de Equipamento com portas definido; classe e portas ainda não implementadas.
- Integração: As implementações propostas compartilham a estrutura de portas; o SQLite atual possui cadastro separado, sem portas embutidas.
- Validação: Contrato documental definido; ainda sem validação contra implementação das classes ou equipamentos físicos.

# Equipamento

## Interface `Equipamento`

Foi acordado representar `Equipamento` como uma interface no modelo futuro, com os dados comuns `nome`, `tipo` e `portas`. A forma de acesso a esses dados na interface e as assinaturas executáveis ainda não foram definidas; há método de domínio inicialmente proposto no contrato. A lista de portas está registrada no contrato de dados futuro abaixo; isso não determina se uma interface da linguagem possuirá um atributo concreto.

Discutimos representar portas como objetos embutidos no equipamento, sem ciclo de vida independente. Os contratos das implementações referenciam esta estrutura; a decisão proposta é reter portas junto ao equipamento entre sessões, sem ciclo independente. A identidade das portas e o mecanismo/esquema de persistência ainda precisam ser definidos.

As implementações discutidas têm documentos próprios: [equipamento de entrada](equipamento-entrada.md), [equipamento de saída](equipamento-saida.md), [EquipamentoMesa](../mesa/equipamento-mesa.md) e [equipamento conector](equipamento-conector.md). O contrato de SQLite na seção histórica descreve somente o cadastro existente: nenhuma dessas classes ou a criação automática de portas é declarada implementada.

### Campos comuns

| Campo | Tipo conceitual | Regra |
| --- | --- | --- |
| `nome` | Texto | Nome do equipamento; obrigatoriedade pendente. |
| `tipo` | Texto ou tipo a definir | Tipo do equipamento; representação, valores permitidos e obrigatoriedade pendentes. |
| `portas` | Lista de objetos embutidos | Cada porta pertence ao equipamento. Identificação, presença e quantidade exigidas para cada implementação ainda serão definidas. |

## Contrato estruturado de Equipamento

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipamento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/equipamentos/equipamento.md",
  "campos": [
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "obrigatoriedade pendente; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "tipo",
      "tipo": "texto ou tipo a definir",
      "restricoes": "representacao, valores permitidos e obrigatoriedade pendentes; Classificação: dado cadastral configurado explicitamente; fonte: cadastro do equipamento; recuperar do cadastro, sem inferir do estado físico; decisão proposta: reter entre sessões; identidade e mecanismo/esquema de persistência pendentes."
    },
    {
      "nome": "portas",
      "tipo": "lista de objetos embutidos",
      "restricoes": "portas embutidas pertencem ao equipamento; regras de identificacao e quantidade pendentes; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes.",
      "campos": [
        {
          "nome": "codigo",
          "tipo": "texto",
          "restricoes": "identificacao e obrigatoriedade pendentes; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
        },
        {
          "nome": "nome",
          "tipo": "texto",
          "restricoes": "obrigatoriedade pendente; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
        },
        {
          "nome": "funcaoAudio",
          "tipo": "texto",
          "restricoes": "entrada, saida ou ambas em relacao ao equipamento; representacao de porta sem funcao de audio pendente; Classificação: configuração embutida; fonte: cadastro explícito do equipamento; recuperar com o equipamento; decisão proposta: reter com o equipamento; identidade, mecanismo/esquema e política de exclusão pendentes."
        }
      ]
    }
  ],
  "referencias_entidades": [],
  "operacoes": [
    {
      "nome": "localizarPorta",
      "estado": "proposto_incompleto",
      "entrada": "identificador local de porta",
      "saida": "porta pertencente ao equipamento ou ausência",
      "regras": "Busca somente nas portas do próprio equipamento; identidade e formato de ausência pendentes."
    }
  ],
  "limitacoes": "Interface e portas nao implementadas; metodos comuns, persistencia e identificacao da porta padrao pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Porta física embutida — modelo futuro

Uma porta é um ponto físico de conexão pertencente a um único equipamento. Equipamentos podem ter uma ou mais portas físicas; não existe cadastro ou ciclo de vida de porta independente no modelo proposto. A decisão proposta é reter cadastro e portas junto ao equipamento entre sessões; mecanismo e esquema de persistência ainda não foram definidos. Porta física é distinta de canal, mixagem e outros recursos digitais que pode transportar.

**Métodos da porta embutida:** nesta análise nenhum método próprio adicional foi justificado apenas pelos campos `codigo`, `nome` e `funcaoAudio`. Sua localização ocorre no contexto do equipamento por `localizarPorta`; avaliação de compatibilidade depende de tipo de conector e regras ainda não definidos. A função de áudio, por si só, não comprova compatibilidade física ou direção de sinal. Identificação de porta, exclusão com vínculos e operações de alteração ainda precisam de contrato; não criar cadastro independente ou concluir que a porta não terá comportamentos futuros.

A estrutura a seguir detalha o campo `portas` do contrato futuro acima, em uma **decisão documental provisória**, não o formato do SQLite atual. Ela poderá ser revisada. Campos opcionais ausentes indicam informação não registrada; não se deve inferir um valor a partir da ausência.

| Campo ou relação | Tipo e presença | Descrição |
| --- | --- | --- |
| `codigo` | Tipo e obrigatoriedade pendentes | Código proposto para identificar a porta. |
| `nome` | Tipo e obrigatoriedade pendentes | Nome proposto para a porta. |
| `funcaoAudio` | Entrada, saída ou ambas | Função de áudio em relação ao equipamento. Como representar portas sem função de áudio está pendente. |

A representação do tipo físico do conector ainda não foi decidida. Não há campo definido para conectores ou plugues neste contrato. A função de áudio não determina a direção de alimentação ou dados.

Equipamentos de entrada e de saída terão respectivamente uma porta padrão de saída e de entrada criada automaticamente. Seu código e nome específicos e seus conectores ainda não foram definidos; a implementação da criação automática depende dessa decisão. Mesa e medusa podem possuir várias conexões, sem presumir uma única porta padrão. Portas adicionais, representação de conexões e vias, exclusão de equipamento com conexões e métodos permanecem em aberto; a decisão proposta é reter conexões configuradas entre sessões, embora mecanismo/esquema não estejam definidos.

## Contrato estruturado do SQLite existente

Este bloco descreve exclusivamente a tabela SQLite e as operações existentes. Ela ainda não contém `portas`: o contrato de domínio que estamos especificando, inclusive o campo `portas`, aparece na seção **Contrato estruturado de Equipamento** acima. Nenhuma classe POO ou execução por LLM é comprovada por esta tabela.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.equipment",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "equipment",
    "versao_esquema": 7
  },
  "fonte": "sistema-anterior/src/registry.js",
  "campos": [
    {
      "nome": "id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária"
    },
    {
      "nome": "name",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "kind",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "color",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional"
    },
    {
      "nome": "wireless",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; 0 ou 1"
    },
    {
      "nome": "capsule",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional"
    },
    {
      "nome": "model",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional"
    }
  ],
  "referencias_tabelas": [],
  "operacoes_registry": [
    "addEquipment",
    "listEquipment",
    "correctEquipment"
  ]
}
```

## Campos de persistência atuais

Esta tabela descreve somente a tabela SQLite `equipment` existente. Ela não possui o campo `portas`; a estrutura de portas pertence ao contrato especificado acima e ainda não foi implementada.

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `name` | `TEXT` | obrigatório; texto não vazio |
| `kind` | `TEXT` | obrigatório; texto não vazio |
| `color` | `TEXT` | opcional |
| `wireless` | `INTEGER` | opcional; 0 ou 1 |
| `capsule` | `TEXT` | opcional |
| `model` | `TEXT` | opcional |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `addEquipment`, `listEquipment`, `correctEquipment`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](../../../../sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

No cadastro existente, instrumento é um tipo textual, não uma classe separada. O contrato de classes acima é uma decisão de modelagem e ainda não está implementado. O cadastro não confirma o estado da mesa nem cobertura completa de testes ou comandos por provedor.


## Ciclo de vida comum

Decisão proposta: reter cadastro e portas embutidas junto ao equipamento entre sessões; mecanismo e esquema de persistência não estão implementados, e portas não têm ciclo independente. Estes contratos não definem estado físico detectado: quando observado em outro contexto, deve ser sincronizado após conexão/reconexão e nunca atribuído por padrão.

## Métodos de domínio propostos

Os métodos no contrato estruturado descrevem responsabilidades independentes de CRUD. São propostas incompletas: tipos executáveis, erros, valores desconhecidos e validação permanecem pendentes. Não executam persistência, autorização, captura nem comandos externos; casos de uso coordenam esses efeitos. Nenhuma operação foi implementada ou liberada por este registro.
