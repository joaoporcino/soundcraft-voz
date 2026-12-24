---
nome: "Casos de uso de pessoas, equipes e eventos"
resumo: "Casos propostos para cadastros de pessoas, papéis, equipes, eventos, acesso e origens de voz."
status: "em_construcao"
ultima_alteracao: "2026-12-22"
links_referencia: ["../../arquitetura.md", "../../plano-de-execucao.md", "formato-caso-uso.md", "../dominio/pessoas/pessoa.md", "../dominio/pessoas/equipe.md", "../dominio/eventos/evento.md", "../dominio/acesso/gestao-acesso.md", "../dominio/voz/origem-voz.md"]
---
## Situação atual

- Entregas: CADASTRO-EVENTOS, GESTAO-CADASTROS-CLI

Fronteira durável experimental: `criarBancoLocalSQLite(caminho, {criar})` cria com reserva exclusiva quando `criar` é `true`; por padrão reabre arquivo existente reconhecido. A validação inicial usa leitura, exige identidade, versão, tabelas, integridade e FKs e os adapters conferem parcialmente seus schemas; arquivo incompleto ou incompatível é recusado sem correção automática. A conexão é compartilhada e a marca interna não é autenticação ou ACL. O último evento e vínculos sobreviveram a fechamento e reabertura em teste de arquivo temporário; seleção não aplica estado à mesa. CHECK, collation, adulteração, troca concorrente de arquivo, banco anterior, instalação, migrações e recuperação após falha de energia não foram cobertos. A exclusão de equipamento continua limitada ao banco em memória.

Os adapters experimentais de pessoa e equipe recusam ações de chave estrangeira incompatíveis; a referência composta dos papéis de integrante deve permanecer composta e a consulta de equipe recusa referências órfãs. Testes exercitam schemas incompatíveis e órfãos. Isso não valida todas as restrições SQL nem substitui migrações ou verificação de segurança.

# Casos de uso de pessoas, equipes e eventos

**Decisões atuais:** execução sem confirmação adicional; pedido incompleto ou ambíguo não gera ação, e resposta interativa para esclarecer fica para evolução futura. Pessoa e evento admitem múltiplos papéis e equipamentos escolhidos dentre as opções cadastradas. Perfis e acessos são configuráveis, com perfis iniciais na instalação. Ao excluir pessoa, equipamento ou evento, remover seus vínculos e deixar as referências afetadas vazias ou sem a associação, sem excluir as entidades referenciadas; representação de campos obrigatórios e objetos dependentes permanece a definir. A troca explicitamente solicitada de etapa aciona as configurações vinculadas, quando houver e forem suportadas. Estas decisões substituem qualquer texto anterior deste documento que exija confirmação, deixe exclusão de vínculos indecisa ou negue aplicação vinculada na ativação; os demais pontos não decididos permanecem pendentes.

Este documento reúne objetivos relacionados aos contratos de pessoas, papéis, equipes, eventos, participantes, etapas, acesso e voz. Os [casos de equipamentos](casos-uso-equipamentos.md) cobrem cadastro, instalação e uso de equipamento no evento (EQ-08); os [casos da mesa](casos-uso-mesa.md) tratam operação e aplicação de configurações. Não se cria outra fonte de verdade para essas relações.

