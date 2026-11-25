---
nome: "Análises históricas"
resumo: "Relatórios originais reunidos para consulta histórica; os resultados descrevem suas respectivas datas."
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["../sistema-atual/especificacoes/evolucao-interface-cadastros.md", "../plano-de-execucao.md"]
---
# Análises históricas

Relatórios originais reunidos para consulta histórica; os resultados descrevem suas respectivas datas.


<a id="analise-cadastros-e-interface"></a>

# Análise dos cadastros e da interface

Data: 19/11/2026. A análise inicial registra uma proposta; posteriormente, o catálogo versão 2 passou a cobrir pessoa, equipamento, sessão, grupo, papel e dispositivo físico, conforme a [especificação](../sistema-atual/especificacoes/evolucao-interface-cadastros.md) e o [plano](../plano-de-execucao.md). A revisão foi feita no código e na documentação locais, inclusive alterações ainda não versionadas, sem acessar banco da igreja, serviço, mesa ou áudio reais. As afirmações da análise inicial abaixo são históricas; resultados posteriores estão no plano.

## Conclusão

O cadastro já tem regras e persistência relevantes, mas telas, comandos e banco descrevem os dados separadamente. Recomenda-se um catálogo explícito de entidades e operações, consumido por uma interface genérica de terminal e, depois, pelo painel web. Esse catálogo deve representar apenas operações autorizadas e chamar as regras existentes. Ele pode tornar automática a apresentação de campos declarados e sinalizar divergências; não pode, por si só, descobrir o significado ou a segurança de qualquer alteração arbitrária no banco.

## O que existe hoje

### Inventário de fronteiras — 19/11/2026

Conferência dirigida em `src/registry-cli.js`, `src/physical-registry-cli.js`, `src/terminal-registry-screens.js`, `src/terminal-registry-forms.js`, `src/local-service-cli.js` e `src/local-service.js`. A tabela é um mapa de famílias; argumentos exatos e regras definitivas continuam nos comandos e nas especificações de domínio. Consultas podem abrir ou migrar o banco local. Erros do cadastro são apresentados pela tela e não equivalem a gravação concluída.

| Família e entrada | Saída e efeito | Confirmação, revisão e limites |
| --- | --- | --- |
| Pessoa, equipamento, sessão, grupo, papel: listar e adicionar/criar | CLI devolve JSON; criação persiste no cadastro local. O menu lista, detalha e oferece formulário para esses tipos. | Formulário pede `SIM`; operação valida dados. Correção de pessoa/equipamento via passagem usa revisão e histórico; nomes e cores não são únicos. |
| Integrantes, funções, grupos e formação da sessão: IDs e operações específicas | Inclusão/remoção altera relações; formação mostra composição por sessão. Menu só consulta relações. | Não inferir função a partir de nome; conferir grupo e sessão. Não há revisão genérica no formulário atual. |
| Fonte e entrada: sessão, pessoa, equipamento, canal opcional; entrada e vínculo | `propor` persiste proposta; `confirmar` altera estado; associação de entrada usa vínculo confirmado. Menu apenas consulta. | A passagem oferece revisão e substituição; vínculo declarado não comprova patch. Substituir remove associações de entrada e cria proposta pendente. |
| AUX, retorno e vínculo de retorno: quantidade, sessão, AUX, pessoa | Configuração, criação e propostas persistem; confirmar, rejeitar e revogar são operações distintas. Menu consulta. | Quantidade é declarada, não descoberta; retorno confirmado não comprova ligação física. |
| Dispositivos, pontos e ligações: tipo, referências, direção, sessão e origem | Dispositivo pode ser criado no menu; pontos e ligações têm operações específicas no CLI. Consulta de caminho não controla a mesa. | Ligação exige confirmação explícita e origem; desconhecido não pode ser tratado como confirmado. Rejeição e revogação são distintas. |
| Proposta de voz e passagem: sessão, frase ou IDs e revisão | CLI permite propor, listar, corrigir, confirmar e rejeitar conforme tipo; passagem reúne revisão e histórico. | Confirmação por passagem exige revisão; o painel aplica validações adicionais de sessão e revisão. Não há identificação física automática. |
| Serviço: CLI administrativo, modo, sessão, texto, captura e confirmação | CLI usa canal local autenticado; serviço mantém estados e chama adaptadores. `/status` informa conexão e necessidade de reinício. | Pausa e mudanças invalidam propostas; confirmação de envio não confirma aplicação física. Captura é manual; não há reenvio automático de pedidos antigos. |
| Painel: `GET /painel/api/sessoes`, `GET /painel/api/passagem`, `POST /painel/api/revisar` | Consultas e revisão limitadas sobre cadastro; resposta JSON ou erro HTTP. | Token local; POST exige origem local exata e revisão. Tipos e ações são limitados e algumas correções exigem terminal. Não existe API genérica de cadastro. |

O menu carrega novamente as listas ao retornar e após criação; não garante atualização contínua entre processos. A seleção de pessoa e equipamento por nome e contexto foi acrescentada posteriormente para propostas de fonte; outros seletores permanecem pendentes. O serviço e painel não substituem as operações de domínio, e a capacidade local não estabelece isolamento entre usuários capazes de ler o manifesto.

#### Operações do cadastro local

Referência de argumentos: ajuda exportada por `registry-cli.js`; roteamento adicional em `teams-cli.js`, `physical-registry-cli.js` e `soundcheck-cli.js`. Salvo indicação, a saída é JSON do resultado e erros são propagados ao chamador; as mutações abaixo são explícitas no CLI e não pedem uma segunda confirmação por si mesmas. A revisão apresentada pelo menu é uma camada de interação, não autorização.

