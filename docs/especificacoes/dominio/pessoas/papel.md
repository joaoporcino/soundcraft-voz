---
nome: "Papel"
resumo: "Contrato do modelo desejado para papel."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["../../../sistema-atual/dominio/pessoas/papel.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado proposto; ainda não implementado como classe.
- Integração: Relacionado ao modelo futuro de evento; tabela existente está documentada separadamente como evidência histórica.
- Validação: Decisões da conversa; tipos concretos, operações e regras não validados em implementação.

# Papel

Papel que uma pessoa pode assumir em uma equipe ou evento. O papel efetivo é atribuído por evento e pode mudar sem alterar a equipe. Seus acessos são descritos por regras; múltiplos papéis acumulam concessões aplicáveis. Autenticação, negação e resolução de conflitos continuam em aberto.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.papel",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/pessoas/papel.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "codigo do papel; formato, unicidade e obrigatoriedade pendentes"
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome do papel; limites e obrigatoriedade pendentes"
    },
    {
      "nome": "acessos",
      "tipo": "visao de referencias a modelo.regra_acesso",
      "restricoes": "regras de acesso associadas ao papel; contexto e escopo configuraveis; formato pendente"
    }
  ],
  "referencias_entidades": [
    "modelo.regra_acesso"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo desejado em construcao e nao implementado; identidade, obrigatoriedade, regras, metodos e persistencia permanecem pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Limites e regras

As referências não implicam tabelas ou classes já existentes. Formato de identidade, cardinalidades, obrigatoriedade, métodos e persistência serão definidos antes da implementação. O [cadastro atual](../../../sistema-atual/dominio/pessoas/papel.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio

Nenhum método próprio foi definido. Consultar as regras associadas seria leitura cadastral (CRUD), sem comportamento próprio além dos campos; compor permissões depende da identidade, contexto, escopo, negações e conflitos ainda não decididos e pertence ao componente de acesso, não ao cadastro do papel. O objeto não decide sozinho se uma regra aplica. Não se deve inferir concessão de acesso da existência de uma referência. Não há implementação ou exposição decorrente deste registro.
