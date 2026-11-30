---
nome: "Vinculo fonte"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Vínculo de sessão, pessoa e equipamento com canal declarado.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Vinculo fonte

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.assignments",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "assignments",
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
      "restricoes": "obrigatório; referência sessions.id"
    },
    {
      "nome": "person_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência people.id"
    },
    {
      "nome": "equipment_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência equipment.id"
    },
    {
      "nome": "channel",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; 1 a 24"
    },
    {
      "nome": "status",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; proposto ou confirmado"
    }
  ],
  "referencias_tabelas": [
    "sessions",
    "people",
    "equipment"
  ],
  "operacoes_registry": [
    "proposeAssignment",
    "editAssignment",
    "replaceConfirmedAssignment",
    "replaceConfirmedAssignmentReviewed",
    "confirmAssignment",
    "listAssignments"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `session_id` | `INTEGER` | obrigatório; referência sessions.id |
| `person_id` | `INTEGER` | obrigatório; referência people.id |
| `equipment_id` | `INTEGER` | obrigatório; referência equipment.id |
| `channel` | `INTEGER` | opcional; 1 a 24 |
| `status` | `TEXT` | obrigatório; proposto ou confirmado |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `proposeAssignment`, `editAssignment`, `replaceConfirmedAssignment`, `replaceConfirmedAssignmentReviewed`, `confirmAssignment`, `listAssignments`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Vínculo de sessão, pessoa e equipamento com canal declarado. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