| Operação | Entrada e resultado/efeito | Revisão e limite |
| --- | --- | --- |
| `pessoa adicionar/listar` | Nome cria pessoa; listar devolve pessoas. | Correção global e histórico são feitos por passagem; nome pode repetir. |
| `equipamento adicionar/listar` | Nome, tipo e opcionais criam equipamento; lista aceita cor opcional. | Não identifica fisicamente pela cor; correção global usa passagem. |
| `sessao criar/listar` | Nome cria; lista devolve sessões. | Sessão é declaração local. |
| `grupo`, `papel` adicionar/listar | Nome cria grupo ou papel; listas devolvem registros. | Papel não concede permissão. |
| `grupo-integrante adicionar/remover/listar` | Grupo e pessoa; inclui, remove ou lista membros e funções. | Exclusão com função ou formação dependente é bloqueada; não há revisão transacional do contexto. |
| `grupo-funcao adicionar/remover` | Grupo, pessoa e papel alteram função habitual. | Integrante e papel devem existir; não escala automaticamente na sessão. |
| `sessao-grupo adicionar/remover` | Sessão e grupo alteram associação. | Dependências de formação bloqueiam remoção. |
| `sessao-integrante adicionar/remover` | Sessão, grupo e pessoa alteram formação. | Requer grupo associado e integrante; dependências bloqueiam remoção. |
| `sessao-papel adicionar/remover` | Sessão, grupo, pessoa e papel alteram função efetiva. | Não concede autorização nem presume função habitual. |
| `formacao mostrar` | Sessão; devolve grupos, integrantes e papéis. | Consulta não prova presença física. |
| `vinculo propor/propor-revisado/listar/confirmar` | IDs de sessão, pessoa e equipamento, canal opcional; cria proposta, lista ou confirma por ID. A variante revisada recebe três tokens. | Variante revisada verifica conteúdo na transação; confirmação direta valida domínio, enquanto passagem exige revisão da proposta. Nenhuma prova patch. |
| `entrada-fonte vincular/listar/remover` | Sessão, entrada e vínculo confirmado para associar; lista ou remove associação. | Confere vínculo e escopo; não identifica pessoa ou conexão física. |
| `aux-config mostrar/definir` | Consulta ou define quantidade de AUX. | Redução incompatível é recusada; quantidade é informada, não detectada. |
| `retorno adicionar/listar` | Sessão e número AUX criam retorno; lista por sessão. | Limite depende de configuração; não configura roteamento. |
| `retorno-vinculo propor/listar/confirmar/rejeitar/revogar` | Sessão, pessoa e retorno criam proposta; demais ações usam IDs ou sessão na listagem. | Estados e conflito por pessoa são validados no domínio; passagem pode exigir revisão na confirmação. |
| `fisico-dispositivo adicionar/listar` | Nome e tipo criam dispositivo declarado; lista consulta. | Não descobre hardware. |
| `fisico-ponto adicionar/listar` | Tipo, etiqueta e referências/direção opcionais criam ponto; lista consulta. | Validação de tipo e referência no domínio; não lê patch. |
| `fisico-ligacao propor/listar/confirmar/rejeitar/revogar` | Sessão, pontos e tipo criam proposta; confirmação usa ID e origem; ações alteram estado. | Destino desconhecido impede confirmação; origem é declaração. |
| `fisico-caminho consultar` | Sessão e ponto inicial; devolve caminho e lacunas. | Consulta não comprova sinal real. |
| `voz-vinculo propor/listar/corrigir/confirmar/rejeitar` | Sessão, origem e frase criam proposta ou esclarecimento; ações revisam por ID. | Interpretador restrito; confirmação requer condições do domínio e não executa mesa. |
| `passagem mostrar` | Sessão; devolve formação, cadastros, propostas, histórico, pendências e revisões. | Revisões de proposta não cobrem alterações em todos os objetos relacionados. |
| `passagem confirmar` | Sessão, tipo, ID, revisão e origem para ligação. | Valida estado, escopo e revisão na confirmação. |
| `passagem rejeitar` | Sessão, tipo e ID de retorno, ligação ou voz. | Vínculo simples não tem rejeição; operação verifica escopo e estado. |
| `passagem corrigir` | Sessão, tipo, ID e campos; pessoa/equipamento exigem revisão. | Correção global tem histórico; propostas de vínculo/voz seguem regras próprias. |
| `passagem substituir` | Sessão, vínculo confirmado, revisão, pessoa, equipamento e canal. | Retira vínculo e associações de entrada atomicamente; cria proposta pendente. |

#### Serviço e painel

`local-service-cli.js` expõe `start/status/stop` (ciclo e diagnóstico), `painel` (link local com capacidade), `modo/entradas/sessao` (configuração de operação), `texto`, `texto-entrada` e variantes `-llm` (pedido), `confirmar` (ID de proposta), `voz-iniciar`, `voz-aceitar-dispositivo`, `voz-capturar`, `voz-cadastro` e `voz-capturar-llm` (worker e captura manual), `voz-entrada listar/definir/remover` (arquivo de configuração), `llm` (configuração e reconhecimento de restauração) e `resposta-simulada` (fila fictícia). Saídas são JSON ou mensagens, com código de sucesso/falha; erros são informados no CLI. Chamadas administrativas exigem serviço e capacidade local, exceto configuração de voz em arquivo e ciclo de vida. As variantes LLM exigem consentimento por pedido e podem gerar custo; não foram chamadas nesta análise. Mudança de voz exige reinício, e confirmação de comando não comprova aplicação na mesa.

O painel usa somente `GET /painel/api/sessoes`, `GET /painel/api/passagem?sessao=...` e `POST /painel/api/revisar` para o cadastro. A revisão aceita tipos e ações previstos em `local-service.js`; confirma exige revisão e ligação exige origem, enquanto correção/rejeição suportadas também conferem revisão e sessão. O servidor exige capacidade e origem exata no POST; não é API geral de edição. `GET /status` e comandos administrativos pertencem ao canal do serviço, não significam paridade do painel com o CLI.

- `src/registry.js` contém esquema SQLite v7, migrações e métodos de cadastro. As consultas e gravações selecionam colunas explicitamente; não há metaclasse ou definição única de entidades da qual todas as telas sejam derivadas.
- `src/registry-cli.js` e módulos auxiliares expõem comandos. Os formulários em `src/terminal-registry-forms.js` definem separadamente campos e argumentos para pessoas, equipamentos, sessões, grupos, papéis e dispositivos físicos. As telas em `src/terminal-registry-screens.js` mantêm listas, nomes e rótulos próprios. Criar pessoa ou equipamento foi testado com SQLite temporário; os demais formulários usam o mesmo mecanismo, mas não têm teste interativo individual registrado.
- O menu permite consultar registros e criar aqueles seis tipos; relações e pontos físicos são apenas consultáveis no menu. Vários vínculos já podem ser criados ou revistos pelos comandos de cadastro usando IDs. Não há seletor de registros relacionados nem sequência guiada.
- O painel web local implementa consulta e revisão limitadas, com campos e ações específicos no código. Não cobre todos os comandos; não foi visualmente validado em navegador real. Seu acesso permanece restrito à máquina e à capacidade local existente.
- `src/backup.js` aceita explicitamente versões de esquema e verifica o esquema canônico e invariantes. Uma alteração direta da estrutura do SQLite pode tornar um backup incompatível; alterar o banco não atualiza automaticamente consultas, comandos ou telas.
- IP e configurações de voz e modo usam arquivos locais; estado de conexão, propostas de comando e fila simulada não são todos cadastros SQLite. Tratar tudo como tabelas editáveis perderia essa distinção.

