---
nome: "Gestão de acesso"
resumo: "Decisões e limites do modelo proposto de permissões por papéis e contexto de evento."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["permissao.md", "regra-acesso.md", "../eventos/evento.md", "../eventos/participante-evento.md", "../pessoas/papel.md"]
---
## Situação atual

- Entregas: VOZ-EVENTO-PADRAO, VOZ-CADASTROS, VOZ-LOOP-HARNESS, ACL-UNICA, ACL-CONCESSOES, PERSIST-ACESSO, ACL-CAMPOS, EVENTO-ETAPA-ATUAL

Uma integração experimental de teste poderá compor um vínculo explícito de principal a pessoa, papéis efetivos persistidos de um participante único no evento, concessões ACL SQLite e mesa simulada. O vínculo de identidade é fixture, não autenticação ou vínculo real de microfone; ausência, ambiguidade ou falha de resolução devem negar. Papéis habituais da equipe não são papéis ativos por inferência. Esta composição não comprova transação comum entre evento, ACL e mesa, nem autoriza operação real.

# Gestão de acesso

## ACL única

**Decisão do usuário (24/12/2026):** "tudo que é relacionado a acesso é responsabilidade unica da acl, nada no script injeta uma restricao especifica". A proposta abaixo foi apresentada e aprovada no mesmo dia ("Pode implementar"). Ela prevalece sobre os trechos anteriores desta página que digam o contrário. Entrega: ACL-UNICA.

