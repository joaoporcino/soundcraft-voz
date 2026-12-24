---
nome: "Gestão de acesso"
resumo: "Decisões e limites do modelo proposto de permissões por papéis e contexto de evento."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["permissao.md", "regra-acesso.md", "../eventos/evento.md", "../eventos/participante-evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Entregas: VOZ-EVENTO-PADRAO, VOZ-CADASTROS, VOZ-LOOP-HARNESS, ACL-CONCESSOES, PERSIST-ACESSO, ACL-CAMPOS, EVENTO-ETAPA-ATUAL

Uma integração experimental de teste poderá compor um vínculo explícito de principal a pessoa, papéis efetivos persistidos de um participante único no evento, concessões ACL SQLite e mesa simulada. O vínculo de identidade é fixture, não autenticação ou vínculo real de microfone; ausência, ambiguidade ou falha de resolução devem negar. Papéis habituais da equipe não são papéis ativos por inferência. Esta composição não comprova transação comum entre evento, ACL e mesa, nem autoriza operação real.

# Gestão de acesso

## Decisões acordadas

- Os acessos atribuídos permanecem até alteração explicitamente solicitada por alguém com perfil superior autorizado; a etapa não os reescreve. A etapa atual diz qual [perfil vale para cada papel](../eventos/etapa.md#perfil-por-etapa) e, se restrita, deixa sem efeito o papel sem perfil indicado (pedidos do usuário de 23 e 24/12/2026). Por isso uma etapa pode indicar um perfil mais amplo que o papel de base; o que o perfil pode continua só na ACL do evento. A proteção do perfil Administrador vale também aqui: ele não é indicado nem trocado por etapa. A relação de superioridade, quem pode alterá-la e a forma de solicitar e aplicar alterações ainda precisam ser definidos.
- Uma pessoa pode exercer mais de um papel no evento. Ela reúne os acessos permitidos pelos papéis aplicáveis. Esse acúmulo não remove limites ou validações da operação; não se solicita confirmação adicional.
- O papel efetivo no evento pode ser diferente do papel habitual na equipe, sem alterar o cadastro da equipe.
- O mesmo modelo de gestão deve controlar acesso a campos e execução de comandos. Leitura e alteração de campo são ações distintas; executar comando é uma terceira ação sobre um comando tipado.
- A ACL terá somente regras de concessão: permissões aplicáveis dos papéis acumulam; ausência de concessão não autoriza. Não há regras de negação explícita nesta versão.
- Perfis e permissões são configuráveis: o instalador futuro oferecerá perfis iniciais, e administradores autorizados poderão cadastrar perfis e conceder ou retirar acessos durante o uso. Ajustar o próprio retorno e permitir que o dirigente ajuste retornos individuais são exemplos de concessões configuráveis, não permissões rígidas.
- Não se solicita confirmação adicional para executar comando compreendido e completo; aplicar ACL e demais validações. Pedido ambíguo ou incompleto não executa; mensagens interativas de esclarecimento ficam para evolução futura.
- Consultas retornam apenas os campos cuja leitura é permitida. Campos não autorizados são omitidos, inclusive quando a consulta solicita um cadastro completo; política para indicação de omissões, filtros e ordenação ainda precisa de contrato.
- O instalador futuro oferecerá a escolha de um canal administrador para o operador da mesa. Não há autenticação de quem fala no microfone; o sistema usa a última atribuição persistida, até alteração explícita autorizada. O canal administrador e seu vínculo de captura exigem definição e verificação; não são automaticamente configurados por este documento.

## Identidade na voz

**Decisão do usuário (23/12/2026):** a aplicação identifica quem fala pelo vínculo da entrada de áudio com a pessoa. A pessoa vinculada é o ator do pedido e a ACL aplica os papéis dela no evento.

- O vínculo liga a entrada da mesa e a via capturada a uma única pessoa. A transcrição, o texto do pedido e a resposta da LLM não informam nem trocam o ator.
- Vínculo ausente, ambíguo, de geração anterior ou de pessoa fora do evento impede o pedido antes do envio ao provedor. Isso vale com um evento definido. Sem evento, vale o [evento padrão](#evento-padrão-sem-evento-definido).
- Não há autenticação biométrica. Quem falar na entrada recebe os acessos da pessoa vinculada. A conferência do vínculo físico continua necessária após troca de patch, driver ou microfone.

## Evento padrão sem evento definido

**Decisão do usuário (23/12/2026):** "Todos os canais". Enquanto nenhum evento estiver definido, vale um evento padrão em que todos os canais têm o perfil de operador de mesa. A regra deixa de valer quando um evento é selecionado, e a partir daí vale a ACL desse evento. Tem código somente no [pedido de voz pelo laço](../../aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md), em simulação; nas demais interfaces, o contrato segue proposto.

**Risco apresentado e aceito:** enquanto não houver evento, qualquer microfone pode mexer na master, nos cadastros e na ACL. Isso inclui microfone de pregador, de público ou aberto perto de uma caixa de som, e uma frase dita sem intenção de comando. Foram apresentadas como alternativas o operador só no canal administrador, sem acesso nos demais, e essa mesma regra com os músicos no próprio AUX.

- O perfil de operador de mesa é o [administrador dos perfis iniciais](#perfis-iniciais-pu-05): as concessões de envio, canal e master e as de gestão, materializadas em memória para o contexto reservado do evento padrão. Elas não são gravadas na ACL persistida nem herdadas por um evento criado depois.
- Por voz, as [operações que exigem evento definido](../../harness-interpretacao.md#operações-que-exigem-evento-definido), entre elas ganho de entrada, filtros e grupos de mute, não valem no evento padrão (PU-52 e PU-62, 24/12/2026). O risco aceito acima não as alcança.
- Vale para todo canal capturado, com ou sem pessoa vinculada. A origem do pedido é o canal, e a pessoa vinculada, quando houver, só é registrada no histórico. Falha técnica do mapeamento da via (ambígua ou de geração anterior) continua impedindo o pedido.
- O gatilho é a ausência de seleção, lida com sucesso. Falha de leitura, documento ausente ou inválido e evento selecionado que não é encontrado negam o pedido.
- Selecionar um evento encerra a regra na avaliação seguinte. Um pedido em andamento é reavaliado antes de cada efeito e pode passar a ser negado.
- Continuam valendo as travas do operador, a capacidade da mesa, as revisões, a proteção do papel administrador nas concessões e a ausência de confirmação adicional.

**Do geral para o restrito (decisão do usuário, 23/12/2026, PU-34):** no evento padrão, qualquer microfone pode selecionar um evento cadastrado, e a seleção aplica os perfis e as concessões dele. Um evento novo é pedido numa única frase, com participantes, papéis, equipamentos, vínculos e canais. Criar o evento não o torna ativo: a ativação exige um pedido explícito de seleção por voz, CLI ou TUI (PU-38, resolvida em 23/12/2026). O plano esperado está no [cenário de referência](../../harness-interpretacao.md#cenário-de-referência-evento-novo-por-voz).

Evento definido é o que o [calendário](../eventos/calendario.md#resolução-do-evento-atual) resolve como atual, por ocorrência ou por pedido explícito (PU-32, resolvida). O cadastro por voz sem evento é [registrado no contexto do evento padrão](../analise/registro-operacional.md#cadastro-sem-evento-atual) (PU-33, resolvida). Os pontos ainda abertos são o operador de mesa do evento novo e a ativação sem operador (PU-37) e a falha no meio do plano (PU-39). A resolução já define o contexto da ACL. O evento padrão está implementado somente no pedido de voz pelo laço, em simulação; nos demais caminhos, os pedidos sem evento definido são negados.

Proposta em aberto, sem decisão do usuário (PU-37): sempre haver uma operação para encerrar o evento atual e voltar ao evento padrão. Ver [PU-37](../../../estado/estado.json).

## Master

**Decisão do usuário (23/12/2026):** só o perfil de operador de mesa mexe na master. O operador de mesa é o administrador dos perfis iniciais.

A regra é configuração da ACL, e no [evento padrão](#evento-padrão-sem-evento-definido) todos os canais têm esse perfil. Somente ele recebe concessões sobre a master (`nivel_canal_mesa` e `mute_canal_mesa`, e as que vierem para o fader geral e o processamento da principal). A aplicação não testa o nome do perfil no código. Sem concessão, a master fica fora do [contexto enviado ao Jev](../../harness-interpretacao.md#contexto-projetado-pela-acl) e o executor recusa qualquer pedido que a envolva. A principal é avaliada somente pela permissão de canal. As [operações de envio a recusam](../../aplicacao/executor-operacoes.md#master-fora-das-operações-de-envio).

## Terminal local é administrador

**Decisão do usuário (23/12/2026):** "por tui deve sempre ser acessado como adm, não faz distincao de quem esta acessando". Ela substitui, para o terminal, o que a PU-16, a PU-23 e a PU-24 diziam sobre operador local e papel no evento.

**Proposta informada ao usuário:** a CLI segue a mesma regra. A decisão citada fala só da TUI.

- A composição do terminal cria uma identidade fixa de terminal local. Ela não é uma pessoa, não precisa estar na escala e não vem de argumento nem de variável de ambiente. `SOUNDCRAFT_OPERADOR` não é lida.
- Só a identidade criada pela composição é aceita. Objeto parecido ou texto de outra origem são negados. A regra fica em um só lugar, o caso de uso [identificar o terminal local](../../aplicacao/casos/acesso/identificar-terminal-local.md).
- Com ela, o terminal faz a gestão de cadastros, consulta o evento atual, consulta, concede e revoga a ACL, executa as operações de mesa, consulta o histórico e restaura envios, sem concessão por perfil.
- O que depende do evento atual recusa com `sem_evento_atual` quando não há evento: a administração da ACL, a gravação do histórico do piloto e a restauração. O [cadastro por voz](../analise/registro-operacional.md#cadastro-sem-evento-atual) grava no contexto do evento padrão, e a consulta do histórico sem `--evento` o mostra.
- A proteção do terminal passa a ser o acesso ao computador. Quem consegue abrir o terminal administra a instalação.
- A voz e o harness não recebem essa identidade. Quem fala continua limitado pela ACL da própria pessoa no evento.
- Ser administrador não dispensa as autorizações explícitas, as travas de passo e de teto, a conferência do estado inicial nem a restrição a loopback dos comandos que alcançam uma mesa.
- A definição do papel `administrador` e as concessões dele continuam reservadas: o cadastro de papel e a ACL recusam com `privilegio_protegido`. Somente o terminal local [dá e retira o perfil de uma pessoa](#perfil-administrador-de-pessoas).
- Alvo, revisão, trava do documento e conflito continuam validados.

## Perfil Administrador de pessoas

**Pedido do usuário (23/12/2026):** dar o perfil Administrador (o operador de mesa) a pessoas cadastradas. O caso de uso é [atribuir o perfil Administrador](../../aplicacao/casos/acesso/atribuir-perfil-administrador.md).

- Somente o [terminal local](#terminal-local-é-administrador) (CLI e TUI) dá e retira o perfil. Qualquer outro ator, inclusive a voz de quem já é administrador, é recusado com `privilegio_protegido`, sem gravação.
- O papel que concede acesso é o da **participação no evento**. Com evento, o perfil vale para a pessoa ativa que participa dele com o papel `administrador`.
- O perfil associado à pessoa, sem evento, é o registro habitual e não concede acesso, como os demais perfis habituais. Sem evento definido vale o [evento padrão](#evento-padrão-sem-evento-definido).
- Ao dar o perfil num evento, o terminal grava na ACL dele as concessões do papel `administrador` que não dependem de alvo de mesa (gestão e histórico), pela mesma semeadura dos [perfis iniciais](#perfis-iniciais-pu-05). O dirigente não é semeado. Assim o evento passa a ter operador com perfil concedido.
- Os alvos de mesa (envios, canais e principal) não são conhecidos pelo terminal. A participação com o perfil os recebe na avaliação de cada pedido, em memória, sobre os alvos candidatos. Esse papel não é editável pela ACL, então não há configuração do evento a preservar. Retirar o perfil não apaga as concessões gravadas, que sem a participação não concedem nada.
- A retirada da escala e a inativação da pessoa continuam recusadas com `ultimo_administrador`, e o mesmo vale para retirar o perfil do último administrador ativo do evento.

## Perfis iniciais (PU-05)

Decididos pelo usuário em 2026-12-09 e oferecidos pelo instalador. A hierarquia é por herança: cada perfil recebe o que os inferiores podem.

| Perfil | Pode |
| --- | --- |
| Músico | Volume e mute somente do seu auxiliar. |
| Dirigente | O do músico para todos os auxiliares; acessa eventos, pessoas e equipamentos. |
| Administrador (o operador de som, ou operador de mesa) | O do dirigente, volume e mute de canal (a [master](#master), exclusiva deste perfil), os [processamentos de canal](../../aplicacao/executor-operacoes.md#processamentos-de-canal), os [controles de canal, envio, efeito e grupo de mute](../../aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute), toda a gestão, consulta ao histórico do evento e restauração administrativa nos envios concedidos. |

A ACL casa o escopo por igualdade; por isso a herança é materializada no momento da semeadura, alvo a alvo (`src/aplicacao/operacoes/perfis-iniciais.js`). O músico recebe concessões por papel próprio, com os alvos do seu auxiliar vindos do cadastro da instalação (PU-21). O primeiro administrador é criado pelo script de instalação, ainda inexistente; a escolha do canal associado ao administrador ocorre no instalador. A CLI e a TUI não dependem desses perfis: o [terminal local é administrador](#terminal-local-é-administrador).

## Administração local de concessões

A [TUI-05](../../interfaces/tui/especificacao.md#tui-05-perfis-e-acessos) usa as mesmas operações, com os mesmos IDs e regras. A administração é do [terminal local](#terminal-local-é-administrador). O evento vem da seleção persistida. A alteração recebe o evento esperado, o papel alvo e a permissão operacional com seu escopo. Se a seleção mudar, a revisão da consulta não vale para o novo evento. Sem a identidade do terminal, recusar com `acesso_negado`; sem evento atual, com `sem_evento_atual`.

- `acl consultar --papel ID` devolve o evento atual, as regras do papel e a revisão da ACL. Cada alteração exige o ID desse evento e a revisão em `--revisao N`. Repetir uma alteração com a revisão atual retorna `inalterada` e conserva a revisão.
- `acl conceder` e `acl revogar` aceitam `--evento ID --papel ID --permissao OPERACAO --mesa ID --canal ID --revisao N`. Para `mute_envio_mesa` e `nivel_envio_mesa`, exigir também `--saida ID`. Para `mute_canal_mesa`, `nivel_canal_mesa` e as permissões de [processamento de canal](../../aplicacao/executor-operacoes.md#processamentos-de-canal), recusar `--saida`. A concessão exige uma mesa ativa vinculada ao evento. A revogação remove a variante exata, inclusive quando o alvo deixou de participar do evento.
- A CLI de ACL não altera concessões do papel `administrador` nem delega permissões administrativas, de histórico ou de restauração. Os comandos gerais de cadastro protegem a definição do papel reservado; a atribuição dele é [do terminal local](#perfil-administrador-de-pessoas). Também recusam inativar ou retirar da escala o último administrador ativo.
- O [adapter JSON](../../aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json) confere a seleção do evento, a revisão e as referências na mesma leitura. A escrita guarda a regra e a revisão no mesmo documento sob a trava. Recusa, conflito ou erro preservam a revisão anterior.
- A recuperação é uma operação do instalador sobre pessoa ativa e evento existente sem administrador ativo. Ela recompõe o papel na escala do evento. A recuperação é chamada pela porta de instalação local; a integração com o script e as credenciais de instalação depende da PU-06.

## Acesso às operações de cadastro pela voz

Proposta (23/12/2026). O ator e a permissão `gestao_<id>` têm código, em simulação, para os [cadastros, eventos e manutenção](../../harness-interpretacao.md#ator-e-candidatos-por-voz); a trava de escalada não tem. Em 24/12/2026 o usuário autorizou a alteração da [escala de evento cadastrado](../../harness-interpretacao.md#escala-de-evento-por-voz) pela voz (PU-59). A voz só [seleciona evento com operador de mesa](../../harness-interpretacao.md#selecionar-e-encerrar-evento-por-voz). Na CLI e no terminal, a gestão é do [terminal local](#terminal-local-é-administrador). A voz não herda essa identidade: o ator é o da entrada de áudio, e cada operação exige a permissão `gestao_<id>` no escopo `{cadastro: <grupo>}` no evento atual, como os perfis iniciais já materializam. `acl_conceder` e `acl_revogar` mantêm a exigência de administrador do evento.

Operações que mudam a identidade de uma entrada (vínculo de entrada, participante, uso de equipamento e seleção do evento) podem dar a um microfone os acessos de outra pessoa. A proposta é que, com evento definido, elas não atribuam uma entrada a quem tenha concessão que o ator não tem (`escalada_recusada`). A confirmação dessa trava está na PU-35.

## Estruturas propostas

- [Permissão](permissao.md) identifica leitura ou alteração de campo ou execução de comando tipado; catálogo concreto e operações específicas ainda serão definidos.
- [Regra de acesso](regra-acesso.md) associa papel, permissão, contexto e eventual escopo de alvo. Sua estrutura está em construção.
- [Participante do evento](../eventos/participante-evento.md) relaciona pessoa e papéis efetivos. Não existe ainda um contrato completo de identidade autenticada associado a ele.

O [executor de operações autorizadas](../../aplicacao/executor-operacoes.md) define o método proposto que centraliza essa verificação para operações expostas. O executor ainda não está implementado como proteção geral.

## Avaliação e limites

Não se define aqui um método de domínio para “autorizar” uma ação: essa avaliação exige ator atribuído por origem ou autenticado conforme interface, papel aplicável, evento, alvo e parâmetros. A coordenação pertence ao executor da aplicação. Predicados cadastrais não concedem acesso; resultado ausente ou desconhecido não constitui concessão.

O sistema responsável resolve o ator conforme a interface: para voz pelo microfone da mesa usa a atribuição persistida, sem autenticar a pessoa que fala; para outras interfaces o mecanismo permanece pendente. Verifica papéis, acesso, alvo e parâmetros sem solicitar confirmação adicional. Atribuição ausente, ambígua ou mapeamento inválido não concede acesso. Transcrição e proposta da LLM não alteram a atribuição nem concedem permissão. Mudanças exigem reavaliação de pedidos pendentes; mecanismo concreto ainda será definido.

São necessários contratos para identidade nas demais interfaces, escopo de alvos, catálogo de ações, alteração e revogação, concorrência e recuperação de acesso. Permissões devem ser verificadas em todas as interfaces, consultas, buscas e exportações: esconder um campo na interface não é proteção. A composição entre comandos e campos, valores derivados e vazamento por filtros e ordenação ainda precisa de definição.

Esses contratos propostos não comprovam que o código atual faça autorização multiusuário por papéis, e o token local do serviço não equivale a identidade de participante. Devem ser especificados casos de teste de identidades ausentes, união de papéis, alterações concorrentes, contextos desconhecidos, solicitações negadas e confirmações antes da implementação; incluir leitura e alteração de campos, execução de comandos, tentativa de acesso indireto por busca, exportação ou outra interface e escopos de instância.


## Origem de voz e outros dispositivos

Foi proposta a associação pessoa → microfone em uso → caminho até a mesa → via USB DAW capturada, com conferência de roteamento, driver e canal. Por decisão do usuário, o participante atribuído no estado persistido é usado para aplicar seus perfis, sem autenticação do falante, até atualização explícita. Isso é atribuição operacional, não prova de identidade: qualquer pessoa que fale no microfone pode receber os acessos associados, inclusive os de administrador se usar o canal administrativo. Compartilhamento, patch e mudança de driver exigem revalidação do vínculo técnico; sem mapeamento verificável não processar comandos.

Tablet e celular também podem ser origens de comandos, sujeitos a autenticação e autorização adequadas. Não foi decidido se esses dispositivos serão cadastrados como equipamentos físicos, como identidades de acesso ou ambos. Essa decisão deve preservar a distinção entre o dispositivo, a interface de uso e a identidade da pessoa.


## Persistência, identidade e ciclo de vida

A persistência de regras e associações de ACL, identidade para outras interfaces, revogação e invalidação/revalidação continuam pendentes. Para voz usa-se o participante do vínculo persistido, sem autenticar quem fala. Mudanças de papel, contexto ou política precisam provocar reavaliação antes de executar; mecanismo e recuperação ainda não definidos. Ausência de atribuição aplicável ou política desatualizada não concede acesso.

## Fatia implementada: avaliação restrita de concessões

O módulo `src/dominio/acesso/avaliar-concessao.js` recebe papéis já resolvidos, regras já carregadas e uma solicitação tipada pelo chamador. Concede somente se alguma regra corresponder a um dos papéis, à permissão e ao contexto exatos, e se todos os pares chave/valor do escopo forem exatamente iguais ao alvo; ambos devem ter o mesmo conjunto não vazio de chaves. Nenhuma regra correspondente, dado ausente ou dado malformado retorna `false`. A função não interpreta hierarquia, curingas, escopos parciais, negações ou predicados.

Esta assinatura é um contrato local da função, não uma evolução do contrato estruturado `soundcraft.entidade.v1`:

`avaliarConcessao({ papeis, regras, permissao, contexto, alvo }) -> boolean`

Cada regra recebida representa uma concessão; não há propriedade `permitir` nem forma de negação. A origem dos papéis, a integridade e atualidade das regras, a semântica dos nomes de contexto e alvo, além da autorização de quem administra regras, permanecem fora deste módulo e pendentes. O retorno booleano não deve ser exposto como resposta a um usuário nem usado isoladamente para proteger uma interface: o executor ainda precisa resolver ator e política e aplicar autorização também às consultas e resultados. Esta fatia não conecta o avaliador ao executor nem altera o comportamento do sistema existente.

## Adaptador simulado para o executor

Para exercitar a fronteira com `executarMuteEnvio`, `src/aplicacao/operacoes/acesso-concessoes.js` compõe o avaliador com três dependências injetadas: resolver de identidade/contexto a partir de um contexto capturado na composição, carregador de política para o ator e contexto resolvidos, e mapeador de identificador de operação para permissão canônica. O objeto `acesso.permite` resultante não usa um campo `ator` recebido na solicitação; a identidade vem apenas do resolver ligado ao contexto capturado. Retorno ausente, operação não mapeada, falha de dependência, política malformada ou ausência de concessão negam.

O módulo não autentica o contexto capturado, não implementa os resolvers, catálogo, armazenamento ou revalidação de política. Seu uso é restrito a composição interna simulada e testes. Identificadores e regras usados nos testes são fixtures, sem significado de permissão vigente. Não se integra a interfaces ou à mesa real e não comprova identidade, atualidade, segurança ou autorização de produção. A segunda chamada do executor permite detectar uma revogação simulada entre consulta e escrita, mas não elimina a corrida entre a última consulta e o efeito; essa limitação permanece.

## Spike técnico: repositório SQLite de concessões

`src/integracoes/persistencia-acesso-sqlite.js` define um adapter de leitura e manutenção de regras já autorizadas por seu chamador, recebendo uma conexão `node:sqlite` explicitamente aberta. Não abre caminho de banco, não escolhe arquivo, não migra dados anteriores e não é conectado à inicialização da aplicação. Os testes usam apenas `DatabaseSync(':memory:')`; nenhuma base real é criada ou alterada nesta fatia. A arquitetura ainda não aprovou este mapeamento como persistência de produção.

O schema local do spike contém somente `acl_regra_acesso(papel, permissao, contexto, escopo_json)`, com os quatro valores não vazios em texto e chave primária composta pelos quatro campos. `escopo_json` é um objeto plano não vazio cujos nomes de chave e valores são textos não vazios, sem espaços nas bordas; a serialização ordena as chaves para que a ordem de propriedades não crie regras distintas. A mesma regra de nomes de chave é aplicada pelo avaliador em memória, portanto escopo vazio ou malformado não concede mesmo que regra e alvo contenham a mesma chave inválida. Permissão permanece um identificador opaco, sem tabela de catálogo, e papel/contexto não têm chaves estrangeiras porque seus contratos de persistência estão pendentes. Não são gravados ator, identidade, histórico, data ou auditoria.

O adapter oferece conceder, revogar uma regra exatamente correspondente e listar regras para papéis e contexto explícitos. Essas chamadas não verificam quem tem permissão administrativa para alterar a ACL; portanto não são uma interface de administração e só podem ser usadas por código interno autorizado. Leituras devolvem regras para o avaliador existente; o repositório não decide acesso, não resolve ator/papéis e não filtra dados de consultas. Em particular, a autorização de leitura/alteração de campos e a composição entre autorização de comando e de campos continuam pendentes: nomes de permissão de teste não definem concessões vigentes nem tornam seguro devolver objetos parciais.

O schema é inicializado somente quando o adapter é criado com a conexão recebida. Versão, migração, concorrência de administração, recuperação, backup, integridade contra escrita direta e tratamento de política desatualizada não foram decididos. O spike não deve ser usado com o banco da aplicação até esses contratos serem aprovados; corrupção ou registro inválido deve causar falha fechada no consumidor, não ser ignorado como se não existisse.

### Experimento interno de manutenção de concessões

O protótipo `administrar-acesso-concessoes.js`, que compunha contexto confiável, callback de autorização e repositório injetados, foi removido por ser usado só por testes. Foi substituído por `src/aplicacao/operacoes/administracao-acl-local.js`, cuja API é `administrarConcessoesLocais(banco, operador, acao, parametros)` e que autoriza pelo papel de administrador no evento atual; a assinatura e o modelo de callback descritos antes não valem mais. As regras abaixo sobre a forma da regra permanecem como contrato.

`regra` deve ser um objeto plano de dados próprios exatos `papel`, `permissao`, `contexto` e `escopo`; os três primeiros são textos não vazios. `escopo` é objeto plano não vazio com chaves e valores texto não vazios, sem espaços nas bordas das chaves. Getters, valores ausentes e chaves adicionais são inválidos. A aplicação captura uma cópia sanitizada antes do primeiro `await`, passa uma cópia independente ao autorizador e outra ao repositório; mutações pelo chamador durante a espera ou pelo callback não alteram a regra autorizada/persistida. O repositório deve oferecer o método síncrono correspondente (`conceder` ou `revogar`). Resultado autorizado distingue `alterada` de `inalterada`; falha do repositório retorna resultado genérico de persistência sem mensagem bruta. Com o SQLite atual, cada escrita e incremento de revisão pertencem à transação do repositório e uma falha antes do commit deve desfazer ambos. A aplicação não promete atomicidade entre callback ACL e escrita: revogação de quem administra pode ocorrer entre a autorização e a transação; política de revisão/serialização administrativa continua pendente.

O modelo de callback de autorização foi removido com o protótipo; a decisão de negócio definitiva continua pendente. A relação de superioridade, a permissão canônica para administrar ACL, proteção contra autoconcessão, auditoria, conflito entre administradores e recuperação administrativa permanecem indefinidos. Conflito/erro de banco é reportado como falha genérica de persistência, sem inferir se houve commit em adapter arbitrário. Testes com SQLite em memória verificam negação e falha antes da escrita, idempotência e rollback transacional; não validam uma política administrativa real.

### Revisão local da política

O spike mantém uma revisão inteira local em `acl_estado(recurso, revisao)`, com um único registro `recurso = "acl"`, iniciado em zero. Cada `conceder` ou `revogar` que muda o conjunto de regras executa a alteração e o incremento da revisão na mesma transação de escrita SQLite (`BEGIN IMMEDIATE`); repetição idempotente e revogação inexistente não incrementam. Falha no incremento desfaz a alteração. Não há reset automático; valor fora do intervalo inteiro seguro causa falha.

`listarComRevisao(filtro)` captura regras e revisão na mesma transação de leitura e retorna um snapshot local. `revisaoAtual()` e `estaAtualizada(revisao)` permitem detectar se uma mudança local ocorreu após o snapshot. Erro de banco ou comparação inválida não deve ser interpretado como política atual. Escritores concorrentes são serializados pelo bloqueio SQLite; erro de bloqueio é propagado para o consumidor falhar fechado. A conexão é propriedade exclusiva do adapter enquanto suas transações são executadas; transações aninhadas não são suportadas.

Essa revisão só detecta mutações feitas pela mesma base e pelo adapter, desde que o consumidor compare o snapshot antes do efeito. Não evita escrita SQL externa que ignore a revisão nem torna comparação e comando de mesa atômicos. Uma revogação ainda pode ocorrer depois de `estaAtualizada` e antes do efeito físico; não há garantia de cancelamento ou rollback da mesa. Uma versão local é evidência de atualidade do conjunto ACL no instante da leitura, não prova de identidade, autorização válida durante toda a operação ou resultado físico.

### Concessão em lote

`concederLote(regras)` é oferecida pelos dois repositórios (JSON e SQLite) a código interno já autorizado, como a semeadura dos perfis iniciais. Recebe uma lista de regras, valida cada uma pelas mesmas regras de `conceder` antes de gravar e aplica todas numa só transação: uma regra inválida ou uma falha de gravação não deixa nenhuma. Devolve quantas concessões novas gravou; regra repetida no lote ou já presente não conta. A revisão da ACL avança uma única vez quando ao menos uma regra é nova, e não muda quando nenhuma é.

## Projeção pura de campos autorizados

`src/aplicacao/operacoes/acesso-campos.js` define `filtrarCamposAutorizados({ dados, campos, contextoConfiavel, avaliarCampo })`. `dados` é um objeto plano já obtido pelo caso de uso; `campos` é a lista explícita de nomes de campos próprios de nível superior; `contextoConfiavel` é fornecido pela composição confiável da aplicação, não pelo registro nem pela solicitação da LLM; `avaliarCampo` é um avaliador síncrono injetado, chamado com `{ contextoConfiavel, campo, acao: "ler" }`.

O resultado é um novo objeto com os valores dos campos solicitados cuja avaliação retornou literalmente `true`. Retorno falso, ausente ou de outro tipo omite somente aquele campo. Campo ausente, propriedade herdada ou accessor é omitido sem invocá-lo. Entrada estrutural inválida ou exceção do avaliador retorna objeto vazio. A função não modifica `dados`, não indica quais campos foram omitidos, não filtra/ordena registros, não avalia filtros e não decide acesso à operação ou à instância. Nomes são campos de nível superior; caminhos aninhados e projeção recursiva não são aceitos. Cada valor de campo concedido é tratado como unidade e devolvido como recebido; contratos que exijam filtragem de propriedades internas ou valores derivados continuam pendentes.

O contrato é uma projeção local para uso por caso de uso já autorizado e não equivale a proteção geral de consultas, buscas ou exportações. O chamador deve autorizar a consulta/alvo, escolher somente campos conhecidos e impedir que filtros, ordenação ou outras saídas revelem campos restritos. O contexto passado ao avaliador deve vir de uma fronteira confiável; esta função não autentica nem valida a sua origem.

### Experimento de consulta com projeção assíncrona

O experimento `src/aplicacao/acesso-consulta-campos.js`, que compunha callbacks de autorização, avaliação de campo e revisão ACL, foi removido por ser usado só por testes e não tem implementação na `main`. O nível de acesso a campos segue coberto pela projeção pura da seção anterior. Consulta assíncrona com revisão ACL e avaliação por campo permanece sem implementação.