## Categorias para o operador

| Área | Registros ou funções | Situação e tratamento |
| --- | --- | --- |
| Pessoas e equipe | Pessoas, grupos e papéis | Cadastros globais; integrantes e funções são relações. A seleção deve mostrar nomes e contexto, sem conceder permissões automaticamente. |
| Equipamentos | Microfones e outras fontes; tipo, cor, cápsula, modelo e ligação | Cadastro global. Cor e nome não são identificadores únicos; mostrar outros detalhes ao escolher. |
| Estrutura física | Mesa, medusa, outros dispositivos, pontos, portas e vias | Dispositivos têm criação no menu; pontos e ligações usam comandos próprios. Representam declarações, não leitura física. |
| Sessões | Ensaio ou culto, grupos, integrantes e papéis efetivos | Cadastro de sessão no menu; formação e associação disponíveis por comandos. Seletores devem ser restritos à sessão e ao grupo corretos. |
| Fontes da sessão | Pessoa, equipamento, canal declarado e entrada associada | Vínculos passam por proposta e confirmação. Associação de entrada exige vínculo confirmado; não presumir que canal e entrada física sejam iguais. |
| Retornos | Quantidade configurada de AUX, retornos da sessão e seus vínculos | Quantidade depende da instalação; retorno e vínculo têm validações e estados próprios. Não presumir capacidade, exclusividade ou roteamento físico. |
| Ligações e patch | Ligações entre pontos e suas revisões | Tratar como fluxo de proposta, confirmação, rejeição ou revogação, não como edição direta do estado. |
| Revisão e histórico | Propostas por voz, correções e vínculos retirados | Mostrar frase, origem, pendências e histórico; estados e revisões são controlados pelas operações existentes. |
| Configuração e operação | IP, áudio, modos, serviço e estado observado | Telas próprias; não incluir como linhas genéricas de cadastro ou confundir estado observado com registro declarado. |

Uma ordem orientadora é cadastrar pessoas, equipamentos, grupos, papéis e estrutura física; organizar os grupos; criar uma sessão; escolher sua formação; e então propor fontes, retornos e ligações. Isso é orientação, não uma ordem universal obrigatória: por exemplo, é possível criar uma sessão antes de cadastrar toda a equipe. Se faltar uma referência, a tela deve indicar o que falta e permitir voltar ou abrir o cadastro necessário, sem criar relações incompletas silenciosamente.

## Como automatizar com controle

1. **Definição de entidade revisada e versionada:** identificar nome, categoria, lista, detalhes, campos visíveis, tipo, rótulo, ajuda, obrigatório/opcional, seleção de referência, escopo e operações permitidas. Os dados para isso hoje não existem de forma unificada. É preciso decidir quais partes serão fonte de verdade e quais serão apenas apresentação, evitando manter três cópias equivalentes.
2. **Formulário e lista genéricos:** a interface de terminal interpreta o catálogo para desenhar menus, formulários, paginação, filtros e detalhes. O futuro HTML pode consumir o mesmo contrato, com apresentação própria. Um campo de referência mostra candidatos por nome e detalhes, filtra pelo contexto e guarda o ID correto; candidatos iguais continuam distinguíveis. Ao não haver candidatos, explicar a dependência e permitir cancelar.
3. **Operações de domínio explícitas:** criar pessoa, associar integrante ou confirmar ligação invocam funções aprovadas; não gerar `INSERT`, `UPDATE` ou `DELETE` genéricos a partir do nome da tabela. Revisões concorrentes, histórico, permissões, transações e restrições continuam sendo aplicados na camada responsável.
4. **Compatibilidade com o esquema:** nas alterações previstas, uma migração versionada adapta os bancos antigos, e um verificador compara metadados, consultas e esquema canônico. Novos campos devem ser acrescentados também ao contrato e às operações de leitura/gravação quando necessário. Divergências devem produzir aviso ou falha controlada, não campos editáveis inventados. Preservar backup e testes de migração.
5. **Atualização de dados:** ao salvar pelo aplicativo, recarregar a lista afetada e referências dependentes. Alterações feitas por outro processo exigem política explícita de atualização: inicialmente um comando de atualizar ou recarga ao entrar é suficiente; atualização contínua/eventos podem ser avaliados depois. Se um registro foi alterado enquanto aberto, recarregar ou recusar a gravação usando revisão quando disponível; a revisão de propostas atual não detecta todas as alterações em objetos relacionados.

### O que pode ou não ser automático

- Mudança de **dados** por operação suportada: a lista pode ser recarregada, e seletores podem mostrar os valores atuais, inclusive nomes alterados. Confirmar novamente a referência e o contexto ao salvar.
- Mudança de **rótulo, ordem, ajuda ou campo já suportado** no catálogo: pode refletir nas telas que consomem esse catálogo, depois de atualizar o aplicativo.
- Novo **campo de domínio**: pode gerar apresentação se for declarado no contrato, mas precisa ter leitura, escrita, migração, validação, backup e testes compatíveis. Se for somente de leitura, indicá-lo explicitamente. Adicionar somente uma coluna não entrega automaticamente essas etapas.
- Mudança manual na **estrutura física do banco** ou no código de uma classe/função: não deve produzir edição automática confiável. O aplicativo deve detectar incompatibilidade quando os verificadores estiverem implementados e orientar a atualização; hoje não existe essa garantia geral.
- Regras como conflitos por sessão, confirmação, histórico, autorização e patch físico não são inferíveis de uma lista de colunas. Permanecem explícitas nas operações de domínio.

## Fases propostas

