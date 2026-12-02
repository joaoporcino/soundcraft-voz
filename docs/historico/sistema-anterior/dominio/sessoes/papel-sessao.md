---
nome: "Papel sessao"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Papel efetivo de participante em sessão.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Papel sessao

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.session_roles",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "session_roles",
    "versao_esquema": 7
  },
  "fonte": "sistema-anterior/src/registry.js",
  "campos": [
    {
      "nome": "session_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência composta session_members"
    },
    {
      "nome": "team_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência composta session_members"
    },
    {
      "nome": "person_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência composta session_members"
    },
    {
      "nome": "role_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência roles.id"
    }
  ],
  "referencias_tabelas": [
    "session_members",
    "roles"
  ],
  "operacoes_registry": [
    "addSessionRole",
    "addSessionRoleReviewed",
    "removeSessionRole",
    "removeSessionRoleReviewed",
    "listSessionFormation"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `session_id` | `INTEGER` | chave primária composta; referência composta session_members |
| `team_id` | `INTEGER` | chave primária composta; referência composta session_members |
| `person_id` | `INTEGER` | chave primária composta; referência composta session_members |
| `role_id` | `INTEGER` | chave primária composta; referência roles.id |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `addSessionRole`, `addSessionRoleReviewed`, `removeSessionRole`, `removeSessionRoleReviewed`, `listSessionFormation`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Papel efetivo de participante em sessão. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
