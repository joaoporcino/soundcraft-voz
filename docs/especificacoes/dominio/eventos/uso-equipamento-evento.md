---
nome: "Uso de equipamento no evento"
resumo: "Contrato proposto para uso de equipamento no evento."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["evento.md", "../../../historico/sistema-anterior/dominio/pessoas/pessoa.md", "../../../historico/sistema-anterior/dominio/pessoas/papel.md", "../equipamentos/equipamento.md"]
---
## Situação atual

- Entregas: PERSIST-EVENTOS, DOMINIO-EVENTOS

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
      "nome": "id",
      "tipo": "texto",
      "restricoes": "neste recorte local é ID opaco não vazio, único na coleção atual de um evento e comparado exatamente; unicidade persistente/global não definida."
    },
    {
      "nome": "evento",
      "tipo": "referencia a modelo.evento",
      "restricoes": "neste recorte é ID opaco não vazio do evento; todos os usos da coleção atual pertencem ao evento indicado. Não consulta existência do evento; Classificação: persistido (proposto), vínculo do uso ao evento."
    },
    {
      "nome": "participante",
      "tipo": "ID opaco opcional de modelo.participante_evento",
      "restricoes": "neste recorte, quando presente é string não vazia referente a um participante do mesmo evento, validado localmente ao construir o uso individual. Uso coletivo omite a propriedade participante; null é rejeitado. Ausência não identifica usuários coletivos; Classificação: vínculo persistido proposto."
    },
    {
      "nome": "equipamento",
      "tipo": "referencia a modelo.equipamento",
      "restricoes": "neste recorte é ID opaco não vazio de equipamento; não consulta existência nem classifica entrada/saída. Classificação: persistido (proposto), equipamento associado ao uso atual; não comprova conexão ou estado físico."
    }
  ],
  "referencias_entidades": [
    "modelo.evento",
    "modelo.participante_evento",
    "modelo.equipamento"
  ],
  "operacoes": [
    {
      "nome": "criarUsoIndividualEquipamentoEvento",
      "estado": "implementado",
      "entrada": "id opaco de uso, id de evento, id de equipamento e participante do evento",
      "saida": "novo uso atual com participante",
      "regras": "Exige que o participante fornecido tenha o mesmo ID de evento; armazena somente seu ID. Não consulta existência de pessoa, equipamento, papel ou evento nem concede autorização."
    },
    {
      "nome": "criarUsoColetivoEquipamentoEvento",
      "estado": "implementado",
      "entrada": "id opaco de uso, id de evento e id de equipamento",
      "saida": "novo uso atual sem propriedade participante",
      "regras": "Representa uso coletivo omitindo participante; null não é aceito como alias. Não infere quais pessoas usam o equipamento, habilita voz ou concede autorização."
    },
    {
      "nome": "substituirUsosEquipamentoEvento",
      "estado": "implementado",
      "entrada": "id do evento e lista atual de usos",
      "saida": "nova lista de usos atuais",
      "regras": "Substitui a lista corrente sem histórico; IDs dos usos devem ser únicos e todos os usos pertencem ao evento indicado. Vários usos pelo mesmo participante e equipamento são preservados; não infere exclusividade ou simultaneidade física."
    },
    {
      "nome": "usosDoParticipante",
      "estado": "implementado",
      "entrada": "id do evento, lista de usos e id do participante",
      "saida": "lista dos usos individuais encontrados",
      "regras": "Retorna cópia de todos os usos com participante igual ao ID informado, excluindo os coletivos; lista vazia não comprova existência ou inexistência do participante."
    },
    {
      "nome": "equipamentoEstaAssociado",
      "estado": "proposto_incompleto",
      "entrada": "referência de equipamento",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado candidato para o equipamento deste uso do evento, com ou sem participante atribuido. Não altera a associação, não prova conexão física e não presume exclusividade, direção de sinal ou presença. Identidade e duplicidade ainda precisam ser definidas."
    }
  ],
  "limitacoes": "Funções locais para representar/substituir usos atuais estão implementadas; referências globais, persistência, integração com a entidade Evento, ACL, exclusividade e simultaneidade seguem pendentes. Não inferir presença, conexão, roteamento ou habilitação de voz."
}
```

## Remoção de um uso

O pedido aponta um uso gravado no evento, e nunca um identificador montado a partir do par. Com `uso` (o ID gravado; a TUI envia o da linha aberta), o equipamento e o canal informados têm de ser os dele. Sem `uso`, valem equipamento e canal, e canal omitido casa apenas com o uso sem canal. Nenhum uso é `uso_nao_encontrado`; mais de um, `uso_ambiguo`. A procura e a remoção ocorrem na mesma transação. Na voz, `uso` é parâmetro local e o provedor não o recebe.

## Persistência e ciclo de vida dos campos

Este contrato representa somente o uso atual: substituir a lista de associação ao mudar a configuração, sem registrar histórico de trocas nesta coleção. Para as funções locais, IDs são strings opacas não vazias, preservadas e comparadas exatamente; IDs de uso são únicos dentro da lista atual de um evento. O construtor de uso individual exige referência a participante cujo `evento` tenha ID igual; construtores não procuram pessoa, equipamento ou evento em repositório. A substituição da coleção valida a estrutura e o ID do evento, mas não resolve se cada ID de participante existe na escala do evento. Uso coletivo é criado por função própria e não contém `participante`; nunca é convertido em uso individual por inferência. As funções não verificam simultaneidade, exclusividade, conexão física, roteamento, estado da mesa ou autorização. Persistência, recuperação e recálculo da visão derivada do evento continuam pendentes.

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

`criarUsoIndividualEquipamentoEvento` e `criarUsoColetivoEquipamentoEvento` deixam explícita a presença ou ausência de participante. `substituirUsosEquipamentoEvento` representa apenas a coleção atual, enquanto `usosDoParticipante` deriva uma visão filtrada sem duplicar ou promover usos coletivos. Essas funções não atuam no equipamento e não fazem validação de autorização; não há persistência ou exposição por interface.