1. **Inventário e contrato mínimo:** escolher uma entidade simples, como pessoa, e uma com campos opcionais, como equipamento. Definir metadados de exibição e operações existentes. Critério: telas geradas equivalentes às atuais e erros/regras mantidos, sem mudar esquema.
2. **Seletores de referência:** implementar e testar escolha de pessoa/equipamento por nome e ID interno, duplicatas, nenhum resultado, paginação, alteração entre seleção e envio e escopo da sessão. Começar por uma proposta de vínculo, mantendo confirmação posterior.
3. **Fluxos especiais:** integrar formação de equipe, retornos, ligações e passagem com ações explícitas e revisão concorrente; preservar históricos. Apresentar dependências como orientação, sem bloquear cadastros independentes.
4. **Verificação de evolução:** confrontar catálogo, operações e esquema de teste, validar migrations, backups antigos e discrepâncias; nenhuma alteração estrutural fora do mecanismo de migração é aplicada automaticamente.
5. **Reuso no painel web:** disponibilizar apenas o contrato e operações necessários pelo canal local existente; validar autenticação, autorização, origem e revisão no servidor. Testar visualmente em navegador e, separadamente, equipamento real quando disponível.

## Verificações propostas

Usar bancos temporários para telas geradas, formulários, opcionais, campos ausentes e extra, nomes duplicados, seletores vazios, mudança concorrente de registro, migração e restauração de backups antigos. Testar que alterações diretas de estado, confirmações sem revisão, vínculos de outra sessão e criação de dados inválidos são recusadas; testar que não há ação na mesa. Cobrir navegação, cancelamento e EOF no terminal. Se a interface web adotar o contrato, testar a mesma regra pelo serviço e pelo terminal, além da apresentação real no navegador. Dados, permissões, rede e mesa da igreja exigem validação própria.

## Divergências documentais encontradas

- `docs/sistema-atual/diagramas.md` apresentava o esquema v4 como visão consolidada; o código atual declara v7 e inclui equipes, histórico e associações de entrada. O texto foi esclarecido para identificar o diagrama como recorte histórico; um diagrama completo v7 continua pendente.
- `docs/sistema-atual/especificacoes/backup-local.md` mencionava na seção de escopo schemas v1 a v6, enquanto `src/backup.js` inclui v7. O texto foi corrigido; não houve nova execução dos testes de backup nesta análise.
- O painel de terminal mostra somente campos e operações declarados nos módulos de tela. Sua separação atual facilita evolução, mas não comprova geração automática de formulários a partir do banco.


<a id="analise-tecnica-2026-11-17"></a>

# Análise técnica e validação — 17/11/2026

> **Registro histórico:** este relatório descreve o estado da rodada de auditoria. As correções posteriores A1–A7 e a evolução do serviço, cadastros e ambiente estão no [plano de execução](../plano-de-execucao.md); não interprete os achados e o inventário abaixo como estado atual sem consultar esse plano.

## Parecer

O projeto possui uma base funcional de protótipo e testes úteis de integração simulada. O terminal de comandos exatos, a persistência, o simulador, a reconexão e o worker de voz têm comportamentos aprovados nos cenários automatizados existentes. Isso ainda não comprova uma aplicação integrada pronta para operação durante um culto.

Nesta máquina, **o modo de voz padrão não inicia**: o ambiente virtual não contém NumPy, sounddevice ou faster-whisper. A execução de `node src/index.js` falhou com `ModuleNotFoundError: No module named 'numpy'`. É uma pendência de preparação do ambiente, distinta dos defeitos de código descritos abaixo.

Todos os testes existentes passaram, mas verificações dirigidas adicionais reproduziram falhas que a suíte ainda não cobre: encerramento do terminal, cancelamento e invalidação de conversas, cobertura das regras de lint e tratamento de erros. A recomendação é estabilizar esses caminhos e integrar uma fatia ponta a ponta simulada antes de ampliar as funcionalidades.

Esta auditoria propõe correções; não as implementa. Foram alterados somente o relatório e os documentos de acompanhamento. As modificações de código e documentação que já existiam no diretório foram preservadas.

## Escopo e método

- Leitura de `AGENTS.md`, arquitetura, plano, especificações, código, testes, dependências declaradas e workflow de CI.
- Análise do diretório de trabalho atual, incluindo arquivos modificados e não versionados; o resultado não descreve somente o último commit.
- Revisões independentes de comandos/conexão, dados/serviço e voz/IA, com consolidação dos achados.
- Execução dos verificadores disponíveis e de reproduções isoladas com dependências simuladas.
- Sem operação em mesa física, abertura de microfone real, download de modelo, chamada ao Gemini, alteração no Agendador ou teste de reinício do Windows.

SQLite, subprocessos Node/Python e a biblioteca de conexão foram exercitados de verdade nos testes; a mesa, o áudio, o modelo de transcrição, o provedor e o Agendador foram simulados nos respectivos cenários. Não houve medição de qualidade ou latência do reconhecimento real.

## Ambiente e verificações executadas

| Item | Ambiente observado |
| --- | --- |
| Sistema | Windows, versão de kernel `10.0.26200`, x64 |
| Node.js / npm | `24.21.0` / `12.1.0` |
| Python do `.venv` | `3.14.7`; diferente do Python 3.12 recomendado no README e usado pelo CI |
| Bibliotecas Node instaladas | soundcraft-ui-connection `7.0.3`, ESLint e @eslint/js `9.39.5`, ws `8.23.0` |
| Ferramentas Python instaladas | pytest `8.4.2`, Ruff `0.17.5` |
| Dependências de áudio no `.venv` | NumPy, sounddevice e faster-whisper ausentes |

| Verificação | Resultado e alcance |
| --- | --- |
| `npm test` | **114 aprovados, 0 falhas, 0 ignorados**, aproximadamente 10,46 s. O executor também contabiliza o arquivo auxiliar `test/support/ui24r-server.js`. |
| `npm run lint` | Aprovado; há uma lacuna de regras nos scripts, detalhada em A4. |
| `.\.venv\Scripts\python.exe -m pytest` | **14 aprovados**, aproximadamente 3,56 s, com áudio/modelo simulados. |
| `.\.venv\Scripts\python.exe -m ruff check src tests` | Aprovado. |
| `.\.venv\Scripts\python.exe -m ruff format --check src tests` | Aprovado: 2 arquivos já formatados. |
| `.\.venv\Scripts\python.exe -m pip check` | Nenhuma incompatibilidade entre os pacotes instalados. Não verifica se todas as dependências opcionais/de execução do projeto estão presentes. |
| `npm ls --depth=0` | Dependências Node declaradas presentes. |
| `node src/index.js` | **Falhou**, código 1: NumPy ausente; worker encerrou antes de ficar pronto. Não chegou à captura ou ao carregamento do modelo. |
| `git diff --check` | Aprovado; apenas avisos de conversão LF/CRLF nos arquivos já modificados. |