As decisões posteriores de ACL prevalecem sobre menções anteriores a filtragem versus recusa: consultas devolvem somente campos autorizados. A ACL combina concessões aplicáveis, sem negações explícitas; acessos permanecem até alteração explicitamente solicitada por perfil superior autorizado, e a etapa atual pode [limitar o que elas alcançam](../dominio/eventos/etapa.md#etapa-inicial-e-acesso). Na voz, o ator é o participante da última atribuição persistida, sem autenticar o falante. Hierarquia, filtros indiretos, confirmações e mecanismos de revisão continuam pendentes; mudanças de atribuição ou permissão exigem reavaliação de pedidos pendentes. Consulte [gestão de acesso](../dominio/acesso/gestao-acesso.md).

## Cenários complementares por família

| Casos | Comportamento observável e limites |
| --- | --- |
| PES-01 a PES-05 — pessoas, papéis e equipes | Criar ou alterar somente dados informados e autorizados; consultas omitem campos sem concessão. Alterar equipe habitual não reescreve automaticamente a escala de um evento. Duplicidade, exclusão com vínculos, obrigatoriedade e revisões seguem as pendências das variantes. |
| PES-06 — associação a preset | Associar ou remover apenas o vínculo cadastrado. Associar não aplica preset à mesa; indisponibilidade do recurso externo não prova que ele foi excluído. Persistência e relação formal com configurações salvas seguem pendentes. |
| EVT-01 e EVT-02 — evento e escala | Criar evento não o inicia nem aplica configuração. Mudança de escala afeta o evento selecionado e não modifica a equipe habitual. Ao substituir participante ou alterar papéis, reavaliar operações pendentes; tratamento dos equipamentos já atribuídos depende de decisão própria. |
| EVT-03 a EVT-05 — estados e etapas | Estado ou etapa desconhecidos não são preenchidos por padrão inventado. A troca explícita aplica configurações vinculadas suportadas e passa a valer o acesso da nova etapa; transições e falhas exigem contrato próprio. |
| Acesso — concessões e atribuições | Aplicar concessões dos papéis pertinentes e escopo do alvo. Uma mudança de acesso exige solicitação explícita por perfil superior autorizado; hierarquia e garantias transacionais seguem pendentes. Omissão de campo não permite revelá-lo por busca ou resposta derivada. |
| VOZ-01 e VOZ-02 — captura e origem | Separar canal de captura e canal da mesa; revalidar mapeamento após mudança ou reconexão. A origem configurada usa o participante da última atribuição persistida, sem autenticar quem fala; origem sem vínculo individual ou caminho técnico verificável não habilita comandos. |

Em todas as famílias, referência insuficiente exige esclarecimento; autorização ausente não concede acesso; cancelamento antes do efeito não persiste mudança e conflito não deve sobrescrever silenciosamente. As regras não definem um código de erro ou mecanismo de armazenamento.

Cada variante de criar, consultar, listar, alterar ou remover é uma operação conhecida com contrato tipado próprio, quando fizer sentido; não há autorização para CRUD ou alteração de campos arbitrários. Pessoas, papéis e equipes são reutilizáveis; a escala e o uso no evento não alteram automaticamente os cadastros de opções. A troca explicitamente solicitada de etapa aciona as configurações vinculadas, sem inventar configurações não vinculadas.

**Fluxo comum:** receber ator, operação e parâmetros tipados; resolver alvos inequívocos sem revelar dados não autorizados; o [executor](executor-operacoes.md) verifica ator, operação, instância e campos; consultar estado e revisão, validar efeitos e revalidar permissões, contexto, alvos e revisão antes do efeito, sem confirmação adicional. Persistir atomicamente quando aplicável e filtrar consultas. Ator ausente, permissão desconhecida, parâmetros ausentes ou referências ambíguas não geram ação; interação para esclarecimento é futura. Escopos de ACL, auditoria e erros precisam de definição; não há transação com a mesa presumida.

## Recorte experimental local: pessoa e equipe

O protótipo em memória `pessoas-equipes-memoria.js` foi removido por ser usado só por testes; este recorte ficou sem implementação na `main` e permanece como contrato pendente. O cadastro real de pessoas e equipes está em `src/aplicacao/operacoes/catalogo-gestao-cadastros.js` e `src/integracoes/cadastros-json.js`, sobre o domínio `src/dominio/pessoas/`. O recorte não altera o estado das variantes PES-01 a PES-05, que continuam `proposto_incompleto`.

**Representação técnica:** IDs são strings não vazias opacas, preservadas e comparadas exatamente, sensíveis a maiúsculas/minúsculas. IDs de pessoa e equipe devem ser únicos nos respectivos mapas do repositório. `codigo` da equipe não recebe restrição de unicidade, pois isso permanece pendente. Os IDs de papéis e equipamentos conhecidos são sementes explícitas de referência ao construir o repositório; uma referência fora dessas listas gera `ReferenceError` neste experimento. Isso não afirma a inexistência em outro armazenamento.

**Operações experimentais:**

- `criarPessoa` recebe os campos do contrato local de Pessoa, valida IDs de opções de papel/equipamento nas sementes, rejeita ID duplicado e grava após validação integral.
- `consultarPessoa` retorna uma cópia do cadastro ou `undefined` quando o ID não está no mapa local.
- `alterarPessoa` aceita somente `nome`; as opções cadastradas da pessoa usam as operações separadas `associarOpcaoPapel` e `associarOpcaoEquipamento`. Opção cadastrada não é papel ou equipamento habitual/ativo. Cada alteração retorna cópia e não muda participantes ou usos de evento.
- `criarEquipe` resolve as pessoas integrantes e IDs de papéis nas sementes, rejeita equipe com ID repetido e não compara papéis da equipe com opções da pessoa.
- `consultarEquipe` retorna cópia ou `undefined` no mapa local.
- `alterarEquipe` aceita `codigo`, `nome` e/ou `integrantes`; se `integrantes` for enviado, substitui integralmente a lista após validar todas as referências. Sem esse campo, a lista atual é preservada.
- `adicionarIntegrante` e `substituirPapeisHabituais` delegam as regras ao domínio; referência de pessoa precisa estar no repositório e referências de papel nas sementes.

Campos desconhecidos e atualizações sem campos são rejeitados. Valores são validados antes da gravação, assim falhas não deixam estado parcial no mapa. Erros deste recorte: `TypeError` para forma/tipo inválido, `RangeError` para ID duplicado, registro ausente ou mudança de domínio inválida e `ReferenceError` para referência não semeada. As leituras devolvem cópias para que alteração do resultado não modifique o repositório.

**Limites:** sem operações de remoção, listagem, revisão/concorrência, transação durável, ACL, auditoria ou interface. A referência existente é conhecida somente no conjunto de IDs passado ao construtor. A lista atual de equipe não é propagada a eventos, e papéis habituais não viram papéis efetivos. Este recorte não valida a existência de participante em escala nem autorização.

## Recorte experimental local: evento, participantes e usos

O protótipo em memória `eventos-memoria.js` (`RepositorioEventosMemoria`) foi removido por ser usado só por testes; este recorte ficou sem implementação na `main` e o nível de eventos volta a simulado. O contrato abaixo permanece como especificação pendente. O construtor recebe listas explícitas de IDs conhecidos em `{pessoas, equipes, papeis, equipamentos}`; cada lista ausente equivale a conjunto vazio. Estas sementes são o universo local de referências para esta instância, não uma afirmação sobre cadastros ou armazenamento externos.

`criarEvento` recebe `{id, codigo, nome, equipe?, participantes, usosEquipamento}`. `id`, `codigo` e `nome` são textos não vazios; `equipe` é opcional e, quando fornecida, deve estar semeada. `participantes` é uma lista de `{id, pessoa, papeis?}`: cada pessoa e papel deve estar semeado; papéis são lista distinta de IDs opacos e pode estar vazia. IDs de participantes são únicos dentro do evento no recorte. `usosEquipamento` é lista de `{id, equipamento, participante?}`; equipamento deve estar semeado, e `participante`, quando presente, precisa identificar participante incluído neste evento. Ausência de participante representa uso coletivo, preservando a forma do domínio. Participantes podem acumular vários papéis e vários usos; não se compara esses papéis com equipe habitual nem opções da pessoa.

A gravação ocorre somente após validar o evento e todas as referências e relações locais; IDs de evento são únicos no repositório. Consultas devolvem cópia ou `undefined`. Erros técnicos locais: `TypeError` para entrada de forma/tipo inválido, `RangeError` para IDs locais repetidos ou restrição de domínio, e `ReferenceError` para ID não semeado ou participante não incluído no evento. Nenhum recorte concede ACL ou autorização, autentica pessoas, resolve identidade, determina elegibilidade, prova presença, simultaneidade, conexão ou estado físico. Criação do evento não inicia evento, muda etapa ou aplica configuração. Persistência, alteração/remoção, transações, concorrência e reconciliação após reinício seguem pendentes.

## Recorte experimental: persistência de papel e pessoa/opções

`src/integracoes/persistencia-pessoas-sqlite.js` exporta `criarPersistenciaPessoasSQLite(db)` para conexão SQLite injetada, exclusivamente em memória e sem transação externa ativa. Na mesma conexão, compõe o schema experimental de equipamento chamando `criarPersistenciaEquipamentosSQLite(db)`; não recria nem duplica a tabela de equipamentos. A composição está acoplada às tabelas experimentais desse adapter e não define schema comum de produção. Os dois adapters abrem transações próprias por operação; não chamar suas operações dentro de uma transação do chamador ou da outra camada. A conexão é validada antes de criar tabelas, e o adapter não abre arquivo de banco.

O adapter cria tabelas provisórias `papel_local_experimental`, `pessoa_local_experimental`, `pessoa_opcao_papel_experimental` e `pessoa_opcao_equipamento_experimental`. IDs de papel e pessoa são chaves primárias textuais locais; código de papel não é único porque sua unicidade não foi definida. As tabelas de opções referenciam por FK pessoa e papel locais ou `equipamento_local_experimental` do adapter existente. Chaves e ordens locais preservam a ordem das listas na reidratação; opções não são papéis efetivos de evento nem concessões.

`cadastrarPapel({id,codigo,nome})` usa `criarPapel`; `consultarPapel(id)` retorna cópia ou `undefined`. `cadastrarPessoa({id,nome,papeis?,equipamentos?})` usa `criarPessoa`, aceita listas opcionais vazias ou múltiplas, exige que cada ID de papel tenha sido cadastrado neste adapter e cada equipamento tenha sido cadastrado no adapter composto, e grava pessoa/opções numa única transação. `consultarPessoa(id)` reidrata cópia com as listas na ordem gravada. `associarOpcaoPapel(pessoaId,papelId)` e `associarOpcaoEquipamento(pessoaId,equipamentoId)` validam pessoa e alvo existentes, rejeitam associação repetida e gravam atomicamente; a referência não demonstra elegibilidade, posse, uso atual nem ACL.

IDs de pessoa/papel/equipamento inexistentes geram `ReferenceError`; duplicidade de ID ou vínculo repetido gera `RangeError`; entrada inválida gera `TypeError`. FK permanece habilitada. Em qualquer falha de uma operação, rollback preserva ausência ou estado anterior de todos os registros dessa operação. Não há remoção, alteração, consulta de equipe, ACL/concessão, histórico, interface ou persistência em arquivo. Falhas de composição de schema, ausência da tabela de equipamento ou FK incompatível impedem inicialização/alteração sem tentar reparar tabelas externas. Estes nomes e constraints são somente experimentais.

Na inicialização e antes de cada consulta pública, o adapter executa `PRAGMA foreign_key_check` e falha fechado se houver órfãos no banco em memória. `consultarPessoa` também confirma que cada ID de papel e equipamento reidratado ainda aponta para um registro existente, protegendo contra alteração feita enquanto as FKs estavam desabilitadas. A validação de schema confere colunas, tipos, `NOT NULL`, chaves primárias, declarações de FK e os conjuntos de colunas únicos não parciais exigidos via `PRAGMA index_list` e `PRAGMA index_info`: `(id)` em papel e pessoa; `(pessoa_id,papel_id)` e `(pessoa_id,ordem)` em opção de papel; `(pessoa_id,equipamento_id)` e `(pessoa_id,ordem)` em opção de equipamento. A validação compara nomes e ordem exata de colunas e não interpreta SQL de constraints. Não comprova `CHECK`, collation nem integridade física completa. A criação de tabelas é feita com `CREATE TABLE IF NOT EXISTS`, sem transação única para todo o DDL; se a composição falhar por schema preexistente incompatível, podem restar tabelas experimentais parciais. Como o banco é somente em memória, descarte a conexão após erro de inicialização; não tente reutilizá-la como inicializada.

## Recorte experimental: persistência de equipe e integrantes

`src/integracoes/persistencia-equipes-sqlite.js` exporta `criarPersistenciaEquipesSQLite(db)`. O adapter compõe `criarPersistenciaPessoasSQLite(db)` na mesma conexão SQLite exclusivamente em memória, sem transação do chamador ativa. Não recria tabelas de pessoa, papel ou equipamento; consulta as origens cadastradas pelo adapter de pessoas. Os adapters de equipamento/pessoa e equipe mantêm transações próprias por operação; não aninhar uma operação dentro da transação de outro adapter.

O schema experimental acrescenta apenas `equipe_local_experimental`, `equipe_integrante_experimental` e `equipe_integrante_papel_experimental`. Equipe armazena `id`, `codigo` e `nome`; ID é chave única local e código não tem unicidade imposta. Integrantes são relações embutidas ordenadas no contexto da equipe, com chave composta `(equipe_id,pessoa_id)` e FKs para equipe e pessoa. Papéis habituais são linhas da relação composta `(equipe_id,pessoa_id,papel_id)`, com FK para o integrante e para papel. Nenhuma FK define cascata; não há operação de exclusão neste recorte.

`criarEquipe({id,codigo,nome,integrantes?})` usa `criarEquipe` do domínio, permite lista vazia e valida todas as pessoas e papéis pelas consultas do adapter composto antes de inserir. O vínculo aceita papéis múltiplos e vazios, sem comparar com opções da pessoa. `consultarEquipe(id)` reidrata os objetos embutidos e preserva a ordem; `adicionarIntegrante(equipeId,pessoaId,papeis?)` e `substituirPapeisHabituais(equipeId,pessoaId,papeis)` validam origem e aplicam comportamento do domínio dentro de uma única transação por chamada. Duplicidade de pessoa no mesmo time e de papel no vínculo é rejeitada; códigos iguais em equipes distintas não são proibidos.

Pessoa ou papel inexistente gera `ReferenceError`; IDs/vínculos repetidos ou pessoa não integrante ao substituir papéis geram `RangeError`; forma/campo inválido gera `TypeError`. Qualquer falha faz rollback da equipe e de todas as relações escritas naquela chamada. Leitura retorna cópias. A composição não propaga alterações da equipe à escala de eventos e não concede ACL; persistência em arquivo, exclusões/cascatas, concorrência e integração com eventos continuam pendentes. Estas tabelas são provisórias, não schema definitivo.

Na inicialização, a composição também confirma os índices únicos não parciais necessários usando introspecção (`PRAGMA index_list` e `PRAGMA index_info`), comparando os nomes e a ordem exata das colunas: `(id)` em equipe; `(equipe_id,pessoa_id)` e `(equipe_id,ordem)` em integrante; `(equipe_id,pessoa_id,papel_id)` e `(equipe_id,pessoa_id,ordem)` em papel do integrante. SQL de schema não é analisado para inferir `UNIQUE`; índices parciais ou índices sobre expressões não satisfazem o contrato. Isso não verifica `CHECK`, collation nem integridade física completa. DDL preexistente incompatível pode deixar tabelas experimentais parciais; descarte a conexão em memória após falha de inicialização.

## Recorte experimental: persistência local de evento, participantes e usos

`src/integracoes/persistencia-eventos-sqlite.js` exporta `criarPersistenciaEventosSQLite(db)`. Inicializa por composição os adapters de equipamento, pessoa/papel e equipe na mesma conexão SQLite exclusivamente em memória; não duplica essas tabelas. A conexão deve estar fora de transação no momento da composição. Cada criação de evento e todas as suas associações usa uma única transação SQLite.

O recorte aceita `criarEvento({id, participantes?, usosEquipamento?})`. Por ainda estarem pendentes os requisitos de obrigatoriedade e formato do código/nome/status e associação de equipe do evento, o objeto técnico local usa somente um ID opaco não vazio para identificar o evento; isso não decide o contrato completo de Evento. Participantes usam os campos `id`, `evento`, `pessoa`, `papeis`; usos usam `id`, `evento`, `equipamento` e, quando individual, `participante`. Coleções podem ser vazias. Campos desconhecidos são rejeitados. IDs são comparados exatamente e devem ser únicos entre participantes do evento e entre usos do evento; não se impõe unicidade por pessoa/equipamento, nem relação com equipe ou opções/hábitos.

As tabelas experimentais próprias são `evento_local_experimental`, `evento_participante_experimental`, `evento_participante_papel_experimental` e `evento_uso_equipamento_experimental`. FKs apontam para pessoa, papel, equipamento e evento existentes nos schemas compostos. O vínculo de participante individual no uso é uma FK composta `(evento_id, participante_id)` para o participante do mesmo evento; uso coletivo armazena participante nulo. Uma criação inválida, referência ausente ou falha em qualquer inserção reverte evento e todas as associações. A consulta retorna cópias. Não há operação de edição, histórico, cascata, estado, etapas, equipe escalada, ACL nem ação física. As tabelas e a API são protótipos locais, não schema de produção.

`registrarUltimoEvento(id)` grava a referência do último evento selecionado pelo fluxo chamador e retorna o ID. O registro é somente uma declaração do chamador de que a ativação já foi concluída; esta operação não ativa evento, não autoriza nem valida essa ativação. Só aceita evento existente (`ReferenceError` caso contrário) e substitui a referência anterior. `consultarUltimoEvento()` retorna o ID selecionado ou `undefined` quando não há seleção; corrupção da referência ou órfãos fazem a consulta falhar fechado, sem escolher outro evento. O seletor é uma linha experimental única, com FK para evento. Em memória dura apenas o tempo da conexão; a fábrica de arquivo experimental permite fechamento e reabertura testados, sem prova de recuperação em falha de energia.

`excluirEvento(id)` é uma operação experimental adicional: exige ID textual não vazio, retorna `false` sem alterações quando o evento não existe e `true` quando o exclui. Em uma única transação, remove explicitamente a seleção se apontar para o evento, usos atuais, papéis da escala, participantes e por último o evento; qualquer falha desfaz todas as remoções e a mudança de seleção. Não seleciona outro evento nem exclui pessoas, papéis, equipamentos ou equipes. A conexão mantém FKs habilitadas sem `ON DELETE CASCADE`.

Na inicialização, o adapter confere as tuplas UNIQUE exigidas das quatro tabelas via `PRAGMA index_list`/`index_info`, incluindo ordem exata de colunas e rejeitando índices parciais ou de expressão. A verificação de FKs preserva o agrupamento real (`id` e `seq` do `foreign_key_list`), tabela referenciada e pares de colunas; assim, as relações `(evento_id,participante_id)` não podem ser substituídas por FKs independentes. Não se interpreta o SQL de schema para inferir `CHECK`: `ordem` é verificada como inteiro seguro não negativo ao reidratar e valores inválidos fazem a consulta falhar fechado, mas SQL direto contra a conexão pode gravar valores proibidos antes da leitura. DDL com `CREATE TABLE IF NOT EXISTS` não é uma única transação; erro de schema preexistente pode deixar tabelas experimentais parciais. Descarte a conexão exclusivamente em memória após falha de inicialização.

Os critérios abaixo são requisitos para testes futuros, no [formato de caso de uso](formato-caso-uso.md). Cada caso está `proposto_incompleto`; variantes ainda precisam de parâmetros, erros e políticas executáveis. As regras de exclusão com vínculos não permitem presumir cascata. Dados ausentes não comprovam estado, presença ou identidade.

## Gestão pela CLI (M2, simulado)

A CLI expõe, no catálogo comum, os grupos `papel`, `pessoa`, `equipe`, `equipamento` e `evento` sobre o banco local em arquivo.

- **Cadastrar, consultar, listar** (a listagem de eventos devolve os identificadores). `pessoa listar` e `equipamento listar` mostram só os ativos; `--inativas` e `--inativos` incluem os demais.
- **Atualizar:** papel (código e nome), pessoa (nome), equipe (código e nome), equipamento (nome e tipo) e porta de equipamento (`atualizar-porta`: nome e função de áudio).
- **Opções (PU-15):** `pessoa associar-papel|remover-papel|associar-equipamento|remover-equipamento`.
- **Equipe:** `adicionar-integrante` (papel habitual opcional), `remover-integrante`, `excluir`.
- **Evento:** `criar` (participante opcional), `adicionar-participante`, `remover-participante`, `adicionar-equipamento` (pessoa da escala opcional), `remover-equipamento`, `selecionar`, `atual`, `encerrar` e `ocorrencia criar|alterar|remover|listar` ([calendário](../dominio/eventos/calendario.md#operações-de-catálogo)) e `excluir`.
- **Inativar (PU-22):** pessoa e equipamento não são excluídos. `pessoa inativar|reativar` e `equipamento inativar|reativar` mantêm o cadastro e os eventos existentes, e a pessoa ou o equipamento inativo deixa de ser oferecido em novos eventos, equipes e associações de equipamento (a operação é recusada). Remover alguém de um evento (`evento remover-participante`) não a exclui nem inativa: só deixa de participar daquele evento; os usos de equipamento que a citavam ficam sem participante, e o equipamento pode receber outro dono depois.
- **Excluir (PU-14):** papel, equipe e evento. A exclusão esvazia os vínculos e não apaga outras entidades. Papel: sai das opções, dos integrantes de equipe e dos participantes de evento. Equipe e evento removem apenas o que possuem.
- Recusas do domínio (duplicidade, referência inexistente, valor inválido, pessoa ou equipamento inativo) concluem com 1 sem alterar dados; consulta ou exclusão ausente devolve `nao_encontrado`.

**Sem ACL na gestão pela CLI.** A CLI local é o canal administrativo (administração por CMD, PU-16): basta a identidade do [terminal local](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador), e as operações de gestão não passam pela ACL de perfis. O primeiro administrador nasce no script de instalação (ver [gestão de acesso](../dominio/acesso/gestao-acesso.md)). As operações de mesa seguem sempre pela ACL persistida. Não há autenticação administrativa. Código: [catálogo de gestão](../../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js).

## Inventário de variantes e contratos pendentes

Esta tabela desdobra os 15 IDs estáveis em operações conhecidas ou candidatas explícitas. Os verbos não significam que todas as variantes estejam liberadas: `proposto_incompleto` é o estado de cada linha. Referências a campos abaixo são tipos conceituais dos contratos indicados, não tipos executáveis. Onde o contrato não define um campo obrigatório, formato, cardinalidade ou erro, isso permanece pendente.

Todas as linhas passam pelo fluxo comum e pelo [executor](executor-operacoes.md): ator resolvido fora dos parâmetros, autorização separada para ler, alterar campo ou executar comando, omissão de campos sem acesso, revisão aplicável e revalidação antes do efeito. Para voz, o ator decorre da atribuição persistida, sem autenticação do falante. Não se solicita confirmação adicional. Negação, alvo ambíguo, autorização desconhecida ou revisão obsoleta não autorizam efeito. Alteração local deve manter integridade; não se presume transação com mesa ou efeito físico.

### Pessoas e cadastros reutilizáveis

| ID / variante | Entrada conceitual e pré-condições | Autorização, revisão e confirmação | Efeito, resultado e erros a distinguir | Teste previsto e lacuna / próximo passo |
| --- | --- | --- | --- | --- |
| PES-01 criar pessoa | `nome: texto`; identificador interno não especificado. Nome e obrigatoriedade pendentes. | Permissão de criação e de cada campo; revisão de unicidade/estado não definida; sem confirmação adicional. | Cria somente cadastro local. Retorna pessoa ou falha; não deduz identidade pelo nome. | Nome ausente/inválido, duplicidade, negação e persistência falha. Definir ID, campos obrigatórios, limites e duplicidade. |
| PES-01 consultar pessoa | Referência inequívoca da pessoa; campos pedidos explícitos. | Leitura da instância e de cada campo; revisão de leitura conforme repositório; sem confirmação adicional. | Retorna campos autorizados e omite os demais; ausente, ambíguo, negado ou indisponível são resultados distintos. | Campo restrito, referência ausente/ambígua, negação. Definir identificador e indicação de campos omitidos. |
| PES-01 listar pessoas | Filtros tipados; contrato atual não define filtros/paginação. | Autorizar coleção, filtros e campos retornados; revisão/snapshot e confirmação não definidos. | Retorna somente registros/campos permitidos, nunca busca irrestrita por inferência. | Busca indireta sem vazamento, filtro inválido, negação. Definir filtros, ordenação, paginação e consistência. |
| PES-01 corrigir pessoa | Referência, campos explicitamente alteráveis (conhecido: `nome: texto`) e revisão do cadastro. | Autorizar alteração por campo; revalidar revisão antes de gravar; sem confirmação adicional. | Atualiza apenas campos registrados; conflito não sobrescreve silenciosamente. | Campo arbitrário, nome inválido, revisão concorrente, negação/falha. Definir identidade, validação e atomicidade. |
| PES-01 remover pessoa | Referência e revisão; enumerar vínculos com equipe, evento e equipamento. | Autorizar remoção e efeitos, revalidar revisão; sem confirmação adicional. | Remove pessoa e vínculos; limpa as referências afetadas, sem excluir as entidades relacionadas. | Testar múltiplos vínculos, autorização, conflito e falha atômica; definir representação vazia em relações obrigatórias e tratamento de objetos dependentes. |
| PES-02 consultar opções | Referência de pessoa; opções cadastradas de `modelo.papel` e/ou `modelo.equipamento`. | Autorizar leitura da pessoa, associação e alvos; revisão da origem; sem inferir permissões. | Retorna as opções cadastradas; não indica escala/uso atual, papel habitual na equipe ou propriedade. | Referência ausente, alvo restrito, negação. Definir IDs e forma da associação. |
| PES-02 associar opção de papel | Pessoa e referência existente a papel; cardinalidade/duplicidade pendentes. | Autorizar associação e alvos; revisão aplicável; sem confirmação. | Registra uma opção de papel que a pessoa pode assumir; não a ativa no evento nem concede ACL. | Par repetido, papel inexistente, conflito e negação. Definir duplicidade e formato persistido. |
| PES-02 desassociar opção de papel | Pessoa, opção de papel associada e revisão. | Autorizar remoção da opção; revalidar associação; sem confirmação adicional. | Remove somente a opção cadastrada; não remove o papel, papéis efetivos em eventos ou papéis habituais de equipe. | Ausente, vínculo alterado, negação. Definir comportamento idempotente e efeitos sobre outros vínculos. |
| PES-02 associar opção de equipamento | Pessoa e referência de equipamento; sem equivalência a titularidade. | Autorizar associação e alvos; revisão aplicável; sem confirmação. | Registra um equipamento que a pessoa pode usar como opção; não prova posse ou uso atual. | Equipamento inexistente, duplicado, negação/conflito. Definir duplicidade e formato persistido. |
| PES-02 desassociar opção de equipamento | Pessoa, opção de equipamento associada e revisão. | Autorizar remoção da opção; verificar usos de evento afetados; sem confirmação adicional. | Remove só a opção cadastral sem alterar usos atuais de evento ou associação habitual da equipe. | Referência ausente, uso concomitante, conflito. Definir retenção e impacto em eventos. |
| PES-03 criar papel | `codigo: texto`, `nome: texto`; `acessos` é visão de regras, não permissão implícita. Obrigatoriedade/formato pendentes. | Autorizar criação e campos; regra ACL não nasce apenas pelo nome; revisão de unicidade pendente; sem confirmação adicional. | Cria papel reutilizável sem conceder acesso automaticamente. | Código inválido/duplicado, negação/falha. Definir ID, formato e unicidade. |
| PES-03 consultar papel | Referência inequívoca e campos autorizados. | Autorizar leitura do papel e de regras acessíveis; revisão conforme persistência. | Retorna dados permitidos; papel não revela campos de regra sem autorização. | Campo/regra restrita, papel ausente, negação. Definir ID e projeção de `acessos`. |
| PES-03 listar papéis | Filtros explícitos; filtros e paginação pendentes. | Autorizar coleção e campos; revisão/snapshot pendentes. | Retorna papéis visíveis, sem inferir direitos a partir da listagem. | Filtro inválido, dados restritos, negação. Definir critérios de busca e paginação. |
| PES-03 alterar papel | Referência, `codigo`/`nome` e campos explicitamente autorizados, revisão. | Autorizar cada campo; alterações de regras encaminhadas a AC-01; revalidar revisão. | Atualiza cadastro; não reescreve vínculos ou privilégios por suposição. | Código duplicado, campo não permitido, conflito. Definir imutabilidade, histórico e vínculos impactados. |
| PES-03 remover papel | Referência e revisão; verificar pessoa, equipe, evento e regras vinculadas. | Autorizar remoção e ler dependências; confirmação/retenção pendentes. | Sem cascata nem remoção implícita de permissões ou referências. | Papel em uso, regra associada, conflito/negação. Definir bloqueio, inativação ou retenção. |
| PES-04 criar equipe | `codigo: texto`, `nome: texto`; `integrantes[]` embutidos com `pessoa` e `papeis[]`; obrigatoriedade pendente. | Autorizar equipe e cada integrante/referência; revisão de existência/duplicidade; sem confirmação adicional. | Cria cadastro habitual; escala de evento não é criada automaticamente. | Pessoa/papel inexistente, duplicidade, negação/falha. Definir ID, campos obrigatórios e atomicidade das referências. |
| PES-04 consultar equipe | Referência inequívoca e campos solicitados. | Leitura de equipe, integrantes e papéis campo a campo; revisão de cadastro. | Retorna apenas relações autorizadas; não garante escala atual. | Integrante/campo restrito, referência ausente, negação. Definir ID e projeções. |
| PES-04 listar equipes | Filtros/paginação ainda não definidos. | Autorizar coleção, filtros e dados retornados; revisão/snapshot pendentes. | Lista somente equipes e campos visíveis. | Busca indireta, filtro inválido, negação. Definir filtros, ordenação e paginação. |
| PES-04 alterar equipe | Referência, `codigo`, `nome` e/ou coleção `integrantes[]` com `pessoa` e `papeis[]`; revisão. | Autorizar por campo e relação; revalidar membros e revisão; sem confirmação adicional. | Altera cadastro habitual; não propaga à escala existente. | Referência inválida, duplicidade, conflito. Definir alteração parcial/substituição de coleção e efeito temporal. |
| PES-04 remover equipe | Referência e revisão; eventos relacionados devem ser consultados. | Autorizar remoção e dependências; retenção pendente; sem confirmação adicional. | Não remove eventos nem escalas; bloqueio/cascata não definidos. | Equipe em uso, evento ativo, concorrência. Definir política de exclusão e referência histórica. |
| PES-05 consultar composição/papéis | Equipe e, opcionalmente, pessoa; `integrantes[].pessoa` e `integrantes[].papeis[]`. | Autorizar equipe, pessoa, papéis e relações; revisão de cada recurso. | Retorna composição habitual; não equivale a participante efetivo nem ACL. | Pessoa fora da equipe, campos restritos, negação. Definir projeção e consistência da consulta. |
| PES-05 incluir integrante | Equipe, pessoa existente, conjunto de papéis habituais e revisão; cardinalidades pendentes. | Autorizar alteração da equipe e vínculo e leitura dos alvos; revalidar revisão; sem confirmação adicional. | Registra integrante no cadastro da equipe. | Pessoa/papel inválido, repetição, negação/conflito. Definir duplicidade e relação entre papéis possíveis e habituais. |
| PES-05 alterar papéis habituais | Equipe, pessoa integrante, `papeis[]` e revisão. | Autorizar relação e referências; revisão equipe/pessoa; sem confirmação adicional. | Substitui/ajusta papéis habituais conforme operação ainda a definir; não altera escala. | Papel inválido, concorrência, campo não autorizado. Definir semântica de substituição versus adição e cardinalidade. |
| PES-05 remover integrante | Equipe, pessoa integrante e revisão. | Autorizar remoção do vínculo; verificar dependências; sem confirmação adicional. | Remove composição habitual somente; eventos existentes preservados. | Integrante ausente, uso da equipe em evento, conflito. Definir remoção idempotente e histórico. |
| PES-06 consultar vínculo/listar presets da pessoa | Pessoa; vínculo contém `preset` e `observacao` opcional. | Autorizar leitura de pessoa, vínculo e preset; revisão local e externa quando disponível. | Retorna vínculos, não conteúdo necessariamente disponível; indisponibilidade externa não é ausência. | Preset externo indisponível, negação, vínculo ausente. Definir paginação e referência externa. |
| PES-06 associar preset | `pessoa`, `preset` existentes e `observacao?: texto`; revisão. Par não duplicado. | Autorizar pessoa, preset e associação; revalidar revisão; sem confirmação adicional. | Cria vínculo; não aplica preset (MESA-29 é pedido separado) nem concede acesso. | Par duplicado, referência externa indisponível, negação/conflito. Definir revisão e persistência do vínculo. |
| PES-06 desassociar preset | Pessoa, preset/vínculo e revisão. | Autorizar remoção do vínculo; revalidar referência e estado; sem confirmação adicional. | Remove apenas associação; preserva preset e recurso externo. | Vínculo ausente/alterado, referência indisponível, negação. Definir idempotência e política de exclusão de alvos. |

### Eventos e escala

| ID / variante | Entrada conceitual e pré-condições | Autorização, revisão e confirmação | Efeito, resultado e erros a distinguir | Teste previsto e lacuna / próximo passo |
| --- | --- | --- | --- | --- |
| EVT-01 criar evento | `codigo: texto`, `nome: texto`, `equipe?: referencia modelo.equipe`; participantes, estado, usos e etapas têm contratos próprios. Campos/data/equipes pendentes. | Autorizar criação/campos/referências; revisar referências; sem confirmação adicional. | Cria cadastro, não inicia evento nem aplica configuração de mesa. | Referência inválida, duplicidade, negação/falha. Definir ID, data, campos obrigatórios e cardinalidade. |
| EVT-01 consultar evento | Referência e campos explicitamente pedidos: equipe, participantes, status, usos, etapas conforme autorização. | Autorizar instância e cada campo/relação; revisão; sem confirmação adicional. | Retorna visão autorizada; sessão legada não é equivalente automática. | Campos restritos, ausente/ambíguo, negação. Definir ID e leituras de relações. |
| EVT-01 listar eventos | Filtros e paginação pendentes; evitar incluir dados relacionais sem autorização. | Autorizar coleção, filtros e campos; revisão/snapshot pendente. | Lista eventos visíveis, sem projetar presença/estado físico. | Busca indireta, filtro inválido, negação. Definir filtros, ordenação e escopo de resultados. |
| EVT-01 corrigir evento | Referência, campos `codigo`, `nome`, `equipe` ou outros explicitamente permitidos e revisão. | Autorizar cada campo/relação; revalidar revisão e destino; sem confirmação adicional. | Atualiza cadastro, sem mudar escala/etapas/mesa por presunção. | Equipe inválida, conflito, campo proibido. Definir campos alteráveis e propagação. |
| EVT-01 remover evento | Referência e revisão; identificar participantes, usos, etapas e vínculos. | Autorizar remoção e efeitos; revalidar, sem confirmação adicional. | Remove evento e seus vínculos; limpa as referências afetadas sem excluir pessoas, equipamentos ou mesa. Não altera a mesa física. | Testar referências, negação, conflito e falha local; definir representação de vazio, objetos subordinados e retenção. |
| EVT-02 associar equipe ao evento | Evento, `equipe: referencia modelo.equipe` e revisão. | Autorizar evento e referência; revisão dos dois recursos; sem confirmação adicional. | Associa equipe; inicialização da escala é decisão separada. | Equipe ausente, conflito, evento já escalado. Definir quantidade/cardinalidade e se associação pode ser alterada. |
| EVT-02 consultar escala | Evento e participantes associados; participante tem `pessoa` e `papeis[]`. | Autorizar evento, participante, pessoa, papéis e campos; revisão; ocultar dados restritos. | Retorna escala corrente cadastrada, não presença ou identidade física. | Participante de outro evento, campo restrito, negação. Definir projeção e semântica de ausência. |
| EVT-02 incluir participante | Evento, pessoa existente e `papeis[]`; origem/equipe opcional conforme regra pendente; revisão. | Autorizar evento, associação, pessoa e papéis; revalidar referências/revisão; sem confirmação adicional. | Cria escala específica; não altera cadastro habitual nem prova presença. | Pessoa inválida, duplicidade, papel inválido, negação. Definir convidado, unicidade e papéis aceitos. |
| EVT-02 alterar papéis do participante | Participante/evento, conjunto `papeis[]`, revisão. | Alteração de acesso solicitada explicitamente por perfil superior autorizado; revalidar ACL; sem confirmação adicional. | Atualiza papéis efetivos no evento; concessões aplicáveis se acumulam. A etapa não altera os papéis. | Papel inválido, concorrência/revogação, acesso negado. Definir hierarquia, elegibilidade e mecanismo para reavaliar ações pendentes. |
| EVT-02 substituir participante | Evento, participante antigo, nova pessoa e papéis, revisão. | Autorizar remoção/inclusão e ambos os alvos; sem confirmação adicional; revalidar antes de gravar. | Alteração de escala; não muda equipe nem pessoa habitual. Atomicidade da troca pendente. | Cancelamento, alvo errado, revisão concorrente, referência inválida. Definir substituição atômica, retenção e usos de equipamento. |
| EVT-02 remover participante | Evento, participante e revisão; conferir etapas e usos de equipamento ligados. | Autorizar vínculo e dependências; sem confirmação adicional; revalidar. | Remove escala só se política permitir; não remove pessoa nem uso implicitamente. | Participante em etapa/uso, negação/conflito. Definir bloqueio e efeitos em dependências. |
| EVT-03 consultar estado | Evento e campo `status: referencia a estado configurável`. Catálogo não fixo. | Autorizar leitura do estado e instância; revisão. | Retorna estado cadastrado; ausente/desconhecido não significa estado padrão. | Estado desconhecido, leitura negada, evento ausente. Definir catálogo e representação. |
| EVT-03 solicitar transição | Evento, estado origem/destino, contexto e revisão; transição ainda não especificada. | Autorizar transição tipada e alvo; revalidar estado, contexto e ACL; sem confirmação adicional. | Persiste estado só após regra definida; não troca etapa nem aplica mesa. | Transição inválida, estado desconhecido, revogação/conflito, cancelamento. Definir ciclo de vida, estados e transições. |
| EVT-04 criar etapa | Evento, `nome: texto`, `participantes[]` e `configuracoesMesa[]` opcionais/pendentes; revisão. | Autorizar evento, campos e referências; sem confirmação adicional. | Cria etapa subordinada; configurar referência não carrega/aplica configuração. | Participante de outro evento, referência inexistente, negação. Definir ID, ordem, obrigatoriedade e cardinalidade. |
| EVT-04 consultar/listar etapas | Evento e referência/coleção de `etapa_evento`; campos solicitados. | Autorizar evento, etapa, participantes e configuração referenciada; revisão. | Retorna dados permitidos, sem inferir etapa ativa/presença. | Relação restrita, etapa ausente, negação. Definir ordenação e etapa ativa. |
| EVT-04 alterar etapa | Etapa/evento, `nome`, `participantes[]` e/ou `configuracoesMesa[]` e revisão. | Autorizar campo e relações; revalidar pertencimento e revisão; sem confirmação adicional. | Atualiza associação cadastral; não ativa etapa nem mesa. | Participante de outro evento, config ausente, conflito. Definir patch/coleção e referência permitida. |
| EVT-04 remover etapa | Evento, etapa e revisão; verificar etapa ativa e vínculos. | Autorizar remoção/dependências; confirmação e bloqueio pendentes. | Sem cascata ou recall presumido. | Etapa ativa, referência em uso, negação/conflito. Definir regra de remoção e histórico. |
| EVT-05 ativar/trocar etapa | Pedido explícito, evento, etapa destino, vínculos de configuração e revisão aplicável. | Autorizar transição e cada aplicação vinculada; revalidar estado e capacidade; sem confirmação adicional. | Solicita troca e aplicação de cue/snapshot vinculado quando houver e for suportado; não reescreve a ACL, e a nova etapa limita o alcance dela. Envio não comprova efeito. | Testar etapa sem vínculo, recall suportado/indisponível, ACL, conflito e falha parcial. Definir ordem, estado ativo e recuperação em falha. |

### Acesso e voz

| ID / variante | Entrada conceitual e pré-condições | Autorização, revisão e confirmação | Efeito, resultado e erros a distinguir | Teste previsto e lacuna / próximo passo |
| --- | --- | --- | --- | --- |
| AC-01 consultar/listar permissões | Permissão: `codigo`, `nome`, `categoria` (campo/comando), `acao` (ler/alterar/executar), `campo` ou referência de operação. Filtros pendentes. | Ator com autoridade administrativa aplicável; para voz usa-se atribuição persistida sem autenticar falante; proteger leitura e revisão. | Retorna dados autorizados; papel existente não é concessão. | Campo/operação inválida, dado restrito, acesso negado. Definir vínculo administrativo por interface, ID e catálogo. |
| AC-01 criar/alterar/remover permissão | Campos tipados acima; remoção exige verificar regras referenciadoras; formato e revisão pendentes. | Autorizar administração de ACL sem depender da regra que se está alterando; confirmação/recovery pendentes; reavaliar direitos antes de efeito. | Altera definição de permissão; não atribui papel/regra por si. Sem cascata presumida. | Operação/campo inválido, perda de acesso, regra vinculada, conflito/falha. Definir proteção contra lockout, unicidade e lifecycle. |
| AC-01 consultar/listar regras | `papel`, `permissao`, `contexto`, `escopo`; obrigatoriedade e formato pendentes. | Proteger leitura administrativa; revalidar contexto e revisão; resultados sem vazamento. | Retorna regra visível; não executa autorização como efeito colateral. | Referência desconhecida, escopo inválido, negação. Definir consultas e projeções. |
| AC-01 criar/alterar/remover regra | Papel e permissão são referências; contexto e escopo ainda indefinidos. | Alteração explicitamente solicitada por perfil superior autorizado; revisão e sem confirmação adicional; avaliar revogação. | Persiste concessão conhecida após contrato; não existe regra de negação explícita. | Regra malformada, perda de acesso, modificação concorrente. Definir hierarquia, delegação, escopo e recuperação. |
| AC-02 consultar campo | Identidade/origem verificável, entidade/alvo, campo(s), contexto e revisão. | Avaliar leitura individualmente para instância/campo; autorização desconhecida nega; confirmação não substitui ACL. | Retorna só valor autorizado; negar ou esclarecer sem vazamento. | Identidade ausente, campo negado, busca indireta, revisão/revogação. Definir identidade, projeção e erro sanitizado. |
| AC-02 alterar campo | Operação registrada, alvo, parâmetros fechados, campos e revisão. | Avaliar alteração distinta de leitura; revalidar ACL e revisão antes de persistir; confirmação vinculada a ator/alvo/parâmetros quando exigida. | Despacha caso tipado, não PATCH arbitrário; estados: persistido, negado, conflito ou falha, contrato final pendente. | Campo extra, cancelamento, ACL revogada, concorrência/falha. Definir catálogo, transação e códigos de erro. |
| AC-02 executar comando | ID de comando registrado, alvo, parâmetros tipados, contexto e confirmação quando aplicável; texto/LLM não é identidade. | Permissão de execução separada; revalidar identidade, autorização, alvo e capacidade imediatamente antes do despacho. | Encaminha operação conhecida; para mesa distingue enviado de observado/desconhecido. | Operação desconhecida, confirmação inadequada, cancelamento, revogação, falha de adapter. Definir identidade/capacidade e cobertura de todos os pontos de entrada. |
| VOZ-01 consultar entradas | Referência ou listagem fornecida por origem/provider: `identificador`, `nome`, `tipo`, `canais[]`, `equipamento?`, `provider?`. Identificador estável pendente. | Autorizar origem e campos; revisão/configuração da origem; acesso remoto exige política própria. | Retorna informação observada/configurada; indisponível não significa silêncio ou inexistência. | Provider indisponível, identidade instável, negação. Definir suporte, identidade, autenticação e persistência. |
| VOZ-01 consultar/configurar canais | `entrada`, `identificador`, `nome?`, `canalMesa?`; número/índice pode variar por origem/driver. | Autorizar leitura/alteração do mapeamento; revisão do driver, roteamento e origem; confirmação conforme impacto/política. | Configura referência/mapeamento conhecido; não comprova caminho nem associa falante. | Canal renumerado, mapeamento incerto, provider falho, conflito. Definir identidade estável e evidência do mapeamento. |
| VOZ-01 iniciar/parar captura (se suportado) | Entrada/provider/canal e capacidade do adapter; contrato não registra operação de captura executável. | ACL e consentimento/confirmacão para captura ainda precisam de definição; revisão da origem imediatamente antes. | Sem suporte comprovado, não despachar; retorno indisponível/indeterminado. Captura não autentica. | Falha provider, cancelamento, dispositivo alterado. Próximo passo: definir se é variante do caso e investigar suporte real antes de expor. |
| VOZ-02 consultar origem/configuração | Evento; interface comum `comandosHabilitados:boolean`; implementação microfone contém `usoEquipamento` e `canalCaptura`. | Autorizar evento, origem e campos; revisão dos vínculos; nenhum campo comprova falante. | Retorna estado configurado e evidência/limitação, não identidade. | Origem ausente, vínculo desatualizado, negação. Definir ID, persistência, origem discriminada e revisão. |
| VOZ-02 criar/vincular origem de microfone | Evento, um `usoEquipamento` no mesmo evento com participante individual/equipamento microfone e `canalCaptura` com caminho verificável; `comandosHabilitados` inicial pendente. | Autorizar evento, uso, canal e campos; revalidar uso, patch/driver/mapeamento; sem confirmação adicional. | Registra origem; habilitação não autentica usuário nem concede permissão. Uso coletivo não habilita comandos no recorte inicial. | Uso coletivo, pessoa ausente, evento/caminho divergente, ambiguidade. Definir identidade da origem, estado inicial e evidência atualizada. |
| VOZ-02 habilitar/desabilitar comandos | Origem/evento, booleano `comandosHabilitados`, vínculos e revisão. | Autorizar alteração; revalidar vínculo individual, canal e ACL antes de processar; confirmação/política pendentes. | `false` impede comandos; `true` habilita verificações posteriores. Ator é o atribuído, sem autenticar quem fala; atribuição não concede permissão por si. | Falante diferente do atribuído, vínculo removido, permissão revogada, concorrência. Definir confirmação, expiração e revalidação por comando. |
| VOZ-02 alterar/remover vínculo de origem | Origem/evento e novo uso/canal ou remoção, revisão; lifecycle/remoção ainda não definido. | Autorizar cada vínculo e efeito; revalidar; sem confirmação adicional. | Troca invalida conclusões antigas; remoção não apaga uso/equipamento/canal. | Origem em processamento, canal inválido, conflito/cancelamento. Definir exclusão, concorrência e tratamento de pedidos em curso. |

O inventário acima cobre todas as famílias e IDs já presentes neste documento, incluindo a associação PES-06 acrescentada ao plano e operações de entrada/captura como candidatas condicionais. As linhas que dependem de identidade, ACL, confirmação, suporte de provider ou capacidade ainda não definida permanecem bloqueadas para exposição executável. O próximo passo geral é fechar os contratos tipados e as políticas de identidade, autorização, erros, revisões e confirmação por variante, então planejar testes simulados; esta revisão não executou testes nem investigação externa.

### Classificação das pendências por variante — 27/11/2026

As 59 linhas do inventário preservam entradas, efeitos e testes próprios. A classificação seguinte agrupa somente a origem dos pontos ainda abertos: **negócio** exige decisão de comportamento; **contrato** exige representação, tratamento de erros ou concorrência antes da implementação; **evidência** exige verificar integração ou equipamento. Consulta omite campos sem concessão; revalidar autorização e exigir confirmação apenas onde a política determinar. O nome de uma pessoa não a autentica; para voz, usar a atribuição persistida conforme ACL, sem autenticar falante.

| Variantes examinadas | Dependência, impacto e próximo passo |
| --- | --- |
| PES-01 criar, corrigir | Negócio: obrigatoriedade, limites e duplicidade; contrato: identidade e atualização atômica. Sem essas regras não definir cadastro válido nem prevenção de sobrescrita. |
| PES-01 consultar, listar | Negócio: divulgação de existência e uso de filtros restritos; contrato: identificação, paginação e projeção. Campos não autorizados são omitidos. |
| PES-01 remover | Negócio: bloqueio, retenção e vínculos; contrato: revisão local. Não inferir cascata nem histórico. |
| PES-02 consultar, associar e desassociar opções de papel/equipamento | Negócio decidido: listas registram opções que a pessoa pode assumir ou usar; não representam uso atual nem papéis habituais da equipe. Contrato: identidade, cardinalidade e idempotência das variantes completas permanecem pendentes; neste recorte local, inclusão de opção existe, sem desassociação implementada. |
| PES-03 criar, alterar, remover | Negócio: unicidade, edição e efeitos sobre referências; contrato: identidade e concorrência. Criar papel não cria concessão por si só. |
| PES-03 consultar, listar | Negócio: visibilidade de regras e critérios de busca; contrato: identidade, projeção e paginação. Não expor regras ACL sem permissão de leitura. |
| PES-04 criar, alterar, remover; PES-05 incluir, alterar papéis e remover integrante | Negócio: elegibilidade, duplicidade, alteração de coleção e dependências; contrato: identidade e atomicidade. Alterar cadastro da equipe não altera escala existente automaticamente. |
| PES-04 consultar e listar; PES-05 consultar composição | Negócio: visibilidade de integrante e papéis, inclusive filtros; contrato: projeção e consistência. Não equiparar composição habitual à escala atual. |
| PES-06 consultar, associar, desassociar preset | Negócio: duplicidade, retirada e dependências; contrato: identidade e persistência do vínculo. Evidência: acesso ao recurso externo; indisponibilidade não é exclusão e associação não aplica preset. |
| EVT-01 criar, corrigir, remover | Negócio: campos, duplicidade, dependências e retenção; contrato: identidade e atomicidade. Criar cadastro não inicia evento nem configura mesa. |
| EVT-01 consultar, listar; EVT-02 consultar escala | Negócio: escopo e ausência de relações; contrato: projeção, paginação e consistência. Não inferir presença física ou revelar campos restritos. |
| EVT-02 associar equipe, incluir, alterar papéis, substituir ou remover participante | Negócio: elegibilidade, convidados, compartilhamento, hierarquia e efeitos nos usos existentes; contrato: revisão e atualização local. Pedidos pendentes precisam de reavaliação; escala não reescreve equipe habitual. |
| EVT-03 consultar estado, solicitar transição | Negócio: estados e transições permitidas; contrato: representação e revisão. Estado desconhecido não vira padrão nem dispara troca de etapa ou recall. |
| EVT-04 criar, consultar/listar, alterar ou remover etapa; EVT-05 ativar/trocar etapa | Negócio: ordenação, etapa ativa, transições e remoção; contrato: identidade e revisão. Mudança de etapa não reescreve a ACL, limita o alcance dela e não aplica mesa por presunção. |
| AC-01 consultar/listar e criar/alterar/remover permissões ou regras | Negócio: hierarquia, delegação e recuperação; contrato: catálogo, escopo e revisão. Há somente concessões; alteração de acesso exige solicitação explícita de perfil superior autorizado. |
| AC-02 consultar campo, alterar campo, executar comando | Negócio: composição de permissões de comando, filtros e confirmação; contrato: catálogo, erros e revalidação. Operação e alvo exigem permissão, e campo sem leitura é omitido. |
| VOZ-01 consultar entradas, consultar/configurar canais, iniciar/parar captura | Negócio: autorização e consentimento da captura; contrato: identidade de origem, formatos e cancelamento. Evidência: driver, canais simultâneos e mapeamento; não inferir relação pelo índice. |
| VOZ-02 consultar, criar/vincular, habilitar/desabilitar, alterar/remover origem | Negócio: habilitação inicial, alterações e dependências; contrato: persistência e revisão. Evidência: caminho de captura verificável; sem vínculo individual e caminho conhecido não processar comandos. Falante diferente do atribuído continua usando o acesso atribuído segundo decisão atual. |

Esta classificação não declara as variantes implementadas, não define automaticamente quais operações exigem confirmação e não substitui a descrição específica de cada linha. Regras não decididas continuam bloqueando a implementação ou a exposição da variante afetada.

## PES-01 — Manter pessoa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-01 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, corrigir ou remover pessoa; ator autorizado em interface suportada. |
| Fonte e domínio | [Pessoa](../dominio/pessoas/pessoa.md); cadastro atual documentado separadamente. |
| Entrada | Nome e referência para variantes pertinentes; filtros, campos, identificação e revisão a definir. |
| Pré-condições | Identidade e autorização; na exclusão, referências e política de retenção conhecidas. |
| Fluxo | Aplicar fluxo comum; validar cadastro, carregar relações pertinentes e persistir somente a variante solicitada. |
| Autorização e confirmação | Verificar leitura ou escrita, alvo e campos; confirmação de remoção conforme política futura. |
| Resultado e falhas | Retornar cadastro, lista ou resultado de remoção; nome não identifica pessoa unicamente. |
| Concorrência e efeitos | Revisar referências de equipes, eventos e equipamentos; exclusão com efeito desconhecido deve aguardar regra. |
| Critérios de validação | Testar cada variante permitida, nome inválido ou ambíguo, negação, vínculos, conflito, falha e confirmação quando exigida. |
| Pendências | Definir identidade, nome obrigatório, duplicidade, filtros, remoção e retenção. |

## PES-02 — Manter opções de papel e equipamento da pessoa

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-02 — proposto_incompleto |
| Objetivo e atores | Consultar, associar e desassociar opções de papéis possíveis e equipamentos que a pessoa pode usar. |
| Fonte e domínio | [Pessoa](../dominio/pessoas/pessoa.md); `temOpcaoPapel`, `temOpcaoEquipamento`, `adicionarOpcaoPapel` e `adicionarOpcaoEquipamento`. |
| Entrada | Pessoa e ID de papel ou equipamento; múltiplas opções são permitidas. Identidade persistente e revisão continuam pendentes. |
| Pré-condições | Referências existentes e inequívocas; autorização para todas as instâncias afetadas. |
| Fluxo | Aplicar fluxo comum e manter opções cadastradas da pessoa; consultar opções sem inferir escala ativa ou papel habitual na equipe. |
| Autorização e confirmação | Autorizar leitura ou alteração da pessoa, associação e alvos; confirmação quando definida. |
| Resultado e falhas | Retornar opção cadastrada ou resultado conhecido; não estabelece propriedade, uso atual, papel habitual na equipe nem permissão. |
| Concorrência e efeitos | Tratar remoções e alterações concorrentes; impacto sobre participantes e usos de eventos precisa de política. |
| Critérios de validação | Testar múltiplas associações, referência ausente, duplicidade conforme regra, negação, conflito e falha. |
| Pendências | Definir identidade persistente, remoção de opções e efeito em escalas existentes. A função local experimental aceita apenas inclusão e rejeita repetição exata. |

## PES-06 — Associar pessoa a preset

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-06 — proposto_incompleto. |
| Objetivo e atores | Ator autorizado consulta, associa e desassocia presets de uma pessoa. |
| Fonte e domínio | [Vínculo](../dominio/pessoas/vinculo-pessoa-preset.md), [pessoa](../dominio/pessoas/pessoa.md) e [preset](../dominio/mesa/preset.md). |
| Entrada | Pessoa e preset identificados; observação opcional e revisão quando definida. |
| Pré-condições | Referências existentes e inequívocas e autorização para associação e consulta. |
| Fluxo | Consultar ou validar o par; associar sem duplicidade ou desassociar e persistir; aplicação na mesa é MESA-29 e exige pedido próprio. |
| Autorização e confirmação | Verificar acesso à pessoa, ao preset e ao vínculo; política de confirmação permanece pendente. |
| Resultado e falhas | Retornar vínculo, lista ou remoção; distinguir ausente, duplicado, negado e conflito conforme contrato futuro. |
| Concorrência e efeitos | Alteração concorrente ou referência externa indisponível não autoriza exclusão em cascata nem aplicação automática. |
| Critérios de validação | Simular múltiplos vínculos, compartilhamento, duplicidade, referência ausente, preset externo indisponível, remoção isolada, negação e concorrência. |
| Pendências | Identidade, revisão, exclusão de pessoa/preset, autorização, contrato executável e recuperação de referência externa. |

## PES-03 — Manter papel

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-03 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, alterar ou remover papel reutilizável. |
| Fonte e domínio | [Papel](../dominio/pessoas/papel.md) e [gestão de acesso](../dominio/acesso/gestao-acesso.md). |
| Entrada | Código, nome e referência conforme variante; formato e revisão pendentes. |
| Pré-condições | Ator autorizado; referências e consequências de alterar ou remover papel devem ser conhecidas. |
| Fluxo | Aplicar fluxo comum; manter dados do papel; alterações de regras de acesso seguem AC-01. |
| Autorização e confirmação | Autorizar campo e operação; não atribuir privilégios por nome de papel. |
| Resultado e falhas | Retornar dados ou resultado; papel cadastrado não concede acesso por si só. |
| Concorrência e efeitos | Revalidar vínculos a pessoas, equipes, eventos e regras; não apagar ou substituir referências sem política. |
| Critérios de validação | Testar variantes autorizadas, código inválido ou duplicado conforme regra, negação, vínculos, cancelamento e conflito. |
| Pendências | Definir identificação, unicidade, exclusão, histórico e acesso aos metadados. |

## PES-04 — Manter equipe

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-04 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, alterar ou remover equipe reutilizável. |
| Fonte e domínio | [Equipe](../dominio/pessoas/equipe.md). |
| Entrada | Código, nome, referência e revisão conforme variante; atributos obrigatórios ainda pendentes. |
| Pré-condições | Ator autorizado e referências do cadastro resolvidas; verificar eventos relacionados antes de exclusão. |
| Fluxo | Aplicar fluxo comum; gerir dados da equipe; composição segue PES-05. |
| Autorização e confirmação | Autorizar operação, alvo e campos; sem confirmação adicional. |
| Resultado e falhas | Retornar dados ou resultado; não alterar escalas já criadas por presunção. |
| Concorrência e efeitos | Alterações simultâneas exigem revisão; propagação a eventos já criados depende de decisão. |
| Critérios de validação | Testar variantes, código inválido, acesso negado, vínculos com eventos, conflito e falha de persistência. |
| Pendências | Definir identidade, duplicidade, exclusão, retenção e efeito em eventos. |

## PES-05 — Gerir integrantes e papéis habituais da equipe

| Campo | Especificação |
| --- | --- |
| Identificador e estado | PES-05 — proposto_incompleto |
| Objetivo e atores | Consultar ou alterar composição habitual e papéis dos integrantes de uma equipe. |
| Fonte e domínio | [Equipe](../dominio/pessoas/equipe.md), [pessoa](../dominio/pessoas/pessoa.md) e [papel](../dominio/pessoas/papel.md); `papeisHabituaisDe`. |
| Entrada | Equipe, pessoa, papéis e revisão para a variante; coleções e obrigatoriedade pendentes. |
| Pré-condições | Referências inequívocas; pessoa e papel existentes; autorização sobre associações. |
| Fluxo | Aplicar fluxo comum; manter integrante no contexto da equipe e consultar papéis habituais. |
| Autorização e confirmação | Autorizar equipe, vínculo, pessoa, papéis e efeitos; confirmação quando exigida. |
| Resultado e falhas | Retornar composição atual; não confundir papel habitual com papel efetivo no evento ou autorização. |
| Concorrência e efeitos | Revisar equipe e dependências; não modificar escala de evento automaticamente. |
| Critérios de validação | Testar inclusão, consulta, alteração e remoção quando definidas, pessoa inválida, negação, duplicidade, conflito e falha. |
| Pendências | Definir regras de duplicidade, cardinalidade e se papéis da equipe devem ser subconjunto dos papéis possíveis da pessoa. |

## EVT-01 — Manter evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-01 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, listar, corrigir ou remover evento e seus dados cadastrais. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md). |
| Entrada | Código, nome, equipe quando aplicável, referência e revisão; obrigatoriedade e número de equipes pendentes. |
| Pré-condições | Ator autorizado; ao remover ou trocar referência, conhecer vínculos e estado aplicável. |
| Fluxo | Aplicar fluxo comum; validar dados, resolver referências e persistir. Não equiparar evento ao cadastro antigo de sessão. |
| Autorização e confirmação | Autorizar operação, alvo e campos; confirmação e impacto de exclusão dependem da política. |
| Resultado e falhas | Retornar evento ou resultado; criação não inicia evento, etapa ou configuração da mesa automaticamente. |
| Concorrência e efeitos | Revalidar vínculos a participantes, etapas e equipamentos; não presumir propagação, cascata ou retenção. |
| Critérios de validação | Testar variantes, referências inválidas, negação, confirmação exigida, vínculo ativo, conflito e falha. |
| Pendências | Definir identidade, data quando necessária, número de equipes, exclusão e retenção. |

## EVT-02 — Preparar e ajustar escala do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-02 — proposto_incompleto |
| Objetivo e atores | Associar equipe, consultar ou ajustar participantes e papéis efetivos, inclusive substituições. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md), [participante](../dominio/eventos/participante-evento.md), [equipe](../dominio/pessoas/equipe.md) e [pessoa](../dominio/pessoas/pessoa.md). |
| Entrada | Evento, equipe quando aplicável, pessoa/participante, papéis e revisão; formato e cardinalidade pendentes. |
| Pré-condições | Referências existentes e autorização; regras de convidados e correspondência com papéis possíveis ainda não fechadas. |
| Fluxo | Aplicar fluxo comum; validar pertencimento ao evento; manter escala específica sem alterar equipe ou cadastro da pessoa. |
| Autorização e confirmação | Autorizar evento, participante, papéis e efeitos; confirmar quando política exigir. |
| Resultado e falhas | Retornar escala atual; participante pode acumular papéis conforme contrato proposto, sem concessão automática de acesso. |
| Concorrência e efeitos | Mudança da equipe ou de escala durante a edição exige revalidação; efeito sobre origens e usos precisa de verificação. |
| Critérios de validação | Testar substituição temporária, múltiplos papéis quando permitidos, participante de outro evento, negação, duplicidade, conflito e cancelamento. |
| Pendências | Definir inicialização a partir da equipe, convidados, unicidade, papéis permitidos e propagação posterior. |

## EVT-03 — Gerir estados e transições do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-03 — proposto_incompleto |
| Objetivo e atores | Consultar ou solicitar mudança de estado configurável do evento. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md) e [acesso](../dominio/acesso/gestao-acesso.md). |
| Entrada | Evento, estado de origem e destino, revisão e contexto; catálogo e representação de estados pendentes. |
| Pré-condições | Estado atual e transição verificáveis; regras e acesso definidos; não assumir lista fixa. |
| Fluxo | Aplicar fluxo comum; validar transição de acordo com regras definidas e persistir estado; reavaliar pedidos pendentes se o contexto de acesso mudar. |
| Autorização e confirmação | Autorizar transição e alvo; confirmação conforme regra específica. |
| Resultado e falhas | Retornar estado persistido, recusa ou conflito; não inferir troca de etapa ou aplicação na mesa. |
| Concorrência e efeitos | Alterações concorrentes de estado, permissões ou revisão invalidam pressupostos e exigem revalidação. |
| Critérios de validação | Testar transição válida quando definida, estado desconhecido, negação, alteração concorrente, cancelamento e falha. |
| Pendências | Definir ciclo de vida dos estados configuráveis, relação com etapa, contexto de ACL e transições permitidas. |

## EVT-04 — Gerir etapas do evento

O [cadastro local da etapa](../dominio/eventos/etapa.md#cadastro-local-da-etapa) define a parte aprovada para ID, nome, revisão e remoção sem vínculo ou uso. A tabela abaixo trata a extensão do caso para associações.

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-04 — proposto_incompleto |
| Objetivo e atores | Criar, consultar, alterar ou remover etapa, suas associações propostas e referência opcional de configuração salva. |
| Fonte e domínio | [Etapa](../dominio/eventos/etapa.md), [evento](../dominio/eventos/evento.md) e [configuração salva](../dominio/mesa/configuracao-salva.md). |
| Entrada | Evento, etapa, nome, participantes e referências opcionais; tipos, ordenação e revisão pendentes. |
| Pré-condições | Evento resolvido; participantes pertencentes ao evento; referências autorizadas e regras disponíveis. |
| Fluxo | Aplicar fluxo comum; manter a etapa no contexto do evento; registrar relação conhecida sem carregar a configuração. |
| Autorização e confirmação | Autorizar evento, etapa, campos e referências; exclusão e confirmação dependem de política. |
| Resultado e falhas | Retornar dados da etapa; associação não implica presença, uso de equipamento ou efeito físico. |
| Concorrência e efeitos | Revalidar vínculos, etapa ativa e revisão antes de alterar ou excluir; não presumir cascata. |
| Critérios de validação | Testar etapa válida, participante de outro evento, configuração inexistente, negação, conflito e falha. |
| Pendências | Definir identidade, ordem, cardinalidade, vínculos a equipamentos e restrições de remoção. |

## EVT-05 — Ativar ou trocar etapa

A [troca de etapa em simulação](../dominio/eventos/etapa.md#troca-de-etapa-em-simulação) aplica a política de posições e resultados aprovada na PU-08. A tabela abaixo trata a integração com configurações reais.

| Campo | Especificação |
| --- | --- |
| Identificador e estado | EVT-05 — proposto_incompleto |
| Objetivo e atores | Solicitar a transição entre etapas de um evento. |
| Fonte e domínio | [Evento](../dominio/eventos/evento.md) e [etapa](../dominio/eventos/etapa.md); `validarTransicaoDeEtapa` proposto. |
| Entrada | Evento, etapa de origem e destino, revisão; representação de etapa ativa pendente. |
| Pré-condições | Etapas pertencentes ao evento; transição e autorização identificadas; estado atual conhecido. |
| Fluxo | Pedido explícito valida transição e solicita aplicação das configurações vinculadas suportadas; sem vínculo não inventar cue/snapshot. Sem confirmação adicional. |
| Autorização e confirmação | Verificar permissão configurável para mudança e efeitos da aplicação; dirigente e operador são exemplos configuráveis. Não solicitar confirmação. |
| Resultado e falhas | Distinguir estado da etapa, aplicação solicitada, efeito observado, indisponibilidade e falha; não reescrever a ACL nem afirmar sucesso físico apenas por envio. |
| Concorrência e efeitos | Revalidar revisão, permissões e capacidade; não há transação distribuída com a mesa. A sequência e o resultado diante de falha parcial seguem a política de simulação. |
| Critérios de validação | Testar solicitação explícita, etapa sem vínculo, configuração suportada ou ausente, acesso negado, concorrência e falha parcial sem repetir automaticamente. |
| Pendências | Integrar a etapa ativa ao estado persistido e identificar capacidades e escopos do adapter antes do uso real. |

## AC-01 — Administrar permissões e regras

O [contrato de administração local](../dominio/acesso/gestao-acesso.md#administração-local-de-concessões) define o recorte da CLI para leitura e concessões operacionais. A tabela abaixo trata a extensão para campos e outros contextos.

| Campo | Especificação |
| --- | --- |
| Identificador e estado | AC-01 — proposto_incompleto |
| Objetivo e atores | Consultar e manter permissões e regras associadas a papéis, ações, campos, contextos e alvos. |
| Fonte e domínio | [Permissão](../dominio/acesso/permissao.md), [regra](../dominio/acesso/regra-acesso.md) e [gestão de acesso](../dominio/acesso/gestao-acesso.md). |
| Entrada | Permissão e concessão tipadas, papel, alvo e contexto quando aplicáveis; formato de escopo e revisão pendentes. Não há regras de negação explícita. |
| Pré-condições | Identidade administrativa e autoridade para gerir a regra e seus efeitos; política de administração precisa existir. |
| Fluxo | Aplicar fluxo comum; validar operação conhecida, campo, escopo e vínculos; persistir somente variante definida. |
| Autorização e confirmação | Proteger leitura e alteração de regras; exigir confirmação onde política determinar e reavaliar direitos antes do efeito. |
| Resultado e falhas | Retornar regra persistida ou impedimento; a simples existência do papel não concede permissão. |
| Concorrência e efeitos | Mudanças podem afetar solicitações pendentes e acesso administrativo; revalidar e tratar recuperação conforme política, sem supor cascata. |
| Critérios de validação | Testar regras válidas, operação ou campo inválido, acesso negado, conflito, alterações simultâneas, cancelamento e falha. |
| Pendências | Definir hierarquia administrativa, catálogo, delegação, proteção contra perda de acesso e auditoria; não há negações explícitas. |

## AC-02 — Avaliar e executar operação autorizada

| Campo | Especificação |
| --- | --- |
| Identificador e estado | AC-02 — proposto_incompleto |
| Objetivo e atores | Verificar acesso a leitura, alteração de campo ou comando tipado e encaminhar operação autorizada. |
| Fonte e domínio | [Executor](executor-operacoes.md), [gestão de acesso](../dominio/acesso/gestao-acesso.md), [participante](../dominio/eventos/participante-evento.md). |
| Entrada | Identidade comprovada conforme política, operação registrada, alvo, campos, contexto e confirmação quando aplicável. |
| Pré-condições | Dados suficientes e política de acesso conhecida; transcrição e proposta de LLM não comprovam identidade. |
| Fluxo | Resolver contexto e papéis aplicáveis; avaliar ACL; exigir confirmação quando aplicável; revalidar e despachar caso conhecido. |
| Autorização e confirmação | Avaliar leitura, alteração e execução separadamente; uniões de permissões não eliminam restrições ou confirmação. |
| Resultado e falhas | Retornar resultado, negação, esclarecimento ou falha sem vazar campos restritos; não executar em caso de incerteza relevante. |
| Concorrência e efeitos | Reavaliar ao mudar identidade, papel, contexto, alvo ou revisão; proteção deve abranger chamadas indiretas. |
| Critérios de validação | Testar acesso permitido, negado, identidade ausente, múltiplos papéis, escopo, busca indireta, cancelamento e revogação concorrente. |
| Pendências | Definir atribuição ou identidade conforme interface, composição de ações, expiração de confirmação e falhas; ausência de concessão não autoriza. |

## VOZ-01 — Configurar entradas e canais de captura

| Campo | Especificação |
| --- | --- |
| Identificador e estado | VOZ-01 — proposto_incompleto |
| Objetivo e atores | Consultar e configurar entrada de áudio e canais conhecidos, locais ou remotos quando houver suporte. |
| Fonte e domínio | [Entrada de áudio](../dominio/voz/entrada-audio.md), [canal de captura](../dominio/voz/canal-captura.md) e [capturador](../integracoes/capturador-audio.md). |
| Entrada | Referências de entrada e canais, provider, dados de mapeamento e revisão; formato e disponibilidade pendentes. |
| Pré-condições | Identidade autorizada e fonte verificável; identificar dispositivo e canal por evidência, não por nome. |
| Fluxo | Aplicar fluxo comum; registrar o que é conhecido; consulta e captura por adapter dependem de contrato e capacidade. |
| Autorização e confirmação | Autorizar dados, origem e eventual captura; política e confirmação para fontes remotas pendentes. |
| Resultado e falhas | Retornar configuração e evidência disponível ou indeterminado; indisponível não significa silêncio. |
| Concorrência e efeitos | Reavaliar driver, roteamento e mapeamento quando mudarem; não presumir índice estável ou conexão com pessoa. |
| Critérios de validação | Testar referência inválida, mudança de dispositivo, mapeamento incerto, negação, falha do provider, cancelamento e concorrência. |
| Pendências | Definir identificação estável, transporte remoto, autenticação, capacidades e persistência; não pressupor implementação. |

## VOZ-02 — Configurar origem de voz do evento

| Campo | Especificação |
| --- | --- |
| Identificador e estado | VOZ-02 — proposto_incompleto |
| Objetivo e atores | Vincular origem ao evento e gerir habilitação explícita de comandos. |
| Fonte e domínio | [Origem de voz](../dominio/voz/origem-voz.md), [origem por microfone da mesa](../dominio/voz/origem-microfone-mesa.md), [uso de equipamento](../dominio/eventos/uso-equipamento-evento.md) e [canal de captura](../dominio/voz/canal-captura.md). |
| Entrada | Evento, estado de habilitação e, para microfone da mesa, referências ao uso do equipamento e ao canal de captura; revisão e formato pendentes. |
| Pré-condições | Para microfone habilitado no recorte inicial: um uso inequívoco com participante no mesmo evento e equipamento e caminho verificável. |
| Fluxo | Aplicar fluxo comum; resolver vínculos, validar mapeamento e persistir configuração; revalidar vínculos antes de processar comandos. |
| Autorização e confirmação | Autorizar alteração e campos; habilitar não autentica falante nem concede acesso; sem confirmação adicional. |
| Resultado e falhas | Retornar configuração ou bloqueio por dados ausentes, ambíguos ou desatualizados; uso coletivo não habilita comandos por microfone no recorte inicial. |
| Concorrência e efeitos | Mudança de uso, patch, driver ou permissão invalida premissas e exige revalidação; não executar com identidade não comprovada. |
| Critérios de validação | Testar vínculo único válido, coletivo, pessoa ausente, evento incorreto, caminho incerto, negação, mudança concorrente e cancelamento. |
| Pendências | Definir identidade e confirmação de falante, valor inicial, evidência e atualidade do mapeamento, concorrência, identidade da origem e eventual suporte a outras implementações. |

