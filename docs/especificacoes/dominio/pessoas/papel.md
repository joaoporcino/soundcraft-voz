---
nome: "Papel"
resumo: "Contrato do modelo desejado para papel."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../../../sistema-atual/dominio/pessoas/papel.md", "../eventos/evento.md"]
---
## Situação atual

- Estado: Modelo desejado proposto; ainda não implementado como classe.
- Integração: Relacionado ao modelo futuro de evento; tabela existente está documentada separadamente como evidência histórica.
- Validação: Decisões da conversa; tipos concretos, operações e regras não validados em implementação.

# Papel

Papel configurável que uma pessoa pode assumir em equipe ou evento. Uma pessoa e seu participante no evento podem ter vários papéis; concessões aplicáveis se acumulam. A instalação futura oferece perfis iniciais e administradores autorizados podem criar perfis e alterar concessões durante o uso. Não há negações explícitas; identidade das demais interfaces e escopo permanecem pendentes.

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
      "restricoes": "codigo do papel; formato, unicidade e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: cadastro/configuração do papel."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome do papel; limites e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: cadastro/configuração do papel."
    },
    {
      "nome": "acessos",
      "tipo": "visao de referencias a modelo.regra_acesso",
      "restricoes": "regras de acesso associadas ao papel; contexto e escopo configuraveis; formato pendente; Classificação: desconhecido se associação configurada ou visão derivada; política ACL ainda pendente, não concede acesso por referência."
    }
  ],
  "referencias_entidades": [
    "modelo.regra_acesso"
  ],
  "operacoes": "nao definidas",
  "limitacoes": "Modelo desejado em construcao e nao implementado; identidade, obrigatoriedade, regras, metodos e persistencia permanecem pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Persistência e ciclo de vida dos campos

Código e nome são dados cadastrais com persistência proposta, ainda sem implementação. O campo `acessos` permanece desconhecido quanto à persistência ou derivação, pois a política ACL e sua relação com regras ainda não foram definidas. Alterações futuras de política exigirão reavaliação de autorizações; identidade, invalidação e recuperação ainda não têm contrato. Referenciar uma regra não concede acesso.


## Limites e regras

As referências não implicam tabelas ou classes já existentes. Formato de identidade, cardinalidades, obrigatoriedade, métodos e persistência serão definidos antes da implementação. O [cadastro atual](../../../sistema-atual/dominio/pessoas/papel.md) descreve o banco antigo, não é o contrato do modelo novo.

## Métodos de domínio

Nenhum método próprio foi definido. Consultar regras é leitura cadastral; compor concessões depende do ator, contexto e escopo e pertence ao componente de acesso, não ao cadastro do papel. O objeto não decide sozinho se uma regra aplica. Não há implementação ou exposição decorrente deste registro.
