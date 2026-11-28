---
nome: "Participante do evento"
resumo: "Contrato proposto para participante do evento."
status: "em_construcao"
ultima_alteracao: "2026-11-28"
links_referencia: ["evento.md", "../pessoas/pessoa.md", "../pessoas/papel.md", "../equipamentos/equipamento.md"]
---
## Situação atual

- Estado: Modelo e persistência continuam propostos; funções locais implementam cadastro e papéis efetivos do participante em memória.
- Integração: IDs de evento, pessoa e papel são referências opacas; somente o vínculo local de uso individual confere que participante e uso informam o mesmo evento.
- Validação: Testes unitários cobrem papéis múltiplos, imutabilidade e validação do vínculo; persistência, resolução de referências, ACL e equipamentos físicos não foram validados.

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
      "nome": "id",
      "tipo": "texto",
      "restricoes": "neste recorte local é ID opaco não vazio, comparado exatamente; unicidade persistente/global não definida."
    },
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "neste recorte é ID opaco não vazio de evento; não se consulta existência do evento. Classificação: persistido (proposto), vínculo de escala; não implica propriedade do evento. Persistência pendente."
    },
    {
      "nome": "pessoa",
      "tipo": "referencia a modelo.pessoa",
      "restricoes": "neste recorte é ID opaco não vazio de pessoa; não se consulta existência da pessoa. Classificação: persistido (proposto), associação à pessoa cadastrada; não autentica nem resolve identidade. Persistência pendente."
    },
    {
      "nome": "papeis",
      "tipo": "colecao de IDs opacos de modelo.papel",
      "restricoes": "neste recorte é lista possivelmente vazia de strings não vazias e distintas por comparação exata; múltiplos papéis permitidos. Não exige que os IDs estejam nas opções da pessoa nem nos papéis habituais da equipe; não consulta existência, concede ACL ou altera cadastros. Classificação: vínculo de escala persistido proposto; persistência pendente."
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.pessoa",
    "modelo.papel"
  ],
  "operacoes": [
    {
      "nome": "criarParticipanteEvento",
      "estado": "implementado",
      "entrada": "id opaco, id de evento, id de pessoa e lista opcional de IDs de papel",
      "saida": "novo participante em memória",
      "regras": "Exige IDs não vazios; aceita papéis vazios ou múltiplos e rejeita repetição exata. Não resolve referências nem infere papéis da equipe ou opções da pessoa."
    },
    {
      "nome": "adicionarPapelParticipante",
      "estado": "implementado",
      "entrada": "participante e ID opaco de papel",
      "saida": "novo participante com papel acrescentado",
      "regras": "Preserva múltiplos papéis e demais campos; rejeita repetição exata; não altera a entrada nem concede acesso."
    },
    {
      "nome": "substituirPapeisParticipante",
      "estado": "implementado",
      "entrada": "participante e lista de IDs opacos de papéis",
      "saida": "novo participante com papéis substituídos",
      "regras": "Substitui integralmente a lista atual, inclusive permitindo lista vazia; rejeita repetição exata. Não altera equipe, concede ACL ou infere permissões."
    },
    {
      "nome": "temPapelNoEvento",
      "estado": "implementado",
      "entrada": "participante e ID opaco de papel",
      "saida": "booleano",
      "regras": "Consulta somente a lista papeis deste participante. Não representa autorização, papel habitual ou existência do papel referenciado."
    },
    {
      "nome": "possuiPapel",
      "estado": "proposto_incompleto",
      "entrada": "referência de papel",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado sobre os papéis efetivos registrados neste participante; não concede acesso nem presume papéis habituais da equipe. Identidade, duplicidade e resultado para referência ausente ainda precisam ser definidos."
    }
  ],
  "limitacoes": "Funções locais de participante estão implementadas; identidade persistente/global, resolução de referências, prevenção de duplicidade entre registros, escala/evento completo, ACL e persistência continuam pendentes. Não inferir autorização nem papéis atuais a partir da equipe."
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

Para as funções locais desta fatia, IDs são strings opacas não vazias, preservadas sem normalização e comparadas exatamente, sensíveis a maiúsculas/minúsculas. `papeis` é lista e pode estar vazia ou conter vários IDs distintos. A representação de memória não resolve identidade persistente, existência de pessoa/evento/papel, convidados, duplicidade entre participantes, autorização ou persistência. Ausência de uma referência ou de papel na lista não prova inexistência ou inelegibilidade.

## Métodos de domínio propostos

`temPapelNoEvento` consulta a associação efetiva armazenada no participante e não cria vínculo nem autoriza ações. As funções de cadastro e substituição operam sobre listas explícitas; não incorporam papéis da equipe ou opções cadastrais da pessoa. Uma ACL separada pode combinar concessões conforme seu contrato, mas não é executada aqui. Não há persistência nem exposição por interface.
