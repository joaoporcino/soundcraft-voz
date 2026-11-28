---
nome: "Pessoa"
resumo: "Contrato do modelo desejado para pessoa."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../../../sistema-atual/dominio/pessoas/pessoa.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado proposto; ainda não implementado como classe.
- Integração: Relacionado ao modelo futuro de evento; tabela existente está documentada separadamente como evidência histórica.
- Validação: Decisões da conversa; tipos concretos, operações e regras não validados em implementação.

# Pessoa

Representa uma pessoa e as opções de papéis e equipamentos que ela pode assumir ou usar. Há múltiplas opções de cada tipo: por exemplo, dirigente e integrante, ou piano e violão. Os papéis e equipamentos escolhidos para um evento são tratados por participante e uso no evento; o cadastro de opções não ativa todos automaticamente.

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
      "restricoes": "nome da pessoa; limites e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: cadastro da pessoa. Nome não comprova identidade autenticada."
    },
    {
      "nome": "papeis",
      "tipo": "colecao de referencias a modelo.papel",
      "restricoes": "colecao de papeis que a pessoa pode assumir; multiplos permitidos; opcoes para escolha no evento, sem ativacao automatica ou concessao de ACL; Classificação: vínculo cadastral persistido proposto; identificacao e mecanismo pendentes."
    },
    {
      "nome": "equipamentos",
      "tipo": "colecao de referencias a modelo.equipamento",
      "restricoes": "colecao de equipamentos que a pessoa pode usar; multiplos permitidos; opcoes para escolha no evento, sem provar posse, conexao fisica ou uso atual; Classificação: vínculo cadastral persistido proposto; identificacao e mecanismo pendentes."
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

## Persistência e ciclo de vida dos campos

O nome e as listas de opções de papéis e equipamentos têm persistência proposta, ainda sem implementação. As opções não substituem a escala e o uso atual do evento. Nenhum campo deste contrato concede ACL ou prova quem está falando. Ao excluir a pessoa, remover seus vínculos com outras entidades e deixar as referências afetadas vazias ou removidas conforme sua estrutura, sem excluir as entidades relacionadas; detalhes transacionais e campos obrigatórios afetados exigem contrato.


A associação de pessoas a presets é modelada separadamente em [vínculo de pessoa e preset](vinculo-pessoa-preset.md); a existência desse vínculo não altera a escala nem aplica configuração.

## Limites e regras

As referências não implicam tabelas ou classes já existentes. Formato de identidade, cardinalidades, obrigatoriedade, métodos e persistência serão definidos antes da implementação. O [cadastro atual](../../../sistema-atual/dominio/pessoas/pessoa.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio propostos

`possuiPapelHabitual` e `usaHabitualmenteEquipamento` são nomes anteriores de predicados candidatos: como a decisão atual trata de opções que a pessoa pode assumir ou usar, seus nomes e semântica precisam ser revistos antes da implementação; não presumir que hábito e elegibilidade sejam equivalentes. Nenhum deles indica papel ou equipamento atualmente escalado, titularidade, presença, conexão física ou autorização.
