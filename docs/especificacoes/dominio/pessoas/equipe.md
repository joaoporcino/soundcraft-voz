---
nome: "Equipe"
resumo: "Contrato do modelo desejado para equipe."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../../../sistema-atual/dominio/pessoas/equipe.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado proposto; ainda não implementado como classe.
- Integração: Relacionado ao modelo futuro de evento; tabela existente está documentada separadamente como evidência histórica.
- Validação: Decisões da conversa; tipos concretos, operações e regras não validados em implementação.

# Equipe

Equipe reutilizável em eventos, com integrantes e seus papéis habituais. Trocas temporárias de integrantes e papéis na escala de um evento não alteram o cadastro da equipe. A escolha de embutir os vínculos é uma proposta documental; persistência e identidade da relação ainda precisam ser definidas.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.equipe",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/equipe.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "codigo da equipe; formato, unicidade e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: configuração cadastral da equipe; atualizar junto ao cadastro."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome da equipe; limites e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: configuração cadastral da equipe; atualizar junto ao cadastro."
    },
    {
      "nome": "integrantes",
      "tipo": "colecao de objetos embutidos",
      "restricoes": "relaciona pessoas e papeis habituais; formato, quantidade e obrigatoriedade pendentes; Classificação: persistido (proposto); vínculo habitual deve sobreviver a reinício. Representação e identidade pendentes.",
      "campos": [
        {
          "nome": "pessoa",
          "tipo": "referencia a modelo.pessoa",
          "restricoes": "pessoa integrante; identificacao e obrigatoriedade pendentes; Classificação: persistido (proposto); referência no vínculo habitual deve sobreviver a reinício. Representação e identidade pendentes."
        },
        {
          "nome": "papeis",
          "tipo": "colecao de referencias a modelo.papel",
          "restricoes": "papeis habituais da pessoa na equipe; cardinalidade e obrigatoriedade pendentes; Classificação: persistido (proposto); papéis habituais no vínculo devem sobreviver a reinício. Representação e identidade pendentes; não define ACL."
        }
      ]
    }
  ],
  "referencias_entidades": [
    "modelo.pessoa",
    "modelo.papel"
  ],
  "operacoes": [
    {
      "nome": "papeisHabituaisDe",
      "estado": "proposto_incompleto",
      "entrada": "referência de pessoa",
      "saida": "coleção de papéis habituais, ausência ou desconhecido",
      "regras": "Consulta somente a associação habitual cadastrada na equipe; não define nem altera os papéis efetivos da escala do evento. Identidade da pessoa, duplicidade e semântica de ausência precisam ser decididas."
    }
  ],
  "limitacoes": "Modelo desejado em construcao e nao implementado; identidade, obrigatoriedade, regras, metodos e persistencia permanecem pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Persistência e ciclo de vida dos campos

Código e nome são dados cadastrais com persistência proposta, ainda sem esquema ou implementação. A composição embutida de integrantes e papéis habituais tem persistência proposta e deve sobreviver a reinício; formato e identidade do vínculo permanecem pendentes. Referências não autenticam identidades; cadastro de equipe não concede ACL.

## Limites e regras

As referências não implicam tabelas ou classes já existentes. Formato de identidade, cardinalidades, obrigatoriedade, métodos e persistência serão definidos antes da implementação. O [cadastro atual](../../../sistema-atual/dominio/pessoas/equipe.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio

O integrante da equipe é uma relação embutida no contexto da equipe; identidade, duplicidade e regras de alteração seguem pendentes. Nenhum método ou cadastro independente do objeto integrante foi definido nesta revisão.

`papeisHabituaisDe` é um candidato de domínio porque expressa a relação entre integrante e papéis habituais da equipe, sem mutar cadastro ou escala. Permanece incompleto: identidade, cardinalidade, duplicidade, resultado para pessoa ausente e erros não foram definidos. Não há implementação ou exposição decorrente deste registro.
