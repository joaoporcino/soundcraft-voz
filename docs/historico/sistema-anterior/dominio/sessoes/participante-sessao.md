---
nome: "Participante sessao"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Participação de integrante de uma equipe em sessão.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Participante sessao

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.session_members",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "session_members",
    "versao_esquema": 7
  },
  "fonte": "sistema-anterior/src/registry.js",
  "campos": [
    {
      "nome": "session_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência composta session_teams"
    },
    {
      "nome": "team_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência composta session_teams e team_members"
    },
    {
      "nome": "person_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária composta; referência composta team_members"
    }
  ],
  "referencias_tabelas": [
    "session_teams",
    "team_members"
  ],
  "operacoes_registry": [
    "addSessionMember",
    "addSessionMemberReviewed",
    "removeSessionMember",
    "removeSessionMemberReviewed",
    "listSessionFormation"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `session_id` | `INTEGER` | chave primária composta; referência composta session_teams |
| `team_id` | `INTEGER` | chave primária composta; referência composta session_teams e team_members |
| `person_id` | `INTEGER` | chave primária composta; referência composta team_members |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `addSessionMember`, `addSessionMemberReviewed`, `removeSessionMember`, `removeSessionMemberReviewed`, `listSessionFormation`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Participação de integrante de uma equipe em sessão. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
