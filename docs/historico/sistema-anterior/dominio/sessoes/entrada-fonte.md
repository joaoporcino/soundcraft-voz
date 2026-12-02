---
nome: "Entrada fonte"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Associação de entrada de voz a vínculo de fonte; não identifica o falante.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Entrada fonte

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.input_sources",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "input_sources",
    "versao_esquema": 7
  },
  "fonte": "sistema-anterior/src/registry.js",
  "campos": [
    {
      "nome": "session_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência sessions.id"
    },
    {
      "nome": "input_id",
      "tipo_sqlite": "TEXT",
      "restricoes": "chave primária composta; texto de 1 a 200 caracteres"
    },
    {
      "nome": "assignment_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência assignments.id"
    },
    {
      "nome": "binding_id",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; único; comprimento 36"
    }
  ],
  "referencias_tabelas": [
    "sessions",
    "assignments"
  ],
  "operacoes_registry": [
    "bindInputSource",
    "bindInputSourceReviewed",
    "listInputSources",
    "unbindInputSource",
    "unbindInputSourceReviewed"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `session_id` | `INTEGER` | chave primária composta; referência sessions.id |
| `input_id` | `TEXT` | chave primária composta; texto de 1 a 200 caracteres |
| `assignment_id` | `INTEGER` | obrigatório; referência assignments.id |
| `binding_id` | `TEXT` | obrigatório; único; comprimento 36 |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `bindInputSource`, `bindInputSourceReviewed`, `listInputSources`, `unbindInputSource`, `unbindInputSourceReviewed`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Associação de entrada de voz a vínculo de fonte; não identifica o falante. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
