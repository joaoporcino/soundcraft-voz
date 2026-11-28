---
nome: "Participante do evento"
resumo: "Contrato proposto para participante do evento."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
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
      "restricoes": "evento ao qual participa; identificacao e obrigatoriedade pendentes; Classificação: persistido (proposto), vínculo de escala ao evento; não implica propriedade do evento."
    },
    {
      "nome": "pessoa",
      "tipo": "referencia a modelo.pessoa",
      "restricoes": "pessoa associada; identificacao e obrigatoriedade pendentes; Classificação: persistido (proposto), associação à pessoa cadastrada; não autentica nem resolve identidade."
    },
    {
      "nome": "papeis",
      "tipo": "colecao de referencias a modelo.papel",
      "restricoes": "papeis escolhidos para a pessoa neste evento dentre suas opcoes; mais de um permitido; formato e obrigatoriedade pendentes; Classificação: persistido (proposto), vínculo na escala; ACL avalia as concessoes aplicaveis sem alterar cadastro da pessoa."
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

## Persistência e ciclo de vida dos campos

A persistência proposta cobre o vínculo de escala ao evento, a pessoa associada e os papéis efetivos dessa escala; referências não significam propriedade dos cadastros. Restaurar vínculos após reinício é requisito proposto, ainda sem política transacional ou reconciliação de referências ausentes. Mudanças na escala atualizam esses vínculos; não foi solicitado histórico de alterações aqui. A associação a pessoa não resolve identidade autenticada nem concede ACL. Nada disso está implementado.

## Campos e relações

| Campo | Tipo conceitual | Regra |
| --- | --- | --- |
| `evento` | referencia a modelo.evento | evento ao qual participa; identificacao e obrigatoriedade pendentes |
| `pessoa` | referencia a modelo.pessoa | pessoa associada; identificacao e obrigatoriedade pendentes |
| `papeis` | colecao de referencias a modelo.papel | papeis desempenhados no evento; quantidade, obrigatoriedade e formato pendentes |

## Regras e pendências

A escala pode substituir integrantes e ajustar papéis sem alterar a equipe cadastrada. Uma pessoa pode ter vários papéis e equipamentos escolhidos no mesmo evento e mudar de instrumento durante a programação; concessões dos papéis são combinadas. O uso atual de equipamentos está em [uso de equipamento](uso-equipamento-evento.md). Como registrar a troca de instrumento, tratar convidados e evitar duplicidade de participante continua pendente; não presumir alteração automática de vínculos por etapa.

Os tipos acima são conceituais; persistência, representação de nulidade, assinaturas de operações, autorização, confirmação e validação transacional permanecem pendentes. Ausência de informação não prova que uma relação inexiste.

## Métodos de domínio propostos

`possuiPapel` é um predicado candidato para verificar a associação de papel efetivo à escala individual; não cria vínculo nem autoriza ações. Permanece `proposto_incompleto`: identificação do papel, duplicidade, referência ausente, erros e assinatura executável pendem de definição. A composição de papéis para acesso cabe ao componente de acesso e não é resolvida por este predicado. Não há implementação ou exposição decorrente deste registro.