1. O que uma pessoa pode fazer é decidido só pelas [regras de acesso](regra-acesso.md) dos perfis dela. Nenhum outro ponto do código permite ou recusa por causa de quem pede, do evento ou da etapa.
2. O código continua recusando o que não é acesso: mesa desconectada ou fora do simulador, valor fora da faixa, revisão vencida, alvo inexistente ou inativo, pedido ambíguo.
3. Um perfil é um papel com regras. Cada regra diz **o que** (a operação do catálogo) e **onde** (o [alcance](#alcance)). O perfil é cadastrado uma vez e vale em todos os eventos. Uma regra também pode valer em um só evento.
4. O evento e a [etapa](../eventos/etapa.md#perfil-por-etapa) só dizem qual perfil cada pessoa usa.
5. O alcance é resolvido pelos cadastros a cada efeito, sem cópia na regra. Trocar o fone de uma pessoa muda o retorno que ela alcança, sem alterar a ACL.
6. O [contexto enviado ao provedor](../../harness-interpretacao.md#contexto-projetado-pela-acl) sai da ACL e serve para entender o pedido. Ele não autoriza: o executor avalia a ACL de novo antes de cada efeito.
7. O [terminal local](#terminal-local-é-administrador) continua administrador.

### Alcance

| Alcance | Vale para | Origem |
| --- | --- | --- |
| `proprio_retorno` | o AUX da pessoa: qualquer canal enviado a ele e os controles dessa saída | [vínculo de retorno](../instalacao/vinculo-retorno.md) dos equipamentos que ela usa no evento |
| `proprio_canal` | o canal do microfone ou instrumento da pessoa. Se a operação tiver uma saída, ela também precisa ser a da pessoa | [vínculo de entrada](../instalacao/vinculo-entrada.md) dos equipamentos que ela usa no evento |
| `qualquer` | todo alvo que a operação aceite | — |
| alvo fixo | exatamente a mesa, o canal e a saída informados | a própria regra |

- Os equipamentos da pessoa são os do uso individual dela no evento atual. O que ela pode usar segundo o cadastro não conta.
- O canal vem do patch confirmado quando houver, e dos canais informados sem ele. Divergência entre os dois não resolve o canal.
- Sem equipamento, sem vínculo ou com equipamento inativo, o alcance próprio não concede nada. A recusa diz o que falta: `retorno_nao_vinculado` ou `canal_nao_vinculado`.
- Mais de um retorno ou canal da mesma pessoa vale para todos eles.

### Perfil de administrador e última proteção

- Dar ou retirar o perfil `administrador`, inclusive por etapa ou no evento padrão, exige a permissão `atribuir_perfil_administrador`. Ela é concedida à parte: a permissão `todas` não a inclui, e nenhum perfil inicial a recebe. Substitui as recusas fixas `privilegio_protegido`. O terminal local a tem. Sem ela, a recusa é `acesso_negado`, sem gravar. Vale o perfil efetivo em cada etapa, por qualquer caminho: papel, equipe, indicação por papel ou por pessoa e fim de uma restrição.
- Retirar ou inativar o último administrador ativo continua recusado (`ultimo_administrador`). É integridade do cadastro, não acesso.

## Decisões acordadas

- Os acessos atribuídos permanecem até alteração explicitamente solicitada por quem tem permissão para isso; a etapa não os reescreve. A etapa atual só diz qual [perfil vale para cada papel ou pessoa](../eventos/etapa.md#perfil-por-etapa) (pedidos do usuário de 23 e 24/12/2026), e pode indicar um perfil mais amplo ou mais restrito que o da participação.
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

**Decisão do usuário (24/12/2026):** o sistema "vai sempre iniciar com o evento atual vazio ou já escolhido pelo calendário, o que permite poucas pessoas com perfis mais elevados fazem algumas configuracoes". Substitui a decisão de 23/12/2026 ("Todos os canais"), em que qualquer microfone tinha o perfil de operador de mesa.

**Revisão do usuário:** a regra de autorizar todas as entradas no evento padrão foi substituída pela [entrada administrativa escolhida](#entrada-administrativa-escolhida), com perfil configurável na ACL em qualquer evento, inclusive sem pessoa. A seleção e as recusas foram exercitadas em simulação. Em evento iniciado por agendamento, a associação de operador a uma pessoa continua pendente.

- Sem ocorrência no calendário nem seleção, vale o evento padrão, de ID reservado `evento-padrao` e nome "Evento sem nome". Sempre há um evento atual, e `sem_evento_atual` deixa de existir.
- Ele aceita escala, uso de equipamento e etapas como os demais. Não aparece na lista de eventos, não é renomeado nem excluído (`evento_padrao_fixo`) e não entra em ocorrência do calendário. Vazio, não é gravado.
- Ele começa vazio: a escala, os usos e as etapas são esvaziados quando o serviço de voz inicia e por `evento_encerrar` no próprio evento padrão.
- Nele, os perfis da pessoa são os da participação somados aos habituais do cadastro dela. Assim o dirigente e o operador comandam sem estar na escala. Nos demais eventos valem só os da participação.
- Para entradas comuns, o ator é a pessoa vinculada à entrada de áudio. O tratamento administrativo sem pessoa segue a decisão posterior da seção [entrada administrativa escolhida](#entrada-administrativa-escolhida), ainda pendente.
- A lista de comandos que só valiam com evento definido (PU-52 e PU-62) deixa de existir: phantom, ganho, filtros e os demais dependem só do perfil. O usuário foi informado deste efeito.
- Falha de leitura, documento inválido e evento selecionado que não é encontrado negam o pedido, sem cair no evento padrão.

**Exemplo do usuário:** sem evento definido, o dirigente diz que a Michele é cantora e está com o microfone sem fio verde e o fone verde. O sistema grava no evento padrão a participação dela como cantora e o uso dos dois equipamentos. Pelos vínculos, a entrada de voz e o retorno dela já são conhecidos, e o perfil de cantora vale no retorno dela.

**Do geral para o restrito (PU-34, revista):** criar um evento não o torna atual; a seleção é pedido explícito (PU-38). Quem pode selecionar é decidido pela ACL.

O histórico registra os pedidos do evento padrão no [contexto dele](../analise/registro-operacional.md#cadastro-sem-evento-atual) (PU-33).

## Master

**Decisão do usuário (23/12/2026):** só o perfil de operador de mesa mexe na master. O operador de mesa é o administrador dos perfis iniciais.

A regra é configuração da ACL. A decisão antiga de conceder o perfil a todos os canais no evento padrão foi substituída pela [entrada administrativa escolhida](#entrada-administrativa-escolhida). Somente quem tiver concessão pode operar sobre a master (`nivel_canal_mesa` e `mute_canal_mesa`, e as que vierem para o fader geral e o processamento da principal). A aplicação não testa o nome do perfil no código. Sem concessão, a master fica fora do [contexto enviado ao Jev](../../harness-interpretacao.md#contexto-projetado-pela-acl) e o executor recusa qualquer pedido que a envolva. A principal é avaliada somente pela permissão de canal. As [operações de envio a recusam](../../aplicacao/executor-operacoes.md#master-fora-das-operações-de-envio).

## Terminal local é administrador

**Decisão do usuário (23/12/2026):** "por tui deve sempre ser acessado como adm, não faz distincao de quem esta acessando". Ela substitui, para o terminal, o que a PU-16, a PU-23 e a PU-24 diziam sobre operador local e papel no evento.

**Proposta informada ao usuário:** a CLI segue a mesma regra. A decisão citada fala só da TUI.

- A composição do terminal cria uma identidade fixa de terminal local. Ela não é uma pessoa, não precisa estar na escala e não vem de argumento nem de variável de ambiente. `SOUNDCRAFT_OPERADOR` não é lida.
- Só a identidade criada pela composição é aceita. Objeto parecido ou texto de outra origem são negados. A regra fica em um só lugar, o caso de uso [identificar o terminal local](../../aplicacao/casos/acesso/identificar-terminal-local.md).
- Com ela, o terminal faz a gestão de cadastros, consulta o evento atual, consulta, concede e revoga a ACL, executa as operações de mesa, consulta o histórico e restaura envios, sem concessão por perfil.
- Sem calendário nem seleção, a administração da ACL, o histórico do piloto, a restauração e o [cadastro por voz](../analise/registro-operacional.md#cadastro-sem-evento-atual) valem no [evento padrão](#evento-padrão-sem-evento-definido). `sem_evento_atual` resta só no SQLite experimental, que não grava o evento padrão.
- A proteção do terminal passa a ser o acesso ao computador. Quem consegue abrir o terminal administra a instalação.
- A voz e o harness não recebem essa identidade. Quem fala continua limitado pela ACL da própria pessoa no evento.
- Ser administrador não dispensa as autorizações explícitas, as travas de passo e de teto, a conferência do estado inicial nem a restrição a loopback dos comandos que alcançam uma mesa.
- Dar ou retirar o perfil `administrador` de uma pessoa segue o [perfil de administrador e última proteção](#perfil-de-administrador-e-última-proteção). O papel não é excluído enquanto alguma participação o tiver (`ultimo_administrador`).
- Alvo, revisão, trava do documento e conflito continuam validados.

## Perfil Administrador de pessoas

**Pedido do usuário (23/12/2026):** dar o perfil Administrador (o operador de mesa) a pessoas cadastradas. O caso de uso é [atribuir o perfil Administrador](../../aplicacao/casos/acesso/atribuir-perfil-administrador.md).

- Dar e retirar o perfil exige a permissão [`atribuir_perfil_administrador`](#perfil-de-administrador-e-última-proteção). Só o terminal local a tem de início.
- Num evento definido, vale o perfil da **participação**: a pessoa ativa que participa dele com o papel `administrador`. O perfil habitual do cadastro vale no [evento padrão](#evento-padrão-sem-evento-definido).
- Nada é semeado por evento: as regras do perfil são gerais e estão nos [perfis iniciais](#perfis-iniciais-pu-05).
- A retirada da escala e a inativação da pessoa continuam recusadas com `ultimo_administrador`, e o mesmo vale para retirar o perfil do último administrador ativo do evento.

## Perfis iniciais (PU-05)

São o conteúdo inicial da ACL, e não regra do código: aparecem na consulta, podem ser alterados e, depois da primeira alteração da ACL, vale só o que está gravado. Um cadastro anterior, sem regras gerais, lê os perfis iniciais.

| Perfil | Pode | Onde |
| --- | --- | --- |
| `musico` | volume e mute dos envios | `proprio_retorno` |
| `dirigente` | volume e mute dos envios; [consulta de nível e mute](../../aplicacao/leitura-mesa-voz.md#autorização) de qualquer canal; gestão de eventos, pessoas e equipamentos | `qualquer` |
| `administrador` (operador de mesa) | `todas` as operações | `qualquer` |

- `todas` cobre as operações do catálogo, inclusive as acrescentadas depois, menos `atribuir_perfil_administrador`.
- Os perfis de cantor não são criados pelo sistema: são cadastrados na instalação. Em 24/12/2026 o usuário definiu que, fora da passagem de som, o cantor ajusta os "Volumes do retorno", isto é, o volume dos envios em `proprio_retorno` (PU-49).
- As regras gravadas antes, com alvo fixo e em um evento, continuam valendo nele.

## Administração local de concessões

A [TUI-05](../../interfaces/tui/especificacao.md#tui-05-perfis-e-acessos) e a CLI usam as mesmas operações. O [terminal local](#terminal-local-é-administrador) mantém sua autorização própria. A voz oferece concessão e revogação no recorte descrito no [caso de uso](../../aplicacao/casos/voz/executar-acao-cadastro.md#concessão-e-revogação-de-acl-por-voz), com ator da entrada, ACL e confirmação individual; os demais alcances e contextos ainda não têm paridade.

- `acl consultar --papel ID` devolve as regras do perfil, cada uma com permissão, alcance e, quando for de um só evento, o evento. Devolve também a revisão da ACL.
- `acl conceder` e `acl revogar` recebem `--papel ID --permissao OPERACAO --alcance ALCANCE --revisao N`. `ALCANCE` é `proprio_retorno`, `proprio_canal`, `qualquer` ou `fixo`. Com `fixo`, informar `--mesa`, `--canal` e `--saida` conforme a operação. `--evento ID` restringe a regra a um evento; sem ele, vale em todos.
- `--permissao` aceita as operações do catálogo que passam pela ACL, `todas` e `atribuir_perfil_administrador`. `acl permissoes` lista cada uma com o caso de uso, a descrição e os alcances que fazem sentido.
- Alcance que a operação não aceita é recusado com `alcance_invalido`: cadastro não tem retorno próprio, e uma operação sem canal não aceita `proprio_canal`.
- Repetir uma alteração com a revisão atual retorna `inalterada` e conserva a revisão. Revisão vencida é `conflito_revisao`, sem gravar.
- A escrita guarda a regra e a revisão no mesmo documento, sob a trava. Recusa, conflito ou erro preservam a revisão anterior.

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

`concederLote(regras)` é oferecida pelos dois repositórios (JSON e SQLite) a código interno já autorizado, como a gravação das regras iniciais. Recebe uma lista de regras, valida cada uma pelas mesmas regras de `conceder` antes de gravar e aplica todas numa só transação: uma regra inválida ou uma falha de gravação não deixa nenhuma. Devolve quantas concessões novas gravou; regra repetida no lote ou já presente não conta. A revisão da ACL avança uma única vez quando ao menos uma regra é nova, e não muda quando nenhuma é.

### Política configurável da entrada no evento padrão

No repositório JSON, a ACL guarda um papel e uma lista explícita de entradas administrativas. A política não é papel de pessoa nem concede operações: o avaliador consulta as regras ACL existentes desse papel em qualquer evento resolvido. `consultarPoliticaEntradaPadrao()` devolve papel ou `null`, indicador `configurada`, revisão e entradas. Ausência de papel ou seleção vazia não autoriza entrada; registros anteriores sem seleção continuam legíveis e não recebem acesso amplo.

`definirPoliticaEntradaPadrao({ papel, revisao })` recebe um ID de papel existente ou `null` para desativar, compara a revisão e grava o valor na mesma transação. Mudança incrementa a revisão da ACL; repetição não. Papel inválido, revisão vencida ou falha não alteram o documento. As portas de repositório são internas e não autorizam por si: somente um chamador já autorizado pela ACL ou instalação local confiável pode gravar.

O repositório ainda oferece `inicializarPoliticaEntradaPadrao({ papel })` para inicialização explícita quando o campo não existe. O residente não a chama ao iniciar e não restaura uma política desativada. A seleção de via e papel é realizada pelo terminal autorizado.

## Projeção pura de campos autorizados

`src/aplicacao/operacoes/acesso-campos.js` define `filtrarCamposAutorizados({ dados, campos, contextoConfiavel, avaliarCampo })`. `dados` é um objeto plano já obtido pelo caso de uso; `campos` é a lista explícita de nomes de campos próprios de nível superior; `contextoConfiavel` é fornecido pela composição confiável da aplicação, não pelo registro nem pela solicitação da LLM; `avaliarCampo` é um avaliador síncrono injetado, chamado com `{ contextoConfiavel, campo, acao: "ler" }`.

O resultado é um novo objeto com os valores dos campos solicitados cuja avaliação retornou literalmente `true`. Retorno falso, ausente ou de outro tipo omite somente aquele campo. Campo ausente, propriedade herdada ou accessor é omitido sem invocá-lo. Entrada estrutural inválida ou exceção do avaliador retorna objeto vazio. A função não modifica `dados`, não indica quais campos foram omitidos, não filtra/ordena registros, não avalia filtros e não decide acesso à operação ou à instância. Nomes são campos de nível superior; caminhos aninhados e projeção recursiva não são aceitos. Cada valor de campo concedido é tratado como unidade e devolvido como recebido; contratos que exijam filtragem de propriedades internas ou valores derivados continuam pendentes.

O contrato é uma projeção local para uso por caso de uso já autorizado e não equivale a proteção geral de consultas, buscas ou exportações. O chamador deve autorizar a consulta/alvo, escolher somente campos conhecidos e impedir que filtros, ordenação ou outras saídas revelem campos restritos. O contexto passado ao avaliador deve vir de uma fronteira confiável; esta função não autentica nem valida a sua origem.

Nas consultas básicas por voz, a permissão de executar a consulta não concede leitura dos campos. Cada campo básico tem concessão separada `ler_<tipo>_<campo>`, com alcance `qualquer`, para os tipos pessoa, equipe, papel, equipamento e evento. A composição avalia cada campo pela ACL da pessoa vinculada e aplica `filtrarCamposAutorizados` antes de publicar. Sem concessão para nenhum campo, recusa antes da consulta; na lista, um item sem qualquer campo autorizado não é devolvido. Relações têm [consultas e leituras próprias](../../harness-interpretacao.md#consultas-de-relações-por-voz), que acrescentam `ler_ocorrencia_inicio`, `ler_ocorrencia_fim`, `ler_vinculo_entrada_entrada`, `ler_vinculo_entrada_canal` e `ler_vinculo_retorno_auxiliares`; nenhum perfil inicial além do administrador as recebe. A política de atribuição de permissões por voz continua pendente; estas concessões podem ser administradas pelo canal local existente. A concessão `todas` cobre os campos básicos segundo a regra geral da ACL.

Na seleção de candidatos para qualquer operação por voz, inclusive escrita, a correspondência usa somente `nome` e `id` com a respectiva concessão de leitura, avaliada no mesmo retrato das operações. As permissões `ler_etapa_nome` e `ler_etapa_id` autorizam a identificação de etapas. Sem campo de identificação concedido, o tipo não é consultado nem oferecido ao provedor. Atributos e relações de equipamentos não fazem parte dos rótulos. O retrato é revalidado antes de cada envio; uma concessão revogada impede usar candidatos do retrato anterior.

Filtros também exigem a leitura do dado que revelam: `ler_pessoa_ativa`, `ler_equipamento_ativo`, `ler_equipamento_tipo`, `ler_instalacao_mesa`, `ler_etapa_evento` e `ler_evento_padrao`, quando aplicáveis ao tipo de candidato. Enquanto o nome público de equipamento puder ser derivado do modelo legado, identificá-lo ou devolvê-lo pelo nome exige também `ler_equipamento_modelo`. Ausência de qualquer permissão do filtro impede consultar a lista correspondente.

**Contrato a implementar para apelidos e atributos:** a [identificação de pessoas e equipamentos](../../aplicacao/identificacao-cadastro.md#autorização-e-envio-ao-provedor) acrescenta `ler_pessoa_apelidos`, `ler_equipamento_apelidos`, `ler_equipamento_cor`, `ler_equipamento_conexao` e `ler_equipamento_fabricante`, com alcance `qualquer`, e passa a usar esses campos na correspondência local. O rótulo enviado segue só com palavras do pedido.

**Proposta para conexão de portas por voz:** acrescentar ao catálogo de concessões `ler_porta_codigo` e `ler_porta_equipamento`, ambas com alcance `qualquer`, para autorizar respectivamente a identificação da porta e o vínculo com seu equipamento. Estas concessões não concedem conectar nem autorizam divulgar o ID de equipamento: o desafio que mostrar IDs exige também `ler_equipamento_id`. A seleção e a escrita exigirão, além delas, os campos de identificação e atividade dos equipamentos e `gestao_conexao_portas_conectar`. Enquanto essas concessões e sua revalidação sob a trava não estiverem implementadas, a conexão por voz permanece indisponível.

As listagens de pessoas, equipamentos e eventos por voz também exigem a leitura do campo de atividade ou da condição de evento padrão usada no filtro, antes de consultar os registros. Não basta omitir esse campo da resposta, pois a presença do registro revelaria o valor filtrado.

### Experimento de consulta com projeção assíncrona

O experimento `src/aplicacao/acesso-consulta-campos.js`, que compunha callbacks de autorização, avaliação de campo e revisão ACL, foi removido por ser usado só por testes e não tem implementação na `main`. O nível de acesso a campos segue coberto pela projeção pura da seção anterior. Consulta assíncrona com revisão ACL e avaliação por campo permanece sem implementação.
## Entrada administrativa escolhida

O valor estrutural do ator de entrada é validado em `src/dominio/acesso/ator.js`. A validação reconhece apenas os campos declarados e não autoriza nenhuma operação; a composição confiável e a ACL validam a origem, a configuração e cada efeito.

A política de entrada da ACL vale somente para dispositivos e vias escolhidos explicitamente no cadastro, sem exigir pessoa vinculada. A entrada pode ser um microfone do computador e não precisa ser da mesa. Uma instalação ou migração sem seleção não habilita entrada alguma. O papel configurado usa as regras da mesma ACL em qualquer evento, com revalidação do evento, configuração e via antes do efeito; uma entrada escolhida não ignora a ACL. A escolha identifica a origem do áudio, não autentica quem fala. A instalação e a CLI oferecem a configuração; os testes desta revisão são simulados.

O repositório JSON recusa a exclusão de um papel usado pela política enquanto houver entrada administrativa selecionada, com `papel_em_uso_na_entrada`. É necessário remover ou alterar a seleção antes de excluí-lo; isso impede que a recriação do mesmo ID reative a configuração antiga.

O catálogo de configuração local expõe `entrada_administrativa_consultar` e `entrada_administrativa_definir`, esta com dispositivo, API, via, papel e revisão. A definição inclui a via e define o papel em uma só transação e revisão; alterar o papel afeta todas as vias selecionadas. `entrada_administrativa_remover` retira a via escolhida com revisão conferida. A instalação descobre e apresenta a via antes de confirmar; a identificação da via e a ACL são revalidadas no efeito. A lista de entradas ausente em arquivo anterior equivale a vazia. Repetição não altera a revisão; vias inválidas, revisão vencida e papel inexistente recusam sem gravação. As operações de configuração são autorizadas ao terminal local confiável.
