---
nome: "Regra de acesso"
resumo: "Contrato proposto de regra de acesso na gestão de acesso."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["gestao-acesso.md", "../eventos/evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Estado: Modelo proposto e incompleto; não implementado.
- Integração: Relacionado a [gestão de acesso](gestao-acesso.md), evento e papel; não declara mudanças no SQLite existente.
- Validação: Revisão documental das decisões do usuário; sem teste de código ou política real.

# Regra de acesso

Representa uma concessão proposta de uma permissão a um papel. A pessoa acumula as concessões aplicáveis dos seus papéis; não há negações explícitas. O acesso permanece até alteração solicitada explicitamente por perfil superior autorizado, sem mudança automática por etapa. Hierarquia e escopo continuam pendentes.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.regra_acesso",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/acesso/regra-acesso.md",
  "campos": [
    {
      "nome": "papel",
      "tipo": "referencia a modelo.papel",
      "restricoes": "papel ao qual se associa a regra; identificacao, escopo e obrigatoriedade pendentes; Classificação: desconhecido; vínculo de política ACL proposto, identidade e persistência da política pendentes."
    },
    {
      "nome": "permissao",
      "tipo": "referencia a modelo.permissao",
      "restricoes": "permissao de campo ou comando concedida pela regra; identificacao e obrigatoriedade pendentes; Classificação: desconhecido; referência à permissão ACL proposta, persistência não definida."
    },
    {
      "nome": "contexto",
      "tipo": "referencia a contexto configuravel",
      "restricoes": "contexto de aplicacao ainda a definir; nao altera acesso automaticamente por etapa; Classificação: desconhecido; fonte/configuração e persistência pendentes."
    },
    {
      "nome": "escopo",
      "tipo": "estrutura de alvos a definir",
      "restricoes": "delimita instancias, alvos e limites quando aplicavel; formato, valores e obrigatoriedade pendentes; Classificação: desconhecido; estrutura de alvos ACL ainda não definida."
    }
  ],
  "referencias_entidades": [
    "modelo.papel",
    "modelo.permissao",
    "modelo.evento"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo proposto; sem implementacao ou validacao. Escopos, hierarquia, persistencia, concorrencia e operacoes exigem definicao; nao ha negacoes explicitas."
}
```

## Persistência, identidade e ciclo de vida

Todos os campos permanecem desconhecidos quanto à persistência e ao mecanismo de atualização/revogação da política ACL. Identidade, aplicação do contexto, semântica do escopo e invalidação de decisões continuam pendentes; ausência ou desatualização não concede acesso. A regra proposta não está implementada nem deve ser tratada como autorização.


## Campos e regras

| Campo | Tipo | Regra |
| --- | --- | --- |
| `papel` | referencia a modelo.papel | papel ao qual se associa a regra; identificacao, escopo e obrigatoriedade pendentes |
| `permissao` | referencia a modelo.permissao | permissao de campo ou comando concedida pela regra; identificacao e obrigatoriedade pendentes |
| `contexto` | referencia a contexto configuravel | contexto e obrigatoriedade pendentes; etapa não altera acessos automaticamente |
| `escopo` | estrutura de alvos a definir | delimita instancias, alvos e limites quando aplicavel; formato, valores e obrigatoriedade pendentes |

A estrutura não define uma API executável, valores padrão, persistência ou assinaturas. Ausência de regra ou informação não constitui autorização.


Uma regra pode conceder leitura ou alteração de um campo, ou execução de um comando específico. O escopo restringe a quais instâncias e alvos essa concessão se aplica; seus tipos e regras ainda não foram definidos. Concessões por papéis são combinadas somente quando aplicáveis ao contexto e ao alvo.

## Métodos de domínio

Nenhum método próprio foi definido. A avaliação ainda depende de origem, contexto e semântica do escopo; não inferir autorização por correspondência de campos. Não há implementação ou exposição decorrente deste registro.