O GitHub Actions foi inspecionado, mas nenhuma execução remota foi consultada ou disparada. Não foram executados `npm ci`, instalação limpa de dependências ou auditoria de vulnerabilidades. As aprovações locais usam o ambiente já instalado.

## O que está implementado e o que está integrado

| Área | Situação verificada | Limite atual |
| --- | --- | --- |
| Parser e terminal | Comandos exatos de mute, unmute e fader; testes de frases inválidas e limites aprovados. | Canais 1–24, fader absoluto de −60 a 0 dB; não entende livremente todos os exemplos da visão futura. |
| Simulação | Estado em memória, terminal de 24 canais e peer WebSocket local exercitado com biblioteca real. | Não produz áudio nem prova fidelidade ao firmware da Ui24R. |
| IP e conexão | Persistência em processo separado, início offline, quedas e reconexão simulados aprovados. | Socket aberto não comprova sincronização nem confirmação física da alteração. |
| Voz | Worker persistente e comunicação Node/Python aprovados com fakes; captura manual por Enter no aplicativo. | Modo padrão indisponível neste `.venv`; microfone, Whisper e latência reais não testados. |
| Fim por silêncio | Segmentação e falhas de stream testadas com áudio falso. | Experimental; limiar, pausas, ruído e música sem validação real. |
| Cadastro | SQLite, referências, confirmação, persistência e conflitos concorrentes testados. | Cadastro inicial; canal declarado não confirma ligação física ou patch. Não há cadastro completo de retornos/medusa. |
| Backup | Exportação consistente com WAL, recuperação em diretório separado e recusa de sobrescrita aprovadas nos testes existentes. | Validação aceita esquema alterado com dados inválidos (A7); recuperação com dados reais continua pendente. |
| Serviço local | Iniciar, consultar e parar processo separado; token e listener restrito a loopback. | Serviço de diagnóstico/conexão: não captura voz nem recebe comandos de operação; mudança de IP exige reinício. |
| Inicialização Windows | Geração e identidade de tarefa testadas com executor falso. | Tarefa não instalada; reinício, janela e acesso a áudio não testados. A ação inicia o daemon por uma CLI e não oferece supervisão contínua após sua queda. |
| Modos e ativação | Regras de origem e palavra inicial “mesa” existem em módulos isolados. | Não governam o caminho operacional de `src/index.js`; há defeitos de invalidação de conversa. |
| Orquestração e Gemini | Propostas, consentimento e validação determinística testados com provedor falso. | Não estão conectados à execução na mesa; não houve requisição ao provedor real. |
| Web, TTS, Holyrics, auxiliares, roteamento, cues e EQ | Permanecem evoluções do plano, com diferentes estágios de investigação. | Não devem ser apresentados como funcionalidades operacionais do produto atual. |

O caminho operacional atual é **Enter/texto → transcrição quando aplicável → parser → envio imediato se `--live`**. As exigências de confirmação e os modos dos novos módulos não se aplicam automaticamente a esse caminho. As especificações reconhecem essa separação; trata-se de integração pendente, não de regressão de uma funcionalidade já entregue.

## Pontos fortes

- A separação Node/Python permite reutilizar o modelo e testar o protocolo sem depender do equipamento.
- O parser usa padrões completos e limites explícitos; reduz a interpretação acidental de frases compostas.
- O aplicativo distingue comando enviado de confirmação na mesa e recusa pedidos observados durante desconexão, sem executá-los automaticamente depois.
- O cadastro usa SQL parametrizado e transações; os testes exercitam conflitos inclusive entre processos.
- Backup consistente com WAL e recuperação sem sobrescrever a instalação ativa são boas escolhas de preservação de dados.
- Gemini é opcional e exige consentimento; a proposta passa por regras determinísticas e não executa ferramentas por conta própria.
- Arquitetura, especificações e pendências documentam bem a diferença entre intenção, implementação e validação física.

## Achados reproduzidos

Prioridades: **P2** = correção relevante para confiabilidade ou antes da próxima integração; **P3** = defeito localizado de diagnóstico/robustez. O impacto de cada achado está limitado ao cenário efetivamente examinado.

### A1 — P2: EOF ou interrupção podem impedir o encerramento correto

**Código:** `src/index.js:83`, `:115` e `:142`.

`interrupt()` fecha o readline, mas não cancela a promessa pendente de `rl.question()`. O fluxo pode permanecer aguardando a resposta sem alcançar o `finally` que encerra a conexão. O indicador `interrupted` também faz as interrupções seguintes retornarem imediatamente.

**Reprodução executada:** iniciar `node src/index.js --texto` como subprocesso, aguardar o prompt e chamar `child.stdin.end('muta canal 3\n')`. O comando foi simulado, mas o processo terminou com código **13** e `Warning: Detected unsettled top-level await`. Outra reprodução emitiu `process.emit('SIGINT')` durante o prompt e o import do CLI permaneceu pendente. No cenário de conexão em tentativa, os recursos mantiveram o processo vivo. Não se afirma teste físico de Ctrl+C ou socket de mesa conectado.

**Melhoria:** usar cancelamento explícito de `question()` com `AbortController`, tratar fechamento de stdin/EOF e garantir a execução de uma rotina única de limpeza.

**Aceite proposto:** EOF e interrupção enquanto aguarda entrada encerram sem código 13, promessa pendente, worker sobrevivente ou novas tentativas de conexão. Testar subprocessos com voz falsa e mesa simulada/offline.

### A2 — P2: “cancelar” não invalida interpretação em andamento

**Código:** `src/voice-orchestrator.js:111`, `:118`; `src/voice-activation.js:47`.

**Reprodução executada:** enviar pedido com ativação para provedor falso que fica aguardando; enviar `cancelar`; resolver o provedor. O cancelamento retornou `inactive` e o pedido anterior ainda retornou `proposal`.

**Causa:** a conversa é consumida ao produzir o pedido; o processamento assíncrono não mantém um identificador cancelável nem verifica se foi substituído ou cancelado.

**Impacto atual:** proposta simulada indevida; o módulo não envia comandos à mesa e mantém `confirmed:false`. A correção é necessária antes de ligar esse fluxo à execução.

**Melhoria e aceite:** manter ID/geração por pedido e entrada, invalidar resultados antigos e propagar cancelamento quando suportado. Uma resposta que chega após `cancelar` nunca pode produzir uma proposta vigente nem liberar execução.

### A3 — P2: ativação antiga sobrevive à pausa ou revogação de autorização

**Código:** `src/voice-orchestrator.js:72`, `:84`; `src/voice-activation.js:47`; `src/mode-policy.js:88`.

