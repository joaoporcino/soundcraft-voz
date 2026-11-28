---
nome: "Uso de equipamento no evento"
resumo: "Contrato proposto para uso de equipamento no evento."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["evento.md", "../../../sistema-atual/dominio/pessoas/pessoa.md", "../../../sistema-atual/dominio/pessoas/papel.md", "../equipamentos/equipamento.md"]
---
## Situação atual

- Estado: Modelo proposto; classe e persistência não implementadas.
- Integração: Relacionado ao [evento](evento.md) proposto e aos cadastros existentes; não comprova integração.
- Validação: Revisão contra decisões informadas pelo usuário; sem teste de implementação ou equipamento.

# Uso de equipamento no evento

Representa o uso atual de um equipamento em um evento, com participante individual quando atribuído. Pode representar equipamento de uso coletivo sem participante individual; isso não habilita comandos de voz.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.uso_equipamento_evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/uso-equipamento-evento.md",
  "campos": [
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "obrigatoria; exatamente um evento por registro de uso; identificacao pendente; Classificação: persistido (proposto), vínculo do uso ao evento."
    },
    {
      "nome": "participante",
      "tipo": "referencia a modelo.participante_evento",
      "restricoes": "opcional; quando presente pertence ao mesmo evento; exatamente um por registro; identificacao e representacao de ausencia pendentes; Classificação: persistido (proposto), associação opcional; ausência não identifica usuários coletivos."
    },
    {
      "nome": "equipamento",
      "tipo": "referencia a modelo.equipamento",
      "restricoes": "equipamento de entrada ou saida utilizado; identificacao e obrigatoriedade pendentes; Classificação: persistido (proposto), equipamento associado ao uso atual; não comprova conexão ou estado físico."
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.participante_evento",
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "equipamentoEstaAssociado",
      "estado": "proposto_incompleto",
      "entrada": "referência de equipamento",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado candidato para o equipamento deste uso do evento, com ou sem participante atribuido. Não altera a associação, não prova conexão física e não presume exclusividade, direção de sinal ou presença. Identidade e duplicidade ainda precisam ser definidas."
    }
  ],
  "limitacoes": "Proposta nao implementada; cardinalidade, compartilhamento, conflitos, historico de outros fluxos e persistencia pendentes. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Persistência e ciclo de vida dos campos

Este contrato representa somente o uso atual: persistir a associação configurada e substituir seus valores quando houver troca; não registrar histórico de trocas. A recuperação do vínculo após reinício é requisito proposto. Referências não implicam propriedade dos cadastros, conexão física, roteamento ou estado da mesa. Ao alterar/remover este uso, a visão derivada do evento deve ser recalculada; regras transacionais e tratamento de referências ausentes permanecem pendentes. Persistência e recuperação não estão implementadas.

## Campos e relações

| Campo | Tipo conceitual | Regra |
| --- | --- | --- |
| `evento` | Referência a `modelo.evento` | Obrigatória; evento ao qual o uso pertence. |
| `participante` | Referência a `modelo.participante_evento` | Opcional; quando presente, deve pertencer ao mesmo evento. |
| `equipamento` | referencia a modelo.equipamento | equipamento de entrada ou saida utilizado; identificacao e obrigatoriedade pendentes |

## Regras e pendências

Um participante pode ter mais de um equipamento de entrada e mais de um equipamento de saída. Um equipamento também pode ser usado no evento sem participante individual, como o microfone do coral; essa ausência não determina quais pessoas o utilizam. O usuário informou que basta registrar a configuração atual das trocas; isso não elimina históricos ou auditorias exigidos em outros fluxos. Uso simultâneo por pessoas diferentes e comandos por microfone compartilhado permanecem fora do escopo inicial, sem presumir proibição geral de outros usos coletivos. O uso não comprova conexão física, roteamento, identidade de quem fala ou estado da mesa. A relação com uma eventual etapa e o comportamento quando ela muda permanecem em discussão.

A habilitação de comandos é configurada separadamente na [origem de voz](../voz/origem-voz.md). Para microfone habilitado no recorte inicial, a origem deve resolver um único registro de uso com participante atribuído no mesmo evento e um caminho de captura verificável. A atribuição pode ser corrigida ou alterada; a execução deve revalidar o vínculo, sem inferir autenticação.

Em 25/11/2026 este contrato proposto passou a referenciar o evento diretamente e tornou `participante` opcional, permitindo uso coletivo. O identificador foi preservado; não há migração de dados ou implementação comprovada.

Os tipos acima são conceituais; persistência, representação de nulidade, assinaturas de operações, autorização, confirmação e validação transacional permanecem pendentes. Ausência de informação não prova que uma relação inexiste.


O usuário descreveu o uso simultâneo de violão, microfone e fone, seguido de troca para teclado, outro microfone e outro fone. Não presumir que instrumentos sejam mutuamente exclusivos nem bloquear associações sem regra definida. O vínculo descreve uso atual, não confirma presença física ou capacidade de tocar simultaneamente.

## Métodos de domínio

`equipamentoEstaAssociado` é um predicado candidato sobre o equipamento no registro de uso do evento, com ou sem participante, não uma operação de inclusão ou remoção. Permanece incompleto porque identidade, duplicidade e relação com etapas não foram definidos; não determina exclusividade, direção, presença ou conexão física. Não há implementação ou exposição decorrente deste registro.
