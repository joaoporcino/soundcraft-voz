---
nome: "Ligacao sinal"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Ligação direcionada cadastrada; confirmação registra revisão humana e não comprova patch real.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Ligacao sinal

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.signal_links",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "signal_links",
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
      "nome": "from_point_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "obrigatório; referência signal_points.id"
    },
    {
      "nome": "to_point_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; referência signal_points.id; obrigatório para confirmação"
    },
    {
      "nome": "kind",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; physical, internal ou patch"
    },
    {
      "nome": "status",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; proposto, confirmado, rejeitado ou revogado"
    },
    {
      "nome": "confirmation_origin",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional; obrigatório para confirmação"
    },
    {
      "nome": "confirmed_at",
      "tipo_sqlite": "TEXT",
      "restricoes": "opcional; obrigatório para confirmação"
    }
  ],
  "referencias_tabelas": [
    "sessions",
    "signal_points"
  ],
  "operacoes_registry": [
    "proposeSignalLink",
    "proposeSignalLinkRevised",
    "confirmSignalLink",
    "rejectSignalLink",
    "revokeSignalLink",
    "listSignalLinks",
    "traceSignalPath"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `session_id` | `INTEGER` | obrigatório; referência sessions.id |
| `from_point_id` | `INTEGER` | obrigatório; referência signal_points.id |
| `to_point_id` | `INTEGER` | opcional; referência signal_points.id; obrigatório para confirmação |
| `kind` | `TEXT` | obrigatório; physical, internal ou patch |
| `status` | `TEXT` | obrigatório; proposto, confirmado, rejeitado ou revogado |
| `confirmation_origin` | `TEXT` | opcional; obrigatório para confirmação |
| `confirmed_at` | `TEXT` | opcional; obrigatório para confirmação |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `proposeSignalLink`, `proposeSignalLinkRevised`, `confirmSignalLink`, `rejectSignalLink`, `revokeSignalLink`, `listSignalLinks`, `traceSignalPath`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Ligação direcionada cadastrada; confirmação registra revisão humana e não comprova patch real. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