**Reproduções executadas:**

1. Passagem → dizer `mesa` (`waiting`) → pausar → voltar à passagem, sem texto intermediário → dizer `mute canal 3`: retornou `proposal` sem nova ativação.
2. Dizer `mesa` → negar autorização → enviar texto (`denied`) → restaurar autorização → dizer `mute canal 3`: também retornou `proposal` usando a espera antiga.

**Causa:** mudanças de modo não notificam diretamente o estado conversacional; a recusa explícita de autorização retorna antes de limpar a ativação.

**Impacto atual:** lifecycle incorreto de propostas simuladas, sem execução física.

**Melhoria e aceite:** invalidar conversas nas mudanças de política/autorização e conferir a geração da política antes de devolver resultados. Pausa, remoção de entrada ou revogação devem exigir nova ativação mesmo que nenhuma fala ocorra durante o bloqueio.

### A4 — P2: lint aprovado não aplica as regras recomendadas aos scripts

**Código:** `eslint.config.js:8`; comando `lint` em `package.json`.

O comando inclui `scripts`, mas a configuração com as regras recomendadas só seleciona `src/**/*.js` e `test/**/*.js`. As fixtures também ficam fora da verificação compartilhada declarada.

**Reprodução executada:** pela API do ESLint, verificar o texto `unassignedAuditVariable = 1;` com diferentes `filePath`. Para `src/index.js`, `no-undef` estava ativo e produziu um erro; para `scripts/windows/startup.js` e `fixtures/voice-worker-fake.js`, nenhum erro foi reportado e `no-undef` estava ausente.

**Melhoria e aceite:** incluir scripts e fixtures na configuração apropriada e no comando compartilhado; declarar os globais necessários. Um identificador indefinido intencional deve falhar em todos esses grupos sem mudar arquivos de produção para realizar o teste.

### A5 — P3: falha ao iniciar Python na listagem gera erro não tratado

**Código:** `src/index.js:58`.

**Reprodução executada:** `node src/index.js --listar-dispositivos --python python-inexistente-auditoria`. Resultado: `Unhandled 'error' event`, `ENOENT`, stack trace e código 1.

O subprocesso registra `close`, mas não `error`. Além disso, `code || 0` pode apresentar término por sinal (`code === null`) como sucesso.

**Melhoria e aceite:** tratar falha de criação e término por sinal; apresentar mensagem curta com código de saída não zero. Acrescentar teste de processo com executável inexistente, sem acessar áudio real.

### A6 — P3: resposta Gemini malformada escapa da classificação de erros

**Código:** `src/gemini-provider.js:125`.

**Reprodução executada:** provedor HTTP falso retorna `{ candidates: [{ content: { parts: {} } }] }`. A chamada de `.map()` produz `TypeError`, sem `GeminiProviderError` ou `code`.

**Impacto:** quebra o contrato de erros do adaptador. O orquestrador captura a exceção e não executa uma ação; não houve teste com resposta real do Gemini.

**Melhoria e aceite:** validar o envelope e cada item antes de extrair texto; classificar `parts` inválido, itens nulos e tipos indevidos como resposta inválida com código estável.

### A7 — P2: restauração aceita esquema alterado com vínculos inválidos

**Código:** `src/backup.js:64`, `:79`, `:89`; `src/registry.js:60`.

**Reprodução executada:** criar um SQLite temporário com `user_version=1`, tabelas/colunas e índice com os nomes esperados, mas sem as restrições de tipo, referências e domínio do esquema oficial. Inserir vínculo `confirmado` com `channel=999` e IDs de sessão, pessoa e equipamento inexistentes. Montar o arquivo de backup com o checksum SHA-256 correspondente e restaurar em pasta nova.

**Resultado observado:** `restoreBackup()` aceitou o arquivo, e `openRegistry(...).listAssignments(99)` devolveu o vínculo com canal 999 e referências inexistentes. Todos os arquivos da reprodução foram removidos; nenhum cadastro real foi acessado.

**Causa:** a validação compara nomes e ordem das colunas, mas não comprova que `CHECK`, `FOREIGN KEY`, tipos e `STRICT` correspondem ao esquema confiável. `foreign_key_check` não encontra violação quando o próprio esquema não declara as chaves. O cadastro confia no banco já marcado como versão 1. O checksum detecta divergência em relação ao conteúdo declarado, mas não autentica a origem nem valida as regras do domínio.

**Impacto e limite:** recuperação pode apresentar dados inválidos como confirmados a partir de backup com esquema alterado e checksum correspondente. Esse cenário não executou operação na mesa; a reprodução não demonstra adulteração remota ou falha de um backup normal gerado com o esquema íntegro.

**Melhoria e aceite:** restaurar dados em esquema canônico ou validar integralmente esquema e invariantes antes da instalação. Rejeitar referências ausentes, canal fora da faixa, status/tipos inválidos e conflitos entre vínculos confirmados, preservando o destino. Acrescentar casos com checksum válido e esquema adulterado; `integrity_check` aprovado sozinho não deve autorizar restauração.

## Melhorias propostas e ordem de execução

As propostas abaixo são trabalho futuro. Devem atualizar as especificações correspondentes antes de mudanças de comportamento, conforme `AGENTS.md`.

