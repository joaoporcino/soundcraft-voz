---
nome: "Capacidade da mesa e suporte do adapter"
resumo: "Proposta de capacidade por recurso, operação, equipamento e adapter com evidência e estados desconhecidos."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../dominio/mesa/equipamento-mesa.md", "../dominio/mesa/recursos-agrupamento.md"]
---
## Situação atual

- Estado: Contrato proposto; não implementado.
- Integração: Associado à [mesa](../dominio/mesa/equipamento-mesa.md) e ao adapter específico; não prova recurso ou operação existente.
- Validação: Decisão de arquitetura derivada da pesquisa documental; sem implementação, firmware ou teste físico.

# Capacidade da mesa e suporte do adapter

Descreve, por mesa, recurso e operação, o que se conhece sobre a mesa e sobre o adapter. Estados desconhecidos são diferentes de não suportado. A identidade do adapter e firmware vinculados à evidência precisa ser definida.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.capacidade_mesa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/capacidade-mesa.md",
  "campos": [
    {
      "nome": "mesa",
      "tipo": "referencia a modelo.equipamento_mesa",
      "restricoes": "identifica equipamento concreto; formato e obrigatoriedade pendentes"
    },
    {
      "nome": "recurso",
      "tipo": "identificador de recurso tipado",
      "restricoes": "identifica conceito e alvo aplicavel; catalogo e obrigatoriedade pendentes"
    },
    {
      "nome": "operacao",
      "tipo": "identificador de operacao tipada",
      "restricoes": "especifica operacao como consultar, atribuir ou alterar; catalogo pendente"
    },
    {
      "nome": "suporteMesa",
      "tipo": "texto",
      "restricoes": "proposta de valores: suportado, nao_suportado, desconhecido; evidencia e escopo por versao devem acompanhar declaracao"
    },
    {
      "nome": "suporteAdapter",
      "tipo": "texto",
      "restricoes": "proposta de valores: suportado, nao_suportado, desconhecido; informado por implementacao e versao do adapter para a operacao"
    },
    {
      "nome": "restricoes",
      "tipo": "estrutura tipada a definir",
      "restricoes": "limites, parametros e membros elegiveis quando conhecidos; desconhecido nao significa sem limite"
    },
    {
      "nome": "evidencia",
      "tipo": "referencia a evidencia",
      "restricoes": "origem, modelo, firmware, versao do adapter e data quando conhecidas; estrutura pendente"
    }
  ],
  "referencias_entidades": [
    "modelo.equipamento_mesa"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo proposto nao implementado; granularidade, comprovacao, cache, identidade e regras executaveis de capacidade pendentes."
}
```

## Campos e significado

| Campo | Significado |
| --- | --- |
| `mesa` | Equipamento ao qual a informação se refere. |
| `recurso` | Conceito ao qual a operação se aplica, como grupo de mute. |
| `operacao` | Ação específica, como consultar membros ou ativar; suporte a uma não implica suporte à outra. |
| `suporteMesa` | Conhecimento sobre capacidade da mesa para a operação. |
| `suporteAdapter` | Conhecimento sobre suporte do adapter àquela operação. |
| `restricoes` | Limites e parâmetros conhecidos; não inferir valores ausentes. |
| `evidencia` | Origem e escopo do conhecimento, incluindo versão quando conhecida. |

## Regra de uso

O modelo permite informar, por exemplo, que uma mesa possui Automix mas que o adapter ainda não sabe operá-lo. Documentação do fabricante é evidência da capacidade descrita, não comprova o firmware instalado ou implementação do adapter. Nenhum valor foi cadastrado para a mesa do usuário nesta proposta.

Antes de uma execução, o sistema deve verificar separadamente capacidade comprovada da operação, conexão e estado, autorização da pessoa, parâmetros, revisões e confirmação aplicável. Capacidade não concede permissão. O resultado precisa distinguir operação enviada de estado observado; falhas ou estado desconhecido não podem ser convertidos em sucesso. Consulta e escrita podem ter suportes diferentes. Como combinar evidências, resolver conflitos, versionar capacidades e invalidar cache após mudanças permanece em aberto.

A lista é conceitual, não afirma entidade persistente independente; catálogo de recursos, estrutura de restrições, critérios de evidência e versão do adapter exigem especificação executável e testes.
