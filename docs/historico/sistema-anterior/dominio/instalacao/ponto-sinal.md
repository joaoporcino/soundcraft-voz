---
nome: "Ponto sinal"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Extremidade física ou referência lógica cadastrada para caminhos de sinal.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Ponto sinal

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.signal_points",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "signal_points",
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
      "nome": "type",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; equipment, person, monitor_return, channel, port, snake_way, mix ou other"
    },
    {
      "nome": "label",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; texto não vazio"
    },
    {
      "nome": "direction",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; input, output, bidirectional ou unknown"
    },
    {
      "nome": "device_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional; referência physical_devices.id"
    },
    {
      "nome": "equipment_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "referência equipment.id; obrigatória somente para tipo equipment"
    },
    {
      "nome": "person_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "referência people.id; obrigatória somente para tipo person"
    },
    {
      "nome": "monitor_return_id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "referência monitor_returns.id; obrigatória somente para tipo monitor_return"
    },
    {
      "nome": "channel",
      "tipo_sqlite": "INTEGER",
      "restricoes": "1 a 24; obrigatório somente para tipo channel"
    }
  ],
  "referencias_tabelas": [
    "physical_devices",
    "equipment",
    "people",
    "monitor_returns"
  ],
  "operacoes_registry": [
    "addSignalPoint",
    "addSignalPointRevised",
    "listSignalPoints"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `type` | `TEXT` | obrigatório; equipment, person, monitor_return, channel, port, snake_way, mix ou other |
| `label` | `TEXT` | obrigatório; texto não vazio |
| `direction` | `TEXT` | obrigatório; input, output, bidirectional ou unknown |
| `device_id` | `INTEGER` | opcional; referência physical_devices.id |
| `equipment_id` | `INTEGER` | referência equipment.id; obrigatória somente para tipo equipment |
| `person_id` | `INTEGER` | referência people.id; obrigatória somente para tipo person |
| `monitor_return_id` | `INTEGER` | referência monitor_returns.id; obrigatória somente para tipo monitor_return |
| `channel` | `INTEGER` | 1 a 24; obrigatório somente para tipo channel |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `addSignalPoint`, `addSignalPointRevised`, `listSignalPoints`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Extremidade física ou referência lógica cadastrada para caminhos de sinal. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
