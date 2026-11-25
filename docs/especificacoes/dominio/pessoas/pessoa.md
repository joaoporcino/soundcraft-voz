---
nome: "Pessoa"
resumo: "Contrato do modelo desejado para pessoa."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../../../sistema-atual/dominio/pessoas/pessoa.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado proposto; ainda não implementado como classe.
- Integração: Relacionado ao modelo futuro de evento; tabela existente está documentada separadamente como evidência histórica.
- Validação: Decisões da conversa; tipos concretos, operações e regras não validados em implementação.

# Pessoa

Representa uma pessoa, os papéis que pode assumir e os equipamentos associados. Os papéis e equipamentos efetivamente usados em um evento são tratados por participante e uso de equipamento no evento; não presumir que associações habituais sejam a escala ativa.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.pessoa",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/pessoa.md",
  "campos": [
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome da pessoa; limites e obrigatoriedade pendentes"
    },
    {
      "nome": "papeis",
      "tipo": "colecao de referencias a modelo.papel",
      "restricoes": "papeis que a pessoa pode assumir; associacao habitual e cardinalidade pendentes"
    },
    {
      "nome": "equipamentos",
      "tipo": "colecao de referencias a modelo.equipamento",
      "restricoes": "equipamentos associados a pessoa; relacao habitual e titularidade pendentes; uso atual no evento e separado"
    }
  ],
  "referencias_entidades": [
    "modelo.papel",
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "possuiPapelHabitual",
      "estado": "proposto_incompleto",
      "entrada": "referência de papel",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado candidato sobre o vínculo habitual cadastrado; não equivale a papel ativo no evento nem a autorização. Identidade do papel, duplicidade e resultado para referência ausente ainda precisam ser definidos."
    },
    {
      "nome": "usaHabitualmenteEquipamento",
      "estado": "proposto_incompleto",
      "entrada": "referência de equipamento",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado candidato sobre a associação habitual cadastrada à pessoa; não equivale a uso atual em evento, titularidade, conexão física ou autorização. Natureza da associação, identidade e duplicidade ainda precisam ser definidas."
    }
  ],
  "limitacoes": "Modelo desejado em construcao e nao implementado; identidade, obrigatoriedade, regras, metodos e persistencia permanecem pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Limites e regras

As referências não implicam tabelas ou classes já existentes. Formato de identidade, cardinalidades, obrigatoriedade, métodos e persistência serão definidos antes da implementação. O [cadastro atual](../../../sistema-atual/dominio/pessoas/pessoa.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio propostos

`possuiPapelHabitual` e `usaHabitualmenteEquipamento` são predicados candidatos sobre associações habituais, distintos dos vínculos efetivos em evento. Permanecem `proposto_incompleto`: identidade, semântica para associação ausente, duplicidade, erros e assinaturas executáveis não foram definidos. Nenhum deles indica papel ou equipamento atualmente escalado, titularidade, presença, conexão física ou autorização. Não há implementação ou exposição decorrente deste registro.
