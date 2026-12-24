---
nome: "Evento"
resumo: "Modelo proposto de evento, equipe escalada, estados configuráveis e uso atual de equipamentos."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../pessoas/equipe.md", "../pessoas/papel.md", "../mesa/equipamento-mesa.md", "calendario.md", "https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf"]
---
## Situação atual

- Entregas: DOMINIO-EVENTOS, DOMINIO-CALENDARIO, PERSIST-EVENTOS, EVENTO-REVISAO-DURAVEL, CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, INTERFACE-TUI

# Evento

## Nome do evento

O nome é o que uma pessoa usa para citar o evento, na tela ou numa frase, como em "cantata de natal". Ele não substitui o `id`, que continua sendo a referência gravada em participantes, usos, etapas, ACL e seleção.

- **Obrigatoriedade:** obrigatório em todo evento criado pelo catálogo comum (`evento_criar`, parâmetro `nome`) e no banco JSON da instalação.
- **Formato:** texto de 1 a 80 caracteres, sem espaço nas bordas e sem caracteres de controle. É gravado e exibido como informado. Outro valor é recusado com `nome_invalido`.
- **Unicidade:** não há dois eventos com o mesmo nome normalizado. A comparação remove acentos (decomposição NFD sem marcas), ignora maiúsculas e minúsculas e trata qualquer sequência de espaços como um só: "Cantata de Natal", "cantata  de natal" e "CANTATA DE NATAL" são o mesmo nome. A repetição é recusada com `nome_duplicado`, sem gravar.
- **Alteração:** `evento_atualizar` (`id`, `nome`) define ou troca o nome, com as mesmas regras; o próprio evento não conta como duplicata. A alteração incrementa o contador da [revisão](#revisão-local-do-agregado-experimental--contrato-em-construção), como as demais edições do agregado. A operação não tem revisão esperada: a última alteração prevalece.
- **Dados anteriores:** um evento já gravado sem `nome` continua válido e legível, sem nome derivado do `id`. A consulta e a lista omitem o campo, a tela mostra o `id`, e `evento_atualizar` atribui o nome. Não há migração automática.
- **Lista:** `evento_listar` devolve `[{ id, nome }]`, ordenada por `id`, sem `nome` nos eventos anteriores. Antes devolvia só os IDs.
- **Limite:** o adapter SQLite, que a aplicação não compõe, não grava o nome. Entra na migração para SQLite.

A associação entre evento e equipe segue indefinida (PU-42): o campo `equipe` do contrato não é implementado.

## Calendário e evento atual

O evento é o modelo reutilizável. As datas em que ele vale, a origem do evento atual e as transições ficam no [calendário](calendario.md). Criar um evento não o torna atual.

## Revisão local do agregado experimental — contrato em construção

O retrato de evento precisa de uma revisão durável que cubra a existência do evento e seus participantes, papéis efetivos e usos de equipamento. O token deve distinguir instâncias distintas mesmo se um ID excluído for reutilizado, e mudar na mesma transação de qualquer alteração desses vínculos, inclusive exclusão indireta de uso. Uma leitura do agregado e do token deve ocorrer no mesmo snapshot SQLite; falha, corrupção, ausência ou token anterior não demonstram atualidade. A seleção do último evento é estado separado e não altera a revisão de conteúdo do evento. A revisão não autentica o ator, não cobre alterações da ACL nem torna o efeito numa mesa externa atômico.

Para esta fatia experimental, o schema v2 define uma tabela de revisão com encarnação inteira monotônica `AUTOINCREMENT`, evento único e contador inteiro não negativo; apagar e recriar o mesmo ID gera outra encarnação na mesma base. Triggers no SQLite atualizam o contador quando participantes, papéis ou usos mudam, inclusive por outra operação local; cada mutação de linha pode incrementá-lo, sem prometer um incremento por transação. A criação e exclusão do evento criam e removem sua revisão na mesma transação. O último evento selecionado não altera esse contador. O consumidor recebe o agregado e o par de revisão na mesma transação de leitura. Tokens obtidos antes de restaurar ou substituir a base não devem ser reutilizados; restauração e identidade global da base seguem pendentes. Não se presume proteção contra alteração deliberada do schema, SQL externo não controlado ou substituição concorrente do arquivo.

A criação usa o schema v2. Recusar a reabertura em v1 sem modificar o arquivo até existir migração explícita validada. Não abrir ou migrar automaticamente banco anterior ou real. Verificar a presença e definição dos triggers e tratar revisão ausente, overflow ou corrupção como erro sem efeito. A revisão local não é autorização e não substitui a verificação da ACL.

Contadores e encarnações expostos a JavaScript devem ser inteiros seguros; exceder o limite deve falhar sem alteração parcial. Uma atualização que mova vínculo entre eventos invalida ambos os eventos, uma única vez por evento para a linha. Escritas SQL arbitrárias, incluindo `REPLACE`, não fazem parte do contrato de aplicação: caso sejam admitidas futuramente, seu comportamento e `recursive_triggers` devem ser especificados e testados; a revisão não deve ser divulgada como proteção contra SQL não controlado.

### Token de revisão durável

`tokenRevisaoEvento({ encarnacao, contador })` produz o texto `evento:<encarnacao>.<contador>`, com encarnação inteira segura a partir de 1 e contador inteiro seguro a partir de 0; outro valor é erro. O par vem de `consultarEventoComRevisao`, no mesmo snapshot do agregado. O token muda quando o contador muda (participantes, papéis efetivos ou usos) ou quando o evento é excluído e recriado (nova encarnação); selecionar o último evento não o altera. Consumidores tratam o texto como opaco e só comparam igualdade exata, sem ordenar nem interpretar. Evento ausente não tem token. O [retrato](../../harness-interpretacao.md#revalidação-do-retrato-de-evento) é o primeiro consumidor.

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
      "restricoes": "obrigatorio na criacao; texto de 1 a 80 caracteres sem espaco nas bordas; unico sem distinguir acentos, caixa e espacos repetidos; eventos gravados sem nome continuam validos; Classificação: persistido; origem: configuração do evento; atualizar com o cadastro."
    },
    {
      "nome": "equipe",
      "tipo": "referencia a modelo.equipe",
      "restricoes": "equipe cadastrada reutilizavel; quantidade de equipes e obrigatoriedade pendentes (PU-42), nao implementado; Classificação: persistido (proposto), apenas a associação; a equipe referenciada mantém seu próprio ciclo de vida."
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

A persistência proposta cobre os valores próprios e associações deste contrato, não transfere propriedade dos objetos referenciados. A decisão do usuário exige recuperar o evento selecionado por último e seus vínculos após reinício; a [recuperação do último evento](#recuperação-do-último-evento-selecionado) define a seleção explícita e o comportamento para referências ausentes; a consistência entre leituras concorrentes continua pendente. O status aqui é estado configurado, mas não há decisão de que equivale ao status de operação ativa. `usosEquipamento` representa apenas atribuições atuais: alterações substituem o estado atual; não se cria histórico de trocas neste contrato. A persistência completa dos campos propostos e a recuperação de etapa ativa e configurações vinculadas não estão implementadas.

## Recuperação do último evento selecionado

O [calendário](calendario.md#resolução-do-evento-atual) substituiu o último evento gravado como fonte do evento atual: a seleção manual, as ocorrências e o relógio definem o evento em cada uso. Esta seção registra o que continua valendo para a recuperação dos vínculos.

Após reinício, a aplicação recupera o último evento selecionado e os vínculos persistidos dele, sem reaplicar controles da mesa (PU-13). A seleção é o registro explícito feito por `evento selecionar`. A recuperação usa a porta de eventos do banco em arquivo composto pela aplicação e não depende do adapter escolhido. O arranque não lê o banco por si e não guarda cópia do evento: cada uso do contexto lê o estado persistido naquele momento.

| Situação no banco | Resultado |
| --- | --- |
| Há evento atual, por seleção ou ocorrência | `recuperado`, com `origem` e `evento` (`id`, `nome`, `participantes`, `usosEquipamento`) |
| Sem evento definido, inclusive banco vazio ou após excluir o evento selecionado | `recuperado`, `origem: padrao` |
| A porta devolve uma seleção e não encontra o evento | `selecao_necessaria`, motivo `referencia_invalida` |
| Banco ausente, ilegível, incompatível ou recusado pelo adapter como inconsistente | `falha_leitura`, sem detalhes do erro |

A recuperação é somente leitura (a marca do pedido é do despacho): não escolhe outro evento, não altera nem limpa a seleção, não cria ou repara o banco e não recebe a porta da mesa. Excluir o evento selecionado remove a seleção na mesma escrita. Os adapters atuais recusam o banco inteiro quando a seleção gravada aponta para evento inexistente, o que resulta em `falha_leitura`. Evento não tem estado de inativação. Pessoa ou equipamento inativo continua nos vínculos do evento (PU-22). A seleção e o evento são lidos em sequência, sem um snapshot comum. O resultado não autoriza efeitos, não comprova presença nem o estado da mesa e não inclui etapas, que são consultadas pelo [cadastro de etapas](etapa.md#cadastro-local-da-etapa).

## Regras acordadas

- Equipes são cadastradas e reutilizadas em eventos, inclusive em rodízios de domingo.
- A escala de um evento pode substituir integrantes temporariamente e alterar os papéis desempenhados, sem mudar o cadastro original da equipe. Por exemplo, o dirigente pode ser uma pessoa em um evento e outra no seguinte.
- Uma pessoa pode usar vários equipamentos de entrada e de saída, e estes podem mudar durante o evento. Para essas mudanças, guardar a configuração atual é suficiente; não foi solicitado histórico das trocas. Isso não elimina históricos de auditoria já exigidos para outros fluxos existentes.
- Um equipamento pode ser usado no evento sem atribuição a pessoa específica, como microfone de coral. O uso fica em `usosEquipamento`; `equipamentosPorParticipante` é apenas uma visão dos usos com participante. Comandos de voz dependem de habilitação separada na origem e de atribuição individual verificável no escopo inicial.
- Os estados do evento são configuráveis: passagem e evento ao vivo são exemplos, não uma lista fechada. Eles não mudam automaticamente os acessos atribuídos; identificação, escopo e transições ainda precisam ser definidos.
- A troca de etapa será controlada por permissão atribuível a papéis/perfis; dirigente e operador da mesa são exemplos que o usuário deseja poder autorizar, não concessões universais automáticas.
- Quando uma pessoa acumula papéis, seus acessos permitidos são combinados; não há regras de negação explícita. Acessos permanecem até alteração explicitamente solicitada por perfil superior autorizado, sem que a etapa os reescreva; a etapa atual pode [limitar o que eles alcançam](etapa.md#etapa-inicial-e-acesso). Hierarquia, escopo e reavaliação precisam de contrato; comandos não exigem confirmação adicional.

A proposta de [gestão de acesso](../acesso/gestao-acesso.md) detalha permissões por papel. Todo evento começa na passagem de som, e as outras etapas [podem restringir o acesso](etapa.md#etapa-inicial-e-acesso).

## Etapas e configurações da mesa

Um evento pode ter [etapas](etapa.md) como passagem de som, coral ou banda convidada. A solicitação explícita de troca aciona as configurações da mesa vinculadas à etapa, como cue ou snapshot quando suportados, e passa a valer o [acesso da nova etapa](etapa.md#etapa-inicial-e-acesso). Associação de participantes/equipamentos, armazenamento, transições e tratamento de falhas permanecem pendentes.

Na Ui24R, o [manual v1.0, seção 8](https://www.harmanaudio.in/on/demandware.static/-/Sites-masterCatalog_Harman/default/dwce13b735/pdfs/Soundcraft_ui24r_Manual_V1.0_Web.pdf) descreve show como coleção de snapshots e informa que channel safes impedem alterações nos canais protegidos durante a chamada; configurações AFS2 são tratadas separadamente. Portanto, carregar um snapshot não prova que toda a configuração da mesa foi substituída. O manual v1.0 não descreve o recurso Cue Recall introduzido na versão 3.0. O [complemento oficial v3](https://adn.harmanpro.com/product_documents/documents/7495_1548346954/Ui24R_addendum_V3_original.pdf) descreve cue como um estado parcial de mixagem salvo e recuperável rapidamente, incluindo níveis, pan, mute e opções pré/pós de envios; sua recuperação não aplica mudanças de roteamento ou tipos de processamento DSP. Isso difere da acepção de cue como entrada de uma sequência na [Allen & Heath SQ](https://support.allen-heath.com/hc/en-gb/articles/45946971277201-SQ-Saving-and-Recalling-Shows-Scenes-Libraries). Não presumir semântica equivalente entre fabricantes ou versões. A versão efetiva do equipamento e o suporte do adapter não foram verificados.

Uma referência a um [recurso salvo da mesa](../mesa/configuracao-salva.md) não garante suporte no adapter. A mudança explícita por ator autorizado solicita a aplicação do recurso vinculado, sem confirmação adicional; ordem, estado da etapa e recuperação diante de falha parcial ainda não foram definidos. Verificar autorização, alvo e capacidade; distinguir envio de efeito observado e não presumir atomicidade entre sistema e mesa.

## Pendências

Persistem pendentes o agregado completo e a persistência de Evento, estado configurável, ACL e etapa, número de equipes por evento, convidados e efeitos de alterações posteriores na equipe. Os contratos de [participante](participante-evento.md) e [uso de equipamento](uso-equipamento-evento.md) têm funções locais em memória, sem resolver referências globais ou alterar o SQLite atual. Distinguir escolha de momento, atualização de uso atual e aplicação opcional de configuração da mesa.

## Métodos de domínio

`participanteEstaNaEscala` e `validarTransicaoDeEtapa` permanecem candidatos incompletos. Para o primeiro, faltam identidade da entrada, convidados e unicidade; para o segundo, faltam estado ativo, modelo de transições e resultados. Funções locais de criação/consulta de participante e usos de equipamento constam nos contratos próprios; não são métodos deste agregado e não validam autorização ou atribuição de papéis da equipe. A consulta de equipamentos em uso não valida simultaneidade ou compartilhamento. Aplicação de configuração da mesa permanece fora dessas propostas.
