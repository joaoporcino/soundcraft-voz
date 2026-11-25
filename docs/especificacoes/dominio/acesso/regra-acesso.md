---
nome: "Regra de acesso"
resumo: "Contrato proposto de regra de acesso na gestão de acesso."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["gestao-acesso.md", "../eventos/evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Estado: Modelo proposto e incompleto; não implementado.
- Integração: Relacionado a [gestão de acesso](gestao-acesso.md), evento e papel; não declara mudanças no SQLite existente.
- Validação: Revisão documental das decisões do usuário; sem teste de código ou política real.

# Regra de acesso

Representa uma concessão proposta de uma permissão a um papel em determinado contexto. A pessoa acumula as permissões concedidas por seus papéis aplicáveis, conforme decisão do usuário. A representação de negações explícitas, conflitos, ordem de precedência e eventuais exceções ainda não foi decidida. O contexto não é a sessão de LLM: pode ser uma etapa do evento, mas sua estrutura e relação com um estado separado permanecem em discussão.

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
      "restricoes": "papel ao qual se associa a regra; identificacao, escopo e obrigatoriedade pendentes"
    },
    {
      "nome": "permissao",
      "tipo": "referencia a modelo.permissao",
      "restricoes": "permissao de campo ou comando concedida pela regra; identificacao e obrigatoriedade pendentes"
    },
    {
      "nome": "contexto",
      "tipo": "referencia a contexto configuravel",
      "restricoes": "define quando a regra se aplica; etapa versus estado separado, escopo e obrigatoriedade pendentes"
    },
    {
      "nome": "escopo",
      "tipo": "estrutura de alvos a definir",
      "restricoes": "delimita instancias, alvos e limites quando aplicavel; formato, valores e obrigatoriedade pendentes"
    }
  ],
  "referencias_entidades": [
    "modelo.papel",
    "modelo.permissao",
    "modelo.evento"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo proposto; sem implementacao ou validacao. Autenticacao, escopos, negacoes, conflitos, persistencia e operacoes exigem definicao propria. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos e regras

| Campo | Tipo | Regra |
| --- | --- | --- |
| `papel` | referencia a modelo.papel | papel ao qual se associa a regra; identificacao, escopo e obrigatoriedade pendentes |
| `permissao` | referencia a modelo.permissao | permissao de campo ou comando concedida pela regra; identificacao e obrigatoriedade pendentes |
| `contexto` | referencia a contexto configuravel | define quando a regra se aplica; etapa versus estado separado, escopo e obrigatoriedade pendentes |
| `escopo` | estrutura de alvos a definir | delimita instancias, alvos e limites quando aplicavel; formato, valores e obrigatoriedade pendentes |

A estrutura não define uma API executável, valores padrão, persistência ou assinaturas. Ausência de regra ou informação não constitui autorização.


Uma regra pode conceder leitura ou alteração de um campo, ou execução de um comando específico. O escopo restringe a quais instâncias e alvos essa concessão se aplica; seus tipos e regras ainda não foram definidos. Concessões por papéis são combinadas somente quando aplicáveis ao contexto e ao alvo.

## Métodos de domínio

Nenhum método próprio foi definido. A leitura de seus campos seria CRUD; uma avaliação da regra seria comportamento próprio possível, mas não há base para especificar seu resultado sem decidir identidade, contexto aplicável, semântica do escopo e tratamento de negações e conflitos. Essas decisões são pré-requisitos concretos; até lá, não inferir autorização por correspondência de campos. Não há implementação ou exposição decorrente deste registro.
