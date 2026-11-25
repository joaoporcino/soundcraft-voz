---
nome: "Participante do evento"
resumo: "Contrato proposto para participante do evento."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
links_referencia: ["evento.md", "../pessoas/pessoa.md", "../pessoas/papel.md", "../equipamentos/equipamento.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado ao [evento](evento.md), pessoa e papel propostos; não comprova integração.
- Validação: Revisão contra decisões informadas pelo usuário; sem teste de implementação ou equipamento.

# Participante do evento

Representa uma pessoa e os papéis que ela desempenha em um evento específico, separadamente da composição permanente de uma equipe.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.participante_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/participante-evento.md",
  "campos": [
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "evento ao qual participa; identificacao e obrigatoriedade pendentes"
    },
    {
      "nome": "pessoa",
      "tipo": "referencia a modelo.pessoa",
      "restricoes": "pessoa associada; identificacao e obrigatoriedade pendentes"
    },
    {
      "nome": "papeis",
      "tipo": "colecao de referencias a modelo.papel",
      "restricoes": "papeis desempenhados no evento; quantidade, obrigatoriedade e formato pendentes"
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.pessoa",
    "modelo.papel"
  ],
  "operacoes": [
    {
      "nome": "possuiPapel",
      "estado": "proposto_incompleto",
      "entrada": "referência de papel",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado sobre os papéis efetivos registrados neste participante; não concede acesso nem presume papéis habituais da equipe. Identidade, duplicidade e resultado para referência ausente ainda precisam ser definidos."
    }
  ],
  "limitacoes": "Proposta nao implementada; identificacao, cardinalidades, regras de convidados, politica de acesso e persistencia pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos e relações

| Campo | Tipo conceitual | Regra |
| --- | --- | --- |
| `evento` | referencia a modelo.evento | evento ao qual participa; identificacao e obrigatoriedade pendentes |
| `pessoa` | referencia a modelo.pessoa | pessoa associada; identificacao e obrigatoriedade pendentes |
| `papeis` | colecao de referencias a modelo.papel | papeis desempenhados no evento; quantidade, obrigatoriedade e formato pendentes |

## Regras e pendências

A escala do evento pode substituir integrantes e ajustar papéis sem alterar a equipe cadastrada. Uma pessoa pode acumular papéis, cujos acessos permitidos serão combinados; regras de negação, conflitos e escopo permanecem em aberto. O uso atual de equipamentos está em [uso de equipamento](uso-equipamento-evento.md). Ainda não se decidiu como convidados são cadastrados, como tratar alteração posterior da equipe, nem se o mesmo participante pode ocorrer mais de uma vez no evento.

Os tipos acima são conceituais; persistência, representação de nulidade, assinaturas de operações, autorização, confirmação e validação transacional permanecem pendentes. Ausência de informação não prova que uma relação inexiste.

## Métodos de domínio propostos

`possuiPapel` é um predicado candidato para verificar a associação de papel efetivo à escala individual; não cria vínculo nem autoriza ações. Permanece `proposto_incompleto`: identificação do papel, duplicidade, referência ausente, erros e assinatura executável pendem de definição. A composição de papéis para acesso cabe ao componente de acesso e não é resolvida por este predicado. Não há implementação ou exposição decorrente deste registro.
