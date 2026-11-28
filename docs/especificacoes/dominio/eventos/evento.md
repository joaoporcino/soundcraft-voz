---
nome: "Evento"
resumo: "Modelo proposto de evento, equipe escalada, estados configuráveis e uso atual de equipamentos."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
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
      "restricoes": "identificador apresentado para o evento; formato, unicidade e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: configuração do evento; atualizar com o cadastro."
    },
    {
      "nome": "nome",
      "tipo": "texto",
      "restricoes": "nome do evento; limites e obrigatoriedade pendentes; Classificação: persistido (proposto); origem: configuração do evento; atualizar com o cadastro."
    },
    {
      "nome": "equipe",
      "tipo": "referencia a modelo.equipe",
      "restricoes": "equipe cadastrada reutilizavel; quantidade de equipes e obrigatoriedade pendentes; Classificação: persistido (proposto), apenas a associação; a equipe referenciada mantém seu próprio ciclo de vida."
    },
    {
      "nome": "participantes",
      "tipo": "colecao de referencias a modelo.participante_evento",
      "restricoes": "pessoas e papeis ajustaveis para este evento sem alterar equipe cadastrada; quantidade pendente; Classificação: persistido (proposto), associações e papéis efetivos da escala; não persiste os cadastros referenciados."
    },
    {
      "nome": "status",
      "tipo": "referencia a estado configuravel",
      "restricoes": "estado atual; conjunto nao fixo e regras de transicao pendentes; Classificação: persistido (proposto) como estado configurado atual; transições pendentes, sem definir etapa ativa."
    },
    {
      "nome": "usosEquipamento",
      "tipo": "colecao de referencias a modelo.uso_equipamento_evento",
      "restricoes": "usos atuais do evento, inclusive equipamento coletivo sem participante individual; cardinalidade pendente; Classificação: persistido (proposto), referências aos usos atuais; substituir ao alterar atribuições, sem histórico de trocas."
    },
    {
      "nome": "equipamentosPorParticipante",
      "tipo": "visao de referencias a modelo.uso_equipamento_evento",
      "restricoes": "visao derivada de usosEquipamento com participante atribuido; nao inclui uso coletivo sem participante nem duplica o registro; Classificação: derivado de `usosEquipamento`; não persistir separadamente; recalcular quando a coleção mudar."
    },
    {
      "nome": "etapas",
      "tipo": "colecao de referencias a modelo.etapa_evento",
      "restricoes": "etapas propostas do evento; ordenacao, quantidade e etapa ativa pendentes; Classificação: persistido (proposto), associação às etapas; não persiste nem possui os objetos referenciados."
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

## Persistência e ciclo de vida dos campos

A persistência proposta cobre os valores próprios e associações deste contrato, não transfere propriedade dos objetos referenciados. A decisão do usuário exige recuperar o evento selecionado por último e seus vínculos após reinício; ainda faltam critério de seleção, transação/consistência da recuperação e comportamento para referências ausentes. O status aqui é estado configurado, mas não há decisão de que equivale ao status de operação ativa. `usosEquipamento` representa apenas atribuições atuais: alterações substituem o estado atual; não se cria histórico de trocas neste contrato. Persistência e recuperação não estão implementadas.

## Regras acordadas

- Equipes são cadastradas e reutilizadas em eventos, inclusive em rodízios de domingo.
- A escala de um evento pode substituir integrantes temporariamente e alterar os papéis desempenhados, sem mudar o cadastro original da equipe. Por exemplo, o dirigente pode ser uma pessoa em um evento e outra no seguinte.
- Uma pessoa pode usar vários equipamentos de entrada e de saída, e estes podem mudar durante o evento. Para essas mudanças, guardar a configuração atual é suficiente; não foi solicitado histórico das trocas. Isso não elimina históricos de auditoria já exigidos para outros fluxos existentes.
- Um equipamento pode ser usado no evento sem atribuição a pessoa específica, como microfone de coral. O uso fica em `usosEquipamento`; `equipamentosPorParticipante` é apenas uma visão dos usos com participante. Comandos de voz dependem de habilitação separada na origem e de atribuição individual verificável no escopo inicial.
- Os estados do evento são configuráveis: passagem e evento ao vivo são exemplos, não uma lista fechada. Eles não mudam automaticamente os acessos atribuídos; identificação, escopo e transições ainda precisam ser definidos.
- A troca de etapa será controlada por permissão atribuível a papéis/perfis; dirigente e operador da mesa são exemplos que o usuário deseja poder autorizar, não concessões universais automáticas.
- Quando uma pessoa acumula papéis, seus acessos permitidos são combinados; não há regras de negação explícita. Acessos permanecem até alteração explicitamente solicitada por perfil superior autorizado, sem troca automática por etapa. Hierarquia, escopo e reavaliação precisam de contrato; comandos não exigem confirmação adicional.

A proposta de [gestão de acesso](../acesso/gestao-acesso.md) detalha permissões por papel; a etapa não altera automaticamente os acessos.

## Etapas e configurações da mesa

Um evento pode ter [etapas](etapa.md) como passagem de som, coral ou banda convidada. A solicitação explícita de troca aciona as configurações da mesa vinculadas à etapa, como cue ou snapshot quando suportados; não altera automaticamente os acessos. Associação de participantes/equipamentos, armazenamento, transições e tratamento de falhas permanecem pendentes.

Na Ui24R, o [manual v1.0, seção 8](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve show como coleção de snapshots e informa que channel safes impedem alterações nos canais protegidos durante a chamada; configurações AFS2 são tratadas separadamente. Portanto, carregar um snapshot não prova que toda a configuração da mesa foi substituída. O manual v1.0 não descreve o recurso Cue Recall introduzido na versão 3.0. O [complemento oficial v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) descreve cue como um estado parcial de mixagem salvo e recuperável rapidamente, incluindo níveis, pan, mute e opções pré/pós de envios; sua recuperação não aplica mudanças de roteamento ou tipos de processamento DSP. Isso difere da acepção de cue como entrada de uma sequência na [Allen & Heath SQ](https://support.allen-heath.com/hc/en-gb/articles/45946971277201-SQ-Saving-and-Recalling-Shows-Scenes-Libraries). Não presumir semântica equivalente entre fabricantes ou versões. A versão efetiva do equipamento e o suporte do adapter não foram verificados.

Uma referência a um [recurso salvo da mesa](../mesa/configuracao-salva.md) não garante suporte no adapter. A mudança explícita por ator autorizado solicita a aplicação do recurso vinculado, sem confirmação adicional; ordem, estado da etapa e recuperação diante de falha parcial ainda não foram definidos. Verificar autorização, alvo e capacidade; distinguir envio de efeito observado e não presumir atomicidade entre sistema e mesa.

## Pendências

Detalhar os contratos de [participante do evento](participante-evento.md) e [uso de equipamento](uso-equipamento-evento.md), além de definir estado configurável, regras de acesso e configuração de etapa após decidir seus campos e relações. Definir se equipes são múltiplas por evento, regras para participantes convidados e o efeito de alterações posteriores no cadastro da equipe. Distinguir escolha de momento, atualização de uso atual de equipamentos e aplicação opcional de configuração da mesa. Nenhuma das regras propostas acima altera a implementação ou o SQLite atual.

## Métodos de domínio

`participanteEstaNaEscala` e `validarTransicaoDeEtapa` são candidatos incompletos: expressam verificação da associação de uma escala e validação de regras do evento sem criar/alterar cadastros, conceder acesso ou acionar equipamentos. Para o primeiro, faltam identidade da entrada, convidados e unicidade; para o segundo, faltam estado ativo, modelo de transições e resultados. Consultar equipamentos em uso ainda depende da relação com etapas e das regras de pertencimento e compartilhamento. Nenhum método está implementado ou liberado; autorização e aplicação de configuração da mesa ficam fora dessas propostas.
