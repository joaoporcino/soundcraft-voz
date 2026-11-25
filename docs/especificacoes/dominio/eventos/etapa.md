---
nome: "Etapa do evento"
resumo: "Contrato proposto de etapa do evento."
status: "em_construcao"
ultima_alteracao: "2026-11-24"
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
      "restricoes": "evento ao qual pertence; formato e obrigatoriedade pendentes"
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome da etapa configuravel; limites e obrigatoriedade pendentes"
    },
    {
      "nome": "participantes",
      "tipo": "colecao de referencias a modelo.participante_evento",
      "restricoes": "proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes"
    },
    {
      "nome": "configuracoesMesa",
      "tipo": "colecao de referencias a modelo.configuracao_salva_mesa",
      "restricoes": "associacao opcional proposta; cardinalidade e efeito de ativacao pendentes"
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
  "limitacoes": "Modelo proposto; regras de transicao, acesso, configuracao por etapa e persistencia nao definidas. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Campos

| Campo | Tipo | Regra |
| --- | --- | --- |
| `evento` | referencia a modelo.evento | evento ao qual pertence; formato e obrigatoriedade pendentes |
| `nome` | texto | nome da etapa configuravel; limites e obrigatoriedade pendentes |
| `participantes` | colecao de referencias a modelo.participante_evento | proposta de participantes por etapa; cardinalidade, efeito e presenca pendentes |
| `configuracoesMesa` | colecao de referencias a modelo.configuracao_salva_mesa | associacao opcional proposta; cardinalidade e efeito de ativacao pendentes |

## Regras e pendências

A troca de etapa requer permissão configurável por papel ou perfil; dirigente e operador são exemplos possíveis, não autorização automática. Não foi decidido se a etapa é o contexto de acesso ou se há estado separado, se existe ordenação obrigatória, se há configuração de equipamentos por etapa, ou se a ativação aplica configuração salva automaticamente. O estado de participante e equipamento atual não é prova de conexão física.

Tipos são conceituais: identidade, obrigatoriedade, nulidade, operações, persistência e transações não estão prontos para implementação. Ausência de informação não comprova estado, permissão ou ligação.

## Métodos de domínio propostos

`participanteEstaAssociado` é um predicado sobre a relação da etapa, não uma operação de inclusão. Permanece `proposto_incompleto`: identidade, representação da relação, semântica do resultado desconhecido, erros e assinatura executável não foram definidos. Não decide presença, autorização, transição de etapa ou aplicação de configuração da mesa. Não há implementação ou exposição decorrente deste registro.
