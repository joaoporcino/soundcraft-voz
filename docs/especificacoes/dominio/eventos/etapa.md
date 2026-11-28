---
nome: "Etapa do evento"
resumo: "Contrato proposto de etapa do evento."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["evento.md", "../mesa/configuracao-salva.md", "../acesso/gestao-acesso.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado aos contratos indicados; não comprova mudança no sistema existente.
- Validação: Conferência documental das decisões do usuário e fontes referenciadas; sem teste físico, driver ou verificação funcional.

# Etapa do evento

Etapa identificável de um evento, como passagem de som, coral ou banda convidada. O nome foi aprovado pelo usuário.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.etapa_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/etapa.md",
  "campos": [
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "evento ao qual pertence; formato e obrigatoriedade pendentes; Classificação: persistido (proposto), associação ao evento; o evento mantém seu próprio ciclo de vida."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome da etapa configuravel; limites e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: configuração da etapa."
    },
    {
      "nome": "participantes",
      "tipo": "colecao de referencias a modelo.participante_evento",
      "restricoes": "proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes; Classificação: persistido (proposto), associação configurada; não altera os participantes referenciados."
    },
    {
      "nome": "configuracoesMesa",
      "tipo": "colecao de referencias a modelo.configuracao_salva_mesa",
      "restricoes": "referencias configuradas para aplicacao ao ativar explicitamente a etapa; cue ou snapshot conforme suporte da mesa; colecao pode estar vazia; ordem, cardinalidade e falha parcial pendentes; Classificação: vínculo persistido proposto; nao inclui conteudo da configuracao."
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.participante_evento",
    "modelo.configuracao_salva_mesa"
  ],
  "operacoes": [
    {
      "nome": "participanteEstaAssociado",
      "estado": "proposto_incompleto",
      "entrada": "referência de participante",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado sobre a associação registrada na etapa; não adiciona participante, não infere presença, acesso ou aplicação de configuração da mesa. A identidade do participante e a relação de participantes por etapa ainda precisam ser definidas."
    }
  ],
  "limitacoes": "Modelo proposto; transicoes, autorizacao para troca, configuracao e persistencia nao definidas. A etapa nao altera acessos automaticamente. Metodos propostos incompletos; nao implementados."
}
```

## Persistência e ciclo de vida dos campos

A persistência proposta abrange os dados da etapa e suas associações, não os objetos referenciados nem efeitos sobre a mesa. A recuperação de vínculos após reinício é requisito proposto; transação, tratamento de referências ausentes e relação entre etapa ativa e “último evento” ainda precisam de decisão. Nenhuma associação implica ativação ou aplicação de configuração. Persistência e recuperação não estão implementadas.

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `evento` | referencia a modelo.evento | evento ao qual pertence; formato e obrigatoriedade pendentes |
| `nome` | texto | nome da etapa configuravel; limites e obrigatoriedade pendentes |
| `participantes` | colecao de referencias a modelo.participante_evento | proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes |
| `configuracoesMesa` | colecao de referencias a modelo.configuracao_salva_mesa | configurações vinculadas para aplicação na troca explícita; ordem e falhas pendentes |

## Regras e pendências

A troca de etapa é solicitada explicitamente por pessoa autorizada e aciona a aplicação das configurações vinculadas, como cue ou snapshot quando a mesa e o adapter oferecerem suporte. A etapa pode não ter configuração vinculada; não escolher configuração por suposição. Não há confirmação posterior. A troca não altera automaticamente acessos: eles permanecem até alteração explícita autorizada. Ordem de aplicação de múltiplas configurações, tratamento de falha parcial e quando considerar a etapa ativa permanecem pendentes; não afirmar sucesso sem evidência. Ordenação de etapas e equipamentos por etapa também seguem pendentes.

Tipos são conceituais: identidade, obrigatoriedade, nulidade, operações, persistência e transações não estão prontos para implementação. Ausência de informação não comprova estado, permissão ou ligação.

## Métodos de domínio propostos

`participanteEstaAssociado` é um predicado sobre a relação da etapa, não uma operação de inclusão. Permanece `proposto_incompleto`: identidade, representação da relação, semântica do resultado desconhecido, erros e assinatura executável não foram definidos. Não decide presença, autorização, transição de etapa ou aplicação de configuração da mesa. Não há implementação ou exposição decorrente deste registro.