| Ordem | Proposta | Fase / dependência | Critério de validação |
| --- | --- | --- | --- |
| 1 | Corrigir encerramento do CLI e os defeitos de lifecycle das conversas. | Base, fases 1 e 3; A1–A3. | Reproduções viram regressões automatizadas; nenhum resultado tardio válido após cancelamento/revogação. |
| 2 | Completar lint e tratamento de falhas de subprocesso/provedor. | Base e fases 1/5; A4–A6. | Mesmas regras nos arquivos previstos, erros estáveis, suíte e linters aprovados. |
| 2 | Fortalecer validação semântica e do esquema na restauração de backup. | Fases 2/4; A7. | Backup com checksum válido e esquema/dados inválidos é recusado sem alterar o destino. |
| 3 | Preparar ambiente de voz suportado e diagnóstico inicial de requisitos. | Fases 0/1; Python e dependências adequados. | Diagnóstico informa pacotes ausentes; ambiente completo inicia worker real, ainda sem enviar comandos físicos automaticamente. |
| 4 | Criar uma fatia integrada no simulador: origem → modo → ativação → proposta → confirmação → validação final → adaptador. | Fases 2/3/5; depende das correções. | Testar comando local e provedor falso, recusa, cancelamento, queda, mudança de modo e resposta tardia pelo mesmo fluxo. |
| 5 | Separar operação e terminal em módulos importáveis; só então incorporá-los ao serviço. | Fase 2; depende da fatia integrada. | Serviço supervisiona worker e conexão; terminal consulta estados reais e alterações de configuração têm efeito definido/testado. |
| 6 | Ampliar CI para Windows e versões suportadas. | Base; workflow atual usa somente Ubuntu. | `npm ci`, SQLite, subprocessos e testes simulados passam em Windows e Linux; testar mínimo Node declarado e Python 3.12. Nenhum hardware/provedor pago no pipeline padrão. |
| 7 | Rastrear solicitação, proposta, envio e estado observado com timestamps e IDs. | Fases 0/2/3; sem alegar ACK inexistente. | Logs distinguem pedido/valor solicitado/observado; diagnósticos não expõem tokens ou dados privados por padrão. |
| 8 | Definir prontidão e prazo de sincronização da mesa, além de socket aberto. | Fase 2 e capacidades comprovadas. | Simular peer silencioso, estado incompleto e reconexão; operações dependentes de leitura recusam estado desconhecido/desatualizado. |
| 9 | Executar validação física pequena e mensurável antes de expandir controles. | Fase 0; equipamento e participação do usuário. | Registrar versões, canal/patch, fonte e limites; conferir mute/fader e recuperação na interface da mesa. |
| 10 | Medir voz e avaliar dataset em português antes de escolher modelo ou detector definitivo. | Fases 0/1/3; ambiente e áudios autorizados. | Comparar os mesmos casos com silêncio, nomes, números, música e pausas; medir erros de ação/alvo e latência mediana/percentil 95. |

Outras melhorias úteis: documentar a compatibilidade de exportação de backup com o sistema de arquivos de destino; validar recuperação com dados representativos; limitar a leitura de backups antes de carregar arquivos inteiros em memória; estabelecer retenção e rotação de logs; definir supervisão e recuperação do daemon após queda; alinhar checklists resumidos e tabelas detalhadas do plano para reduzir estados aparentemente divergentes. São oportunidades identificadas por inspeção, sem teste de consumo de memória ou queda após login nesta rodada. O indicador `exp(avg_logprob)` exibido pelo Whisper deve ser descrito como indicador do modelo, sem ser apresentado como probabilidade calibrada de acerto do comando.

Não há evidência nesta auditoria para justificar troca de Node/Python, adoção obrigatória de MCP ou inclusão imediata de uma interface web. A maior necessidade observada é completar os contratos entre os módulos existentes.

## O que falta para afirmar funcionamento no ambiente real

1. Preparar Python compatível e dependências de áudio; confirmar inicialização e dispositivo escolhido sem transmitir operações à mesa.
2. Registrar computador/Windows, firmware, driver, ligação USB, entrada física e patch de um canal seguro de teste.
3. Testar voz real com frases repetidas, silêncio e erros de reconhecimento; conferir o alvo interpretado antes de habilitar envio.
4. Validar mute e fader nesse canal com acompanhamento da interface da mesa, distinguindo envio de observação/efeito físico.
5. Testar mesa inicialmente desligada, queda/retorno de rede e ausência de execução tardia de comandos offline.
6. Testar mapeamento USB, duas entradas e comportamento de captura quando o canal está mutado.
7. Exercitar instalação após login e reinício apenas quando essa etapa for executada explicitamente; verificar processo, eventual janela e acesso aos dispositivos.
8. Restaurar backup em diretório separado, conferir cadastros e só então definir o procedimento de uso dos dados recuperados.

Gemini real, Holyrics, TTS e controles além de mute/fader têm validação própria e não são pré-requisitos para concluir os reparos locais. Testes físicos e eventuais custos permanecem fora do pipeline padrão.

## Limites do parecer

As aprovações se referem aos casos executados e ao diretório de trabalho desta data. Testes simulados não comprovam qualidade da transcrição, acústica, fidelidade do simulador, compatibilidade de todos os firmwares, isolamento entre usuários do Windows ou inicialização após reinício. A arquitetura e as funcionalidades futuras não foram consideradas implementadas apenas por estarem descritas.

O resultado autoriza afirmar que **a base testada funciona em simulação, com defeitos adicionais identificados; o modo de voz local precisa de preparação e a operação integrada real permanece sem validação nesta rodada**.


<a id="revisao-documental-interface-2026-11-19"></a>

# Revisão documental para evolução da interface

Data: 19/11/2026. A revisão inventariou todos os arquivos Markdown do projeto (`README.md`, `AGENTS.md`, documentos de `docs/` e especificações), examinou seus resumos, seções e pontos de contato com a interface, e confrontou pontos selecionados com o código local. Incluiu leitura detalhada dos contratos de cadastro, sessão, passagem, serviço, painel, backup, voz e LLM pertinentes à integração. Não é uma auditoria linha por linha de todas as afirmações históricas nem prova de ausência de divergências. Os arquivos ainda não versionados do menu foram considerados. Não se executaram mesa, áudio, provedor, Windows agendado ou dados reais.

## Fontes e tratamento

