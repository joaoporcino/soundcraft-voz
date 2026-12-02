---
nome: "Configuracao aux"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Quantidade AUX declarada para cadastro, não capacidade física detectada.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Configuracao aux

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.monitor_config",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "monitor_config",
    "versao_esquema": 7
  },
  "fonte": "sistema-anterior/src/registry.js",
  "campos": [
    {
      "nome": "id",
      "tipo_sqlite": "INTEGER",
      "restricoes": "chave primária; somente 1"
    },
    {
      "nome": "aux_count",
      "tipo_sqlite": "INTEGER",
      "restricoes": "opcional quando não configurado; positivo quando definido"
    },
    {
      "nome": "source",
      "tipo_sqlite": "TEXT",
      "restricoes": "obrigatório; nao_configurado, legado ou configurado"
    }
  ],
  "referencias_tabelas": [],
  "operacoes_registry": [
    "getAuxConfig",
    "reviewAuxConfig",
    "setAuxConfig",
    "setAuxConfigReviewed"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária; somente 1 |
| `aux_count` | `INTEGER` | opcional quando não configurado; positivo quando definido |
| `source` | `TEXT` | obrigatório; nao_configurado, legado ou configurado |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `getAuxConfig`, `reviewAuxConfig`, `setAuxConfig`, `setAuxConfigReviewed`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Quantidade AUX declarada para cadastro, não capacidade física detectada. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.
