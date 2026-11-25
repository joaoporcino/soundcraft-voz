---
nome: "Evento"
resumo: "Modelo proposto de evento, equipe escalada, estados configuráveis e uso atual de equipamentos."
status: "em_construcao"
ultima_alteracao: "2026-11-25"
links_referencia: ["../pessoas/equipe.md", "../pessoas/papel.md", "../mesa/equipamento-mesa.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf"]
---
## Situação atual

- Estado: Modelo de domínio proposto; não implementado como classe ou cadastro de evento.
- Integração: Relações propostas com equipes, pessoas, papéis, equipamentos e mesa; a sessão e tabelas existentes são modelo anterior, sem equivalência presumida.
- Validação: Decisões confirmadas pelo usuário em 2026-11-24 e consulta documental ao manual Ui24R; sem teste físico ou validação de implementação.

# Evento

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.evento",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/eventos/evento.md",
  "campos": [
    {
      "nome": "codigo",
      "tipo": "texto",
      "restricoes": "identificador apresentado para o evento; formato, unicidade e obrigatoriedade pendentes"
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome do evento; limites e obrigatoriedade pendentes"
    },
    {
      "nome": "equipe",
      "tipo": "referencia a modelo.equipe",
      "restricoes": "equipe cadastrada reutilizavel; quantidade de equipes e obrigatoriedade pendentes"
    },
    {
      "nome": "participantes",
      "tipo": "colecao de referencias a modelo.participante_evento",
      "restricoes": "pessoas e papeis ajustaveis para este evento sem alterar equipe cadastrada; quantidade e persistencia pendentes"
    },
    {
      "nome": "status",
      "tipo": "referencia a estado configuravel",
      "restricoes": "estado atual; conjunto nao fixo e regras de transicao pendentes"
    },
    {
      "nome": "usosEquipamento",
      "tipo": "colecao de referencias a modelo.uso_equipamento_evento",
      "restricoes": "usos atuais do evento, inclusive equipamento coletivo sem participante individual; persistencia e cardinalidade pendentes"
    },
    {
      "nome": "equipamentosPorParticipante",
      "tipo": "visao de referencias a modelo.uso_equipamento_evento",
      "restricoes": "visao derivada de usosEquipamento com participante atribuido; nao inclui uso coletivo sem participante nem duplica o registro"
    },
    {
      "nome": "etapas",
      "tipo": "colecao de referencias a modelo.etapa_evento",
      "restricoes": "etapas propostas do evento; ordenacao, quantidade e etapa ativa pendentes"
    }
  ],
  "referencias_entidades": [
    "modelo.equipe",
    "modelo.papel",
    "modelo.equipamento",
    "modelo.participante_evento",
    "modelo.uso_equipamento_evento",
    "modelo.etapa_evento"
  ],
  "operacoes": [
    {
      "nome": "participanteEstaNaEscala",
      "estado": "proposto_incompleto",
      "entrada": "referência de pessoa ou participante do evento",
      "saida": "verdadeiro, falso ou desconhecido",
      "regras": "Predicado candidato para verificar a escala deste evento. A entrada ainda não escolhe entre pessoa e participante; regras de convidados, unicidade e identidade precisam ser definidas. Não equivale a autorização nem à verificação de presença."
    },
    {
      "nome": "validarTransicaoDeEtapa",
      "estado": "proposto_incompleto",
      "entrada": "etapa de origem e etapa de destino",
      "saida": "resultado de validação ou desconhecido, com razões pendentes de formato",
      "regras": "Candidato para validar somente as regras de transição que venham a ser configuradas para o evento. Modelo de etapa ativa, ordenação, transições permitidas e resultados ainda não foram definidos. Não autoriza quem solicita nem aplica configuração na mesa."
    }
  ],
  "limitacoes": "Modelo proposto; nao implementado. Estados, acessos e etapas ainda precisam de definicao; relacoes com cadastros existentes nao comprovam integracao. Metodos propostos incompletos: tipos executaveis, erros e exposicao pendentes; nao implementados."
}
```

## Regras acordadas

- Equipes são cadastradas e reutilizadas em eventos, inclusive em rodízios de domingo.
- A escala de um evento pode substituir integrantes temporariamente e alterar os papéis desempenhados, sem mudar o cadastro original da equipe. Por exemplo, o dirigente pode ser uma pessoa em um evento e outra no seguinte.
- Uma pessoa pode usar vários equipamentos de entrada e de saída, e estes podem mudar durante o evento. Para essas mudanças, guardar a configuração atual é suficiente; não foi solicitado histórico das trocas. Isso não elimina históricos de auditoria já exigidos para outros fluxos existentes.
- Um equipamento pode ser usado no evento sem atribuição a pessoa específica, como microfone de coral. O uso fica em `usosEquipamento`; `equipamentosPorParticipante` é apenas uma visão dos usos com participante. Comandos de voz dependem de habilitação separada na origem e de atribuição individual verificável no escopo inicial.
- Os estados do evento são configuráveis: passagem e evento ao vivo são exemplos, não uma lista fechada. Cada estado pode ter configurações próprias de acesso. Identificação de estado, escopo, transições e formato das políticas ainda precisam ser definidos.
- A troca de etapa será controlada por permissão atribuível a papéis/perfis; dirigente e operador da mesa são exemplos que o usuário deseja poder autorizar, não concessões universais automáticas.
- Quando uma pessoa acumula papéis, seus acessos permitidos são combinados. Regras de negação explícita, conflitos, autenticação, escopo, confirmação e reavaliação em mudanças de estado ainda precisam ser definidas; a soma dos acessos não autoriza ignorar proteções de operações.

A proposta de [gestão de acesso](../acesso/gestao-acesso.md) detalha permissões e regras por papel e contexto; ainda não define se esse contexto é a própria etapa.

## Etapas e configurações da mesa — proposta em discussão

Um evento pode ter [etapas](etapa.md) operacionais como passagem de som, coral ou banda convidada. O nome **etapa** foi acordado pelo usuário. Uma possibilidade é associar à etapa uma configuração de participantes e equipamentos e, quando disponível, uma referência a uma configuração salva na mesa. Também está em discussão usar a própria etapa para definir acessos, incluindo a passagem de som; ainda não foi decidido se haverá um estado separado. A estrutura, armazenamento, transições, permissões e efeito de ativação ainda não foram decididos.

Na Ui24R, o [manual v1.0, seção 8](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve show como coleção de snapshots e informa que channel safes impedem alterações nos canais protegidos durante a chamada; configurações AFS2 são tratadas separadamente. Portanto, carregar um snapshot não prova que toda a configuração da mesa foi substituída. O manual v1.0 não descreve o recurso Cue Recall introduzido na versão 3.0. O [complemento oficial v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) descreve cue como um estado parcial de mixagem salvo e recuperável rapidamente, incluindo níveis, pan, mute e opções pré/pós de envios; sua recuperação não aplica mudanças de roteamento ou tipos de processamento DSP. Isso difere da acepção de cue como entrada de uma sequência na [Allen & Heath SQ](https://support.allen-heath.com/hc/en-gb/articles/45946971277201-SQ-Saving-and-Recalling-Shows-Scenes-Libraries). Não presumir semântica equivalente entre fabricantes ou versões. A versão efetiva do equipamento e o suporte do adapter não foram verificados.

Uma referência a um [recurso salvo da mesa](../mesa/configuracao-salva.md) é uma possibilidade, não garantia de suporte no adapter. Ainda não foi decidido se ativar um momento também aplicará snapshot, quem pode fazê-lo, quais confirmações serão exigidas ou como lidar com falha e aplicação parcial. Uma eventual operação deve verificar autorização, alvo e estado no momento da execução, distinguir envio de confirmação observada e não presumir atomicidade entre sistema e mesa.

## Pendências

Detalhar os contratos de [participante do evento](participante-evento.md) e [uso de equipamento](uso-equipamento-evento.md), além de definir estado configurável, regras de acesso e configuração de etapa após decidir seus campos e relações. Definir se equipes são múltiplas por evento, regras para participantes convidados e o efeito de alterações posteriores no cadastro da equipe. Distinguir escolha de momento, atualização de uso atual de equipamentos e aplicação opcional de configuração da mesa. Nenhuma das regras propostas acima altera a implementação ou o SQLite atual.

## Métodos de domínio

`participanteEstaNaEscala` e `validarTransicaoDeEtapa` são candidatos incompletos: expressam verificação da associação de uma escala e validação de regras do evento sem criar/alterar cadastros, conceder acesso ou acionar equipamentos. Para o primeiro, faltam identidade da entrada, convidados e unicidade; para o segundo, faltam estado ativo, modelo de transições e resultados. Consultar equipamentos em uso ainda depende da relação com etapas e das regras de pertencimento e compartilhamento. Nenhum método está implementado ou liberado; autorização e aplicação de configuração da mesa ficam fora dessas propostas.