| Grupo de documentos revisados | Resultado relevante para a interface |
| --- | --- |
| `AGENTS.md`, `README.md`, `docs/arquitetura.md`, `docs/plano-de-execucao.md`, `docs/suas-pendencias.md` | Plano e arquitetura orientam prioridades e evidências; CMD é a prioridade aceita; manter validação física e decisões do usuário separadas de testes simulados. README descreve o menu parcial. |
| `analise-cadastros-e-interface.md`, `analise-tecnica-2026-11-17.md`, `diagramas.md` | A primeira é análise e proposta; a auditoria é histórico datado; o diagrama v4 é recorte histórico e não inventário completo do banco v7. Diagrama v7 segue tarefa no plano. |
| `capacidades-biblioteca.md`, `avaliacoes.md`, `medicao-de-voz.md` | Capacidades tipadas da biblioteca não provam funcionamento físico; avaliação de IA deve conferir alvos e ações deterministicamente; procedimento de medição de voz não prova operação da mesa. |
| `cadastro-sessao.md`, `cadastro-retornos.md`, `equipes-sessoes.md`, `caminhos-fisicos.md`, `passagem-guiada.md`, `captura-cadastro.md` | Cadastros, referências e ações possuem regras de sessão, estado, revisão e histórico. Listas e seletores podem ser comuns; confirmação, revogação, substituição e conflitos permanecem operações específicas. Não identificar falantes nem patch por cadastro. |
| `menu-terminal.md`, `painel-local.md`, `comandos-servico-local.md`, `servico-local.md`, `conexao-configuracao.md`, `observacao-parcial-mesa.md`, `recuperacao-servico.md` | O CMD usa cadastro local e CLI administrativo; painel web tem API local limitada; há distinção entre solicitação, observação e aplicação. Mudança de IP requer reinício; autenticação local e ACLs possuem limites. |
| `backup-local.md`, `inicializacao-windows.md`, `verificacao-documental.md` | Migrações e backups são versionados; tarefa Windows e recuperação real continuam pendentes; o verificador documental é estrutural e não substitui revisão semântica. |
| `diagnostico-voz.md`, `configuracao-voz-servico.md`, `voz-persistente.md`, `voz-no-servico.md`, `fim-de-fala.md`, `multiplas-entradas.md`, `ativacao-textual.md`, `orquestracao-voz.md`, `politica-modos.md` | Captura é manual; modo de silêncio é experimental; estados, permissões por entrada, falhas e reinício devem ser apresentados conforme serviço. Testes de dispositivos e voz reais continuam pendentes. Trechos de escopo inicial e resultados históricos não devem substituir a integração atual. |
| `fluxo-simulado.md`, `mesa-simulada.md`, `escala-fader.md`, `validacao-ferramentas.md` | Simulação testa regras e fronteiras, não a mesa física; ação enviada não é aplicação confirmada. Ajuste em pontos, limites e confirmação precisam permanecer nas operações existentes. |
| `gemini.md`, `openai.md`, `anthropic.md`, `provedores-llm.md`, `llm-configuracao-limites.md`, `llm-servico.md` | Provedores estão integrados em simulação e são opcionais; consentimento é por pedido, sem persistir chave ou texto; limite de tentativas não é orçamento financeiro. As telas não devem criar chamadas implícitas nem expor credenciais. |
| `respostas-individuais.md` | Política e fila são simuladas. Não apresentar síntese, isolamento, roteamento ou fallback ao PA como implementados. |
| `modelo.md` | Modelo orienta novas especificações; não é evidência de implementação. |

Os caminhos abreviados da tabela correspondem a `docs/` para documentos gerais e a `docs/especificacoes/` para os nomes de especificações. A lista inclui todas as especificações existentes na data da revisão; a nova especificação [evolução da interface](../sistema-atual/especificacoes/evolucao-interface-cadastros.md) foi acrescentada após o inventário.

## Achados e resolução

1. **Informação de entidade duplicada:** esquema e operações estão em `src/registry.js`, argumentos em `registry-cli.js` e auxiliares, apresentação em `terminal-registry-forms.js` e `terminal-registry-screens.js`, e painel web possui implementação própria. Catálogo de apresentação e verificadores são direção planejada, não mecanismo existente. Arquitetura, plano e nova especificação registram responsabilidade e limites.
2. **Duas integrações reais:** o menu atual de cadastro chama `runRegistryCommand` e abre banco local; comandos de serviço usam `runLocalServiceCli` e canal autenticado. O painel web usa endpoints de consulta/revisão. Não há um único contrato de API para tudo. A especificação distingue os caminhos e evita prometer que uma camada web já exista.
3. **Automação limitada pelo domínio:** esquemas físicos não explicam nomes úteis, dependências, permissões, semântica de estado e revisão. O plano propõe metadados de apresentação com operações explicitamente mapeadas e revalidação nas regras existentes. Um campo de banco novo, por si só, não habilita formulário ou escrita.
4. **Histórico de cadastro e concorrência:** correções e substituições exigem revisão e histórico; a revisão atual não cobre toda alteração nos objetos relacionados. Seletores devem distinguir duplicatas e voltar a validar no backend existente; atualização automática entre processos não é comprovada.
5. **Estado documental divergente:** as seções de situação atual de `anthropic.md` e `openai.md` descreviam integração isolada, embora `llm-servico.md` e o código integrem os três provedores; `orquestracao-voz.md` mencionava apenas Gemini; `verificacao-documental.md` dizia CI remoto não verificado apesar do resultado posterior no plano. Resumos foram corrigidos preservando os testes isolados e históricos. Nenhuma chamada real ou nova execução do CI foi realizada nesta revisão.
6. **Diagrama e backup:** a revisão anterior identificou diagrama v4 e referência do backup até v6; foram identificados como recorte histórico e atualizados para v7, respectivamente. Falta diagrama completo v7, agora incluído no plano. A revisão atual não repetiu testes de backup.
7. **Automação e proteção local:** o manifesto/token é capacidade para processos locais que o leem; ACLs específicas Windows e autenticação entre usuários não foram comprovadas. O catálogo não pode ser interpretado como autorização ou abertura para rede. Tela não deve exibir token nem credencial.
8. **Ordem dos campos nas especificações:** 31 especificações começam com o título `#` antes de `## Situação atual`, embora a regra do projeto determine que a especificação comece com esse resumo. O verificador atual garante a presença de campos, mas não sua posição. A normalização e a melhoria da verificação ficaram registradas no plano; não foram feitas alterações mecânicas abrangentes nesta revisão.

## Decisões e prioridades registradas

O usuário escolheu manter CMD e telas modulares. A arquitetura registra a direção de um catálogo de apresentação e a preservação dos contratos, sem definir implementação pronta ou exigir mudança de esquema. O [plano integrado](../plano-de-execucao.md) detalha fases, dependências, aceites e limites. A [especificação](../sistema-atual/especificacoes/evolucao-interface-cadastros.md) estabelece as fronteiras e a relação entre interface, comandos de cadastro, serviço e painel web.

Primeira entrega futura recomendada: inventário dos contratos, baseline reproduzível e, em seguida, pessoa e equipamento usando operações existentes. Referências, relações com estados especiais, interface web e validações reais seguem por etapas. Não criar filas, fontes, permissões, transações ou capacidades de mesa que não existam nas regras atuais.

## Limites e verificação desta revisão

A conferência de código foi direcionada aos achados e contratos de integração; não foram reavaliados todos os cenários de cada componente. Executar `npm run docs:check` verifica a estrutura e links locais suportados, não o significado nem âncoras, dados reais, capacidades físicas ou fidelidade completa da revisão. Resultados de testes anteriores são mantidos por data no plano. As pendências do usuário e critérios de validação em equipamento continuam abertos.
