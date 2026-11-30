---
nome: "Papel"
resumo: "O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js"]
---
## Situação atual

- Estado: Registro SQLite implementado; classe de domínio separada não identificada.
- Integração: Cadastro local em `src/registry.js`, esquema v7; Papel cadastrado, distinto de permissão de acesso.
- Validação: Conferência documental contra esquema e métodos; sem nova validação física ou de provedores.

# Papel

## Contrato estruturado

O bloco descreve persistência e operações existentes; não define classe POO nem comprova execução por LLM.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "cadastro.roles",
  "estado": "persistido",
  "persistencia": {
    "motor": "sqlite",
    "tabela": "roles",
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
    }
  ],
  "referencias_tabelas": [],
  "operacoes_registry": [
    "addRole",
    "listRoles"
  ]
}
```

## Campos de persistência

| Campo | Tipo SQLite | Identidade, referência ou restrição |
| --- | --- | --- |
| `id` | `INTEGER` | chave primária |
| `name` | `TEXT` | obrigatório; texto não vazio |

## Operações e regras

Operações expostas pelo objeto retornado por `openRegistry`: `addRole`, `listRoles`. São métodos do serviço de cadastro, não métodos de uma classe desta entidade. As variantes revisadas só existem onde listadas; assinaturas, regras completas e autorização de interfaces devem ser conferidas no [código](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/registry.js) e nas especificações de fluxo relacionadas. A validação de aplicação pode ser mais restritiva que o SQLite. Chaves estrangeiras usam `ON DELETE RESTRICT`; relações compostas preservam todos os componentes.

## Limites

Papel cadastrado, distinto de permissão de acesso. A inclusão aqui não confirma estado da mesa, uma arquitetura de classes, nem cobertura completa de testes ou comandos por provedor.


## Modelo de acesso proposto

O papel cadastrado não contém permissões na tabela descrita acima. A proposta de associar papéis a regras de acesso por contexto está em [gestão de acesso](../../../../especificacoes/dominio/acesso/gestao-acesso.md); não representa mudança implementada no cadastro.
