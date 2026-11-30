---
nome: "Vinculo retorno"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Associa pessoa e retorno na mesma sessão.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Vinculo retorno

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.monitor_assignments",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "monitor_assignments",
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
      "nome": "session_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência sessions.id e referência composta ao retorno"
    },
    {
      "nome": "person_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência people.id"
    },
    {
      "nome": "return_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência composta monitor_returns na mesma sessão"
    },
    {
      "nome": "status",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; proposto, confirmado, rejeitado ou revogado"
    }
  ],
  "referencias_tabelas": [
    "sessions",
    "people",
    "monitor_returns"
  ],
  "operacoes_registry": [
    "proposeMonitorAssignment",
    "proposeMonitorAssignmentReviewed",
    "confirmMonitorAssignment",
    "rejectMonitorAssignment",
    "revokeMonitorAssignment",
    "listMonitorAssignments"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `session_id` | `INTEGER` | obrigatório; referência sessions.id e referência composta ao retorno |
| `person_id` | `INTEGER` | obrigatório; referência people.id |
| `return_id` | `INTEGER` | obrigatório; referência composta monitor_returns na mesma sessão |
| `status` | `TEXT` | obrigatório; proposto, confirmado, rejeitado ou revogado |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `proposeMonitorAssignment`, `proposeMonitorAssignmentReviewed`, `confirmMonitorAssignment`, `rejectMonitorAssignment`, `revokeMonitorAssignment`, `listMonitorAssignments`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Associa pessoa e retorno na mesma sessão. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
