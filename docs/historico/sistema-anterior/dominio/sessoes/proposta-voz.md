---
nome: "Proposta voz"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Proposta de vínculo a partir de transcrição; não identifica o falante nem executa mesa.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Proposta voz

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.voice_proposals",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "voice_proposals",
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
      "nome": "phrase",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "origin",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "person_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; referência people.id"
    },
    {
      "nome": "equipment_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; referência equipment.id"
    },
    {
      "nome": "channel",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; 1 a 24"
    },
    {
      "nome": "status",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; proposto, confirmado ou rejeitado"
    },
    {
      "nome": "assignment_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; referência assignments.id; exigida em confirmação"
    }
  ],
  "referencias_tabelas": [
    "sessions",
    "people",
    "equipment",
    "assignments"
  ],
  "operacoes_registry": [
    "createVoiceProposal",
    "discardUnreviewedVoiceProposal",
    "listVoiceProposals",
    "editVoiceProposal",
    "confirmVoiceProposal",
    "rejectVoiceProposal"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `session_id` | `INTEGER` | obrigatório; referência sessions.id |
| `phrase` | `TEXT` | obrigatório; texto não vazio |
| `origin` | `TEXT` | obrigatório; texto não vazio |
| `person_id` | `INTEGER` | opcional; referência people.id |
| `equipment_id` | `INTEGER` | opcional; referência equipment.id |
| `channel` | `INTEGER` | opcional; 1 a 24 |
| `status` | `TEXT` | obrigatório; proposto, confirmado ou rejeitado |
| `assignment_id` | `INTEGER` | opcional; referência assignments.id; exigida em confirmação |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `createVoiceProposal`, `discardUnreviewedVoiceProposal`, `listVoiceProposals`, `editVoiceProposal`, `confirmVoiceProposal`, `rejectVoiceProposal`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Proposta de vínculo a partir de transcrição; não identifica o falante nem executa mesa. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
