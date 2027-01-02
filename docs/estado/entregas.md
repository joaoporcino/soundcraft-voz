---
nome: "Entregas"
resumo: "Todas as entregas com nível, evidências, limitações e próximos passos, geradas a partir de docs/estado/estado.json."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["estado.json","README.md","../plano-de-execucao.md"]
---

# Entregas

Arquivo gerado por `npm run estado` a partir de [estado.json](estado.json); não editar à mão. Visão resumida no [plano de execução](../plano-de-execucao.md).

## Resumo por área

### Área mesa

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [DOMINIO-ENVIO](#dominio-envio) | Intenções puras de nível e mute de envio | ci | bloqueado |
| [EQ-AFS2-CATALOGO](#eq-afs2-catalogo) | AFS2 no fork, no catálogo e no Jev | proposto | proximo |
| [EQ-APLICACAO-ASSISTIDA](#eq-aplicacao-assistida) | Aplicação assistida com aprovação e desfazer (etapa 3) | proposto | proximo |
| [EQ-COLETA-MEDICAO](#eq-coleta-medicao) | Coleta e medição para a EQ assistida (etapa 0) | proposto | proximo |
| [EQ-RTA-MESA](#eq-rta-mesa) | Investigação do RTA da Ui24R | proposto | proximo |
| [MESA-CAPACIDADE](#mesa-capacidade) | Avaliação de capacidade declarada da mesa | ci | bloqueado |
| [MESA-FADER-ENVIO-SIMULADO](#mesa-fader-envio-simulado) | Fader de envio simulado com limites por capacidade | ci | pausado |
| [MESA-MUTE-CONTRIBUICOES](#mesa-mute-contribuicoes) | Mute de um canal nas mixagens selecionadas | ci | proximo |
| [MESA-PATCH-CONFERENCIA-ABERTURA](#mesa-patch-conferencia-abertura) | Conferência do patch salvo com a mesa na abertura | simulado | proximo |
| [MESA-PREPOS-SIMULADO](#mesa-prepos-simulado) | Simulador de pré/pós-fader de envio | ci | pausado |
| [MESA-SESSAO-CONTINUA](#mesa-sessao-continua) | Sessão contínua de observação Soundcraft | ci | concluido |
| [MESA-SIMULADA](#mesa-simulada) | Mesa simulada de mute | ci | pausado |
| [MESA-UI-WS-SIMULADA](#mesa-ui-ws-simulada) | Mesa Ui simulada por WebSocket com estado e persistência | ci | pausado |
| [PILOTO-MUTE-FALA](#piloto-mute-fala) | Mute enquanto fala, com watchdog | proposto | pausado |
| [PILOTO-TRAVAS](#piloto-travas) | Travas de passo, teto, frequência e desfazer | ci | proximo |
| [PRESET-PESSOA-MICROFONE](#preset-pessoa-microfone) | Preset do sistema por pessoa e microfone | proposto | proximo |
| [SOUNDCRAFT-CONEXAO](#soundcraft-conexao) | Cancelamento e encerramento da conexão no fork | contrato | proximo |
| [SOUNDCRAFT-CONTROLES](#soundcraft-controles) | Controles de canal, envio, efeito e grupo de mute sobre o fork | simulado | pausado |
| [SOUNDCRAFT-CONTROLES-MESA](#soundcraft-controles-mesa) | Automix, saídas, shows, reprodução e gravação sobre o fork (segunda leva) | simulado | pausado |
| [SOUNDCRAFT-DIAGNOSTICO-LEITURA](#soundcraft-diagnostico-leitura) | Diagnóstico de leitura da mesa por script | fisico | pausado |
| [SOUNDCRAFT-ESCOPO-ENVIO](#soundcraft-escopo-envio) | Resolução do conjunto de envios afetados por vínculos | ci | proximo |
| [SOUNDCRAFT-FADER-CANAL](#soundcraft-fader-canal) | Fader principal de canal pelo adapter | ci | bloqueado |
| [SOUNDCRAFT-FADER-ENVIO](#soundcraft-fader-envio) | Fader absoluto de envio AUX pelo adapter | ci | proximo |
| [SOUNDCRAFT-FORK-EMPACOTAMENTO](#soundcraft-fork-empacotamento) | Fork fixado da biblioteca Soundcraft | simulado | pausado |
| [SOUNDCRAFT-FX-PATCH-MATRIZ](#soundcraft-fx-patch-matriz) | Efeitos, roteamento físico e AUX como matriz | proposto | pausado |
| [SOUNDCRAFT-MUTE-CANAL](#soundcraft-mute-canal) | Mute de canal pelo adapter | ci | pausado |
| [SOUNDCRAFT-MUTE-ENVIO-ADAPTER](#soundcraft-mute-envio-adapter) | Adapter de mute de envio AUX | proposto | pausado |
| [SOUNDCRAFT-OBSERVACOES](#soundcraft-observacoes) | Observação de mute e fader recebidos com geração de conexão | fisico | proximo |
| [SOUNDCRAFT-PAN](#soundcraft-pan) | Pan de canal e de envio AUX | proposto | pausado |
| [SOUNDCRAFT-PONTOS-ENVIO](#soundcraft-pontos-envio) | Pré/pós-fader e pré/pós-processamento de envio AUX | ci | pausado |
| [SOUNDCRAFT-PORTA-OPERACOES](#soundcraft-porta-operacoes) | Porta de nível e mute sobre a mesa simulada, na CLI e no terminal | simulado | proximo |
| [SOUNDCRAFT-PRESETS-NATIVOS](#soundcraft-presets-nativos) | Pesquisa dos presets nativos da Ui24R para o fork | proposto | proximo |
| [SOUNDCRAFT-PROCESSAMENTOS](#soundcraft-processamentos) | EQ, filtros, gate, compressor e demais processamentos | simulado | pausado |
| [SOUNDCRAFT-TOPOLOGIA](#soundcraft-topologia) | Fonte de topologia por vínculos e modo matriz | ci | pausado |

### Área acesso

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [ACL-CAMPOS](#acl-campos) | Projeção de campos autorizados | ci | pausado |
| [ACL-CONCESSOES](#acl-concessoes) | Concessões de acesso e administração | ci | pausado |
| [ACL-UNICA](#acl-unica) | ACL como única regra de acesso, com alcance resolvido pelos cadastros | simulado | proximo |
| [EVENTO-ETAPA-ATUAL](#evento-etapa-atual) | Etapa atual do evento, com início em passagem de som e acesso por etapa | simulado | proximo |
| [VOZ-EVENTO-PADRAO](#voz-evento-padrao) | Evento padrão sem evento definido: todos os canais como operador de mesa | contrato | proximo |

### Área cadastros

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CADASTRO-APELIDOS-CONJUNTOS](#cadastro-apelidos-conjuntos) | Apelidos e conjuntos de equipamentos no cadastro | contrato | proximo |
| [CADASTRO-EQUIPAMENTOS](#cadastro-equipamentos) | Cadastro local e exclusão de equipamentos | contrato | descartado |
| [CADASTRO-EVENTOS](#cadastro-eventos) | Cadastro local de eventos e participantes | ci | proximo |
| [CADASTRO-PESSOAS-EQUIPES](#cadastro-pessoas-equipes) | Cadastro local de pessoas e equipes | contrato | descartado |
| [CADASTRO-VINCULOS](#cadastro-vinculos) | Vínculos entre cadastros nos dois sentidos e consultas de ficha | simulado | proximo |
| [DOMINIO-CALENDARIO](#dominio-calendario) | Domínio de calendário dos eventos: ocorrências com início e fim | simulado | proximo |
| [DOMINIO-EQUIPAMENTOS](#dominio-equipamentos) | Domínio de equipamentos, funções de áudio e portas | ci | pausado |
| [DOMINIO-EVENTOS](#dominio-eventos) | Domínio de participante e uso de equipamento no evento | ci | pausado |
| [DOMINIO-PESSOAS](#dominio-pessoas) | Domínio de pessoa, papel e equipe | ci | pausado |

### Área persistencia

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [BANCO-LOCAL-ARQUIVO](#banco-local-arquivo) | Banco local SQLite em arquivo | ci | bloqueado |
| [EVENTO-REVISAO-DURAVEL](#evento-revisao-duravel) | Revisão durável do agregado de evento | ci | pausado |
| [PERSIST-ACESSO](#persist-acesso) | Persistência de concessões em SQLite | ci | concluido |
| [PERSIST-EQUIPAMENTOS](#persist-equipamentos) | Persistência de equipamentos e portas | ci | pausado |
| [PERSIST-EQUIPES](#persist-equipes) | Persistência de equipes | ci | pausado |
| [PERSIST-EVENTOS](#persist-eventos) | Persistência de eventos e último evento selecionado | simulado | proximo |
| [PERSIST-PESSOAS](#persist-pessoas) | Persistência de pessoas e papéis | ci | pausado |

### Área harness

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [HARNESS-AVALIACAO](#harness-avaliacao) | Avaliação repetível de interpretação | simulado | pausado |
| [HARNESS-FILA](#harness-fila) | Fila sequencial de ações | ci | proximo |
| [HARNESS-PREFLIGHT](#harness-preflight) | Preflight e resolução de referências de lote | simulado | proximo |
| [HARNESS-PROPOSTA-MUTE](#harness-proposta-mute) | Fluxo experimental de proposta de mute | contrato | descartado |
| [HARNESS-RETRATO](#harness-retrato) | Retrato parcial autorizado do evento | ci | proximo |
| [HARNESS-SEMANTICA](#harness-semantica) | Validação semântica de lote e envelope | simulado | proximo |
| [JEV-CHOICE-ACOES](#jev-choice-acoes) | Loop de interpretação com Jev Choice | ci | proximo |
| [JEV-RETORNO-EXPERIMENTAL](#jev-retorno-experimental) | Ensaio de texto com Jev e retorno simulado | contrato | descartado |
| [JEV-TRANSPORTE](#jev-transporte) | Transporte Jev com validação estrutural de Choice | ci | proximo |
| [LLM-PORTA](#llm-porta) | Porta comum de interpretação com provedores | simulado | proximo |
| [LLM-PROVEDOR-REAL](#llm-provedor-real) | Configuração da conta Jev para uso real | proposto | proximo |
| [RETORNO-TEXTO-ACL](#retorno-texto-acl) | Ajuste de retorno por texto com concessões | ci | proximo |
| [VOZ-LOOP-HARNESS](#voz-loop-harness) | Voz no mesmo loop do texto, com operações genéricas e contexto pela ACL | contrato | proximo |

### Área voz

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CAPTURA-AUDIO](#captura-audio) | Captura de áudio | simulado | proximo |
| [EQ-AVISO-MICROFONIA](#eq-aviso-microfonia) | Aviso de microfonia por detector clássico (etapa 4) | simulado | proximo |
| [EQ-CONFERENCIA-FONTE](#eq-conferencia-fonte) | Conferência da fonte por classificador (etapa 1) | proposto | proximo |
| [EQ-EXPERIMENTO-REDE](#eq-experimento-rede) | Experimento com rede para ajuste de EQ (etapa 5) | proposto | proximo |
| [EQ-SUGESTAO-CURVA-ALVO](#eq-sugestao-curva-alvo) | Sugestão de EQ por curva-alvo, sem aplicar (etapa 2) | simulado | proximo |
| [PILOTO-AVALIACAO-ENSAIO](#piloto-avaliacao-ensaio) | Avaliação de voz no ensaio | proposto | proximo |
| [PILOTO-CAPTURA-MULTICANAL-SIMULADA](#piloto-captura-multicanal-simulada) | Captura multicanal simulada e origem do pedido de voz | ci | concluido |
| [PILOTO-CAPTURA-PEDAL](#piloto-captura-pedal) | Captura por pedal e transcrição local | contrato | pausado |
| [PILOTO-DIAG-PEDAL](#piloto-diag-pedal) | Diagnóstico de identificação dos pedais | contrato | pausado |
| [PILOTO-DIAG-USB](#piloto-diag-usb) | Diagnóstico da captura USB multicanal | ci | proximo |
| [PILOTO-INTERPRETADOR](#piloto-interpretador) | Catálogo de comandos da pessoa e escolha pelo Jev | ci | pausado |
| [PILOTO-PARAKEET-SIMULADO](#piloto-parakeet-simulado) | Fluxo de voz com Parakeet em mesa WebSocket simulada | ci | concluido |
| [PILOTO-REGISTRO](#piloto-registro) | Registro local dos acionamentos do piloto | ci | proximo |
| [PILOTO-VOZ-CLI](#piloto-voz-cli) | Teste supervisionado de voz pela CLI com retorno simulado | ci | concluido |
| [TRANSCRICAO-MOTOR-REAL](#transcricao-motor-real) | Motor real de transcrição | ci | proximo |
| [TRANSCRICAO-PORTA](#transcricao-porta) | Porta de transcrição com motor fictício | ci | proximo |
| [VOZ-CADASTROS](#voz-cadastros) | Cadastros, vínculos e eventos por voz no loop do Jev | simulado | proximo |
| [VOZ-COMANDO-LONGO](#voz-comando-longo) | Preparação do evento em um único comando de voz | proposto | proximo |
| [VOZ-CONFERE-NIVEL](#voz-confere-nivel) | Conferência de nível e mute com a frase dita | simulado | pausado |
| [VOZ-DETECTOR-SILERO](#voz-detector-silero) | Detector de fala Silero como opção, comparado com o limiar automático | proposto | pausado |
| [VOZ-GRAVACAO-AVALIACAO](#voz-gravacao-avaliacao) | Gravação opcional de áudio, revisão e avaliação da voz | simulado | pausado |
| [VOZ-LEITURA-MESA](#voz-leitura-mesa) | Leitura da mesa por voz | simulado | pausado |
| [VOZ-ORIGEM](#voz-origem) | Voz pelo USB da mesa segue quem usa o microfone no evento | simulado | proximo |
| [VOZ-PALAVRA-DE-AVISO](#voz-palavra-de-aviso) | Escuta contínua dos microfones com palavra de aviso configurável | simulado | proximo |
| [VOZ-REGISTRO-COMANDOS](#voz-registro-comandos) | Registro dos comandos de voz identificados e do desfecho | simulado | pausado |
| [VOZ-RESPONDE-DUVIDA](#voz-responde-duvida) | Resposta na tela quando falta só o canal | simulado | pausado |
| [VOZ-VINCULO-ENTRADA-COMPUTADOR](#voz-vinculo-entrada-computador) | Vínculo da pessoa com a entrada de áudio do computador | simulado | proximo |

### Área interfaces

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [API-LOCAL](#api-local) | API local para programas externos pedirem operações do catálogo | proposto | proximo |
| [APP-COMPOSICAO](#app-composicao) | Composição da aplicação | fisico | em_andamento |
| [ESCOLHA-RETORNO-LOCAL](#escolha-retorno-local) | Cadastro de músicos e escolha local de retorno | simulado | bloqueado |
| [EXECUTOR-MUTE-ENVIO](#executor-mute-envio) | Executor isolado de mute de envio | ci | bloqueado |
| [GESTAO-CADASTROS-CLI](#gestao-cadastros-cli) | Gestão de papéis, pessoas, equipes, equipamentos e eventos pela CLI | simulado | concluido |
| [HOLYRICS-MODULO](#holyrics-modulo) | Módulo do Holyrics para trocar etapa e mutar pela API local | proposto | proximo |
| [INTERFACE-CLI](#interface-cli) | CLI da reconstrução | fisico | em_andamento |
| [INTERFACE-DISPATCH](#interface-dispatch) | Despachante de operações das interfaces | ci | pausado |
| [INTERFACE-TUI](#interface-tui) | Terminal administrativo em Ink: início, pessoas e demais cadastros | simulado | proximo |
| [INTERFACE-WEB](#interface-web) | Interface web de operação | proposto | pausado |
| [PILOTO-CONFIG](#piloto-config) | Configuração do piloto em arquivo | ci | proximo |
| [PILOTO-ENSAIO-VISITA](#piloto-ensaio-visita) | Ensaio offline da visita de leitura e comissionamento | simulado | em_andamento |

### Área instalacao

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CADASTRO-INSTALACAO-JSON](#cadastro-instalacao-json) | Cadastro, consulta e edição da instalação em JSON | simulado | bloqueado |
| [INSTALACAO-CONEXAO-PORTAS](#instalacao-conexao-portas) | Conexão entre portas de equipamentos na CLI e no terminal | simulado | proximo |
| [INSTALACAO-VINCULO-ENTRADA](#instalacao-vinculo-entrada) | Vínculo de equipamento com a entrada da mesa na CLI e no terminal | ci | proximo |
| [INSTALADOR](#instalador) | Instalador no terminal | simulado | pausado |
| [MESA-CONEXAO-CADASTRO](#mesa-conexao-cadastro) | Cadastro local da conexão de rede da mesa | ci | proximo |
| [MESA-PATCH-CADASTRO](#mesa-patch-cadastro) | Cadastro confirmado do patch observado | ci | proximo |

### Área infra

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [INFRA-ADERENCIA](#infra-aderencia) | Verificação de aderência entre contrato, código e testes | ci | proximo |
| [INFRA-ANCORAS](#infra-ancoras) | Validação de âncoras com leitura de Markdown comum | ci | concluido |
| [INFRA-CI](#infra-ci) | Integração contínua em Windows e Linux | ci | proximo |
| [INFRA-DOCS-CHECK](#infra-docs-check) | Verificação documental e mapa de domínio | ci | concluido |
| [INFRA-EAP-DOCS](#infra-eap-docs) | EAP de implementação por documento | ci | proximo |
| [INFRA-ESTADO](#infra-estado) | Verificador de estado e vistas geradas | simulado | proximo |
| [INFRA-FRONTEIRAS](#infra-fronteiras) | Verificação de dependências entre camadas | ci | concluido |
| [INFRA-GOVERNANCA](#infra-governanca) | Governança dos quatro pilares no CI e no desenvolvimento com agentes | proposto | proximo |
| [INFRA-GOVERNANCA-P0](#infra-governanca-p0) | Instruções, regras de revisão e rastreabilidade | contrato | concluido |
| [INFRA-GOVERNANCA-P1-SKILLS](#infra-governanca-p1-skills) | Evolução das três skills e criação de três procedimentos | contrato | concluido |
| [INFRA-GOVERNANCA-P1-VALIDACAO](#infra-governanca-p1-validacao) | Verificação estrutural de regras, agentes e skills | simulado | pausado |
| [INFRA-GOVERNANCA-P2](#infra-governanca-p2) | Revisores, instruções por área e pesquisa de integrações | simulado | concluido |
| [INFRA-GOVERNANCA-P3](#infra-governanca-p3) | Avaliação de comportamento dos agentes e estudo do Jev | simulado | pausado |
| [INFRA-HOOK-METAS](#infra-hook-metas) | Hook consultivo de revisão de metas | simulado | concluido |
| [INFRA-LINT](#infra-lint) | Lint com ESLint | ci | concluido |
| [INFRA-SEGURANCA](#infra-seguranca) | Varredura de segredos e auditoria de dependências | ci | concluido |
| [ORGANIZACAO-APLICACAO](#organizacao-aplicacao) | Organização da camada de aplicação em módulos verificados | simulado | proximo |

## Detalhes

### DOMINIO-ENVIO

- **Título:** Intenções puras de nível e mute de envio
- **Nível/andamento:** ci / bloqueado
- **Especificação:** [docs/especificacoes/dominio/mesa/envio.md](../especificacoes/dominio/mesa/envio.md)
- **Código:** [src/dominio/mesa/envio.js](../../src/dominio/mesa/envio.js)
- **Testes:** [test/dominio/mesa/envio.test.js](../../test/dominio/mesa/envio.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Quatro testes de intenção com capacidades fictícias
  - 2026-12-08 — teste_local: Consumido pelo comando de M2 (nivel_envio_mesa) com capacidade da porta simulada; intenção de nível valida unidade e faixa
- **Limitações:**
  - Limites e unidade vêm da capacidade fornecida; sem escala universal
- **Critério de promoção:** ser consumido pelo comando de M2 com capacidade real e aprovado no CI
- **Próximo passo:** Consumir capacidade real da Ui24R (PU-01)
- **Bloqueio:** O domínio e a generalização para canal e envio estão prontos e testados; consumir a capacidade real da Ui24R depende da mesa para teste físico e da fonte das declarações de capacidade (PU-01).

### EQ-AFS2-CATALOGO

- **Título:** AFS2 no fork, no catálogo e no Jev
- **Nível/andamento:** proposto / proximo
- **Depende de:** SOUNDCRAFT-FORK-EMPACOTAMENTO, ACL-CONCESSOES, VOZ-LOOP-HARNESS
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Limitações:**
  - Codificação dos campos afs.* e faixa de sensibilidade não confirmadas; não há escrita antes da captura
  - Proposta a confirmar no contrato: só o operador de mesa, por atuar em saídas (AUX e master)
  - Limpar filtros durante o culto pode trazer a microfonia de volta; bypass não é limpeza e nenhum dos dois restaura o estado anterior
  - A mesa não guarda o AFS2 em show nem snapshot na versão do manual
- **Próximo passo:** Capturar os campos afs.* na visita (item 8 de docs/avaliacoes.md, PU-01) e especificar o contrato do processador em docs/especificacoes/integracoes/adapters/soundcraft-ui.md (MESA-32). Depois, setters no fork joaoporcino/soundcraft-ui (modo fixed, live e lock, sensibilidade, limpar filtros e bypass), pacote novo em vendor/soundcraft-ui/, adapter em src/integracoes/adapters/, operações genéricas em src/aplicacao/operacoes/catalogo-operacoes-mesa.js e executor-operacoes-mesa.js e exposição ao Jev por src/harness/projetar-catalogo.js. Limpar filtros só entra após a PU-47. Aceite: testes com mesa simulada conferem chave e valor de cada setter; perfis sem permissão de operador de mesa são recusados sem escrita; confirmação perdida resulta em resultado desconhecido sem reenvio.

### EQ-APLICACAO-ASSISTIDA

- **Título:** Aplicação assistida com aprovação e desfazer (etapa 3)
- **Nível/andamento:** proposto / proximo
- **Depende de:** EQ-SUGESTAO-CURVA-ALVO, SOUNDCRAFT-PROCESSAMENTOS, ACL-CONCESSOES, VOZ-LOOP-HARNESS
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Limitações:**
  - A EQ do canal altera o PA: só na passagem de som, fora do culto, com aprovação do operador
  - O escopo de cada pessoa vem da ACL; só o operador de mesa mexe na master
  - O contrato precisa dizer como a aprovação da sugestão convive com a decisão de não pedir confirmação adicional em comandos
  - O adapter de escrita não resolve vínculos estéreo nem garante atomicidade
- **Próximo passo:** Compor src/integracoes/adapters/soundcraft-ui-processamento-escrita.js com destino, escopo e ACL e especificar no catálogo aplicar e desfazer a sugestão, inclusive a aprovação por voz via Jev. Aceite: em mesa simulada, sem aprovação ou sem permissão não há escrita; a sugestão é relida e revalidada antes de aplicar; limites da PU-48 respeitados; valor anterior guardado, desfazer o restaura e o efeito é confirmado por leitura; na mesa, restauração observada com autorização.

### EQ-COLETA-MEDICAO

- **Título:** Coleta e medição para a EQ assistida (etapa 0)
- **Nível/andamento:** proposto / proximo
- **Depende de:** CAPTURA-AUDIO, SOUNDCRAFT-PROCESSAMENTOS
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md), [docs/especificacoes/integracoes/capturador-audio.md](../especificacoes/integracoes/capturador-audio.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Limitações:**
  - Depende da visita com a Ui24R e de autorização por execução; nada foi gravado nem medido
  - Nenhuma escala de filtro da mesa foi conferida e o ponto em que o master sai no USB não está confirmado
  - A porta de captura não grava áudio; a ferramenta de gravação está por definir
  - As gravações são vozes de pessoas: exigem consentimento, guarda local fora do repositório e prazo de descarte
- **Próximo passo:** Na visita autorizada, seguir os itens 1 a 6 da coleta para a EQ assistida em docs/avaliacoes.md (PU-01). Aceite: WAV de 48 kHz por canal e do master da passagem e de um culto, fora do repositório; por fonte, a EQ aprovada pelo operador com ganho, HPF e AFS2 lidos da mesa; tabela da resposta medida das quatro bandas, com o tipo de filtro das bandas 1 e 4, registrada em docs/especificacoes/integracoes/adapters/soundcraft-ui.md, com os valores iniciais restaurados e conferidos por outra conexão.

### EQ-RTA-MESA

- **Título:** Investigação do RTA da Ui24R
- **Nível/andamento:** proposto / proximo
- **Depende de:** MESA-UI-WS-SIMULADA
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md](../especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md)
- **Limitações:**
  - Há um só RTA ativo por vez na Ui24R, compartilhado entre clientes (manual da versão documentada; firmware da mesa não verificado)
  - Não se sabe se o RTA passa pelo WebSocket, nem a resolução, a taxa e o ponto de medição. Se medir depois da EQ, serve para conferir o efeito da EQ aplicada, o que o USB não mostra
  - capturar-mesa registra quadros binários só pelo tamanho
- **Próximo passo:** Na visita autorizada (PU-01), capturar com scripts/capturar-mesa-ui.js a transmissão do RTA ligado pelo aplicativo da mesa, antes ajustando o script se os dados vierem em quadros binários. Aceite: registro em docs/especificacoes/integracoes/adapters/soundcraft-ui.md de transporte, formato, resolução, taxa e ponto de medição (antes ou depois da EQ, provado alterando uma banda com restauração), efeito sobre um segundo cliente e a decisão de usar ou descartar o RTA na conferência da EQ.

### MESA-CAPACIDADE

- **Título:** Avaliação de capacidade declarada da mesa
- **Nível/andamento:** ci / bloqueado
- **Especificação:** [docs/especificacoes/integracoes/capacidade-mesa.md](../especificacoes/integracoes/capacidade-mesa.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/capacidade-mesa.js](../../src/integracoes/capacidade-mesa.js), [src/integracoes/avaliar-capacidade-mesa.js](../../src/integracoes/avaliar-capacidade-mesa.js)
- **Testes:** [test/integracoes/capacidade-mesa.test.js](../../test/integracoes/capacidade-mesa.test.js), [test/integracoes/avaliar-capacidade-mesa.test.js](../../test/integracoes/avaliar-capacidade-mesa.test.js)
- **Critérios rastreados:** [CAPACIDADE-DESCONHECIDA](../especificacoes/integracoes/capacidade-mesa.md#avalia%C3%A7%C3%A3o-restrita-da-declara%C3%A7%C3%A3o-resolvida)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Registro único, ausência, ambiguidade e direção com declarações fictícias
- **Limitações:**
  - A CLI supervisionada recusa ajuste sem capacidade. Falta fonte verificável para declarações da Ui24R por firmware e alvo.
- **Critério de promoção:** Declaração de capacidade do modelo/firmware observada e validada; consumo pela APP-COMPOSICAO com recusas determinísticas para capacidade ausente ou incompatível.
- **Próximo passo:** Em sessão autorizada, coletar o primeiro ajuste e restauração por duas conexões. Revisar a evidência antes de declarar capacidade da Ui24R para o envio (PU-01, PU-19).
- **Bloqueio:** A Ui24R e o firmware foram identificados. Falta executar o primeiro ajuste supervisionado e observar a restauração para revisar uma fonte de capacidade (PU-01, PU-19).

### MESA-FADER-ENVIO-SIMULADO

- **Título:** Fader de envio simulado com limites por capacidade
- **Nível/andamento:** ci / pausado
- **Depende de:** MESA-CAPACIDADE, ACL-CONCESSOES
- **Especificação:** [docs/especificacoes/dominio/mesa/envio.md](../especificacoes/dominio/mesa/envio.md), [docs/especificacoes/aplicacao/casos-uso-mesa-detalhados.md](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/casos/mesa/fader-envio-simulado.md](../especificacoes/aplicacao/casos/mesa/fader-envio-simulado.md)
- **Código:** [src/integracoes/fader-simulada.js](../../src/integracoes/fader-simulada.js), [src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js](../../src/aplicacao/casos-de-uso/mesa/fader-envio-simulado.js), [src/dominio/acesso/ator.js](../../src/dominio/acesso/ator.js)
- **Testes:** [test/integracoes/fader-simulada.test.js](../../test/integracoes/fader-simulada.test.js), [test/aplicacao/fader-envio-simulado.test.js](../../test/aplicacao/fader-envio-simulado.test.js), [test/integracoes/fader-acesso-e2e.test.js](../../test/integracoes/fader-acesso-e2e.test.js), [test/integracoes/capacidade-fader-e2e.test.js](../../test/integracoes/capacidade-fader-e2e.test.js), [test/integracoes/lote-fader-mute-e2e.test.js](../../test/integracoes/lote-fader-mute-e2e.test.js), [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js)
- **Critérios rastreados:** [AUTORIZACAO-FADER-SIMULADO](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md#mesa-03--ajustar-n%C3%ADvel-de-envio), [VARIACAO-SOBRE-OBSERVADO](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-das-opera%C3%A7%C3%B5es-gen%C3%A9ricas), [OBSERVACAO-REVISADA-FADER-SIMULADO](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md#mesa-03--ajustar-n%C3%ADvel-de-envio)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Fluxo de nível absoluto com ACL SQLite em memória, limites por fixture e revogação
  - 2026-12-16 — teste_local: As chamadas registradas mostram autorização, leitura, reautorização e efeito com destino e revisão exatos. Revogar após a leitura impede a emissão. (`test/aplicacao/fader-envio-simulado.test.js`)
- **Limitações:**
  - Escala real, menos infinito e fader relativo não definidos
- **Critério de promoção:** ser substituído pelo fluxo real de SOUNDCRAFT-FADER-ENVIO em M2 ou descartado
- **Próximo passo:** Manter como referência de contrato

### MESA-MUTE-CONTRIBUICOES

- **Título:** Mute de um canal nas mixagens selecionadas
- **Nível/andamento:** ci / proximo
- **Depende de:** EXECUTOR-MUTE-ENVIO, INTERFACE-DISPATCH
- **Especificação:** [docs/especificacoes/aplicacao/mesa/mute-contribuicoes.md](../especificacoes/aplicacao/mesa/mute-contribuicoes.md), [docs/especificacoes/aplicacao/casos-uso-mesa.md](../especificacoes/aplicacao/casos-uso-mesa.md), [docs/especificacoes/aplicacao/casos-uso-mesa-detalhados.md](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md), [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/mesa/definir-mute-contribuicao.md](../especificacoes/aplicacao/casos/mesa/definir-mute-contribuicao.md)
- **Código:** [src/aplicacao/casos-de-uso/mesa/definir-mute-contribuicao.js](../../src/aplicacao/casos-de-uso/mesa/definir-mute-contribuicao.js)
- **Testes:** [test/aplicacao/executar-mute-envio.test.js](../../test/aplicacao/executar-mute-envio.test.js), [test/interfaces/cli-mesa-acl-e2e.test.js](../../test/interfaces/cli-mesa-acl-e2e.test.js)
- **Critérios rastreados:** [PORTA-MUTE-TECNICA](../especificacoes/aplicacao/mesa/mute-contribuicoes.md#fronteira-da-porta-de-mute)
- **Evidências:**
  - 2026-12-09 — teste_local: CLI e fachada do harness despacham o mesmo mute tipado para principal e AUX. Os testes conferem destinos preservados, concessão para principal em todas as entradas, revogação no lote e parada em entrega incerta. (`test/interfaces/cli-mesa-acl-e2e.test.js`)
  - 2026-12-09 — teste_local: Um retrato com status de acesso ou cancelamento é indisponível. Um retorno de escrita com esses status fica como resultado desconhecido. (`test/aplicacao/executar-mute-envio.test.js`)
  - 2026-12-18 — ci: CLI e fachada do harness aplicaram e reverteram mute em principal e AUX. A revogação interrompeu o lote sem tocar os destinos restantes. Os cenários passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50297065172/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50297065172/attempts/1)) · revisão `6abf6c3c375aed71d8837305b53bd22c3f44c579`
- **Limitações:**
  - O harness aceita o pedido tipado pela fachada. A interpretação de texto livre ainda está restrita ao nível no retorno.
  - Equipamento com herança de mute em envios pós-fader exige verificação de escopo antes de ser composto.
- **Critério de promoção:** Com autorização, observar a independência do mute por destino no adapter físico, inclusive em AUX pós-fader, conforme MESA-07 (PU-01).
- **Próximo passo:** Validar a independência do mute por destino ao compor o adapter físico (PU-01).

### MESA-PATCH-CONFERENCIA-ABERTURA

- **Título:** Conferência do patch salvo com a mesa na abertura
- **Nível/andamento:** simulado / proximo
- **Depende de:** MESA-SESSAO-CONTINUA, MESA-PATCH-CADASTRO, VOZ-ORIGEM
- **Especificação:** [docs/especificacoes/dominio/mesa/roteamento-mesa.md](../especificacoes/dominio/mesa/roteamento-mesa.md), [docs/especificacoes/dominio/voz/entrada-usb-mesa.md](../especificacoes/dominio/voz/entrada-usb-mesa.md), [docs/especificacoes/aplicacao/casos/mesa/conferir-patch-salvo.md](../especificacoes/aplicacao/casos/mesa/conferir-patch-salvo.md)
- **Código:** [src/aplicacao/casos-de-uso/mesa/conferir-patch-salvo.js](../../src/aplicacao/casos-de-uso/mesa/conferir-patch-salvo.js), [src/composicao/conferencia-patch.js](../../src/composicao/conferencia-patch.js), [src/interfaces/observacao-mesa-processo.js](../../src/interfaces/observacao-mesa-processo.js), [src/interfaces/tui/patch-revisao.js](../../src/interfaces/tui/patch-revisao.js), [src/interfaces/tui/conferencia-patch-texto.js](../../src/interfaces/tui/conferencia-patch-texto.js)
- **Testes:** [test/aplicacao/casos-de-uso/mesa/conferir-patch-salvo.test.js](../../test/aplicacao/casos-de-uso/mesa/conferir-patch-salvo.test.js), [test/integracoes/conferencia-patch-e2e.test.js](../../test/integracoes/conferencia-patch-e2e.test.js), [test/interfaces/tui-conferencia-patch.test.js](../../test/interfaces/tui-conferencia-patch.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js)
- **Critérios rastreados:** [PATCH-CONFERENCIA-RESULTADO](../especificacoes/dominio/mesa/roteamento-mesa.md#crit%C3%A9rios-da-confer%C3%AAncia), [PATCH-CONFERENCIA-NAO-BLOQUEIA](../especificacoes/dominio/mesa/roteamento-mesa.md#crit%C3%A9rios-da-confer%C3%AAncia), [PATCH-CONFERENCIA-ACOMPANHA](../especificacoes/dominio/mesa/roteamento-mesa.md#crit%C3%A9rios-da-confer%C3%AAncia), [PATCH-CONFERENCIA-CONFIRMACAO](../especificacoes/dominio/mesa/roteamento-mesa.md#crit%C3%A9rios-da-confer%C3%AAncia)
- **Evidências:**
  - 2026-12-30 — teste_local: Com a mesa simulada, mudança de rota por outro cliente, queda e reconexão atualizaram o resultado sem comando à mesa. Só a confirmação atual gravou. Com a mesa desligada, a observação encerrou no prazo. A escuta avisou a divergência e atendeu o pedido seguinte. A revisão independente achou que voltar ao início antes da resposta da mesa mantinha “conferindo”; a correção tem teste próprio. (`test/integracoes/conferencia-patch-e2e.test.js`)
- **Limitações:**
  - Só nos microfones sem entrada física informada no vínculo, uma mudança de patch na mesa pode atribuir a fala, com os acessos correspondentes, a outra pessoa até a confirmação. Risco aceito pelo usuário em 30/12/2026
  - Compara somente rotas de entrada e AUX reconhecidas; destino não reconhecido fica como não conferido
  - Fader, mute, ganho e nomes de canal continuam lidos da mesa e fora do cadastro
  - A conferência usa a mesa do documento da instalação, a mesma das origens de voz pelo USB; outra mesa escolhida com --mesa não é conferida
  - O anúncio da conferência na escuta iniciada pelo terminal não tem teste de ponta a ponta; a escuta pela CLI tem
- **Critério de promoção:** Executar os quatro critérios no CI em Windows e Ubuntu e conferir em sessão autorizada que o resultado corresponde ao patch da Ui24R (PU-01).
- **Próximo passo:** Integrar e registrar a execução de CI; depois conferir na Ui24R em sessão autorizada (PU-01).

### MESA-PREPOS-SIMULADO

- **Título:** Simulador de pré/pós-fader de envio
- **Nível/andamento:** ci / pausado
- **Depende de:** MESA-CAPACIDADE, ACL-CONCESSOES
- **Especificação:** [docs/especificacoes/aplicacao/casos-uso-mesa-detalhados.md](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md)
- **Código:** [src/integracoes/pre-pos-fader-simulada.js](../../src/integracoes/pre-pos-fader-simulada.js)
- **Testes:** [test/integracoes/pre-pos-fader-simulada.test.js](../../test/integracoes/pre-pos-fader-simulada.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: PRE/POST por par canal/saída com ACL SQLite: sucesso, revogação, conflito, cancelamento e efeito incerto
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removidos o executor de pré/pós-fader e seu teste de acesso; o teste de lote passou a cobrir só nível e mute. O nível se mantém pelo simulador.
- **Limitações:**
  - Ponto de processamento e variantes fora do recorte
  - Sem caso de uso desde 2026-12-23: ACL, revogação, cancelamento e efeito incerto do ajuste pré/pós deixaram de ser provados com a remoção do protótipo; resta a prova do simulador (capacidade, modos e revisão)
- **Critério de promoção:** ser exigido por um marco e ligado a SOUNDCRAFT-PONTOS-ENVIO, ou descartado
- **Próximo passo:** Nenhuma ação imediata

### MESA-SESSAO-CONTINUA

- **Título:** Sessão contínua de observação Soundcraft
- **Nível/andamento:** ci / concluido
- **Depende de:** MESA-CONEXAO-CADASTRO, SOUNDCRAFT-OBSERVACOES, SOUNDCRAFT-TOPOLOGIA
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/mesa/sessao-estado-mesa.md](../especificacoes/aplicacao/casos/mesa/sessao-estado-mesa.md)
- **Código:** [src/aplicacao/casos-de-uso/mesa/sessao-estado-mesa.js](../../src/aplicacao/casos-de-uso/mesa/sessao-estado-mesa.js), [src/integracoes/adapters/soundcraft-ui-observacao-continua.js](../../src/integracoes/adapters/soundcraft-ui-observacao-continua.js), [src/interfaces/cli-observacao-continua-worker.js](../../src/interfaces/cli-observacao-continua-worker.js), [src/interfaces/cli-observacao-continua.js](../../src/interfaces/cli-observacao-continua.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js](../../test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js), [test/interfaces/cli-observacao-patch-e2e.test.js](../../test/interfaces/cli-observacao-patch-e2e.test.js)
- **Critérios rastreados:** [SESSAO-CONTINUA-COM-RECONEXAO](../especificacoes/aplicacao/piloto-voz-retorno.md#sess%C3%A3o-cont%C3%ADnua-de-observa%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-12-13 — teste_local: A CLI recebeu fader e mute de um segundo cliente do simulador após a leitura inicial. Queda invalidou a geração, a reconexão recebeu novos valores e o encerramento liberou a sessão. A projeção também recusou mensagens atrasadas. (`test/interfaces/cli-observacao-patch-e2e.test.js`)
  - 2026-12-18 — teste_local: Na base fd12cd8, encerrar antes de OPEN deixou o socket em abertura e encerrar durante a espera do fork permitiu outro socket. As duas regressões passaram com a desconexão em todos os estados. Os 14 testes focados, incluindo a reconexão e o encerramento pelo executável com o simulador, passaram. (`test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js`)
  - 2026-12-18 — ci: Atualização externa, reconexão e regressões de encerramento durante a abertura passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1)) · revisão `5c769c91b990eabfd142c671fa7153851a7fcfb5`
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
- **Limitações:**
  - Acompanha fader, mute e os destinos de patch de entrada e AUX definidos no recorte Ui24R.
- **Critério de promoção:** CI em Windows e Linux com atualização externa, queda, reconexão e encerramento.
- **Próximo passo:** Usar a sessão contínua como observação complementar no ensaio. A coleta de M1-LEITURA segue em INTERFACE-CLI.

### MESA-SIMULADA

- **Título:** Mesa simulada de mute
- **Nível/andamento:** ci / pausado
- **Depende de:** DOMINIO-ENVIO
- **Especificação:** [docs/especificacoes/integracoes/porta-mesa.md](../especificacoes/integracoes/porta-mesa.md)
- **Código:** [src/integracoes/mesa-simulada.js](../../src/integracoes/mesa-simulada.js)
- **Testes:** [test/integracoes/mesa-simulada.test.js](../../test/integracoes/mesa-simulada.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Simulador de mute com revisão, cancelamento e indisponibilidade
- **Limitações:**
  - Revisão atômica é hipótese exclusiva do simulador
- **Critério de promoção:** ser consumido pelos testes de M2 como mesa substituta; descartar se o transporte falso do fork o substituir
- **Próximo passo:** Manter como dublê de testes

### MESA-UI-WS-SIMULADA

- **Título:** Mesa Ui simulada por WebSocket com estado e persistência
- **Nível/andamento:** ci / pausado
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md](../especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md)
- **Código:** [test/fixtures/mesa-ui-simulada.js](../../test/fixtures/mesa-ui-simulada.js), [test/fixtures/mesa-ui-estado-base.json](../../test/fixtures/mesa-ui-estado-base.json), [scripts/mesa-ui-simulada.js](../../scripts/mesa-ui-simulada.js), [scripts/capturar-mesa-ui.js](../../scripts/capturar-mesa-ui.js), [scripts/traco-mesa-ui.js](../../scripts/traco-mesa-ui.js)
- **Testes:** [test/integracoes/mesa-ui-simulada.test.js](../../test/integracoes/mesa-ui-simulada.test.js), [test/scripts/capturar-mesa-ui.test.js](../../test/scripts/capturar-mesa-ui.test.js)
- **Critérios rastreados:** [DUMP-E-RECONEXAO](../especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md#simulador-websocket), [TRACO-SANITIZADO-E-REPRODUCAO](../especificacoes/integracoes/adapters/soundcraft-ui-ferramentas.md#captura-sanitizada-e-reprodu%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-12-08 — teste_local: 7 testes: dump inicial de 6.489 chaves, SETD/SETS com repasse sem eco ao emissor, eco opcional, comando inválido, alteração externa, queda após N comandos, persistência JSON e log JSONL; cli-controle-e2e (ajuste e restauração) migrado para a mesa simulada com eco; capturador de tráfego (somente leitura, escrita reversível opcional com eco e restauração conferidos) testado contra o simulador
  - 2026-12-11 — ci: No commit c5e0ed8 da main, os testes do simulador e os fluxos da CLI sobre WebSocket local passaram em Windows e Linux. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - 2026-12-16 — teste_local: O cenário verificou a queda após dois comandos e o estado atualizado de ambos os canais quando um novo cliente recebeu o dump. (`test/integracoes/mesa-ui-simulada.test.js`)
  - 2026-12-20 — fisico: Uma conexão de leitura na Ui24R, canal 20 → AUX 10, no modo sanitizado sobre a base 6800ab7. Modelo ui24 e firmware 3.4.8318-ui24 identificados pela tela About na leitura anterior. O upgrade abriu em 37,9 ms. Após abrir, a rajada de 82 mensagens com 6.665 linhas SETD/SETS e 168.425 bytes chegou entre 40,0 e 132,8 ms. A seguir, 448 mensagens com VU2 tinham 585 bytes e intervalo mediano de 33,8 ms. Houve 972 entradas de texto, 19 ALIVE de saída, uma solicitação de fechamento ao fim da janela e fechamento com código 1000. Os sete campos retidos estavam em três mensagens da carga inicial. A sessão não recebeu alteração posterior no recorte. O JSONL fica apenas no worktree dessa frente. (`SHA-256 4ef1754968d0eb348ff130838345273433b4df57b1996a8ef60396da6e059601`)
  - 2026-12-20 — teste_local: A CLI do simulador reproduziu no loopback as três mensagens que continham os sete campos da captura, com agrupamento 2/3/2 e ordem idênticos. Os tempos registrados foram 67,5/79,2/103,4 ms e os medidos no cliente de loopback foram 63,6/77,7/109,2 ms. A CLI observar leu os quatro valores de canal e envio e confirmou o encerramento. (`scripts/mesa-ui-simulada.js`)
  - 2026-12-20 — teste_local: Os cenários sintéticos verificam a atualização posterior, a filtragem de conteúdo fora do recorte, a exclusão de payload binário e de medidores, a recusa de traço adulterado, a preservação de arquivo existente e a ausência de aplicação de escrita no modo de reprodução. (`test/scripts/capturar-mesa-ui.test.js`)
  - 2026-12-22 — ci: Após o merge da captura sanitizada e do replay da Ui24R, os testes do simulador, do traço e do capturador passaram na matriz Node e Python em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51215018243/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51215018243/attempts/1)) · revisão `5820ea1d878b6af5d1d94a37a7886dfe1caed4c6`
- **Limitações:**
  - Estado base de mixer em software (model win32, firmware 3.0.7858), sem nomes de canais
  - A sequência da Ui24R foi medida em uma sessão de leitura. A reprodução preserva os três quadros selecionados. O restante da rajada e a cadência de VU2 ficam registrados como metadados.
  - Ausência de eco ao emissor inferida da evidência de 22/11/2026, não validada em captura
  - O e2e de controle precisa de eco ao emissor para observar o ajuste; a ausência de eco da mesa real não foi capturada
  - A sessão observada não recebeu atualização posterior no escopo. A prova de atualização após a abertura é sintética. O CI registrado cobre o simulador por estado na revisão anterior.
- **Critério de promoção:** Confirmar o eco ao emissor em sessão física separada e autorizada.
- **Próximo passo:** Confirmar o eco ao emissor em sessão física separada e autorizada, com alvo e valores combinados e restauração observada (PU-01, PU-19).

### PILOTO-MUTE-FALA

- **Título:** Mute enquanto fala, com watchdog
- **Nível/andamento:** proposto / pausado
- **Depende de:** PILOTO-CAPTURA-PEDAL, SOUNDCRAFT-MUTE-CANAL, SOUNDCRAFT-MUTE-ENVIO-ADAPTER
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Limitações:**
  - Viabilidade depende do teste T1 (USB continua com o canal mutado)
  - Fora do M1 desde 23/12/2026, por decisão do usuário: só volta ao plano se o pedal ou o mute durante a fala for adotado.
  - Mutar o canal durante a fala muda o som do PA. Antes de implementar, confirmar com o usuário se isso é compatível com a regra de não mexer na mesa para a transcrição.
- **Próximo passo:** Decidir acionamento e supressão após medir o vazamento. Se houver mute e watchdog, fechar recuperação e limites de T4/T11 antes de implementar (PU-21, PU-18, PU-20).

### PILOTO-TRAVAS

- **Título:** Travas de passo, teto, frequência e desfazer
- **Nível/andamento:** ci / proximo
- **Depende de:** PILOTO-CONFIG
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/aplicacao/casos/mesa/ajustar-retorno-simulado.md](../especificacoes/aplicacao/casos/mesa/ajustar-retorno-simulado.md), [docs/especificacoes/aplicacao/casos/mesa/sessao-retorno.md](../especificacoes/aplicacao/casos/mesa/sessao-retorno.md), [docs/especificacoes/aplicacao/casos/acesso/permitir-restauracao-local.md](../especificacoes/aplicacao/casos/acesso/permitir-restauracao-local.md), [docs/especificacoes/aplicacao/casos/mesa/sessao-retorno-simulado.md](../especificacoes/aplicacao/casos/mesa/sessao-retorno-simulado.md), [docs/especificacoes/aplicacao/casos/voz/piloto-retorno-simulado.md](../especificacoes/aplicacao/casos/voz/piloto-retorno-simulado.md), [docs/especificacoes/aplicacao/casos/voz/sessao-piloto-voz.md](../especificacoes/aplicacao/casos/voz/sessao-piloto-voz.md)
- **Código:** [src/aplicacao/casos-de-uso/mesa/ajustar-retorno-simulado.js](../../src/aplicacao/casos-de-uso/mesa/ajustar-retorno-simulado.js), [src/composicao/retorno-simulado.js](../../src/composicao/retorno-simulado.js), [src/aplicacao/casos-de-uso/mesa/sessao-retorno.js](../../src/aplicacao/casos-de-uso/mesa/sessao-retorno.js), [src/dominio/mesa/restauracao-retorno.js](../../src/dominio/mesa/restauracao-retorno.js), [src/composicao/acesso-restauracao-piloto.js](../../src/composicao/acesso-restauracao-piloto.js), [src/aplicacao/casos-de-uso/acesso/permitir-restauracao-local.js](../../src/aplicacao/casos-de-uso/acesso/permitir-restauracao-local.js), [src/aplicacao/casos-de-uso/mesa/sessao-retorno-simulado.js](../../src/aplicacao/casos-de-uso/mesa/sessao-retorno-simulado.js), [src/aplicacao/casos-de-uso/voz/piloto-retorno-simulado.js](../../src/aplicacao/casos-de-uso/voz/piloto-retorno-simulado.js), [src/aplicacao/casos-de-uso/voz/sessao-piloto-voz.js](../../src/aplicacao/casos-de-uso/voz/sessao-piloto-voz.js)
- **Testes:** [test/aplicacao/ajustar-retorno-simulado.test.js](../../test/aplicacao/ajustar-retorno-simulado.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js), [test/aplicacao/composicao-escolha-comando-jev.test.js](../../test/aplicacao/composicao-escolha-comando-jev.test.js), [test/interfaces/cli-registro-piloto-e2e.test.js](../../test/interfaces/cli-registro-piloto-e2e.test.js), [test/interfaces/cli-restauracao-piloto-e2e.test.js](../../test/interfaces/cli-restauracao-piloto-e2e.test.js), [test/interfaces/piloto-parakeet-simulado-e2e.test.js](../../test/interfaces/piloto-parakeet-simulado-e2e.test.js), [test/aplicacao/permitir-restauracao-local.test.js](../../test/aplicacao/permitir-restauracao-local.test.js), [test/aplicacao/sessao-piloto-voz.test.js](../../test/aplicacao/sessao-piloto-voz.test.js)
- **Critérios rastreados:** [RECUPERACAO-T6](../especificacoes/aplicacao/piloto-voz-retorno.md#sess%C3%A3o-de-controle-do-retorno), [AJUSTE-SIMULADO-POR-PORTAS](../especificacoes/aplicacao/piloto-voz-retorno.md#primeiro-ajuste-simulado-de-envio), [RESTAURACAO-EXATA-E-COTA](../especificacoes/aplicacao/piloto-voz-retorno.md#sess%C3%A3o-de-controle-do-retorno), [VOZ-SIMULADA-COM-TRAVAS](../especificacoes/aplicacao/piloto-voz-retorno.md#integra%C3%A7%C3%A3o-simulada-da-frase-%C3%A0-sess%C3%A3o), [CICLOS-DA-VOZ-SIMULADA](../especificacoes/aplicacao/piloto-voz-retorno.md#registro-por-pedido-simulado), [RESTAURACAO-ADMINISTRATIVA](../especificacoes/aplicacao/piloto-voz-retorno.md#restaura%C3%A7%C3%A3o-administrativa), [VOZ-PARAKEET-SOBRE-WEBSOCKET](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local), [CAPTURA-REVALIDADA-ANTES-DA-ESCRITA](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local)
- **Evidências:**
  - 2026-12-03 — teste_local: Ajuste absoluto em memória da fonte para o AUX do participante e recusa de teto, passo, vínculo, ausência de observação e mudança de revisão (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-06 — teste_local: Sessão aplica janela móvel por pessoa, ordena pedidos concorrentes, mantém histórico após recusa e desfaz uma vez com revisão exigida (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-06 — teste_local: Sobre o fork fixado e peer local, a CLI recusou teto, passo, frequência, revisão alterada e nível indisponível; restaurou exatamente 0,5025 após observar a alteração para 0,55. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-07 — teste_local: Nos dois desfechos de queda em T6, a sessão exigiu uma leitura de nível nova e manteve o desfazer indisponível após o resultado desconhecido. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-10 — teste_local: A sessão usa as regras de configuração do domínio. O ajuste recebe simulador e resolução de escopo pela composição. Passaram os cenários de ajuste e restauração com revisão, escopo incompatível e cota. (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-10 — teste_local: Com porta simulada, a sessão restaurou exatamente 50,25 após um ajuste autorizado, recusou teto, passo e revisão divergente e descartou o histórico de desfazer após resultado incerto. (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-10 — teste_local: A sessão simulada aplicou aumento e redução pela observação corrente, restaurou o último ajuste e recusou alvo abaixo da faixa e desfazer sem autorização. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - 2026-12-11 — teste_local: A revogação no SQLite negou o desfazer do músico. O administrador restaurou com concessão própria e o JSONL vinculou os atores e pedidos. Revisão, geração, escopo e revogação durante a tentativa impediram a escrita. (`test/interfaces/cli-restauracao-piloto-e2e.test.js`)
  - 2026-12-11 — teste_local: Em loopback, a restauração recusou capacidade ausente e, com declaração vigente, emitiu um quadro para restabelecer exatamente 50,25 pontos. (`test/aplicacao/composicao-controle-capacidade.test.js`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, o administrador restaurou após revogação do músico, com ACL SQLite, vínculo JSONL e travas de revisão e capacidade testadas em Windows e Linux. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-23 — teste_local: Revisão que muda entre a leitura e a escrita retorna conflito sem escrita, e o ajuste lê o envio pela porta de observação (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-24 — teste_local: Regras de cinco composições foram para casos de uso e operações, sem mudar comportamento; os testes afetados passaram com simuladores e sem mesa física. (`test/aplicacao/sessao-piloto-voz.test.js`)
- **Limitações:**
  - A restauração cobre o último ajuste de nível confirmado da pessoa na mesma geração e revisão.
  - Resultado incerto consome cota e exige nova leitura do envio antes de outro ajuste.
- **Critério de promoção:** Registrar T10 autorizado com nível inicial observado, ajuste, revogação do músico e restauração pelo operador no mesmo alvo com confirmação por segunda conexão (PU-12, PU-19).
- **Próximo passo:** No T10 autorizado, confirmar frequência, alvo, escala, escopo e restauração pelo operador observada por outra conexão (PU-12, PU-19).

### PRESET-PESSOA-MICROFONE

- **Título:** Preset do sistema por pessoa e microfone
- **Nível/andamento:** proposto / proximo
- **Depende de:** SOUNDCRAFT-PROCESSAMENTOS
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: registrar as quatro entregas do M7, nesta ordem.
- **Especificação:** [docs/especificacoes/dominio/mesa/preset.md](../especificacoes/dominio/mesa/preset.md), [docs/especificacoes/dominio/pessoas/vinculo-pessoa-preset.md](../especificacoes/dominio/pessoas/vinculo-pessoa-preset.md)
- **Limitações:**
  - O conteúdo do preset ainda não tem formato, e o vínculo proposto não inclui o microfone
  - Vincular não aplica: a aplicação é pedida à parte, com resumo antes e retorno aos valores anteriores
  - Ganho de entrada fica fora, porque vale para todos os canais ligados à mesma entrada
  - O conteúdo guardado no sistema é a fonte; preset nativo da mesa é referência opcional, sem sincronização
  - A classificação vocal (soprano, mezzo, contralto, tenor, barítono, baixo ou infantil), opcional, é só ponto de partida para quem não tem preset aprovado
- **Próximo passo:** Fechar o contrato: conteúdo com os campos de gate, compressor, de-esser e equalizador em unidades físicas, vínculo por pessoa e microfone, referência opcional ao preset da mesa, campos não suportados pelo adapter e falha no meio da aplicação. Depois, capturar, vincular, aplicar e desfazer na mesa simulada.

### SOUNDCRAFT-CONEXAO

- **Título:** Cancelamento e encerramento da conexão no fork
- **Nível/andamento:** contrato / proximo
- **Depende de:** SOUNDCRAFT-FORK-EMPACOTAMENTO
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Evidências:**
  - 2026-11-29 — documental: Duas abordagens de correção do cancelamento de connect() tentadas no fork; revisão independente apontou promessa pendente em OPENING (`docs/especificacoes/integracoes/adapters/soundcraft-ui.md`)
  - 2026-11-29 — teste_local: Biblioteca 7.0.3: promessa de disconnect permaneceu pendente por 2,2 s em queda durante retry (simulado)
  - 2026-12-17 — teste_local: Cinco regressões falharam na base do fork. O primeiro candidato ainda invertia CLOSE e OPENING para um segundo observador durante cancelamento reentrante. Na revisão final, lint, build e os 640 testes passaram no Windows. Um peer local deixou o handshake pendente e o bundle recebeu AbortError e o evento close do WebSocket nativo. A ordem das notificações também foi verificada no bundle. (`docs/especificacoes/integracoes/adapters/soundcraft-ui.md#contrato-de-cancelamento-no-fork`)
  - 2026-12-17 — documental: GitHub Actions do fork executou lint, teste e build em Ubuntu para o SHA 2a43682ead8d870e0fec3063fc77398915437380 da PR 1. O artefato fixado pelo produto ainda é o 2943073. ([https://github.com/joaoporcino/soundcraft-ui/actions/runs/50210466641](https://github.com/joaoporcino/soundcraft-ui/actions/runs/50210466641))
  - 2026-12-17 — documental: O CI da main do fork aprovou lint, teste e build no merge 4eef44e. O Soundcraft usa o tarball gerado desse merge e validou o cancelamento na porta de leitura. ([https://github.com/joaoporcino/soundcraft-ui/actions/runs/50212867020](https://github.com/joaoporcino/soundcraft-ui/actions/runs/50212867020))
- **Limitações:**
  - A porta de leitura usa o tarball corrigido. A leitura limitada na CLI preserva o encerramento do worker por prazo quando a abertura não termina.
- **Próximo passo:** Manter a regressão pela porta do Soundcraft quando mudar o pacote ou o ciclo de conexão.

### SOUNDCRAFT-CONTROLES

- **Título:** Controles de canal, envio, efeito e grupo de mute sobre o fork
- **Nível/andamento:** simulado / pausado
- **Especificação:** [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/mesa/consultar-controles.md](../especificacoes/aplicacao/casos/mesa/consultar-controles.md), [docs/especificacoes/aplicacao/casos/mesa/ajustar-controle.md](../especificacoes/aplicacao/casos/mesa/ajustar-controle.md)
- **Código:** [src/dominio/mesa/controle-mesa.js](../../src/dominio/mesa/controle-mesa.js), [src/integracoes/adapters/soundcraft-ui-controles.js](../../src/integracoes/adapters/soundcraft-ui-controles.js), [src/aplicacao/casos-de-uso/mesa/apoio/ajuste-confirmado.js](../../src/aplicacao/casos-de-uso/mesa/apoio/ajuste-confirmado.js), [src/aplicacao/casos-de-uso/mesa/ajustar-controle.js](../../src/aplicacao/casos-de-uso/mesa/ajustar-controle.js), [src/aplicacao/casos-de-uso/mesa/consultar-controles.js](../../src/aplicacao/casos-de-uso/mesa/consultar-controles.js)
- **Testes:** [test/interfaces/cli-mesa-controles-e2e.test.js](../../test/interfaces/cli-mesa-controles-e2e.test.js), [test/interfaces/cli-mesa-grupos-entrada-e2e.test.js](../../test/interfaces/cli-mesa-grupos-entrada-e2e.test.js), [test/fixtures/cli-mesa-controles.js](../../test/fixtures/cli-mesa-controles.js), [test/interfaces/cli-voz-controles-e2e.test.js](../../test/interfaces/cli-voz-controles-e2e.test.js)
- **Critérios rastreados:** [CONTROLE-ESCRITA-CONFIRMADA](../especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute), [CONTROLE-RECUSA](../especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute), [CONTROLE-CONCORRENCIA](../especificacoes/aplicacao/executor-operacoes.md#controles-de-canal-envio-efeito-e-grupo-de-mute), [CONTROLE-CONSULTA](../especificacoes/integracoes/adapters/soundcraft-ui.md#porta-de-controles)
- **Evidências:**
  - **CONTROLES-CLI-SIMULADA** · 2026-12-24 — teste_local: node --test test/interfaces/cli-mesa-controles-e2e.test.js e cli-mesa-grupos-entrada-e2e.test.js: CLI, ACL persistida, fork b644662 e mesa Ui simulada com duas conexões; destino e valor de cada SETD, alcance em par, recusas sem escrita, conflito, perda de confirmação sem reenvio e desfazer. Sem mesa física.
  - 2026-12-24 — teste_local: Controles por voz pela entrada da CLI (retorno testar-voz --laco), com transcrição e Jev falsos, ACL persistida e mesa Ui simulada: quadro conferido por controle, recusas sem escrita, permissão retirada e confirmação perdida sem reenvio. Sem fala real, provedor nem mesa física (`test/interfaces/cli-voz-controles-e2e.test.js`)
- **Limitações:**
  - Chaves, escalas e alcance vêm do fork b644662; nada foi conferido no firmware, no áudio ou em mesa física
  - Somente canais de entrada 1 a 24 e AUX 1 a 10
  - A composição só abre mesa em loopback (simulada); a confirmação depende de a mesa repassar o SETD a outra conexão, o que não foi conferido na mesa física
  - CLI, tela Mesa (provada em INTERFACE-TUI, critério TUI-06) e, para os 16 ajustes, a voz pelo laço (provada em VOZ-LOOP-HARNESS, critério LACO-CONTROLES); as consultas não vão à voz; a tela não foi conferida em terminal real
  - Nas regras iniciais, só o perfil de administrador alcança essas operações, pela permissão todas
  - Desfazer só dentro do mesmo processo e quando os locais alcançados tinham o mesmo valor; o valor volta com o passo da leitura
  - O fork não diz o significado dos parâmetros de efeito por algoritmo: o valor é linear, sem unidade; BPM só com delay observado; o algoritmo não é trocado
  - Grupos de mute só são acionados; o fork não altera membros. O retrato de base do simulador não traz `mgmask`: os testes a injetam, e a mesa sem a máscara observada recusa
  - Ganho e phantom só nos canais cuja origem é `hw.0` a `hw.19`; a faixa de ganho -6 a 57 dB é a do fork e o manual cita +58 dB; o efeito elétrico do phantom não foi observado
- **Critério de promoção:** Conferência em mesa física autorizada de cada chave, escala, alcance e repasse de confirmação, com restauração observada
- **Próximo passo:** Conferir chaves, escalas e repasse de confirmação em mesa física autorizada; avaliar as frases dos controles com fala e provedor reais; decidir se o operador pode conceder estas permissões a outros papéis

### SOUNDCRAFT-CONTROLES-MESA

- **Título:** Automix, saídas, shows, reprodução e gravação sobre o fork (segunda leva)
- **Nível/andamento:** simulado / pausado
- **Especificação:** [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/mesa/consultar-controles.md](../especificacoes/aplicacao/casos/mesa/consultar-controles.md), [docs/especificacoes/aplicacao/casos/mesa/ajustar-controle.md](../especificacoes/aplicacao/casos/mesa/ajustar-controle.md)
- **Código:** [src/dominio/mesa/controle-definicao.js](../../src/dominio/mesa/controle-definicao.js), [src/dominio/mesa/controle-mesa-saidas.js](../../src/dominio/mesa/controle-mesa-saidas.js), [src/integracoes/adapters/soundcraft-ui-controles-escalas.js](../../src/integracoes/adapters/soundcraft-ui-controles-escalas.js), [src/integracoes/adapters/soundcraft-ui-controles-saidas.js](../../src/integracoes/adapters/soundcraft-ui-controles-saidas.js), [src/dominio/mesa/controle-mesa-transporte.js](../../src/dominio/mesa/controle-mesa-transporte.js), [src/integracoes/adapters/soundcraft-ui-controles-acoes.js](../../src/integracoes/adapters/soundcraft-ui-controles-acoes.js), [src/dominio/mesa/controle-mesa-digitech.js](../../src/dominio/mesa/controle-mesa-digitech.js), [src/integracoes/adapters/soundcraft-ui-controles-digitech.js](../../src/integracoes/adapters/soundcraft-ui-controles-digitech.js)
- **Testes:** [test/fixtures/cli-mesa-controles.js](../../test/fixtures/cli-mesa-controles.js), [test/interfaces/cli-mesa-automix-eq-e2e.test.js](../../test/interfaces/cli-mesa-automix-eq-e2e.test.js), [test/interfaces/tui-mesa.test.js](../../test/interfaces/tui-mesa.test.js), [test/interfaces/cli-mesa-nome-dim-matriz-e2e.test.js](../../test/interfaces/cli-mesa-nome-dim-matriz-e2e.test.js), [test/interfaces/cli-mesa-shows-e2e.test.js](../../test/interfaces/cli-mesa-shows-e2e.test.js), [test/interfaces/cli-mesa-transporte-e2e.test.js](../../test/interfaces/cli-mesa-transporte-e2e.test.js), [test/interfaces/cli-mesa-digitech-e2e.test.js](../../test/interfaces/cli-mesa-digitech-e2e.test.js)
- **Critérios rastreados:** [SAIDAS-AUTOMIX-EQ](../especificacoes/aplicacao/executor-operacoes.md#segunda-leva-sa%C3%ADdas-mesa-inteira-e-transporte), [SAIDAS-NOME-DIM-MATRIZ](../especificacoes/aplicacao/executor-operacoes.md#segunda-leva-sa%C3%ADdas-mesa-inteira-e-transporte), [SHOWS-CARREGAR](../especificacoes/aplicacao/executor-operacoes.md#segunda-leva-sa%C3%ADdas-mesa-inteira-e-transporte), [TRANSPORTE-PLAYER-GRAVACAO](../especificacoes/aplicacao/executor-operacoes.md#segunda-leva-sa%C3%ADdas-mesa-inteira-e-transporte), [DIGITECH-CANAL](../especificacoes/aplicacao/executor-operacoes.md#segunda-leva-sa%C3%ADdas-mesa-inteira-e-transporte)
- **Evidências:**
  - **CONTROLES-MESA-SIMULADA** · 2026-12-24 — teste_local: Testes e2e de CLI e tela Mesa com ACL persistida, fork instalado e mesa Ui simulada em duas conexões: destino e valor de cada quadro, recusas sem escrita, conflito, perda de confirmação sem reenvio e desfazer. Sem mesa física.
- **Limitações:**
  - Chaves, escalas e alcance vêm do fork 7.1.0 instalado; nada foi conferido no firmware, no áudio ou em mesa física, e a composição só abre mesa em loopback
  - Por voz, só os ajustes com forma de fala no contrato do harness; as consultas não vão à voz. Nas regras iniciais, só o perfil de administrador alcança essas operações, pela permissão todas
  - O desfazer volta o valor com o passo da leitura; o tempo de resposta do automix usa uma curva do fork reproduzida no adapter, que o fork não exporta
  - Filtros passa-altas e passa-baixas do EQ gráfico e o vínculo das curvas da principal não são ajustados
  - O modo matriz muda o roteamento e não tem desfazer; o que a mesa física faz com os envios na troca de modo não foi observado
  - Nome somente das entradas 1 a 24; a mensagem SETS do nome, o dim e as chaves mtx não foram conferidos em mesa física
  - Salvar e sobrescrever snapshot ou cue e carregar um show ficam fora; carregar não tem desfazer nem cópia do estado anterior
  - Listas, LOADSNAPSHOT, LOADCUE e o repasse do snapshot atual seguem o formato do fork e a mesa simulada foi estendida por ele; não conferido em mesa física
  - Próxima e anterior do player, shuffle por faixa e gravação de snapshot ficam fora por falta de valor esperado ou pedido
  - Player, gravadores e soundcheck seguem os formatos do fork e a mesa simulada foi estendida por eles; não conferido em mesa física
  - Modelos de amplificador e caixa do DigiTech ficam fora porque a mesa não informa a lista
  - As chaves digitech vêm do estado capturado e os formatos do fork; o efeito sonoro e o repasse não foram conferidos em mesa física
- **Critério de promoção:** Conferência em mesa física autorizada de cada chave, escala, alcance e repasse de confirmação, com restauração observada
- **Próximo passo:** Conferir chaves, escalas, frequências do EQ gráfico, mensagens e repasse de confirmação em mesa física autorizada e avaliar as formas de voz com fala real

### SOUNDCRAFT-DIAGNOSTICO-LEITURA

- **Título:** Diagnóstico de leitura da mesa por script
- **Nível/andamento:** fisico / pausado
- **Depende de:** SOUNDCRAFT-OBSERVACOES
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-diagnostico-rede.js](../../src/integracoes/adapters/soundcraft-ui-diagnostico-rede.js), [scripts/observar-mesa-soundcraft.js](../../scripts/observar-mesa-soundcraft.js), [src/integracoes/adapters/soundcraft-ui-diagnostico-leitura.js](../../src/integracoes/adapters/soundcraft-ui-diagnostico-leitura.js)
- **Testes:** [test/integracoes/adapters/diagnostico-soundcraft.test.js](../../test/integracoes/adapters/diagnostico-soundcraft.test.js)
- **Critérios rastreados:** [DIAGNOSTICO-MULTICANAL](../especificacoes/integracoes/adapters/soundcraft-ui.md#diagn%C3%B3stico-manual-de-leitura)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — fisico: Biblioteca 7.0.3 conectou à Ui24R, recebeu mute e fader do índice 16, encerrou e marcou os valores como desatualizados; nenhuma escrita enviada
  - 2026-12-09 — teste_local: A observação do diagnóstico passou do script para src/integracoes; o script só trata argumentos e recusa entrada inválida antes de carregar a biblioteca. Os cenários do diagnóstico passaram. A evidência física de 29/11 é anterior a essa reorganização. (`test/integracoes/adapters/diagnostico-soundcraft.test.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit d113b9a com a observação do diagnóstico em src/integracoes ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48407285811](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48407285811))
- **Limitações:**
  - Usa a biblioteca 7.0.3, não o fork
  - Endereço e prazo informados pelo operador; execução manual fora da suíte automática
- **Critério de promoção:** ser absorvido pela CLI de M1 (INTERFACE-CLI) ou descartado quando a CLI cobrir a leitura
- **Próximo passo:** Decidir sobre manter o diagnóstico separado após comparar, na próxima sessão autorizada, sua leitura com a CLI (PU-01).

### SOUNDCRAFT-ESCOPO-ENVIO

- **Título:** Resolução do conjunto de envios afetados por vínculos
- **Nível/andamento:** ci / proximo
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-escopo-envio.js](../../src/integracoes/adapters/soundcraft-ui-escopo-envio.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-escopo-envio.test.js](../../test/integracoes/adapters/soundcraft-ui-escopo-envio.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js)
- **Critérios rastreados:** [ESCOPO-COINCIDE-COM-EMISSAO](../especificacoes/integracoes/adapters/soundcraft-ui.md#fonte-experimental-de-observa%C3%A7%C3%B5es-de-canal--contrato-da-rodada)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux no commit 6a5f8a7 (resolvedor de escopo) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Sete testes focados, com vínculos em ambos os eixos e comparação com o fan-out do fork em WebSocket falso
  - 2026-12-06 — teste_local: O resolvedor recebeu snapshot da geração ativa na sessão de controle. O peer local só recebeu escrita no par canal 4 → AUX 3 e não recebeu escrita nas recusas por vínculo ou modo matriz. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-07 — teste_local: O peer WebSocket local recebeu zero escritas nas consultas e tentativas recusadas por topologia incompleta, vínculo no canal ou AUX, modo matriz ou divergência com o fork. (`test/interfaces/cli-controle-e2e.test.js`)
- **Limitações:**
  - O resolvedor descreve pares a partir do snapshot; a sessão do piloto aceita somente um par autorizado pela configuração.
- **Critério de promoção:** Confirmar fisicamente a regra de propagação de vínculos (PU-10) antes de avaliar escopos mais amplos
- **Próximo passo:** Conferir vínculo de canal, vínculo de AUX e modo do AUX no alvo autorizado de T5 (PU-10).

### SOUNDCRAFT-FADER-CANAL

- **Título:** Fader principal de canal pelo adapter
- **Nível/andamento:** ci / bloqueado
- **Depende de:** SOUNDCRAFT-OBSERVACOES, MESA-CAPACIDADE
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-fader-canal.js](../../src/integracoes/adapters/soundcraft-ui-fader-canal.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-fader-canal.test.js](../../test/integracoes/adapters/soundcraft-ui-fader-canal.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux no commit 889bb42 (adapter de fader principal) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46289908423](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46289908423))
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: 12 testes direcionados, inclusive biblioteca 7.0.3 com WebSocket falso
  - 2026-11-29 — fisico: Fader do canal 17 alterado e restaurado por protocolo direto (não o adapter; sessão anterior registrada na matriz)
  - 2026-12-08 — teste_local: Composição na CLI com capacidade observada, ACL persistida e escopo por topologia sobre porta simulada (nivel_canal_mesa); a parte com a mesa real segue bloqueada
  - 2026-12-24 — teste_local: Fader principal escrito pela porta de nível e mute na CLI e no terminal, com vínculo estéreo recusado e confirmação pela mesa simulada. (`test/interfaces/cli-mesa-niveis-e2e.test.js`)
- **Limitações:**
  - Capacidade declarada pela porta só para a mesa simulada; canais vinculados são recusados
  - Escala do fader não validada fisicamente
  - Composta só em loopback; a mesa física aguarda PU-01 e PU-12
- **Critério de promoção:** fader de canal pelo adapter com o fork fixado e vínculos resolvidos; exige PU-01 e uma mudança por vez com restauração observada por outra conexão
- **Próximo passo:** Conferir escala e vínculos do canal na mesa real em sessão autorizada (PU-01, PU-12).
- **Bloqueio:** O que resta (vínculos do canal, capacidade e escala do fader com a mesa real) depende de mesa disponível para teste físico (PU-01) e da decisão sobre a escala do fader (PU-12); a parte independente foi composta com ACL na CLI sobre porta simulada (EXECUTOR-MUTE-ENVIO, INTERFACE-DISPATCH).

### SOUNDCRAFT-FADER-ENVIO

- **Título:** Fader absoluto de envio AUX pelo adapter
- **Nível/andamento:** ci / proximo
- **Depende de:** SOUNDCRAFT-ESCOPO-ENVIO, MESA-CAPACIDADE
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/dominio/mesa/envio.md](../especificacoes/dominio/mesa/envio.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-fader-envio.js](../../src/integracoes/adapters/soundcraft-ui-fader-envio.js), [src/integracoes/adapters/soundcraft-ui-controle-retorno.js](../../src/integracoes/adapters/soundcraft-ui-controle-retorno.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-fader-envio.test.js](../../test/integracoes/adapters/soundcraft-ui-fader-envio.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js), [test/aplicacao/composicao-controle-capacidade.test.js](../../test/aplicacao/composicao-controle-capacidade.test.js), [test/interfaces/cli-comissionamento-envio-e2e.test.js](../../test/interfaces/cli-comissionamento-envio-e2e.test.js)
- **Critérios rastreados:** [RECUSA-TOPOLOGIA-INCOMPATIVEL](../especificacoes/aplicacao/piloto-voz-retorno.md#sess%C3%A3o-de-controle-do-retorno), [REVALIDA-CAPACIDADE-NA-EMISSAO](../especificacoes/aplicacao/piloto-voz-retorno.md#verifica%C3%A7%C3%A3o-de-capacidade-com-mesa-simulada), [DESTINO-E-CAPACIDADE-DO-ENVIO](../especificacoes/aplicacao/piloto-voz-retorno.md#verifica%C3%A7%C3%A3o-de-capacidade-com-mesa-simulada), [COMISSIONAMENTO-IDENTIDADE-VIGENTE](../especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-n%C3%ADvel-de-envio-no-t5)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux no commit 888f0c9 (escopo verificado obrigatório) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296144393](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296144393))
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: 15 testes com fachadas simuladas e fork fixado em WebSocket falso; escopo ausente, falso, assíncrono ou com erro impede emissão
  - 2026-11-29 — fisico: Canal 17/AUX 03: 0, 0,02 e restauração a 0, observado por segunda conexão (fachada da biblioteca, não o adapter)
  - 2026-12-06 — teste_local: O setter do fork fixado enviou o nível linear no WebSocket local após validar escopo e revisão. Sem eco, a sessão retornou resultado desconhecido e não usou o store otimista como observação. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-10 — teste_local: O adapter recusou o quadro quando a fonte retirou a declaração depois das verificações do setter. A sessão manteve o nível inicial no simulador. (`test/aplicacao/composicao-controle-capacidade.test.js`)
  - 2026-12-20 — teste_local: A CLI pública consultou o canal 20/AUX 10 em loopback e recusou o ajuste de 0 a 1 ponto com motivo capacidade_nao_confirmada. Nenhum quadro de escrita foi emitido e o simulador manteve nível 0. (`test/interfaces/cli-controle-e2e.test.js`)
- **Limitações:**
  - A composição do piloto requer nível linear absoluto e escopo de um par; a política de ACL geral pertence a outra fatia.
  - A revisão e a observação posterior não são atômicas com alterações externas, nem atribuem causalidade ao setter.
- **Critério de promoção:** Verificar fader de envio via CLI em T5 com escala e alvo combinados (PU-01 e PU-12) e restauração observada por outra conexão. Para controle geral, verificar ACL de todos os alvos afetados.
- **Próximo passo:** Coletar a primeira evidência pelo comissionamento (PU-01, PU-19), confirmar escala e precisão (PU-12) e revisar a declaração antes de retomar o controle regular.

### SOUNDCRAFT-FORK-EMPACOTAMENTO

- **Título:** Fork fixado da biblioteca Soundcraft
- **Nível/andamento:** simulado / pausado
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Código:** [vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-b644662.tgz](../../vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-b644662.tgz)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-fork-fixado.test.js](../../test/integracoes/adapters/soundcraft-ui-fork-fixado.test.js), [test/interfaces/cli-catalogo.test.js](../../test/interfaces/cli-catalogo.test.js), [test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js](../../test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js)
- **Critérios rastreados:** [INTEGRIDADE-E-VERSAO-DO-FORK](../especificacoes/integracoes/adapters/soundcraft-ui.md#decis%C3%A3o-e-limites), [CANCELAMENTO-DO-FORK-FIXADO](../especificacoes/integracoes/adapters/soundcraft-ui.md#contrato-de-cancelamento-no-fork)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux no commit 95f528d, que fixou o tarball do fork ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46295079990](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46295079990))
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — ci: CI do repositório do fork no commit 2943073 (empacotamento, licença MIT, rxjs como peer) ([https://github.com/joaoporcino/soundcraft-ui/actions/runs/46290631684](https://github.com/joaoporcino/soundcraft-ui/actions/runs/46290631684))
  - 2026-11-29 — teste_local: Tarball do commit 2943073 (SHA-256 0520de19...) instalado offline em consumidor TypeScript estrito; testes de hash e mapeamentos contra WebSocket falso
  - 2026-12-10 — documental: SHA-256 conferido. O tarball contém LICENSE MIT e declara RxJS como peer. A instalação resolvida usa RxJS 7.8.2 Apache-2.0 e tslib 2.9.1 0BSD no lock da aplicação. ([https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz](https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz))
  - 2026-12-11 — documental: O lockfile do fork no commit 2943073 declara RxJS 7.8.2 Apache-2.0, tslib 2.8.1 0BSD e licenças de Nx, Vite e plugins do pacote. A entrada union no lockfile não tem licença declarada. A configuração de build externaliza RxJS. ([https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz](https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz))
  - 2026-12-11 — teste_local: Exportação limpa do commit 2943073, com Node 24.21.0 e npm 12.1.0, instalou do cache com npm ci --offline --ignore-scripts, compilou mixer-connection com Nx sem cache e empacotou com npm pack --offline --ignore-scripts. O SHA-256 0520de191b0d88a8e0caf12c906a9c5dc28b91f1366b90325aaabbac082932d2 e os arquivos coincidiram com o tarball versionado. ([https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz](https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz))
  - 2026-12-11 — documental: O tarball reproduzido entrega os bundles, declarações, manifesto, README e licença MIT. RxJS é declarado como peer externo. O arquivo LICENSE da instalação offline de union 0.5.0 contém a licença MIT, ausente nos metadados do lockfile. ([https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz](https://github.com/joaoporcino/soundcraft-voz/blob/04f14ca1a53919d8f610cc2684552474a7dbf71b/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-2943073.tgz))
  - 2026-12-17 — documental: Tarball 7.1.0 gerado do merge 4eef44e8d851d43626a640fae6c80af4ee4bfc44, com SHA-256 f592daa2427f3a59f7f2b6858bd267bbe182940cdebae483ad37fc916f19fa7e. O inventário de 65 caminhos coincidiu com o pacote anterior. Licença MIT, manifesto, bundles, tipos e peer RxJS conferidos no arquivo. ([https://github.com/joaoporcino/soundcraft-voz/blob/ed84ab6/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-4eef44e.tgz](https://github.com/joaoporcino/soundcraft-voz/blob/ed84ab6/vendor/soundcraft-ui/soundcraft-ui-connection-7.1.0-4eef44e.tgz))
  - 2026-12-17 — teste_local: Em checkout limpo, o cenário de cancelamento falhou com o tarball anterior e passou com o novo. npm ci instalou bundles, tipos e licença idênticos aos do tarball. A porta do Soundcraft confirmou AbortError, close nativo e a ordem de estados em loopback. Os 10 testes focados passaram. (`test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js`)
  - 2026-12-18 — ci: O tarball do fork 4eef44e conferiu em SHA-256, integridade do lock, licença MIT e peer RxJS. O CI do fork de origem passou e o consumidor instalou pelo lock e passou em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50306991252/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50306991252/attempts/1)) · revisão `690372de0c7e80b366b8887f0895e84d60a134a9`
  - 2026-12-23 — teste_local: Tarball 7.1.0 do commit b6446629d2436b802a0d26c5f36eed8dc2ba0849 (branch feat/gate-dinamica-deesser), SHA-256 2b1ac0b98c1ab8b25b50a6ae1023f9586014bee06641b79fbfc673074b5a4e5a, gerado com Node 24.21.0 e npm 12.1.0. Licença MIT e peer RxJS conferidos. Suíte dos adapters, e2e da mesa e simulador passaram com o novo pacote, sem mesa física. (`test/integracoes/adapters/soundcraft-ui-fork-fixado.test.js`)
  - 2026-12-23 — ci: CI em Windows e Ubuntu do consumidor (suíte completa) na execução 51420306904, com o tarball vendorizado no commit 0ab8ab8; não comprova proveniência, licença nem o CI do fork ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Distribuição por tarball local fixado. O fluxo de diagnóstico conserva o pacote 7.0.3.
  - O commit b644662 vem de branch do fork sem integração na main e sem CI do fork registrado. O CI do consumidor já cobre esse pacote.
- **Critério de promoção:** Conferir proveniência, licença, integridade e instalação pelo lock e aprovar o CI Windows e Ubuntu com o tarball da revisão candidata.
- **Próximo passo:** Conferir proveniência, licença e integridade do pacote b644662 e registrar o CI do fork para a origem

### SOUNDCRAFT-FX-PATCH-MATRIZ

- **Título:** Efeitos, roteamento físico e AUX como matriz
- **Nível/andamento:** proposto / pausado
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/dominio/mesa/roteamento-mesa.md](../especificacoes/dominio/mesa/roteamento-mesa.md), [docs/especificacoes/dominio/mesa/preset.md](../especificacoes/dominio/mesa/preset.md)
- **Limitações:**
  - Sem fachada geral de patch; mudança de modo matriz pode afetar outros sinais
- **Próximo passo:** Envio, retorno, parâmetros e BPM dos efeitos estão em SOUNDCRAFT-CONTROLES; aqui restam patch físico e AUX como matriz: especificar o contrato e o plano de recuperação por variante

### SOUNDCRAFT-MUTE-CANAL

- **Título:** Mute de canal pelo adapter
- **Nível/andamento:** ci / pausado
- **Depende de:** SOUNDCRAFT-OBSERVACOES, MESA-CAPACIDADE
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/integracoes/porta-mesa.md](../especificacoes/integracoes/porta-mesa.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-mute.js](../../src/integracoes/adapters/soundcraft-ui-mute.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-mute.test.js](../../test/integracoes/adapters/soundcraft-ui-mute.test.js), [test/integracoes/adapters/soundcraft-fila-e2e.test.js](../../test/integracoes/adapters/soundcraft-fila-e2e.test.js), [test/interfaces/cli-mesa-niveis-e2e.test.js](../../test/interfaces/cli-mesa-niveis-e2e.test.js)
- **Critérios rastreados:** [MUTE-CANAL-SETTER-EXPLICITO](../especificacoes/integracoes/adapters/soundcraft-ui.md#mapeamento-experimental-isolado-de-mute-de-canal), [MUTE-CANAL-REVALIDACAO](../especificacoes/integracoes/adapters/soundcraft-ui.md#mapeamento-experimental-isolado-de-mute-de-canal), [MUTE-CANAL-FILA-INTERROMPIDA](../especificacoes/integracoes/porta-mesa.md#ciclo-de-vida-resultados-e-falhas), [MUTE-DE-ENVIO](../especificacoes/integracoes/adapters/soundcraft-ui.md#mute-de-envio)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Adapter com fachada injetada; resultado desconhecido interrompe a fila; conexão indisponível e ACL negada não invocam o setter
  - 2026-11-29 — fisico: Mute do canal 17 alterado e restaurado, observado por outra conexão (fachada da biblioteca, não o adapter; sessão anterior registrada na matriz)
  - 2026-12-24 — teste_local: O mesmo arquivo passou a mapear o mute de envio AUX, com recusa sem setter e prova na mesa simulada pela porta de nível e mute. (`test/integracoes/adapters/soundcraft-ui-mute.test.js`)
- **Limitações:**
  - Resultado do setter desconhecido; vínculos estéreo do canal não resolvidos
  - O mapeamento de mute de envio é posterior às evidências de CI e física desta entrega; só tem prova local
- **Critério de promoção:** mute de canal pelo adapter com o fork fixado, com leitura inicial e restauração observadas; exige PU-01 e uma mudança por vez com restauração observada por outra conexão
- **Próximo passo:** Se a solução exigir mute de canal, validar capacidade e observar alvo, efeito e restauração em sessão autorizada (PU-01, PU-20).

### SOUNDCRAFT-MUTE-ENVIO-ADAPTER

- **Título:** Adapter de mute de envio AUX
- **Nível/andamento:** proposto / pausado
- **Depende de:** SOUNDCRAFT-ESCOPO-ENVIO, MESA-CAPACIDADE
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/dominio/mesa/envio.md](../especificacoes/dominio/mesa/envio.md)
- **Evidências:**
  - 2026-11-29 — fisico: Mute do envio canal 17/AUX 03 ligado e restaurado, observado por outra conexão (fachada da biblioteca; adapter inexistente)
  - 2026-12-24 — teste_local: O mapeamento do mute de envio foi criado com a porta de nível e mute (SOUNDCRAFT-PORTA-OPERACOES) e provado na mesa simulada. (`test/interfaces/cli-mesa-niveis-e2e.test.js`)
- **Limitações:**
  - Mute de envio é separado do mute principal e vincula-se com o canal na visão AUX (manual v1.0)
  - Fora do M1 desde 23/12/2026, por decisão do usuário: só volta ao plano se o pedal ou o mute durante a fala for adotado.
  - O mapeamento usado pelas operações de mesa fica em soundcraft-ui-mute.js (SOUNDCRAFT-MUTE-CANAL), só na mesa simulada; o uso para supressão durante a fala continua fora
- **Próximo passo:** Se a solução de supressão exigir mute de envio, confirmar o escopo observado e fechar o contrato do adapter antes de implementá-lo (PU-20).

### SOUNDCRAFT-OBSERVACOES

- **Título:** Observação de mute e fader recebidos com geração de conexão
- **Nível/andamento:** fisico / proximo
- **Depende de:** SOUNDCRAFT-FORK-EMPACOTAMENTO
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/integracoes/porta-mesa.md](../especificacoes/integracoes/porta-mesa.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/projecao-observacoes-mesa.js](../../src/integracoes/projecao-observacoes-mesa.js), [src/integracoes/adapters/soundcraft-ui-observacoes.js](../../src/integracoes/adapters/soundcraft-ui-observacoes.js), [src/integracoes/registro-geracoes.js](../../src/integracoes/registro-geracoes.js)
- **Testes:** [test/integracoes/projecao-observacoes-mesa.test.js](../../test/integracoes/projecao-observacoes-mesa.test.js), [test/integracoes/adapters/soundcraft-ui-observacoes.test.js](../../test/integracoes/adapters/soundcraft-ui-observacoes.test.js), [test/integracoes/adapters/soundcraft-ui-biblioteca.test.js](../../test/integracoes/adapters/soundcraft-ui-biblioteca.test.js), [test/interfaces/cli-observacao-patch-e2e.test.js](../../test/interfaces/cli-observacao-patch-e2e.test.js)
- **Critérios rastreados:** [GERACAO-SEQUENCIAL-SEM-REGRESSAO](../especificacoes/aplicacao/piloto-voz-retorno.md#composi%C3%A7%C3%A3o-inicial-de-leitura), [FONTE-COM-ROTAS-DA-GERACAO-ATUAL](../especificacoes/aplicacao/piloto-voz-retorno.md#sess%C3%A3o-cont%C3%ADnua-de-observa%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux no commit 48d6d06 (fonte de observações) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46222509580](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46222509580))
  - 2026-11-29 — ci: CI em Windows e Linux no commit 722fc90 (biblioteca 7.0.3 com WebSocket falso) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46223430252](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46223430252))
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Entrada válida, mensagem inválida, ausência de eco, queda, reconexão e callbacks tardios com streams simulados e com a biblioteca 7.0.3 sobre WebSocket falso
  - 2026-12-06 — fisico: A sessão de INTERFACE-CLI na Ui24R recebeu mute e fader observado do canal 17 pelo fork fixado. (`991d7ee`)
  - 2026-12-10 — teste_local: A projeção sequencial rejeitou repetições, sequência antiga e prefixo de outra sessão sem invalidar a leitura atual. O caminho arbitrário mantém os testes de unicidade. (`test/integracoes/projecao-observacoes-mesa.test.js`)
- **Limitações:**
  - Sem sincronização completa nem ACL de leitura
  - Projeções genéricas guardam todos os identificadores quando o gerador é arbitrário. A sessão padrão do fork usa registro sequencial e seleciona um único canal.
- **Critério de promoção:** Conferir a leitura da composição atual na Ui24R e registrar firmware, canal, envio e recuperação observada (PU-01).
- **Próximo passo:** Conferir a leitura existente pela composição atual em sessão autorizada e registrar firmware, versão, canal e envio (PU-01).

### SOUNDCRAFT-PAN

- **Título:** Pan de canal e de envio AUX
- **Nível/andamento:** proposto / pausado
- **Depende de:** SOUNDCRAFT-ESCOPO-ENVIO
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Evidências:**
  - 2026-11-29 — fisico: Pan do canal 17 alterado e restaurado por fachada, registrado na matriz (sem adapter)
- **Limitações:**
  - Pan de envio exige AUX estéreo; não criar vínculo automaticamente
- **Próximo passo:** Pan do canal e do envio em AUX estéreo estão em SOUNDCRAFT-CONTROLES, só em simulador; validar em AUX estéreo quando houver mesa autorizada

### SOUNDCRAFT-PONTOS-ENVIO

- **Título:** Pré/pós-fader e pré/pós-processamento de envio AUX
- **Nível/andamento:** ci / pausado
- **Depende de:** SOUNDCRAFT-ESCOPO-ENVIO, MESA-CAPACIDADE
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/aplicacao/casos-uso-mesa-detalhados.md](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-pontos-envio.js](../../src/integracoes/adapters/soundcraft-ui-pontos-envio.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-pontos-envio.test.js](../../test/integracoes/adapters/soundcraft-ui-pontos-envio.test.js)
- **Critérios rastreados:** [ESCRITA-PONTOS-ENVIO](../especificacoes/aplicacao/casos-uso-mesa-detalhados.md#mesa-08--configurar-ponto-de-envio)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux no commit 95f528d (traduções de pontos de envio) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46295079990](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46295079990))
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: 15 testes focados, inclusive biblioteca 7.0.3 com WebSocket falso
  - 2026-11-29 — fisico: Canal 17/AUX 03: PRE a POST e PREPROC/POSTPROC, restaurados e observados por outra conexão, sem vínculo estéreo e AUX fora de matriz (fachada do bundle de f86b214, não o adapter)
  - 2026-12-16 — teste_local: A classificação como adapter de escrita inclui os dois setters explícitos e preserva a recusa antes da emissão quando muda a capacidade. (`test/integracoes/adapters/soundcraft-ui-pontos-envio.test.js`)
- **Limitações:**
  - Escopo e ACL são callbacks injetados
  - Efeito acústico não avaliado
- **Critério de promoção:** ser exigido por um marco ou descartado; para promover, repetir a prova física pelo adapter com o fork fixado (PU-01)
- **Próximo passo:** Aguardar demanda de marco; nenhuma ação imediata

### SOUNDCRAFT-PORTA-OPERACOES

- **Título:** Porta de nível e mute sobre a mesa simulada, na CLI e no terminal
- **Nível/andamento:** simulado / proximo
- **Depende de:** SOUNDCRAFT-TOPOLOGIA, SOUNDCRAFT-FADER-CANAL, EXECUTOR-MUTE-ENVIO, SOUNDCRAFT-MUTE-ENVIO-ADAPTER
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-operacoes-mesa.js](../../src/integracoes/adapters/soundcraft-ui-operacoes-mesa.js), [src/composicao/mesa-operacoes.js](../../src/composicao/mesa-operacoes.js), [src/integracoes/adapters/soundcraft-ui-conexoes.js](../../src/integracoes/adapters/soundcraft-ui-conexoes.js), [src/composicao/portas-mesa.js](../../src/composicao/portas-mesa.js)
- **Testes:** [test/interfaces/cli-mesa-niveis-e2e.test.js](../../test/interfaces/cli-mesa-niveis-e2e.test.js), [test/interfaces/tui-mesa.test.js](../../test/interfaces/tui-mesa.test.js), [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js), [test/integracoes/portas-mesa-e2e.test.js](../../test/integracoes/portas-mesa-e2e.test.js), [test/integracoes/porta-mesa-somente-leitura.test.js](../../test/integracoes/porta-mesa-somente-leitura.test.js)
- **Critérios rastreados:** [MESA-SOMENTE-LEITURA](../especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-opera%C3%A7%C3%B5es-de-n%C3%ADvel-e-mute), [QUADRO-UNICO-POR-OPERACAO](../especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-opera%C3%A7%C3%B5es-de-n%C3%ADvel-e-mute), [CONFLITO-E-DESCONHECIDO-SEM-REENVIO](../especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-opera%C3%A7%C3%B5es-de-n%C3%ADvel-e-mute), [SO-LOOPBACK](../especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-opera%C3%A7%C3%B5es-de-n%C3%ADvel-e-mute), [UM-PAR-DE-CONEXOES-POR-MESA](../especificacoes/integracoes/adapters/soundcraft-ui.md#conex%C3%B5es-compartilhadas), [EMISSOES-SEM-MISTURA-ENTRE-PORTAS](../especificacoes/integracoes/adapters/soundcraft-ui.md#conex%C3%B5es-compartilhadas), [QUEDA-SEM-REENVIO-NAS-DUAS-PORTAS](../especificacoes/integracoes/adapters/soundcraft-ui.md#conex%C3%B5es-compartilhadas)
- **Evidências:**
  - **PORTA-OPERACOES-TOPOLOGIA-LOCAL** · 2026-12-24 — teste_local: CLI sobre a mesa Ui simulada: par estéreo de canal e de AUX, AUX em matriz e topologia não informada são recusados sem quadro; topologia ou conexão que muda entre leitura e escrita dá conflito sem quadro. (`test/interfaces/cli-mesa-niveis-e2e.test.js`)
  - 2026-12-24 — teste_local: Um par de conexões por mesa para as duas portas (antes da mudança o simulador contava quatro clientes), emissões sem mistura de confirmação, queda sem reenvio em cada tipo de emissão e processo que termina sozinho. (`test/integracoes/portas-mesa-e2e.test.js`)
  - **M2-TOPOLOGIA-OBSERVADA-CI** · 2026-12-24 — ci: CI em Windows e Linux (suíte completa, job Node) na main: pela CLI sobre a mesa Ui simulada, par estéreo de canal e de AUX, AUX em modo matriz e topologia ainda não informada são recusados sem quadro, e topologia ou conexão que muda entre a leitura e a escrita termina em conflito sem quadro. A topologia observada é a da mesa simulada; a mesa física não foi usada. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51541724320](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51541724320)) · revisão `13ad02284a894c5794f9f7d7be3b5a042b253f7b`
- **Limitações:**
  - Só mesa simulada em loopback; escala linear, repasse do valor a outro cliente e propagação de vínculos não conferidos em mesa física (PU-01, PU-10, PU-12)
  - A leitura vale o que a mesa já repassou: mudança externa ainda em trânsito não é vista; a revisão não é atômica com a mesa
  - Pedido sobre chave com confirmação pendente recebe conflito e não espera em fila; o repasse não identifica o comando, e um repasse atrasado depois do prazo não se distingue do de um pedido novo com o mesmo valor
- **Critério de promoção:** CI verde em Windows e Linux; o uso com a mesa física exige PU-01, PU-10 e PU-12 e uma mudança por vez com restauração observada
- **Próximo passo:** Rodar o CI e registrar o aceite de TOPOLOGIA-OBSERVADA do marco M2 com a evidência da execução.

### SOUNDCRAFT-PRESETS-NATIVOS

- **Título:** Pesquisa dos presets nativos da Ui24R para o fork
- **Nível/andamento:** proposto / proximo
- **Depende de:** SOUNDCRAFT-FORK-EMPACOTAMENTO
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: registrar as quatro entregas do M7, nesta ordem.
- **Especificação:** [docs/especificacoes/dominio/mesa/referencia-preset-externo.md](../especificacoes/dominio/mesa/referencia-preset-externo.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md)
- **Limitações:**
  - O fork não lista, carrega nem salva preset nativo, e os comandos da mesa são desconhecidos
  - Não se sabe quais campos cada tipo de preset altera ao ser carregado
  - Salvar, renomear e excluir ficam fora do primeiro recorte, porque podem sobrescrever presets do operador
- **Próximo passo:** Observar na demonstração oficial as mensagens de listar e carregar preset, registrar o protocolo no adapter e decidir entre expandir o fork ou descartar. O teste na Ui24R exige autorização própria (PU-01). Aceite: protocolo documentado com captura, ou descarte justificado.

### SOUNDCRAFT-PROCESSAMENTOS

- **Título:** EQ, filtros, gate, compressor e demais processamentos
- **Nível/andamento:** simulado / pausado
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/dominio/mesa/processamentos/equalizador.md](../especificacoes/dominio/mesa/processamentos/equalizador.md), [docs/especificacoes/dominio/mesa/processamentos/gate.md](../especificacoes/dominio/mesa/processamentos/gate.md), [docs/especificacoes/dominio/mesa/processamentos/compressor.md](../especificacoes/dominio/mesa/processamentos/compressor.md), [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/dominio/mesa/processamentos/de-esser.md](../especificacoes/dominio/mesa/processamentos/de-esser.md), [docs/especificacoes/dominio/mesa/processamentos/passa-altas.md](../especificacoes/dominio/mesa/processamentos/passa-altas.md), [docs/especificacoes/dominio/mesa/processamentos/passa-baixas.md](../especificacoes/dominio/mesa/processamentos/passa-baixas.md), [docs/especificacoes/aplicacao/casos/mesa/consultar-processamentos.md](../especificacoes/aplicacao/casos/mesa/consultar-processamentos.md), [docs/especificacoes/aplicacao/casos/mesa/ajustar-processamento.md](../especificacoes/aplicacao/casos/mesa/ajustar-processamento.md)
- **Código:** [src/harness/valores-corte.js](../../src/harness/valores-corte.js), [src/integracoes/adapters/soundcraft-ui-processamentos.js](../../src/integracoes/adapters/soundcraft-ui-processamentos.js), [src/integracoes/adapters/soundcraft-ui-processamento-escrita.js](../../src/integracoes/adapters/soundcraft-ui-processamento-escrita.js), [src/dominio/mesa/processamento-canal.js](../../src/dominio/mesa/processamento-canal.js), [src/aplicacao/casos-de-uso/mesa/consultar-processamentos.js](../../src/aplicacao/casos-de-uso/mesa/consultar-processamentos.js), [src/aplicacao/casos-de-uso/mesa/ajustar-processamento.js](../../src/aplicacao/casos-de-uso/mesa/ajustar-processamento.js), [src/aplicacao/casos-de-uso/mesa/index.js](../../src/aplicacao/casos-de-uso/mesa/index.js), [src/composicao/processamentos.js](../../src/composicao/processamentos.js), [src/harness/canais-por-trecho.js](../../src/harness/canais-por-trecho.js)
- **Testes:** [test/harness/valores-corte.test.js](../../test/harness/valores-corte.test.js), [test/integracoes/adapters/soundcraft-ui-processamentos.test.js](../../test/integracoes/adapters/soundcraft-ui-processamentos.test.js), [test/integracoes/adapters/soundcraft-ui-processamento-escrita.test.js](../../test/integracoes/adapters/soundcraft-ui-processamento-escrita.test.js), [test/interfaces/cli-mesa-processamentos-e2e.test.js](../../test/interfaces/cli-mesa-processamentos-e2e.test.js), [test/integracoes/voz-processamentos-e2e.test.js](../../test/integracoes/voz-processamentos-e2e.test.js), [test/integracoes/portas-mesa-e2e.test.js](../../test/integracoes/portas-mesa-e2e.test.js), [test/harness/canais-por-trecho.test.js](../../test/harness/canais-por-trecho.test.js)
- **Critérios rastreados:** [CORTE-GRAVES-AGUDOS](../especificacoes/aplicacao/executor-operacoes.md#processamentos-de-canal), [CONVERSAO-EQ-FILTROS](../especificacoes/integracoes/adapters/soundcraft-ui.md#equalizador-param%C3%A9trico-e-filtros), [RECUSA-CONVERSAO](../especificacoes/integracoes/adapters/soundcraft-ui.md#convers%C3%A3o-para-valor-normalizado), [CONVERSAO-PROCESSAMENTOS](../especificacoes/integracoes/adapters/soundcraft-ui.md#gate), [ESCRITA-PROCESSAMENTO-DESTINO-E-VALOR](../especificacoes/integracoes/adapters/soundcraft-ui.md#escrita-de-processamento), [ESCRITA-PROCESSAMENTO-RECUSA](../especificacoes/integracoes/adapters/soundcraft-ui.md#escrita-de-processamento), [PROCESSAMENTO-CONSULTA](../especificacoes/aplicacao/executor-operacoes.md#processamentos-de-canal), [PROCESSAMENTO-ESCRITA-CONFIRMADA](../especificacoes/aplicacao/executor-operacoes.md#processamentos-de-canal), [PROCESSAMENTO-RECUSA](../especificacoes/aplicacao/executor-operacoes.md#processamentos-de-canal), [PROCESSAMENTO-CONCORRENCIA](../especificacoes/aplicacao/executor-operacoes.md#processamentos-de-canal), [PROCESSAMENTO-NO-PAR-COMPARTILHADO](../especificacoes/integracoes/adapters/soundcraft-ui.md#conex%C3%B5es-compartilhadas), [PROCESSAMENTO-NO-CANAL](../especificacoes/harness-interpretacao.md#canal-de-cada-processamento)
- **Evidências:**
  - **PROCESSAMENTOS-CONVERSAO-LOCAL** · 2026-12-23 — teste_local: node --test da conversão pura de EQ paramétrico, HPF e LPF: extremos, recusas e valores padrão da fixture de estado. Sem mesa física e sem emissão de comando.
  - **PROCESSAMENTOS-ESCRITA-SIMULADA** · 2026-12-23 — teste_local: node --test das conversões de gate, compressor, de-esser, GEQ, DigiTech e inversão e do adapter de escrita com o fork b644662 contra a mesa simulada: destino e valor de cada SETD, extremos, par vinculado e recusas sem chamada. Sem mesa física.
  - **PROCESSAMENTOS-CLI-SIMULADA** · 2026-12-23 — teste_local: node --test test/interfaces/cli-mesa-processamentos-e2e.test.js: CLI, ACL persistida, fork b644662 e mesa Ui simulada com duas conexões; canal, campo e valor de cada SETD, par vinculado, recusas sem escrita, conflito, perda de confirmação sem reenvio, desfazer e execução pelo executável. Sem mesa física.
  - 2026-12-24 — teste_local: A porta de processamentos e controles passa a usar o par de conexões compartilhado com a de nível e mute, com o mesmo socket restrito. (`test/integracoes/portas-mesa-e2e.test.js`)
- **Limitações:**
  - Por voz, dois canais com valores diferentes no mesmo trecho e o segundo processamento sem repetir o verbo são recusados, embora válidos
  - Pedido com corte, nível e um terceiro trecho de canal desconhecido, como "liga a guitarra", aplica os dois primeiros sem avisar que o terceiro ficou de fora
  - Escalas, passos e semânticas vêm das funções da interface web oficial no fork b644662; nenhuma foi conferida no firmware ou no áudio de uma mesa física
  - Somente canais de entrada 1 a 24; saídas, master, demais canais, DigiTech e inversão de fase não têm operação
  - Sem mapeamento confirmado: HPF e LPF das saídas, gain, level, amp e cab do DigiTech, gate do master, gate.enabled, dyn.gain, m.dyn.*.hold, AFS, eq.b5 e eq.easy. O modo prmod de gate e compressor não é lido nem considerado
  - A composição só abre mesa em loopback (simulada); a confirmação depende de a mesa repassar o SETD a outra conexão, o que não foi conferido na mesa física
  - Vários campos são emitidos em sequência, sem transação; resultado desconhecido pode ter aplicação parcial
  - Desfazer só dentro do mesmo processo: a CLI encerra a cada comando. Não há desfazer quando os lados do par divergiam ou o valor anterior não pode ser pedido
  - Os ajustes chegam ao harness e à voz pelo laço, rastreados em VOZ-LOOP-HARNESS
- **Critério de promoção:** Aprovar a suíte no CI em Windows e Linux para subir a ci; para fisico, conferir em mesa autorizada o valor exibido para cada campo escrito, com restauração observada
- **Próximo passo:** Conferir escalas, passo e repasse de confirmação em mesa física autorizada; avaliar as frases por voz com transcrição real; decidir os processamentos das saídas e da master

### SOUNDCRAFT-TOPOLOGIA

- **Título:** Fonte de topologia por vínculos e modo matriz
- **Nível/andamento:** ci / pausado
- **Depende de:** SOUNDCRAFT-ESCOPO-ENVIO, SOUNDCRAFT-OBSERVACOES
- **Especificação:** [docs/especificacoes/integracoes/adapters/soundcraft-ui.md](../especificacoes/integracoes/adapters/soundcraft-ui.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-topologia.js](../../src/integracoes/adapters/soundcraft-ui-topologia.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-topologia.test.js](../../test/integracoes/adapters/soundcraft-ui-topologia.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js), [test/interfaces/cli-mesa-niveis-e2e.test.js](../../test/interfaces/cli-mesa-niveis-e2e.test.js)
- **Critérios rastreados:** [GERACAO-SEQUENCIAL-SEM-HISTORICO](../especificacoes/aplicacao/piloto-voz-retorno.md#verifica%C3%A7%C3%A3o-de-capacidade-com-mesa-simulada), [ESCOPO-PELA-TOPOLOGIA-OBSERVADA](../especificacoes/integracoes/adapters/soundcraft-ui.md#porta-das-opera%C3%A7%C3%B5es-de-n%C3%ADvel-e-mute)
- **Evidências:**
  - 2026-12-02 — teste_local: Fonte de topologia observa só inbound$ (vínculos de entrada/AUX e modo matriz) por geração de transporte; 8 testes com streams simulados cobrem alteração, desconexão, reconexão, dados incompletos, callbacks tardios, status reentrante e composição com o resolvedor. npm test: 503 passam. (`test/integracoes/adapters/soundcraft-ui-topologia.test.js`)
  - 2026-12-02 — ci: Suíte com os testes de topologia do commit e23fc05 executada no CI de main em Windows e Linux (ba59fa9) ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46882900477](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46882900477))
  - 2026-12-06 — teste_local: A sessão local comparou o vínculo do canal, o vínculo do AUX e o modo matriz observados com o store da fachada do fork. Modo matriz, vínculo com mais de um par e divergência do store impediram escrita. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-07 — teste_local: A consulta distinguiu os quatro motivos do escopo negado. Após reconectar, exigiu vínculo e modo da nova geração antes de liberar a consulta do nível. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-10 — teste_local: O registro sequencial manteve só a maior geração e rejeitou regressão e reuso além do limite do inteiro seguro. (`test/integracoes/adapters/soundcraft-ui-topologia.test.js`)
  - 2026-12-24 — teste_local: A porta de nível e mute da CLI resolve vínculos e modo matriz pela fonte de topologia na conexão de leitura. (`test/interfaces/cli-mesa-niveis-e2e.test.js`)
- **Limitações:**
  - A conferência com o store cobre apenas os campos do par solicitado no recorte do piloto.
  - Fontes que recebem IDs opacos ainda retêm o histórico da sessão para impedir reuso.
- **Critério de promoção:** Verificar propagação de vínculos em teste autorizado (PU-10) antes de considerar escopos com mais de um par
- **Próximo passo:** Conferir a propagação dos vínculos e modo do AUX na mesa real (PU-10).

### ACL-CAMPOS

- **Título:** Projeção de campos autorizados
- **Nível/andamento:** ci / pausado
- **Depende de:** ACL-CONCESSOES
- **Especificação:** [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/dominio/acesso/permissao.md](../especificacoes/dominio/acesso/permissao.md)
- **Código:** [src/aplicacao/operacoes/acesso-campos.js](../../src/aplicacao/operacoes/acesso-campos.js)
- **Testes:** [test/aplicacao/acesso-campos.test.js](../../test/aplicacao/acesso-campos.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Campos de primeiro nível com concessão SQLite, revisão e omissão explícita
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removido acesso-consulta-campos e seus testes. O nível se mantém pela projeção pura, coberta pela mesma execução de CI.
- **Limitações:**
  - Não protege subcampos, filtros nem ordenação
  - Desde 2026-12-23 resta só a projeção pura: consulta assíncrona com ACL SQLite, revisão da ACL antes da publicação e uso pelo despachante de interfaces deixaram de ser provados com a remoção do protótipo
- **Critério de promoção:** ser consumido por uma interface de consulta em um marco, ou descartado
- **Próximo passo:** Nenhuma ação imediata

### ACL-CONCESSOES

- **Título:** Concessões de acesso e administração
- **Nível/andamento:** ci / pausado
- **Depende de:** PERSIST-ACESSO
- **Especificação:** [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/dominio/acesso/permissao.md](../especificacoes/dominio/acesso/permissao.md), [docs/especificacoes/dominio/acesso/regra-acesso.md](../especificacoes/dominio/acesso/regra-acesso.md), [docs/especificacoes/aplicacao/casos/acesso/identificar-terminal-local.md](../especificacoes/aplicacao/casos/acesso/identificar-terminal-local.md), [docs/especificacoes/aplicacao/casos/acesso/atribuir-perfil-administrador.md](../especificacoes/aplicacao/casos/acesso/atribuir-perfil-administrador.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md)
- **Código:** [src/dominio/acesso/avaliar-concessao.js](../../src/dominio/acesso/avaliar-concessao.js), [src/aplicacao/operacoes/acesso-concessoes.js](../../src/aplicacao/operacoes/acesso-concessoes.js), [src/aplicacao/operacoes/acesso-local-persistido.js](../../src/aplicacao/operacoes/acesso-local-persistido.js), [src/aplicacao/operacoes/perfis-iniciais.js](../../src/aplicacao/operacoes/perfis-iniciais.js), [src/aplicacao/operacoes/administracao-acl-local.js](../../src/aplicacao/operacoes/administracao-acl-local.js), [src/dominio/acesso/perfis.js](../../src/dominio/acesso/perfis.js), [src/aplicacao/casos-de-uso/acesso/identificar-terminal-local.js](../../src/aplicacao/casos-de-uso/acesso/identificar-terminal-local.js), [src/aplicacao/casos-de-uso/acesso/index.js](../../src/aplicacao/casos-de-uso/acesso/index.js), [src/aplicacao/casos-de-uso/acesso/atribuir-perfil-administrador.js](../../src/aplicacao/casos-de-uso/acesso/atribuir-perfil-administrador.js)
- **Testes:** [test/dominio/acesso/avaliar-concessao.test.js](../../test/dominio/acesso/avaliar-concessao.test.js), [test/aplicacao/acesso-concessoes.test.js](../../test/aplicacao/acesso-concessoes.test.js), [test/aplicacao/acesso-local-persistido.test.js](../../test/aplicacao/acesso-local-persistido.test.js), [test/aplicacao/perfis-iniciais.test.js](../../test/aplicacao/perfis-iniciais.test.js), [test/interfaces/cli-registro-piloto-e2e.test.js](../../test/interfaces/cli-registro-piloto-e2e.test.js), [test/interfaces/cli-restauracao-piloto-e2e.test.js](../../test/interfaces/cli-restauracao-piloto-e2e.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js), [test/interfaces/cli-terminal-administrador-e2e.test.js](../../test/interfaces/cli-terminal-administrador-e2e.test.js), [test/interfaces/cli-perfil-administrador-e2e.test.js](../../test/interfaces/cli-perfil-administrador-e2e.test.js), [test/integracoes/voz-evento-padrao-e2e.test.js](../../test/integracoes/voz-evento-padrao-e2e.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js), [test/integracoes/persistencia-eventos-sqlite.test.js](../../test/integracoes/persistencia-eventos-sqlite.test.js), [test/integracoes/voz-etapa-evento-e2e.test.js](../../test/integracoes/voz-etapa-evento-e2e.test.js), [test/interfaces/cli-voz-etapa-e2e.test.js](../../test/interfaces/cli-voz-etapa-e2e.test.js), [test/interfaces/cli-voz-manutencao-e2e.test.js](../../test/interfaces/cli-voz-manutencao-e2e.test.js), [test/integracoes/voz-conexao-portas-e2e.test.js](../../test/integracoes/voz-conexao-portas-e2e.test.js)
- **Critérios rastreados:** [ACL-LEITURA-PORTAS-VOZ](../especificacoes/dominio/acesso/gestao-acesso.md#proje%C3%A7%C3%A3o-pura-de-campos-autorizados), [PERFIS-ACL-DO-HISTORICO](../especificacoes/dominio/acesso/gestao-acesso.md#perfis-iniciais-pu-05), [RESTAURACAO-DO-TERMINAL](../especificacoes/dominio/acesso/gestao-acesso.md#terminal-local-%C3%A9-administrador), [AUTORIDADE-ADMINISTRATIVA-DO-EVENTO](../especificacoes/dominio/acesso/gestao-acesso.md#administra%C3%A7%C3%A3o-local-de-concess%C3%B5es), [ACL-TERMINAL](../especificacoes/dominio/acesso/gestao-acesso.md#terminal-local-%C3%A9-administrador), [ACL-TERMINAL-VOZ](../especificacoes/dominio/acesso/gestao-acesso.md#terminal-local-%C3%A9-administrador), [PERFIL-ADMIN-TERMINAL](../especificacoes/dominio/acesso/gestao-acesso.md#perfil-administrador-de-pessoas), [PERFIL-ADMIN-SO-TERMINAL](../especificacoes/dominio/acesso/gestao-acesso.md#perfil-administrador-de-pessoas), [PERFIL-ADMIN-VOZ](../especificacoes/dominio/acesso/gestao-acesso.md#perfil-administrador-de-pessoas), [SEMEADURA-EM-LOTE](../especificacoes/dominio/acesso/gestao-acesso.md#concess%C3%A3o-em-lote), [DECISAO-POR-CONCESSAO](../especificacoes/dominio/acesso/gestao-acesso.md#adaptador-simulado-para-o-executor), [ACL-PAPEIS-DA-ETAPA](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [AVALIACAO-DE-ALCANCE](../especificacoes/dominio/acesso/regra-acesso.md#avalia%C3%A7%C3%A3o), [PERFIL-POR-EVENTO](../especificacoes/aplicacao/casos/acesso/atribuir-perfil-administrador.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Escopo exato, papéis do participante persistido, revogação e revisão local com ACL injetada
  - 2026-12-08 — teste_local: Fábrica de acesso por operação sobre o banco local em arquivo: papéis do participante do evento, regras persistidas e reabertura; revogação no meio da operação nega antes de aplicar; nova operação lê a ACL atual; 5 testes
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — teste_local: Perfis iniciais do PU-05 (administrador, dirigente e músico com herança) materializados na ACL por semeadura idempotente; 6 testes cobrem o que cada perfil pode e não pode
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
  - 2026-12-12 — teste_local: Consulta, concessão, repetição idempotente e revogação pela CLI em evento temporário. Recusa por papel, revisão, contexto, escopo e tentativa de retirar o último administrador. Recuperação exercitada pela porta do instalador. (`test/interfaces/cli-administracao-acl-e2e.test.js`)
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removido administrar-acesso-concessoes, substituído por administracao-acl-local.
  - 2026-12-23 — teste_local: Terminal local administrador na CLI: gestão, ACL e sem_evento_atual sem pessoa na escala; identidade copiada negada; contexto do Jev, fila do harness e CLI de voz com o laço continuam negando, sem chamada à mesa (simulados) (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-24 — teste_local: Perfil Administrador dado e retirado pela CLI e pela TUI; voz recusada sem gravação; com evento ativo, a pessoa com o perfil ajusta a principal em mesa simulada e sem ele nada é enviado (`test/interfaces/cli-perfil-administrador-e2e.test.js`)
  - 2026-12-24 — teste_local: Semeadura em lote nos bancos JSON e SQLite em arquivo; com 24 canais e 10 auxiliares (2766 concessões novas) levou 0,2 s no JSON e 0,06 s no SQLite
  - 2026-12-24 — teste_local: Pessoa inativada não usa os papéis da escala, inclusive no meio da operação. Os testes falharam sem a correção. (`test/interfaces/cli-voz-etapa-e2e.test.js`)
- **Limitações:**
  - Os alvos do auxiliar de cada músico vêm do cadastro da instalação (PU-21); sem eles só administrador e dirigente têm concessões
  - Removidos em 2026-12-23 o experimento de administração por callback e o teste de revogação no fluxo de proposta: a corrida entre a verificação final e o efeito deixou de ser caracterizada por teste; a administração provada é a administração local pela CLI
  - O terminal local é administrador (decisão do usuário sobre a TUI em 23/12/2026; a extensão à CLI é proposta informada). A proteção é o acesso ao computador
  - `retorno testar-voz` sem o laço do harness não consulta a ACL (só a configuração do piloto); a recusa por ACL na CLI de voz está provada com o laço injetado
  - O perfil Administrador concede acesso somente pela participação no evento; o perfil habitual da pessoa não é herdado por evento novo ou existente. Falta a decisão do usuário sobre essa herança
  - Pela voz não há comando que dê ou retire o perfil; o script de instalação não existe
- **Critério de promoção:** Rodar no CI os cenários da administração local de concessões. Derivar os alvos dos músicos da instalação após PU-21.
- **Próximo passo:** Decidir com o usuário se o perfil habitual da pessoa deve valer em todo evento de que ela participa. Receber os dados do piloto (PU-21) para derivar as concessões dos músicos.

### ACL-UNICA

- **Título:** ACL como única regra de acesso, com alcance resolvido pelos cadastros
- **Nível/andamento:** simulado / proximo
- **Depende de:** ACL-CONCESSOES, EVENTO-ETAPA-ATUAL, VOZ-EVENTO-PADRAO, CADASTRO-VINCULOS
- **Especificação:** [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/dominio/acesso/regra-acesso.md](../especificacoes/dominio/acesso/regra-acesso.md), [docs/especificacoes/dominio/instalacao/vinculo-retorno.md](../especificacoes/dominio/instalacao/vinculo-retorno.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md), [docs/especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md), [docs/especificacoes/aplicacao/casos/acesso/alvos-da-pessoa.md](../especificacoes/aplicacao/casos/acesso/alvos-da-pessoa.md), [docs/especificacoes/interfaces/tui/especificacao.md](../especificacoes/interfaces/tui/especificacao.md)
- **Código:** [src/dominio/eventos/evento-padrao.js](../../src/dominio/eventos/evento-padrao.js), [src/dominio/acesso/alcances.js](../../src/dominio/acesso/alcances.js), [src/dominio/acesso/acl-inicial.js](../../src/dominio/acesso/acl-inicial.js), [src/dominio/instalacao/vinculo-retorno.js](../../src/dominio/instalacao/vinculo-retorno.js), [src/aplicacao/casos-de-uso/acesso/alvos-da-pessoa.js](../../src/aplicacao/casos-de-uso/acesso/alvos-da-pessoa.js), [src/dominio/eventos/perfil-da-etapa.js](../../src/dominio/eventos/perfil-da-etapa.js), [src/composicao/acesso-pessoa.js](../../src/composicao/acesso-pessoa.js), [src/dominio/eventos/administradores-efetivos.js](../../src/dominio/eventos/administradores-efetivos.js)
- **Testes:** [test/integracoes/calendario-json.test.js](../../test/integracoes/calendario-json.test.js), [test/interfaces/cli-evento-atual-e2e.test.js](../../test/interfaces/cli-evento-atual-e2e.test.js), [test/interfaces/cli-etapa-atual-e2e.test.js](../../test/interfaces/cli-etapa-atual-e2e.test.js), [test/aplicacao/historico-piloto-local.test.js](../../test/aplicacao/historico-piloto-local.test.js), [test/interfaces/cli-registro-piloto-e2e.test.js](../../test/interfaces/cli-registro-piloto-e2e.test.js), [test/interfaces/cli-restauracao-piloto-e2e.test.js](../../test/interfaces/cli-restauracao-piloto-e2e.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js), [test/dominio/acesso/avaliar-concessao.test.js](../../test/dominio/acesso/avaliar-concessao.test.js), [test/aplicacao/perfis-iniciais.test.js](../../test/aplicacao/perfis-iniciais.test.js), [test/integracoes/persistencia-acesso-sqlite.test.js](../../test/integracoes/persistencia-acesso-sqlite.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js), [test/interfaces/cli-terminal-administrador-e2e.test.js](../../test/interfaces/cli-terminal-administrador-e2e.test.js), [test/dominio/instalacao/vinculo-retorno.test.js](../../test/dominio/instalacao/vinculo-retorno.test.js), [test/integracoes/vinculos-retorno-json.test.js](../../test/integracoes/vinculos-retorno-json.test.js), [test/interfaces/cli-vinculo-retorno-e2e.test.js](../../test/interfaces/cli-vinculo-retorno-e2e.test.js), [test/interfaces/cli-voz-manutencao-e2e.test.js](../../test/interfaces/cli-voz-manutencao-e2e.test.js), [test/aplicacao/alvos-da-pessoa.test.js](../../test/aplicacao/alvos-da-pessoa.test.js), [test/dominio/instalacao/relacoes-cadastro.test.js](../../test/dominio/instalacao/relacoes-cadastro.test.js), [test/dominio/eventos/etapa.test.js](../../test/dominio/eventos/etapa.test.js), [test/interfaces/cli-etapa-perfis-e2e.test.js](../../test/interfaces/cli-etapa-perfis-e2e.test.js), [test/integracoes/voz-etapa-evento-e2e.test.js](../../test/integracoes/voz-etapa-evento-e2e.test.js), [test/integracoes/voz-acl-unica-e2e.test.js](../../test/integracoes/voz-acl-unica-e2e.test.js), [test/aplicacao/retrato-acesso.test.js](../../test/aplicacao/retrato-acesso.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/aplicacao/perfil-administrador-efetivo.test.js](../../test/aplicacao/perfil-administrador-efetivo.test.js), [test/interfaces/cli-voz-administrador-efetivo-e2e.test.js](../../test/interfaces/cli-voz-administrador-efetivo-e2e.test.js)
- **Critérios rastreados:** [EVENTO-PADRAO-GRAVADO](../especificacoes/dominio/acesso/gestao-acesso.md#evento-padr%C3%A3o-sem-evento-definido), [ACL-SO-REGRAS](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [ACL-ALCANCE-PROPRIO](../especificacoes/dominio/acesso/regra-acesso.md#avalia%C3%A7%C3%A3o), [ACL-PERFIS-INICIAIS](../especificacoes/dominio/acesso/gestao-acesso.md#perfis-iniciais-pu-05), [ACL-ADMINISTRACAO](../especificacoes/dominio/acesso/gestao-acesso.md#administra%C3%A7%C3%A3o-local-de-concess%C3%B5es), [RETORNO-VINCULO](../especificacoes/dominio/instalacao/vinculo-retorno.md#regras), [ACL-ALVOS-DA-PESSOA](../especificacoes/dominio/instalacao/vinculo-retorno.md#alvos-da-pessoa), [ETAPA-PERFIL-PESSOA](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [ACL-RETRATO-UNICO](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [ACL-VOZ-MESA](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [ACL-ADMINISTRADOR-EFETIVO](../especificacoes/dominio/acesso/gestao-acesso.md#perfil-de-administrador-e-%C3%BAltima-prote%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-12-24 — teste_local: EVENTO-PADRAO-GRAVADO em JSON temporário, CLI e TUI com catálogo real, Node 24 no Windows. Reabertura, revisão, recusa sem escrita, esvaziamento por sessão e encerramento, papéis e proteção do administrador. (`test/integracoes/calendario-json.test.js`)
  - 2026-12-24 — teste_local: Avaliação de regras gerais e por evento, alcance próprio por mesa, canal e saída, ausência de vínculo e exceção de todas em Node 24 no Windows. (`test/dominio/acesso/avaliar-concessao.test.js`)
  - 2026-12-24 — teste_local: Cadastro JSON anterior, primeira escrita, revisão e reabertura após retirada da última regra. SQLite em memória com a mesma política e conflito de revisão. (`test/aplicacao/perfis-iniciais.test.js`)
  - 2026-12-24 — teste_local: CLI com terminal local e JSON temporário, sem evento selecionado, consulta do catálogo, alteração do administrador, revogação e recusas sem gravação. (`test/interfaces/cli-administracao-acl-e2e.test.js`)
  - 2026-12-24 — teste_local: Vínculo de retorno pelo domínio, JSON, CLI, TUI e voz com captura, transcrição e Jev falsos, e alvos da pessoa sobre JSON temporário. Sem mesa física, áudio real ou provedor. (`test/interfaces/cli-vinculo-retorno-e2e.test.js`)
  - 2026-12-24 — teste_local: Perfil por pessoa na etapa sobre banco JSON temporário, pelo domínio, CLI, TUI e voz (Jev falso e mesa Ui simulada): prevalece sobre o do papel, volta à participação, troca no meio do pedido nega, sai com a pessoa da escala e o acesso liberado ou restrito antigo é ignorado; SQLite experimental recusa o perfil sem gravar (`test/integracoes/voz-etapa-evento-e2e.test.js`)
  - 2026-12-24 — teste_local: TUI-PERFIL-ALCANCE em Ink com fachada real e JSON temporário reaberto, Windows, Node 24.21.0. Alcances comuns, concessão e retirada múltiplas, cópia de regras gerais e por evento e conflito após a primeira concessão. Rastreabilidade em INTERFACE-TUI, dona das telas. (`test/interfaces/tui.test.js`)
  - 2026-12-24 — teste_local: Leituras contadas sobre JSON temporário: a projeção lê o cadastro duas vezes (retrato e revalidação) com 1 ou 20 canais e 2 ou 40 regras; cada consulta de efeito lê uma vez. Node 24 no Windows. (`test/aplicacao/retrato-acesso.test.js`)
  - 2026-12-24 — teste_local: Voz pelo laço com Jev falso e mesa Ui simulada: dirigente prepara a pessoa no evento padrão, ela ajusta só o próprio retorno, a troca do vínculo muda o AUX, master, administrador e phantom ficam fora, a retirada do uso vale no efeito seguinte e outra mesa não concede. Sem fala real, provedor nem mesa física. (`test/integracoes/voz-acl-unica-e2e.test.js`)
  - 2026-12-24 — teste_local: Na mesma escuta, acl revogar retirou a regra todas do administrador. O pedido seguinte foi recusado antes do intérprete e a mesa simulada recebeu apenas o primeiro ajuste. (`test/interfaces/cli-voz-residente-e2e.test.js`)
- **Limitações:**
  - O SQLite experimental não grava o evento padrão, os perfis por etapa nem os vínculos de entrada e de retorno (armazenamento_sem_suporte).
  - Com patch confirmado, vínculo de entrada sem entrada física ou sem rota não resolve canal, mesmo com canal informado.
  - No evento padrão, o perfil próprio de quem só está cadastrado aparece no terminal apenas na lista de perfis; a tabela de pessoas traz a escala.
  - Sem avaliação com fala real nem com a mesa física.
  - Na TUI, cada regra tem sua própria escrita. Em falha parcial, as anteriores permanecem e a tela lista as pendentes. Prova em Ink sem terminal interativo.
  - Sem mesa cadastrada no endereço, o teste de voz identifica a mesa pelo endereço, e o alcance próprio, que vem dos vínculos da mesa cadastrada, é negado.
- **Critério de promoção:** Os critérios do acesso pelo evento atual e do vínculo de retorno passam pelas três interfaces com a mesa simulada.
- **Próximo passo:** Revisão independente, suíte completa e CI. Depois, com autorização, provar os pedidos por voz com fala real e a mesa física.

### EVENTO-ETAPA-ATUAL

- **Título:** Etapa atual do evento, com início em passagem de som e acesso por etapa
- **Nível/andamento:** simulado / proximo
- **Depende de:** PERSIST-EVENTOS, ACL-CONCESSOES
- **Especificação:** [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md), [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/dominio/mesa/configuracao-salva.md](../especificacoes/dominio/mesa/configuracao-salva.md), [docs/especificacoes/aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md](../especificacoes/aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md)
- **Código:** [src/dominio/eventos/etapa.js](../../src/dominio/eventos/etapa.js), [src/aplicacao/operacoes/etapa-pessoas.js](../../src/aplicacao/operacoes/etapa-pessoas.js), [src/aplicacao/casos-de-uso/eventos/trocar-etapa-com-configuracoes.js](../../src/aplicacao/casos-de-uso/eventos/trocar-etapa-com-configuracoes.js), [src/aplicacao/casos-de-uso/eventos/apoio/conclusao-troca.js](../../src/aplicacao/casos-de-uso/eventos/apoio/conclusao-troca.js), [src/aplicacao/operacoes/etapa-carregamento.js](../../src/aplicacao/operacoes/etapa-carregamento.js)
- **Testes:** [test/integracoes/voz-etapa-evento-e2e.test.js](../../test/integracoes/voz-etapa-evento-e2e.test.js), [test/interfaces/cli-etapa-atual-e2e.test.js](../../test/interfaces/cli-etapa-atual-e2e.test.js), [test/interfaces/cli-voz-etapa-e2e.test.js](../../test/interfaces/cli-voz-etapa-e2e.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js), [test/interfaces/cli-etapas-evento-e2e.test.js](../../test/interfaces/cli-etapas-evento-e2e.test.js), [test/integracoes/calendario-json.test.js](../../test/integracoes/calendario-json.test.js), [test/interfaces/cli-etapa-perfis-e2e.test.js](../../test/interfaces/cli-etapa-perfis-e2e.test.js), [test/interfaces/cli-etapa-troca-e2e.test.js](../../test/interfaces/cli-etapa-troca-e2e.test.js), [test/interfaces/tui-fichas.test.js](../../test/interfaces/tui-fichas.test.js), [test/dominio/eventos/etapa.test.js](../../test/dominio/eventos/etapa.test.js)
- **Critérios rastreados:** [ETAPA-NASCE-EM-PASSAGEM](../especificacoes/dominio/eventos/etapa.md#etapa-inicial-e-acesso), [ETAPA-RESTRITA-VOZ](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [ETAPA-TROCA-VOZ](../especificacoes/harness-interpretacao.md#trocar-de-etapa-por-voz), [ETAPA-TERMINAL](../especificacoes/dominio/eventos/etapa.md#opera%C3%A7%C3%B5es), [ETAPA-PERFIL](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [ETAPA-PERFIL-VOZ](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [ETAPA-CONFIGURACOES](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa), [ETAPA-TROCA-CARREGA](../especificacoes/aplicacao/casos/eventos/trocar-etapa-com-configuracoes.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-23 — documental: Decisão do usuário: "todo evento deve iniciar com etapa de passagem de som, que permite envio de comandos, mas outras etapas podem ter o acesso mais restrito". Substitui a regra anterior, em que a etapa não mudava o acesso. (`docs/especificacoes/dominio/eventos/etapa.md`)
  - 2026-12-24 — teste_local: Em simulação, sobre banco JSON e SQLite temporários, transporte Jev falso e mesa Ui simulada: evento em passagem de som, troca e acesso pela CLI, pela TUI e por voz, perfil mais restrito na etapa negando a música sem escrita e aceitando o operador, troca no meio do pedido, falha de leitura e terminal sem limite; nenhuma chamada ao provedor nem à mesa física (`test/integracoes/voz-etapa-evento-e2e.test.js`)
  - 2026-12-24 — teste_local: Perfil por etapa sobre banco JSON temporário, pela CLI e pela voz (Jev falso e mesa Ui simulada): indicação, recusas sem alterar o arquivo, alcance de cada pessoa, perfil que amplia e que restringe, e volta de etapa devolvendo o alcance (`test/interfaces/cli-etapa-perfis-e2e.test.js`)
  - 2026-12-24 — teste_local: Cue e snapshot vinculados a etapas pela CLI sobre JSON temporário, em ordem, com recusas sem alterar o arquivo; nada é enviado à mesa (`test/interfaces/cli-etapa-perfis-e2e.test.js`)
  - 2026-12-24 — teste_local: Troca de etapa pela CLI carrega cue e snapshot na mesa Ui simulada em loopback: ordem, falha parcial, confirmação perdida sem reenvio, permissão negada e fora do loopback (`test/interfaces/cli-etapa-troca-e2e.test.js`)
  - 2026-12-24 — teste_local: CLI sobre JSON temporário com ID derivado por evento, troca de perfil em uma revisão, links na consulta e recusa da exclusão com as etapas em uso. Os testes detectaram revisão ignorada e gravação na recusa. (`test/interfaces/cli-etapa-perfis-e2e.test.js`)
  - 2026-12-24 — teste_local: CLI sobre JSON temporário e simulador em loopback: lista de configurações conferida na gravação da troca e exclusão de etapa com perfis ou configurações recusada. Os testes falharam sem a correção. (`test/interfaces/cli-etapa-troca-e2e.test.js`)
  - 2026-12-24 — teste_local: Troca de etapa por voz (testar-voz e residente) com Jev falso e mesa Ui simulada em loopback: cue e snapshot em ordem, permissão de carregar negada, confirmação ausente sem reenvio, carga parcial, fora do loopback, etapa sem configurações sem conexão e, no residente, a mesma conexão do pedido de som (`test/interfaces/cli-voz-etapa-e2e.test.js`)
- **Limitações:**
  - O testar-voz sem --cadastro usa a sessão simulada sem ACL e não consulta a etapa; a restrição vale nos laços compostos com a ACL
  - Sem avaliação com fala real nem com a mesa física
  - O SQLite experimental não grava perfis por etapa (armazenamento_sem_suporte)
  - O alcance de evento etapa consultar sai das concessões gravadas no evento e do papel de operador; não confere se o alvo existe na mesa nem se há entrada de áudio vinculada à pessoa
  - Preset não se vincula a etapa: o fork não carrega preset identificado (soundcraft-ui.md, UI-V049)
  - Vincular cue ou snapshot é cadastro e não comprova que o show ou o item existem na mesa
  - O SQLite experimental não grava configurações por etapa (armazenamento_sem_suporte)
  - A cue da etapa seguinte sobrescreve inclusive os volumes de retorno ajustados; o sistema não os reaplica (PU-63)
  - O carregamento na troca de etapa só foi provado no simulador em loopback; não houve verificação na mesa física
  - No cadastro por voz, a explicação da recusa de uma ação é um texto fixo, sem o nome da etapa nem o do perfil; a recusa da seleção e a do pedido de som dizem os dois
- **Critério de promoção:** CI verde em Windows e Linux sobre a revisão integrada.
- **Próximo passo:** Decidir a PU-63; o perfil por pessoa e o fim do acesso liberado ou restrito estão na entrega ACL-UNICA

### VOZ-EVENTO-PADRAO

- **Título:** Evento padrão sem evento definido: todos os canais como operador de mesa
- **Nível/andamento:** contrato / proximo
- **Depende de:** ACL-CONCESSOES, VOZ-LOOP-HARNESS
- **Trabalho fora do marco:** Decisão do usuário de 23/12/2026 para a voz operar antes de um evento existir.
- **Especificação:** [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md)
- **Código:** [src/aplicacao/casos-de-uso/acesso/avaliar-acesso-pelo-evento-atual.js](../../src/aplicacao/casos-de-uso/acesso/avaliar-acesso-pelo-evento-atual.js)
- **Testes:** [test/aplicacao/acesso-entrada-padrao.test.js](../../test/aplicacao/acesso-entrada-padrao.test.js), [test/integracoes/voz-entrada-padrao-e2e.test.js](../../test/integracoes/voz-entrada-padrao-e2e.test.js), [test/integracoes/voz-evento-padrao-e2e.test.js](../../test/integracoes/voz-evento-padrao-e2e.test.js), [test/interfaces/cli-perfil-administrador-e2e.test.js](../../test/interfaces/cli-perfil-administrador-e2e.test.js), [test/integracoes/voz-etapa-evento-e2e.test.js](../../test/integracoes/voz-etapa-evento-e2e.test.js), [test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js](../../test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js)
- **Critérios rastreados:** [EVENTO-PADRAO-ATOR-ENTRADA](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#entrada), [EVENTO-PADRAO-OPERADOR](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [EVENTO-PADRAO-ACL-DO-EVENTO](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [EVENTO-PADRAO-FALHA-FECHADA](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [EVENTO-PADRAO-TROCA](../especificacoes/aplicacao/casos/acesso/avaliar-acesso-pelo-evento-atual.md#crit%C3%A9rios-de-aceite), [PERFIL-DA-ETAPA-NO-ACESSO](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [EVENTO-PADRAO-EXIGE-EVENTO](../especificacoes/harness-interpretacao.md#opera%C3%A7%C3%B5es-que-exigem-evento-definido)
- **Evidências:**
  - 2026-12-23 — documental: Decisão do usuário: "Todos os canais". Sem evento definido, todos os canais têm o perfil de operador de mesa até um evento ser selecionado. Risco apresentado e aceito: qualquer microfone pode mexer na master, nos cadastros e na ACL enquanto não houver evento. (`docs/especificacoes/dominio/acesso/gestao-acesso.md`)
  - 2026-12-23 — teste_local: P1 em simulação: teste de voz pelo laço sobre banco JSON temporário, transporte Jev falso e mesa Ui simulada: envio e master no evento padrão com destino e valor conferidos e arquivo da instalação inalterado, ACL exclusiva do evento selecionado, falhas de leitura sem escrita e troca de evento antes do efeito negada; nenhuma chamada ao provedor (`test/integracoes/voz-evento-padrao-e2e.test.js`)
  - 2026-12-23 — teste_local: P2 em simulação: o evento criado por voz recebe os perfis dos papéis; a seleção por pedido explícito aplica as concessões do evento e é recusada quando não há operador de mesa (`test/interfaces/cli-voz-evento-e2e.test.js`)
  - 2026-12-24 — teste_local: PU-62 pela CLI, pelo residente e pelo laço, com mesa Ui simulada e Jev falso: no evento padrão ganho, grupo de mute, EQ gráfico e os quatro processamentos são recusados sem chamada ao provedor nem escrita, inclusive em pedido misto, após o fim do evento e no desfaz; com evento definido chegam à mesa (`test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js`)
- **Limitações:**
  - A P1 no pedido de voz pelo laço, com mesa e Jev simulados; o nível permanece contrato até existir o caminho real. CLI, TUI, catálogo da pessoa e comissionar-voz não mudam
  - No teste de voz a via continua vindo da configuração do piloto, com uma pessoa por entrada e o argumento de pessoa obrigatório; via sem pessoa vinculada é a de pessoa sem cadastro na instalação. Captura de canal sem nenhuma entrada na configuração não existe
  - No evento padrão, as concessões cobrem somente os candidatos do piloto: as fontes da configuração, os AUX das pessoas configuradas e a principal (PU-31). Cadastros e ACL por voz não estão no catálogo do laço
  - Na troca de evento, a ação é avaliada pela ACL do contexto novo; se o evento termina e volta o padrão antes do efeito, a ação já interpretada segue no padrão
  - Não há atomicidade entre a resolução do evento e a emissão na mesa
  - Nada específico do evento padrão é registrado no histórico (PU-33)
  - A composição fica em src/composicao/voz-piloto.js e src/aplicacao/operacoes/contexto-acl.js, rastreadas nas entregas PILOTO-VOZ-CLI e VOZ-LOOP-HARNESS
  - No evento padrão só o cadastro por voz é registrado no histórico (VOZ-CADASTROS); os ajustes de mesa não são
  - P2: por voz o papel de administrador só é dado ou retirado por quem tem a permissão atribuir_perfil_administrador.
- **Próximo passo:** Consolidar a revisão independente e a suíte da seleção explícita de entrada e da autorização em qualquer evento; especificar operador de evento agendado e concluir a validação antes de avaliar fala real autorizada (PU-37).

### CADASTRO-APELIDOS-CONJUNTOS

- **Título:** Apelidos e conjuntos de equipamentos no cadastro
- **Nível/andamento:** contrato / proximo
- **Depende de:** VOZ-CADASTROS
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: registrar as quatro entregas do M7, nesta ordem.
- **Especificação:** [docs/especificacoes/aplicacao/identificacao-cadastro.md](../especificacoes/aplicacao/identificacao-cadastro.md), [docs/especificacoes/dominio/equipamentos/conjunto-equipamentos.md](../especificacoes/dominio/equipamentos/conjunto-equipamentos.md), [docs/especificacoes/dominio/equipamentos/equipamento.md](../especificacoes/dominio/equipamentos/equipamento.md), [docs/especificacoes/dominio/pessoas/pessoa.md](../especificacoes/dominio/pessoas/pessoa.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Limitações:**
  - Contrato fechado sem código; os candidatos ainda usam só nome e ID
  - Evita dúvida falsa, mas não detecta pessoa e equipamento trocados entre partes da frase: a conferência do par está em VOZ-COMANDO-LONGO
  - A pergunta do retorno por voz fica em VOZ-COMANDO-LONGO; até lá a voz só informa que o par não foi incluído
  - Apelido e conjunto não são criados nem editados por voz
  - Montagem por local, para uso itinerante, fica prevista e fora desta entrega
- **Próximo passo:** Implementar em três partes: apelidos com unicidade e avisos; resolução local com os atributos no laço de cadastro; conjuntos com a pergunta do retorno no terminal.

### CADASTRO-EQUIPAMENTOS

- **Título:** Cadastro local e exclusão de equipamentos
- **Nível/andamento:** contrato / descartado
- **Depende de:** DOMINIO-EQUIPAMENTOS
- **Especificação:** [docs/especificacoes/aplicacao/casos-uso-equipamentos.md](../especificacoes/aplicacao/casos-uso-equipamentos.md)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Exclusão transacional de equipamento com opções, usos e portas em SQLite em memória
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removido o cadastro em memória de equipamentos, ligação de portas e exclusão transacional de equipamento. Nível volta a contrato.
- **Limitações:**
  - Sem implementação desde 2026-12-23: cadastro em memória de equipamentos, ligação de portas e exclusão transacional de equipamento eram protótipos usados só por testes e foram removidos; o que provavam (inclusive a CI de 2026-11-29) não vale para o código atual
  - Descartada em 23/12/2026, por decisão do usuário: os cadastros em uso são os de GESTAO-CADASTROS-CLI.
- **Próximo passo:** Nenhum

### CADASTRO-EVENTOS

- **Título:** Cadastro local de eventos e participantes
- **Nível/andamento:** ci / proximo
- **Depende de:** DOMINIO-EVENTOS
- **Especificação:** [docs/especificacoes/aplicacao/casos-uso-pessoas-eventos.md](../especificacoes/aplicacao/casos-uso-pessoas-eventos.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md), [docs/especificacoes/aplicacao/casos/eventos/simular-troca-etapa.md](../especificacoes/aplicacao/casos/eventos/simular-troca-etapa.md)
- **Código:** [src/aplicacao/casos-de-uso/eventos/simular-troca-etapa.js](../../src/aplicacao/casos-de-uso/eventos/simular-troca-etapa.js)
- **Testes:** [test/interfaces/cli-etapas-evento-e2e.test.js](../../test/interfaces/cli-etapas-evento-e2e.test.js)
- **Critérios rastreados:** [TROCA-SIMULADA-APOS-FALHA](../especificacoes/dominio/eventos/etapa.md#troca-de-etapa-em-simula%C3%A7%C3%A3o), [REGRA-DE-CONCLUSAO-DA-TROCA](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-12-12 — teste_local: CLI exercitou listar, consultar, criar, renomear e excluir etapa sem vínculos, com recusa por evento, papel e revisão. (`test/interfaces/cli-etapas-evento-e2e.test.js`)
  - 2026-12-12 — teste_local: A troca simulada ordenou as posições, continuou após falha ou efeito indeterminado e preservou a etapa anterior e os efeitos observados. Confirmou a nova etapa com sucesso integral e recusou posição duplicada. (`test/interfaces/cli-etapas-evento-e2e.test.js`)
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removido eventos-memoria e seu teste. Nível volta a simulado.
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904: CLI cria, renomeia e exclui etapa; troca simulada com posições explícitas, continuidade após falha e efeito indeterminado ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - O cadastro persistido de etapa guarda ID, evento e nome. As associações com participantes e configurações reais dependem dos contratos dessas referências.
  - A simulação usa vínculos fictícios e publica a etapa confirmada sem registrar uma etapa operacional no SQLite.
  - O repositório de eventos em memória foi removido em 2026-12-23 (usado só por testes); a CI de 2026-11-29 o cobria e não comprova a troca simulada de etapa, que só tem prova local
- **Critério de promoção:** Nível fisico: exercitar a troca de etapa com configurações reais de mesa, de forma autorizada (PU-11)
- **Próximo passo:** Para integrar configurações reais, resolver capacidade, identificação de alvos e recuperação com os ensaios da PU-11

### CADASTRO-PESSOAS-EQUIPES

- **Título:** Cadastro local de pessoas e equipes
- **Nível/andamento:** contrato / descartado
- **Depende de:** DOMINIO-PESSOAS
- **Especificação:** [docs/especificacoes/aplicacao/casos-uso-pessoas-eventos.md](../especificacoes/aplicacao/casos-uso-pessoas-eventos.md)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removido o cadastro em memória de pessoas e equipes. Nível volta a contrato.
- **Limitações:**
  - Sem implementação desde 2026-12-23: cadastro em memória de pessoas e equipes eram protótipos usados só por testes e foram removidos; o que provavam (inclusive a CI de 2026-11-29) não vale para o código atual
  - Lacunas de identidade, duplicidade, cardinalidade e elegibilidade
  - Descartada em 23/12/2026, por decisão do usuário: os cadastros em uso são os de GESTAO-CADASTROS-CLI.
- **Próximo passo:** Nenhum

### CADASTRO-VINCULOS

- **Título:** Vínculos entre cadastros nos dois sentidos e consultas de ficha
- **Nível/andamento:** simulado / proximo
- **Depende de:** GESTAO-CADASTROS-CLI, INSTALACAO-CONEXAO-PORTAS
- **Trabalho fora do marco:** Pedido explícito do usuário em 24/12/2026: ver e gravar os vínculos pelos dois lados.
- **Especificação:** [docs/especificacoes/aplicacao/vinculos-cadastro.md](../especificacoes/aplicacao/vinculos-cadastro.md), [docs/especificacoes/aplicacao/casos/instalacao/consultar-vinculos.md](../especificacoes/aplicacao/casos/instalacao/consultar-vinculos.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/eventos/vincular-participantes.md](../especificacoes/aplicacao/casos/eventos/vincular-participantes.md), [docs/especificacoes/aplicacao/casos/eventos/definir-papeis.md](../especificacoes/aplicacao/casos/eventos/definir-papeis.md), [docs/especificacoes/aplicacao/casos/pessoas/vincular-equipamentos.md](../especificacoes/aplicacao/casos/pessoas/vincular-equipamentos.md), [docs/especificacoes/aplicacao/casos/pessoas/vincular-papeis.md](../especificacoes/aplicacao/casos/pessoas/vincular-papeis.md), [docs/especificacoes/aplicacao/casos/pessoas/vincular-equipes.md](../especificacoes/aplicacao/casos/pessoas/vincular-equipes.md)
- **Código:** [src/dominio/instalacao/relacoes-cadastro.js](../../src/dominio/instalacao/relacoes-cadastro.js), [src/integracoes/vinculos-cadastro-json.js](../../src/integracoes/vinculos-cadastro-json.js), [src/aplicacao/casos-de-uso/instalacao/consultar-vinculos.js](../../src/aplicacao/casos-de-uso/instalacao/consultar-vinculos.js), [src/dominio/instalacao/lote-vinculos.js](../../src/dominio/instalacao/lote-vinculos.js), [src/aplicacao/casos-de-uso/pessoas/index.js](../../src/aplicacao/casos-de-uso/pessoas/index.js), [src/dominio/instalacao/identificador-cadastro.js](../../src/dominio/instalacao/identificador-cadastro.js), [src/aplicacao/casos-de-uso/eventos/vincular-participantes.js](../../src/aplicacao/casos-de-uso/eventos/vincular-participantes.js), [src/aplicacao/casos-de-uso/eventos/definir-papeis.js](../../src/aplicacao/casos-de-uso/eventos/definir-papeis.js), [src/aplicacao/casos-de-uso/pessoas/vincular-equipamentos.js](../../src/aplicacao/casos-de-uso/pessoas/vincular-equipamentos.js), [src/aplicacao/casos-de-uso/pessoas/vincular-papeis.js](../../src/aplicacao/casos-de-uso/pessoas/vincular-papeis.js), [src/aplicacao/casos-de-uso/pessoas/vincular-equipes.js](../../src/aplicacao/casos-de-uso/pessoas/vincular-equipes.js)
- **Testes:** [test/dominio/instalacao/relacoes-cadastro.test.js](../../test/dominio/instalacao/relacoes-cadastro.test.js), [test/interfaces/cli-fichas-vinculos-e2e.test.js](../../test/interfaces/cli-fichas-vinculos-e2e.test.js), [test/interfaces/cli-vinculos-lote-e2e.test.js](../../test/interfaces/cli-vinculos-lote-e2e.test.js), [test/interfaces/tui-fichas.test.js](../../test/interfaces/tui-fichas.test.js)
- **Critérios rastreados:** [VINCULOS-TABELA-COMPLETA](../especificacoes/aplicacao/vinculos-cadastro.md#tabela-de-rela%C3%A7%C3%B5es), [VINCULOS-FICHAS](../especificacoes/aplicacao/casos/instalacao/consultar-vinculos.md#crit%C3%A9rios-de-aceite), [VINCULOS-ID-DERIVADO](../especificacoes/aplicacao/vinculos-cadastro.md#identificador-derivado-do-nome), [VINCULOS-PESSOA-EVENTO](../especificacoes/aplicacao/casos/eventos/vincular-participantes.md#crit%C3%A9rios-de-aceite), [VINCULOS-PAPEIS-NO-EVENTO](../especificacoes/aplicacao/casos/eventos/definir-papeis.md#crit%C3%A9rios-de-aceite), [VINCULOS-PESSOA-EQUIPAMENTO](../especificacoes/aplicacao/casos/pessoas/vincular-equipamentos.md#crit%C3%A9rios-de-aceite), [VINCULOS-PESSOA-PAPEL](../especificacoes/aplicacao/casos/pessoas/vincular-papeis.md#crit%C3%A9rios-de-aceite), [VINCULOS-PESSOA-EQUIPE](../especificacoes/aplicacao/casos/pessoas/vincular-equipes.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-24 — teste_local: Tabela de relações conferida contra documento de referência e CLI em processos separados sobre JSON temporário; Windows, Node 24; lotes pelos dois sentidos, com recusa sem gravação (`test/interfaces/cli-fichas-vinculos-e2e.test.js`)
  - 2026-12-24 — teste_local: CLI em processos separados sobre JSON temporário com perfis e configurações nas fichas dos dois lados. O teste detectou a inversão do perfil e a troca do nome da etapa pelo ID do evento. (`test/interfaces/cli-fichas-vinculos-e2e.test.js`)
  - 2026-12-24 — teste_local: Administrador protegido no seletor de papéis do evento e rótulo de identidade em equipamento_listar, sobre JSON temporário pelo catálogo comum; Windows, Node 24 (`test/interfaces/tui-fichas.test.js`)
  - 2026-12-24 — teste_local: Lotes e papéis recusam registro inativo mesmo com o vínculo repetido, e a ficha do evento sai de um só documento. Os testes falharam sem a correção. (`test/interfaces/cli-vinculos-lote-e2e.test.js`)
- **Limitações:**
  - Somente no documento JSON; o adapter SQLite não atende as consultas nem os lotes
  - A conferência da tabela depende do documento de referência preencher cada campo de cada registro
  - Fichas e opera??es de v?nculo em lote dispon?veis s? no terminal local
- **Critério de promoção:** CI verde em Windows e Linux e uso das fichas no terminal
- **Próximo passo:** Ligar as fichas do terminal às consultas, rodar o CI em Windows e Linux e conferir em terminal real.

### DOMINIO-CALENDARIO

- **Título:** Domínio de calendário dos eventos: ocorrências com início e fim
- **Nível/andamento:** simulado / proximo
- **Depende de:** DOMINIO-EVENTOS, CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, INTERFACE-TUI, VOZ-EVENTO-PADRAO
- **Trabalho fora do marco:** Decisão do usuário de 23/12/2026 (PU-32): o domínio entra antes da migração para SQLite.
- **Especificação:** [docs/especificacoes/dominio/eventos/calendario.md](../especificacoes/dominio/eventos/calendario.md), [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md), [docs/especificacoes/interfaces/tui/especificacao.md](../especificacoes/interfaces/tui/especificacao.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md), [docs/especificacoes/aplicacao/casos/eventos/registrar-trocas-evento.md](../especificacoes/aplicacao/casos/eventos/registrar-trocas-evento.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md)
- **Código:** [src/dominio/eventos/ocorrencia.js](../../src/dominio/eventos/ocorrencia.js), [src/dominio/eventos/resolver-evento-atual.js](../../src/dominio/eventos/resolver-evento-atual.js), [src/dominio/instalacao/limite-evento.js](../../src/dominio/instalacao/limite-evento.js), [src/integracoes/calendario-json.js](../../src/integracoes/calendario-json.js), [src/integracoes/relogio-sistema.js](../../src/integracoes/relogio-sistema.js), [src/interfaces/tui/calendario.js](../../src/interfaces/tui/calendario.js), [src/dominio/eventos/troca-evento.js](../../src/dominio/eventos/troca-evento.js), [src/aplicacao/casos-de-uso/eventos/registrar-trocas-evento.js](../../src/aplicacao/casos-de-uso/eventos/registrar-trocas-evento.js), [src/aplicacao/casos-de-uso/eventos/index.js](../../src/aplicacao/casos-de-uso/eventos/index.js)
- **Testes:** [test/dominio/eventos/calendario.test.js](../../test/dominio/eventos/calendario.test.js), [test/integracoes/calendario-json.test.js](../../test/integracoes/calendario-json.test.js), [test/interfaces/cli-calendario-e2e.test.js](../../test/interfaces/cli-calendario-e2e.test.js), [test/interfaces/cli-evento-atual-e2e.test.js](../../test/interfaces/cli-evento-atual-e2e.test.js), [test/integracoes/relogio-sistema.test.js](../../test/integracoes/relogio-sistema.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js), [test/integracoes/registro-troca-evento.test.js](../../test/integracoes/registro-troca-evento.test.js), [test/interfaces/cli-etapa-troca-e2e.test.js](../../test/interfaces/cli-etapa-troca-e2e.test.js)
- **Critérios rastreados:** [CAL-OCORRENCIAS](../especificacoes/dominio/eventos/calendario.md#invariantes), [CAL-RESOLUCAO](../especificacoes/dominio/eventos/calendario.md#resolu%C3%A7%C3%A3o-do-evento-atual), [CAL-INATIVIDADE](../especificacoes/dominio/eventos/calendario.md#limite-de-inatividade-pu-40), [CAL-CLI](../especificacoes/dominio/eventos/calendario.md#opera%C3%A7%C3%B5es-de-cat%C3%A1logo), [CAL-PERSISTENCIA](../especificacoes/dominio/eventos/calendario.md#persist%C3%AAncia), [CAL-RELOGIO](../especificacoes/dominio/eventos/calendario.md#fuso-hor%C3%A1rio-e-rel%C3%B3gio), [CAL-TUI](../especificacoes/dominio/eventos/calendario.md#opera%C3%A7%C3%B5es-de-cat%C3%A1logo), [CAL-CARREGAMENTO](../especificacoes/dominio/eventos/calendario.md#limite-de-inatividade-pu-40), [CAL-REVISAO-ORIGEM](../especificacoes/dominio/eventos/calendario.md#revis%C3%A3o-da-origem-do-evento), [CAL-TROCA-REGISTRO](../especificacoes/dominio/analise/registro-operacional.md#troca-do-evento-atual), [TROCA-EXPORTADA-PELO-MODULO](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa)
- **Evidências:**
  - 2026-12-23 — documental: Contrato proposto de ocorrências, resolução do evento atual, operações, persistência no JSON e critérios CAL-01 a CAL-15. Sem código. (`docs/especificacoes/dominio/eventos/calendario.md`)
  - 2026-12-23 — teste_local: Domínio e adapter JSON com relógio e fuso injetados, e executável em processos distintos sobre JSON temporário. Suíte node:test completa: 1211 aprovados, 0 falhas.
  - 2026-12-23 — teste_local: TUI com as mesmas operações do catálogo que a CLI: ocorrências, origem, encerrar, limite e recusas (CAL-13 parcial, sem a voz), com porta simulada e fronteira real sobre JSON temporário; Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: CAL-16 com relógio injetado, fronteira real e JSON temporário: abrir, voltar e recarregar telas não grava a marca do pedido e a seleção vence no prazo; ações do operador gravam; a declaração de carregamento não muda o resultado nem a ACL. Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: Registro da troca de evento com relógio injetado: seis causas, instantes efetivo e percebido, consulta com ACL, repetição sem duplicata, processos simultâneos sobre o mesmo JSON e falha de gravação sem negar o pedido (`test/integracoes/registro-troca-evento.test.js`)
- **Limitações:**
  - A voz não expõe ocorrências, encerrar nem o limite; a CLI e a TUI expõem.
  - A marca do pedido só é gravada quando a operação conclui com sucesso; um pedido aceito pela ACL e recusado pelo domínio não renova a seleção.
  - O SQLite experimental não tem calendário; com ele a resolução usa a seleção registrada.
  - A troca é percebida no despacho e nas escritas do calendário; uma sessão longa que só resolve o evento pela ACL grava a linha no despacho seguinte
  - A TUI não exibe a falha ao gravar a troca; a pendência fica para o pedido seguinte
  - Guardam-se no máximo 200 trocas pendentes; sem SOUNDCRAFT_REGISTRO as mais antigas se perdem
  - Fora dos marcos em 23/12/2026: a tela depende de INTERFACE-TUI (M5), e o que falta é a voz, que está no M4 em VOZ-CADASTROS.
  - Encerrar, agendar e equipe por ocorrência seguem sem decisão (PU-37, PU-35, PU-42); as operações novas ficam na CLI e na TUI, com operador local.
  - A troca do ou para o evento padrão só é consultável pelo outro evento citado
- **Critério de promoção:** CI verde da revisão em Windows e Linux; TUI e voz com as mesmas operações e recusas (CAL-09 e CAL-13) e a troca no registro operacional.
- **Próximo passo:** (1) Voz: exposição das operações e permissões gestao_<id> (src/aplicacao/operacoes/perfis-iniciais.js e atualização das concessões já semeadas), depois de VOZ-EVENTO-PADRAO e VOZ-LOOP-HARNESS; aceite: CAL-09, CAL-11 e CAL-13. Decisões em aberto que seguram partes: proteção de encerrar (PU-37); trava de acesso ao agendar (PU-35); equipe por ocorrência (PU-42).

### DOMINIO-EQUIPAMENTOS

- **Título:** Domínio de equipamentos, funções de áudio e portas
- **Nível/andamento:** ci / pausado
- **Especificação:** [docs/especificacoes/dominio/equipamentos/equipamento.md](../especificacoes/dominio/equipamentos/equipamento.md), [docs/especificacoes/dominio/equipamentos/equipamento-entrada.md](../especificacoes/dominio/equipamentos/equipamento-entrada.md), [docs/especificacoes/dominio/equipamentos/equipamento-saida.md](../especificacoes/dominio/equipamentos/equipamento-saida.md), [docs/especificacoes/dominio/equipamentos/equipamento-conector.md](../especificacoes/dominio/equipamentos/equipamento-conector.md)
- **Código:** [src/dominio/equipamentos/criar-especializacao-com-porta.js](../../src/dominio/equipamentos/criar-especializacao-com-porta.js), [src/dominio/equipamentos/equipamento-entrada.js](../../src/dominio/equipamentos/equipamento-entrada.js), [src/dominio/equipamentos/equipamento-saida.js](../../src/dominio/equipamentos/equipamento-saida.js), [src/dominio/equipamentos/funcao-audio.js](../../src/dominio/equipamentos/funcao-audio.js), [src/dominio/equipamentos/porta-embutida.js](../../src/dominio/equipamentos/porta-embutida.js), [src/dominio/equipamentos/atributos-descritivos.js](../../src/dominio/equipamentos/atributos-descritivos.js)
- **Testes:** [test/dominio/equipamentos/equipamento-entrada.test.js](../../test/dominio/equipamentos/equipamento-entrada.test.js), [test/dominio/equipamentos/equipamento-saida.test.js](../../test/dominio/equipamentos/equipamento-saida.test.js), [test/dominio/equipamentos/funcao-audio.test.js](../../test/dominio/equipamentos/funcao-audio.test.js), [test/dominio/equipamentos/porta-embutida.test.js](../../test/dominio/equipamentos/porta-embutida.test.js), [test/dominio/equipamentos/atributos-descritivos.test.js](../../test/dominio/equipamentos/atributos-descritivos.test.js), [test/dominio/instalacao/relacoes-cadastro.test.js](../../test/dominio/instalacao/relacoes-cadastro.test.js), [test/integracoes/banco-local-json-descritivos.test.js](../../test/integracoes/banco-local-json-descritivos.test.js)
- **Critérios rastreados:** [ATRIBUTOS-DESCRITIVOS-OPCIONAIS-E-VALIDADOS](../especificacoes/dominio/equipamentos/equipamento.md#atributos-descritivos), [CONECTOR-E-VIAS-NEUTRAS](../especificacoes/dominio/equipamentos/equipamento.md#conector-f%C3%ADsico-configur%C3%A1vel--proposta)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-12-23 — teste_local: Atributos descritivos opcionais: valores válidos, recusa por campo e omissão de valor gravado inválido
  - 2026-12-31 — teste_local: Conector gravado só como texto no levantamento anterior volta a abrir no banco JSON, sem converter o arquivo; cadastro e alteração seguem exigindo tipo e gênero
- **Limitações:**
  - Compatibilidade e topologia entre portas não validadas
  - Nome do evento e atributos descritivos de 23/12/2026 só têm teste local, sem CI; o adapter SQLite não os grava.
  - Vias neutras: a persistência no banco JSON não tem teste automatizado; as provas cobrem só o domínio.
  - O adapter SQLite, não usado pela aplicação, descarta o campo conector sem recusar.
- **Critério de promoção:** ser consumido pela composição da aplicação (APP-COMPOSICAO) com banco em arquivo e aprovado no CI; descartar se nenhum marco o exigir
- **Próximo passo:** Nenhuma ação imediata

### DOMINIO-EVENTOS

- **Título:** Domínio de participante e uso de equipamento no evento
- **Nível/andamento:** ci / pausado
- **Depende de:** DOMINIO-PESSOAS, DOMINIO-EQUIPAMENTOS
- **Especificação:** [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md), [docs/especificacoes/dominio/eventos/participante-evento.md](../especificacoes/dominio/eventos/participante-evento.md), [docs/especificacoes/dominio/eventos/uso-equipamento-evento.md](../especificacoes/dominio/eventos/uso-equipamento-evento.md)
- **Código:** [src/dominio/eventos/participante-evento.js](../../src/dominio/eventos/participante-evento.js), [src/dominio/eventos/uso-equipamento-evento.js](../../src/dominio/eventos/uso-equipamento-evento.js), [src/dominio/eventos/validacao.js](../../src/dominio/eventos/validacao.js), [src/dominio/eventos/nome-evento.js](../../src/dominio/eventos/nome-evento.js)
- **Testes:** [test/dominio/eventos/participante-evento.test.js](../../test/dominio/eventos/participante-evento.test.js), [test/dominio/eventos/uso-equipamento-evento.test.js](../../test/dominio/eventos/uso-equipamento-evento.test.js), [test/dominio/eventos/nome-evento.test.js](../../test/dominio/eventos/nome-evento.test.js), [test/interfaces/cli-gestao-cadastros-e2e.test.js](../../test/interfaces/cli-gestao-cadastros-e2e.test.js), [test/interfaces/tui-fichas.test.js](../../test/interfaces/tui-fichas.test.js)
- **Critérios rastreados:** [NOME-DO-EVENTO-VALIDO-E-UNICO](../especificacoes/dominio/eventos/evento.md#nome-do-evento), [DOMINIO-REMOCAO-DE-USO](../especificacoes/dominio/eventos/uso-equipamento-evento.md#remo%C3%A7%C3%A3o-de-um-uso)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-12-23 — teste_local: Nome do evento: formato, obrigatoriedade e unicidade sem acentos, caixa e espaços repetidos
  - 2026-12-24 — teste_local: Remoção de uso pela CLI e pela ficha sobre JSON temporário, conferindo os usos restantes após reabrir; a ficha apagava o uso de outro equipamento antes da correção; Windows, Node 24 (`test/interfaces/cli-gestao-cadastros-e2e.test.js`)
- **Limitações:**
  - Nome do evento e atributos descritivos de 23/12/2026 só têm teste local, sem CI; o adapter SQLite não os grava.
- **Critério de promoção:** ser consumido pela composição da aplicação (APP-COMPOSICAO) com banco em arquivo e aprovado no CI; descartar se nenhum marco o exigir
- **Próximo passo:** Nenhuma ação imediata

### DOMINIO-PESSOAS

- **Título:** Domínio de pessoa, papel e equipe
- **Nível/andamento:** ci / pausado
- **Especificação:** [docs/especificacoes/dominio/pessoas/pessoa.md](../especificacoes/dominio/pessoas/pessoa.md), [docs/especificacoes/dominio/pessoas/papel.md](../especificacoes/dominio/pessoas/papel.md), [docs/especificacoes/dominio/pessoas/equipe.md](../especificacoes/dominio/pessoas/equipe.md)
- **Código:** [src/dominio/pessoas/pessoa.js](../../src/dominio/pessoas/pessoa.js), [src/dominio/pessoas/papel.js](../../src/dominio/pessoas/papel.js), [src/dominio/pessoas/equipe.js](../../src/dominio/pessoas/equipe.js), [src/dominio/pessoas/validacao.js](../../src/dominio/pessoas/validacao.js)
- **Testes:** [test/dominio/pessoas/pessoa.test.js](../../test/dominio/pessoas/pessoa.test.js), [test/dominio/pessoas/papel.test.js](../../test/dominio/pessoas/papel.test.js), [test/dominio/pessoas/equipe.test.js](../../test/dominio/pessoas/equipe.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
- **Critério de promoção:** ser consumido pela composição da aplicação (APP-COMPOSICAO) com banco em arquivo e aprovado no CI; descartar se nenhum marco o exigir
- **Próximo passo:** Nenhuma ação imediata

### BANCO-LOCAL-ARQUIVO

- **Título:** Banco local SQLite em arquivo
- **Nível/andamento:** ci / bloqueado
- **Especificação:** [docs/arquitetura.md](../arquitetura.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md), [docs/especificacoes/dominio/mesa/roteamento-mesa.md](../especificacoes/dominio/mesa/roteamento-mesa.md)
- **Código:** [src/integracoes/banco-local-sqlite.js](../../src/integracoes/banco-local-sqlite.js), [src/integracoes/conexoes-sqlite-aprovadas.js](../../src/integracoes/conexoes-sqlite-aprovadas.js), [src/integracoes/sqlite-indices-unicos.js](../../src/integracoes/sqlite-indices-unicos.js)
- **Testes:** [test/integracoes/banco-local-sqlite.test.js](../../test/integracoes/banco-local-sqlite.test.js), [test/integracoes/sqlite-indices-unicos.test.js](../../test/integracoes/sqlite-indices-unicos.test.js), [test/interfaces/cli-conexao-mesa-e2e.test.js](../../test/interfaces/cli-conexao-mesa-e2e.test.js), [test/interfaces/cli-etapas-evento-e2e.test.js](../../test/interfaces/cli-etapas-evento-e2e.test.js), [test/interfaces/cli-observacao-patch-e2e.test.js](../../test/interfaces/cli-observacao-patch-e2e.test.js)
- **Critérios rastreados:** [CONEXAO-MESA-MIGRACAO-TRANSACIONAL](../arquitetura.md#sele%C3%A7%C3%A3o-de-adapters-por-configura%C3%A7%C3%A3o), [MIGRACAO-ATOMICA-PARA-ETAPAS](../especificacoes/dominio/eventos/etapa.md#cadastro-local-da-etapa), [MIGRACAO-ATOMICA-PARA-PATCH](../especificacoes/dominio/mesa/roteamento-mesa.md#cadastro-do-patch-observado)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Criação exclusiva, recusa de arquivo existente, reabertura, integridade e rollback em arquivos temporários
  - 2026-12-08 — teste_local: Windows, Node 24.21: abertura por URI mode=rw sem criação (ausente não é criado), sonda de ambiente com falha fechada, troca de arquivo entre conferência e abertura e após a reserva recusadas sem alterar o substituto, ligação simbólica recusada (teste pulado sem permissão); 10 testes do banco, 181 de integrações
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
- **Limitações:**
  - Sem migração, instalador, recuperação de falha de energia ou suporte multiprocesso
  - CHECK e collation não verificados
  - A identidade do arquivo é conferida por caminho; troca com devolução do original dentro da janela entre a conferência e a abertura não é detectável
  - Ensaio só em Windows com Node 24.21; Linux e demais versões >=22.13 dependem do CI (a sonda recusa o banco se mode=rw criar arquivo)
  - Decisão do usuário de 23/12/2026: migrar para SQLite só quando todos os domínios estiverem implementados e a estrutura de dados estiver completa.
- **Critério de promoção:** uso em instalação real com autorização do usuário e restauração observada
- **Próximo passo:** Decisão do usuário de 23/12/2026: migrar para SQLite só quando todos os domínios estiverem implementados e a estrutura de dados estiver completa. Compor o banco no executável com operador local quando a frente de instalação for retomada; validar com a mesa real somente em execução autorizada (PU-01).
- **Bloqueio:** A composição/validação integrada com mesa real depende de acesso autorizado para teste físico (PU-01); operador e administrador inicial seguem o contrato já decidido.

### EVENTO-REVISAO-DURAVEL

- **Título:** Revisão durável do agregado de evento
- **Nível/andamento:** ci / pausado
- **Depende de:** PERSIST-EVENTOS
- **Especificação:** [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md)
- **Código:** [src/dominio/eventos/revisao-evento.js](../../src/dominio/eventos/revisao-evento.js)
- **Testes:** [test/integracoes/revisao-evento-sqlite.test.js](../../test/integracoes/revisao-evento-sqlite.test.js), [test/harness/retrato-evento-persistido.test.js](../../test/harness/retrato-evento-persistido.test.js)
- **Critérios rastreados:** [TOKEN-DURAVEL-DO-EVENTO](../especificacoes/dominio/eventos/evento.md#token-de-revis%C3%A3o-dur%C3%A1vel)
- **Evidências:**
  - 2026-12-02 — teste_local: Schema v2 com tabela de revisão (encarnação e contador) mantida por triggers; testes em SQLite em memória e arquivos temporários. Código nos arquivos de PERSIST-EVENTOS e BANCO-LOCAL-ARQUIVO. (`test/integracoes/revisao-evento-sqlite.test.js`)
  - 2026-12-22 — teste_local: Token textual do evento sobre SQLite v2 em arquivo temporário: integrado ao retrato, muda após alteração ou recriação do evento e bloqueia o despacho simulado (`test/harness/retrato-evento-persistido.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904, incluindo o token da revisão persistida do evento (commit f26a01a) e a recusa após alteração ou recriação ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Não cria transação com ACL ou mesa; restauração de backup e exclusão externa não cobertas
  - Schema, triggers e leitura conjunta residem em arquivos de PERSIST-EVENTOS e BANCO-LOCAL-ARQUIVO; esta entrega registra apenas o token
- **Critério de promoção:** Nível fisico: exercitar o token com equipamento ou provedor real, de forma autorizada
- **Próximo passo:** Ligar o token à transação com ACL e mesa, que ainda não existe

### PERSIST-ACESSO

- **Título:** Persistência de concessões em SQLite
- **Nível/andamento:** ci / concluido
- **Depende de:** BANCO-LOCAL-ARQUIVO
- **Especificação:** [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md)
- **Código:** [src/integracoes/persistencia-acesso-sqlite.js](../../src/integracoes/persistencia-acesso-sqlite.js), [src/dominio/acesso/regras-acl.js](../../src/dominio/acesso/regras-acl.js)
- **Testes:** [test/integracoes/persistencia-acesso-sqlite.test.js](../../test/integracoes/persistencia-acesso-sqlite.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js)
- **Critérios rastreados:** [ADMINISTRACAO-ACL-NA-TRANSACAO](../especificacoes/dominio/acesso/gestao-acesso.md#administra%C3%A7%C3%A3o-local-de-concess%C3%B5es), [ACL-CONCESSAO-EM-LOTE](../especificacoes/dominio/acesso/gestao-acesso.md#concess%C3%A3o-em-lote)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Concessão, revogação e revisão transacional em SQLite em memória
  - 2026-12-08 — teste_local: Banco local em arquivo inclui a persistência de acesso no schema validado e a expõe como banco.acesso; concessão sobrevive à reabertura
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - **M2-ACL-PERSISTIDA-CI** · 2026-12-18 — ci: Os testes persistiram concessões em SQLite em arquivo e usaram a ACL pela composição da CLI. No mute e no fader simulados, a revogação entre a leitura e a revalidação impediu a escrita seguinte. A revisão da ACL aplicada no lote e a persistência das concessões passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50302479522/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50302479522/attempts/1)) · revisão `be49ce7dffb38e9a19d8c2998dc32b5f38a94fb8`
  - 2026-12-24 — teste_local: Concessão em lote numa transação, com uma revisão por lote e nenhuma gravação em lote inválido ou com falha injetada
- **Limitações:**
  - Escritas externas ao adapter e múltiplos bancos fora de cobertura
- **Critério de promoção:** Critério atendido: consumido pela composição da aplicação com banco em arquivo e aprovado no CI (execução 48198518216); a validação física é de EXECUTOR-MUTE-ENVIO
- **Próximo passo:** Nenhum; entrega concluída no escopo do M2

### PERSIST-EQUIPAMENTOS

- **Título:** Persistência de equipamentos e portas
- **Nível/andamento:** ci / pausado
- **Depende de:** BANCO-LOCAL-ARQUIVO, DOMINIO-EQUIPAMENTOS
- **Especificação:** [docs/especificacoes/dominio/equipamentos/equipamento.md](../especificacoes/dominio/equipamentos/equipamento.md), [docs/especificacoes/dominio/equipamentos/equipamento-conector.md](../especificacoes/dominio/equipamentos/equipamento-conector.md)
- **Código:** [src/integracoes/persistencia-equipamentos-sqlite.js](../../src/integracoes/persistencia-equipamentos-sqlite.js)
- **Testes:** [test/integracoes/persistencia-equipamentos-sqlite.test.js](../../test/integracoes/persistencia-equipamentos-sqlite.test.js), [test/integracoes/equipamento-participante.test.js](../../test/integracoes/equipamento-participante.test.js), [test/integracoes/persistencia-gestao-cadastros.test.js](../../test/integracoes/persistencia-gestao-cadastros.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Cadastro e recuperação da porta padrão com FK e transação
  - 2026-12-08 — teste_local: atualizarEquipamento (nome) preservando portas; testes sobre o banco local em arquivo
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
- **Limitações:**
  - Conexões entre portas não persistidas
- **Critério de promoção:** CI verde em Windows e Linux com as operações de atualização e exclusão
- **Próximo passo:** Nenhuma ação imediata

### PERSIST-EQUIPES

- **Título:** Persistência de equipes
- **Nível/andamento:** ci / pausado
- **Depende de:** PERSIST-PESSOAS
- **Especificação:** [docs/especificacoes/dominio/pessoas/equipe.md](../especificacoes/dominio/pessoas/equipe.md)
- **Código:** [src/integracoes/persistencia-equipes-sqlite.js](../../src/integracoes/persistencia-equipes-sqlite.js)
- **Testes:** [test/integracoes/persistencia-equipes-sqlite.test.js](../../test/integracoes/persistencia-equipes-sqlite.test.js), [test/integracoes/persistencia-gestao-cadastros.test.js](../../test/integracoes/persistencia-gestao-cadastros.test.js)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Equipe e vínculos de integrante e papel; papel habitual não vira papel ativo
  - 2026-12-08 — teste_local: excluirEquipe removendo vínculos de integrantes sem excluir pessoas e papéis; testes sobre o banco local em arquivo
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
- **Critério de promoção:** CI verde em Windows e Linux com as operações de atualização e exclusão
- **Próximo passo:** Nenhuma ação imediata

### PERSIST-EVENTOS

- **Título:** Persistência de eventos e último evento selecionado
- **Nível/andamento:** simulado / proximo
- **Depende de:** BANCO-LOCAL-ARQUIVO, DOMINIO-EVENTOS
- **Especificação:** [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md), [docs/especificacoes/dominio/eventos/participante-evento.md](../especificacoes/dominio/eventos/participante-evento.md), [docs/especificacoes/dominio/eventos/uso-equipamento-evento.md](../especificacoes/dominio/eventos/uso-equipamento-evento.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md), [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/aplicacao/casos/eventos/consultar-evento-atual.md](../especificacoes/aplicacao/casos/eventos/consultar-evento-atual.md)
- **Código:** [src/integracoes/persistencia-eventos-sqlite.js](../../src/integracoes/persistencia-eventos-sqlite.js), [src/integracoes/repositorio-etapas-evento-sqlite.js](../../src/integracoes/repositorio-etapas-evento-sqlite.js), [src/aplicacao/casos-de-uso/eventos/consultar-evento-atual.js](../../src/aplicacao/casos-de-uso/eventos/consultar-evento-atual.js)
- **Testes:** [test/integracoes/persistencia-eventos-sqlite.test.js](../../test/integracoes/persistencia-eventos-sqlite.test.js), [test/interfaces/cli-etapas-evento-e2e.test.js](../../test/interfaces/cli-etapas-evento-e2e.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js), [test/interfaces/cli-evento-atual-e2e.test.js](../../test/interfaces/cli-evento-atual-e2e.test.js), [test/interfaces/cli-etapa-perfis-e2e.test.js](../../test/interfaces/cli-etapa-perfis-e2e.test.js)
- **Critérios rastreados:** [PERSISTENCIA-REVISIONADA-DE-ETAPAS](../especificacoes/dominio/eventos/etapa.md#cadastro-local-da-etapa), [PAPEL-ADMINISTRADOR-NA-ESCALA](../especificacoes/dominio/acesso/gestao-acesso.md#administra%C3%A7%C3%A3o-local-de-concess%C3%B5es), [RECUPERACAO-DO-ULTIMO-EVENTO](../especificacoes/dominio/eventos/evento.md#recupera%C3%A7%C3%A3o-do-%C3%BAltimo-evento-selecionado), [RECUPERACAO-SEM-EVENTO-VALIDO-SEM-EFEITO](../especificacoes/dominio/eventos/evento.md#recupera%C3%A7%C3%A3o-do-%C3%BAltimo-evento-selecionado), [SQLITE-SEM-PERFIL-DE-ETAPA](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [SQLITE-SEM-CONFIGURACAO-DE-ETAPA](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Evento, participantes e usos com FK composta; exclusão transacional; referência ao último evento removida com o evento; reabertura em arquivo temporário
  - 2026-12-12 — teste_local: Reabertura do SQLite preservou etapas e revisão. Uma falha ao avançar a revisão desfez cadastro e migração v3 para v4 na mesma transação. (`test/interfaces/cli-etapas-evento-e2e.test.js`)
  - 2026-12-22 — teste_local: evento atual, pelo executável sobre JSON em arquivo, recuperou em novo processo o evento selecionado com participantes e usos. Sem seleção e após excluir o evento pediu nova seleção; referência inválida, arquivo ilegível ou ausente falharam na leitura sem alterar ou criar o banco. O mesmo caso de uso leu um SQLite em arquivo reaberto. (`test/interfaces/cli-evento-atual-e2e.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
- **Limitações:**
  - Versões de esquema v2 e v3 compatíveis são atualizadas no primeiro cadastro de etapa; v1 é recusado.
  - O executável compõe o banco JSON desde 13/12/2026. O adapter SQLite desta entrega não é composto pela aplicação; o caso de uso de recuperação foi testado sobre ele só em arquivo temporário.
  - A recuperação lê seleção e evento em sequência, sem snapshot comum, e não inclui etapas, etapa ativa nem configurações vinculadas. Nos adapters atuais, seleção apontando para evento inexistente recusa o banco inteiro.
  - Decisão do usuário de 23/12/2026: migrar para SQLite só quando todos os domínios estiverem implementados e a estrutura de dados estiver completa.
  - Desde 23/12/2026 o evento atual sai da resolução do calendário (DOMINIO-CALENDARIO); a evidência anterior de 'sem seleção' com código 1 descreve o comportamento substituído.
- **Critério de promoção:** ser consumido pela composição da aplicação (APP-COMPOSICAO) com banco em arquivo e aprovado no CI; a recuperação já é composta sobre o JSON e o destino do adapter SQLite depende de decisão do usuário; descartar se nenhum marco o exigir
- **Próximo passo:** Decisão do usuário de 23/12/2026: migrar para SQLite só quando todos os domínios estiverem implementados e a estrutura de dados estiver completa. A topologia da instalação vai para o mesmo banco SQLite, sem JSON operacional. Validar no CI o cadastro de etapas e a recuperação do último evento. Persistência de associações e integração do estado de ativação dependem do contrato de configurações reais. A recuperação após reiniciar já obedece ao calendário e ao limite automático (DOMINIO-CALENDARIO).

### PERSIST-PESSOAS

- **Título:** Persistência de pessoas e papéis
- **Nível/andamento:** ci / pausado
- **Depende de:** BANCO-LOCAL-ARQUIVO, DOMINIO-PESSOAS
- **Especificação:** [docs/especificacoes/dominio/pessoas/pessoa.md](../especificacoes/dominio/pessoas/pessoa.md), [docs/especificacoes/dominio/pessoas/papel.md](../especificacoes/dominio/pessoas/papel.md), [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md)
- **Código:** [src/integracoes/persistencia-pessoas-sqlite.js](../../src/integracoes/persistencia-pessoas-sqlite.js)
- **Testes:** [test/integracoes/persistencia-pessoas-sqlite.test.js](../../test/integracoes/persistencia-pessoas-sqlite.test.js), [test/integracoes/persistencia-gestao-cadastros.test.js](../../test/integracoes/persistencia-gestao-cadastros.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js)
- **Critérios rastreados:** [PROTECAO-DO-ULTIMO-ADMINISTRADOR](../especificacoes/dominio/acesso/gestao-acesso.md#administra%C3%A7%C3%A3o-local-de-concess%C3%B5es)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Papel, pessoa e opções com FK para equipamentos; consultas recusam órfãs
  - 2026-12-08 — teste_local: atualizarPessoa (nome) com validação do domínio; testes sobre o banco local em arquivo
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
- **Limitações:**
  - Exclusão de pessoa com uso individual sem política
- **Critério de promoção:** CI verde em Windows e Linux com as operações de atualização e exclusão
- **Próximo passo:** Nenhuma ação imediata

### HARNESS-AVALIACAO

- **Título:** Avaliação repetível de interpretação
- **Nível/andamento:** simulado / pausado
- **Depende de:** HARNESS-SEMANTICA
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/arquitetura.md](../arquitetura.md)
- **Código:** [src/harness/avaliar-interpretacao.js](../../src/harness/avaliar-interpretacao.js), [src/harness/avaliar-lotes-propostos.js](../../src/harness/avaliar-lotes-propostos.js), [src/harness/avaliar-conferencia.js](../../src/harness/avaliar-conferencia.js)
- **Testes:** [test/aplicacao/avaliar-interpretacao.test.js](../../test/aplicacao/avaliar-interpretacao.test.js), [test/fixtures/interpretacao-rotulada.js](../../test/fixtures/interpretacao-rotulada.js), [test/harness/avaliar-lotes-propostos.test.js](../../test/harness/avaliar-lotes-propostos.test.js), [test/fixtures/lotes-propostos-rotulados.js](../../test/fixtures/lotes-propostos-rotulados.js), [test/harness/avaliar-conferencia.test.js](../../test/harness/avaliar-conferencia.test.js), [test/fixtures/frases-conferencia.js](../../test/fixtures/frases-conferencia.js)
- **Critérios rastreados:** [FRASES-ROTULADAS](../especificacoes/harness-interpretacao.md#avalia%C3%A7%C3%A3o-local-de-interpreta%C3%A7%C3%A3o-com-frases-rotuladas), [LOTES-DECISAO-ESPERADA](../especificacoes/harness-interpretacao.md#avalia%C3%A7%C3%A3o-local-de-lotes-propostos), [LOTES-MEDIDAS-SOBRE-A-INTENCAO](../especificacoes/harness-interpretacao.md#avalia%C3%A7%C3%A3o-local-de-lotes-propostos), [LOTES-PROVEDOR-ISOLADO](../especificacoes/harness-interpretacao.md#avalia%C3%A7%C3%A3o-local-de-lotes-propostos), [BATERIA-CONFERENCIA](../especificacoes/harness-interpretacao.md#bateria-da-confer%C3%AAncia-local)
- **Evidências:**
  - 2026-12-09 — teste_local: Avaliador de frases rotuladas com intérprete injetado: mede omissões, ações indevidas, duplicações, ordem, falsos positivos, respostas inválidas e latência; corpus de 14 frases em 11 categorias e 7 testes, inclusive um intérprete ingênuo que o avaliador reprova
  - 2026-12-23 — teste_local: 29 cenários fictícios de lote proposto contra preflight e semântica com provedor simulado e catálogo da aplicação: nenhuma divergência do esperado; 22 acertos, 4 falsos positivos (todos fora do alcance da validação local) e 20 recusas, 3 delas de lote correto por retrato trocado, parcial ou voz sem origem (`test/harness/avaliar-lotes-propostos.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904, nos testes do avaliador de frases rotuladas e dos lotes propostos; não comprova limiares nem avaliação com o Jev ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Corpus fictício; sem frases reais do piloto
  - Limiar de aceite, teto da bateria e avaliação por versão ainda por definir
  - Mede estrutura da proposta, não a qualidade geral do modelo
  - Os lotes são escritos à mão; nenhuma resposta de modelo foi medida
  - Preflight e semântica aceitam homônimo escolhido, negação ignorada, valores trocados e encerramento prematuro
  - Não passa pelo loop, pela porta de interpretação nem pela fila; o catálogo atual não tem parâmetro enum
  - A bateria da conferência local usa frases escritas à mão e não cobre cadastros, perguntas nem os demais controles da mesa
- **Critério de promoção:** CI verde em Windows e Linux no commit desta mudança, limiares de aceite definidos e avaliação com o Jev após a configuração da conta e a autorização da bateria (PU-04)
- **Próximo passo:** Definir limiares e o corpus real do piloto e ligar ao adapter Jev após a liberação da conta e da bateria (PU-04)

### HARNESS-FILA

- **Título:** Fila sequencial de ações
- **Nível/andamento:** ci / proximo
- **Depende de:** HARNESS-PREFLIGHT, HARNESS-SEMANTICA, EXECUTOR-MUTE-ENVIO
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md)
- **Código:** [src/harness/executar-fila-simulada.js](../../src/harness/executar-fila-simulada.js), [src/aplicacao/operacoes/fila-harness.js](../../src/aplicacao/operacoes/fila-harness.js)
- **Testes:** [test/harness/executar-fila-simulada.test.js](../../test/harness/executar-fila-simulada.test.js), [test/integracoes/fila-executor-mesa-e2e.test.js](../../test/integracoes/fila-executor-mesa-e2e.test.js), [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js), [test/integracoes/lote-nivel-mute-e2e.test.js](../../test/integracoes/lote-nivel-mute-e2e.test.js), [test/harness/regras-de-voz-geradas.test.js](../../test/harness/regras-de-voz-geradas.test.js)
- **Critérios rastreados:** [FILA-DESPACHA-PELO-EXECUTOR](../especificacoes/harness-interpretacao.md#fila-com-o-executor-de-opera%C3%A7%C3%B5es), [FILA-REVALIDA-ACL-E-REVISAO](../especificacoes/harness-interpretacao.md#fila-com-o-executor-de-opera%C3%A7%C3%B5es), [FILA-RECUSA-SEM-DESPACHO](../especificacoes/harness-interpretacao.md#fila-com-o-executor-de-opera%C3%A7%C3%B5es), [FILA-OPERACOES-GENERICAS](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-das-opera%C3%A7%C3%B5es-gen%C3%A9ricas)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Ordem, negação parcial sem rollback, interrupção por resultado desconhecido e captura dos despachantes antes das esperas
  - 2026-12-23 — teste_local: Fila com o executor de operações sobre a mesa Ui simulada: ordem, destino e mensagens recebidas; recusa, mudança de revisão, conflito, resultado desconhecido e cancelamento sem despacho posterior (`test/integracoes/fila-executor-mesa-e2e.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904: fila sequencial com executor sobre mesa Ui simulada, ordem, recusa, resultado desconhecido e cancelamento ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
  - 2027-01-01 — teste_local: Regra conferida com entradas geradas: 300 por execução, 36 sementes sem falha e quebras propositais detectadas. (`test/harness/regras-de-voz-geradas.test.js`)
- **Limitações:**
  - Sem rollback; revogação após a última verificação aplicada
  - A porta de mesa sobre o simulador existe só no teste; a CLI ainda não compõe porta real (PU-01)
  - Envio AUX não tem adapter de mute: a porta de teste usa a fachada da biblioteca
  - Só mute_contribuicoes_mesa está exposta ao harness; ajuste de nível não passa pela fila
  - Mudança do evento entre destinos da mesma ação não é revalidada; a ACL é revalidada pelo executor
  - O contexto do preflight é de fixture: o retrato de evento persistido é parcial e entra só na revalidação
  - Nenhum executável compõe a fila
- **Critério de promoção:** Compor a porta real de mesa na CLI e exercitar a fila com mesa física, sob autorização explícita (PU-01)
- **Próximo passo:** Compor a fila em um executável e, com a mesa disponível (PU-01), exercitá-la sob autorização explícita

### HARNESS-PREFLIGHT

- **Título:** Preflight e resolução de referências de lote
- **Nível/andamento:** simulado / proximo
- **Depende de:** DOMINIO-ENVIO
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/harness/preflight-lote-proposto.js](../../src/harness/preflight-lote-proposto.js), [src/harness/criar-plano-acoes.js](../../src/harness/criar-plano-acoes.js), [src/harness/resolver-referencias-acoes.js](../../src/harness/resolver-referencias-acoes.js), [src/harness/resolver-referencia-contexto.js](../../src/harness/resolver-referencia-contexto.js), [src/harness/schema-parametro.js](../../src/harness/schema-parametro.js), [src/harness/projetar-catalogo.js](../../src/harness/projetar-catalogo.js)
- **Testes:** [test/harness/preflight-lote-proposto.test.js](../../test/harness/preflight-lote-proposto.test.js), [test/harness/criar-plano-acoes.test.js](../../test/harness/criar-plano-acoes.test.js), [test/harness/resolver-referencias-acoes.test.js](../../test/harness/resolver-referencias-acoes.test.js), [test/harness/resolver-referencia-contexto.test.js](../../test/harness/resolver-referencia-contexto.test.js), [test/integracoes/preflight-fila-e2e.test.js](../../test/integracoes/preflight-fila-e2e.test.js), [test/harness/schema-catalogo-comum.test.js](../../test/harness/schema-catalogo-comum.test.js), [test/integracoes/interface-harness-e2e.test.js](../../test/integracoes/interface-harness-e2e.test.js), [test/integracoes/lote-fader-mute-e2e.test.js](../../test/integracoes/lote-fader-mute-e2e.test.js), [test/harness/cadastro-perguntas.test.js](../../test/harness/cadastro-perguntas.test.js)
- **Critérios rastreados:** [SCHEMA-DERIVADO-DO-CATALOGO](../especificacoes/harness-interpretacao.md#fonte-dos-schemas-de-par%C3%A2metros), [PREFLIGHT-OBJETOS-E-LISTAS](../especificacoes/harness-interpretacao.md#preflight-local-do-lote-proposto), [OPERACAO-FORA-DO-CATALOGO](../especificacoes/harness-interpretacao.md#preflight-local-do-lote-proposto), [C3-REFERENCIA-A-ACAO-E-TRECHOS-CADASTRO](../especificacoes/harness-interpretacao.md#preflight-local-do-lote-proposto)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Referência ambígua ou parâmetro inválido na segunda ação impede qualquer efeito; null aceito em escalares com nulo_permitido
  - 2026-12-22 — teste_local: Schemas derivados do catálogo comum; lista de texto, objeto e lista de objetos aceitos ou recusados no preflight sem despacho na recusa
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904, nos testes de preflight, plano de ações, referências e schema do catálogo ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Preflight não autoriza; referências e compostos nulos bloqueados
  - Identidade canônica e vínculo referência/escopo pendentes
  - Objetos e listas de objetos exercitados só com registro fictício; nenhuma operação do catálogo os declara
  - A CLI aceita somente listas de texto e não expõe objeto
  - Cobertura de objetos e listas aguarda CI em Windows e Linux
- **Critério de promoção:** CI em Windows e Linux no commit desta mudança; avaliação com cenários repetíveis (HARNESS-AVALIACAO) e consumo pelo fluxo de M3
- **Próximo passo:** Conferir a promoção para ci: HARNESS-AVALIACAO já executa 29 cenários fictícios contra o preflight; falta confirmar o consumo pelo fluxo de M3.

### HARNESS-PROPOSTA-MUTE

- **Título:** Fluxo experimental de proposta de mute
- **Nível/andamento:** contrato / descartado
- **Depende de:** HARNESS-SEMANTICA, EXECUTOR-MUTE-ENVIO
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Envelope simulado, ACL e mesa em memória para uma única ação catalogada
  - 2026-12-23 — documental: Decisão do usuário: remover protótipos usados só por testes. Removido processar-proposta-mute-experimental; preflight e fila permanecem em HARNESS-PREFLIGHT e HARNESS-FILA.
- **Limitações:**
  - Descartada em 2026-12-23: o protótipo de uma ação e seus testes foram removidos, antecipando a remoção prevista para depois do M3
- **Próximo passo:** Nenhum

### HARNESS-RETRATO

- **Título:** Retrato parcial autorizado do evento
- **Nível/andamento:** ci / proximo
- **Depende de:** PERSIST-EVENTOS, EVENTO-REVISAO-DURAVEL, ACL-CAMPOS
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/harness/retrato-evento.js](../../src/harness/retrato-evento.js), [src/aplicacao/operacoes/retrato-evento.js](../../src/aplicacao/operacoes/retrato-evento.js)
- **Testes:** [test/harness/retrato-evento.test.js](../../test/harness/retrato-evento.test.js), [test/harness/retrato-evento-persistido.test.js](../../test/harness/retrato-evento-persistido.test.js)
- **Critérios rastreados:** [RETRATO-COM-REVISOES-PERSISTIDAS](../especificacoes/harness-interpretacao.md#revalida%C3%A7%C3%A3o-do-retrato-de-evento), [RECUSA-RETRATO-DESATUALIZADO](../especificacoes/harness-interpretacao.md#revalida%C3%A7%C3%A3o-do-retrato-de-evento), [POLITICA-DE-CONTEXTO-PU-03](../especificacoes/harness-interpretacao.md#pol%C3%ADtica-de-contexto-do-retrato)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Referência do evento com proveniência e revisões injetadas; participantes e equipamentos não saem
  - 2026-12-22 — teste_local: Retrato com revisões persistidas do evento e da ACL em SQLite temporário: escopo autorizado, recusa após alteração ou revogação sem despacho simulado e projeção pela política da PU-03 (`test/harness/retrato-evento-persistido.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904, incluindo o retrato ligado às revisões persistidas (commit f26a01a) e as recusas por alteração ou revogação ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Sempre parcial, só a referência do evento, sem catálogo nem dados de mesa; nomes e IP são exercitados com atributos de fixture
  - Nenhuma interface usa a composição; autorização de envio é função injetada, sem registro nem revogação persistidos, e nada é enviado ao Jev
  - Evento e ACL não são lidos numa transação comum; a evidência de CI de 2026-11-29 não cobre as revisões persistidas nem a política
- **Critério de promoção:** Nível fisico: exercitar o retrato no fluxo de voz com equipamento ou provedor real, de forma autorizada
- **Próximo passo:** Ligar o retrato ao fluxo de voz do harness (VOZ-CADASTROS) e definir a exercitação real

### HARNESS-SEMANTICA

- **Título:** Validação semântica de lote e envelope
- **Nível/andamento:** simulado / proximo
- **Depende de:** HARNESS-PREFLIGHT
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/harness/validar-semantica-lote.js](../../src/harness/validar-semantica-lote.js), [src/harness/validar-envelope-resposta.js](../../src/harness/validar-envelope-resposta.js)
- **Testes:** [test/harness/validar-semantica-lote.test.js](../../test/harness/validar-semantica-lote.test.js), [test/harness/validar-envelope-resposta.test.js](../../test/harness/validar-envelope-resposta.test.js), [test/harness/schema-catalogo-comum.test.js](../../test/harness/schema-catalogo-comum.test.js)
- **Critérios rastreados:** [SEMANTICA-OBJETOS-E-LISTAS](../especificacoes/harness-interpretacao.md#valida%C3%A7%C3%A3o-sem%C3%A2ntica-restrita-ap%C3%B3s-o-preflight-estrutural), [PARAMETRO-OBRIGATORIO-NA-SEMANTICA](../especificacoes/harness-interpretacao.md#valida%C3%A7%C3%A3o-sem%C3%A2ntica-restrita-ap%C3%B3s-o-preflight-estrutural)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-12-22 — teste_local: Validação semântica confere objetos e listas contra o schema derivado e recusa schema ausente ou fora do subconjunto
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904, nos testes de validação semântica de lote e envelope ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Enum em referência fica incompleto
  - Aceita preflight forjado: revalida valores, mas não a origem, o retrato nem as referências
  - Subconjunto fechado de JSON Schema; não valida os envelopes do harness
  - Cobertura de objetos e listas aguarda CI em Windows e Linux
- **Critério de promoção:** CI em Windows e Linux no commit desta mudança e avaliação em HARNESS-AVALIACAO
- **Próximo passo:** Conferir a promoção para ci: HARNESS-AVALIACAO já executa 29 cenários fictícios contra a validação semântica.

### JEV-CHOICE-ACOES

- **Título:** Loop de interpretação com Jev Choice
- **Nível/andamento:** ci / proximo
- **Depende de:** JEV-TRANSPORTE, RETORNO-TEXTO-ACL
- **Especificação:** [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/retorno-texto-acl.md](../especificacoes/aplicacao/retorno-texto-acl.md)
- **Código:** [src/harness/planejar-retorno-texto.js](../../src/harness/planejar-retorno-texto.js)
- **Testes:** [test/interfaces/cli-retorno-texto-acl-e2e.test.js](../../test/interfaces/cli-retorno-texto-acl-e2e.test.js), [test/harness/planejar-acoes.test.js](../../test/harness/planejar-acoes.test.js), [test/harness/cadastro-perguntas.test.js](../../test/harness/cadastro-perguntas.test.js)
- **Critérios rastreados:** [LACO-PARAMETROS-POR-OPERACAO](../especificacoes/harness-interpretacao.md#a%C3%A7%C3%B5es-do-plano), [C3-REFERENCIA-A-ACAO-E-TRECHOS-CADASTRO](../especificacoes/harness-interpretacao.md#preflight-local-do-lote-proposto)
- **Evidências:**
  - 2026-12-08 — documental: Decisão de usar Jev no loop de planejamento: escolha de operação, argumentos por posição, finalização explícita e avaliação de duas ações com o mesmo ID (`docs/especificacoes/harness-interpretacao.md`)
  - 2026-12-08 — documental: Referência de implementação para escolha de operação seguida dos argumentos da ferramenta selecionada no provider TypeSafe do Composio ([https://github.com/ComposioHQ/composio/blob/df9e2a079793dc5ecca202bbd139fa67342538c2/python/providers/typesafe/composio_typesafe/decide.py#L472-L597](https://github.com/ComposioHQ/composio/blob/df9e2a079793dc5ecca202bbd139fa67342538c2/python/providers/typesafe/composio_typesafe/decide.py#L472-L597))
  - 2026-12-08 — teste_local: O executável usou cinco requisições HTTP locais, aguardou fim e observou Ana em 55 e violão em 48 no AUX 3, em ordem, na mesma sessão WebSocket. Dúvida, falha, escolha inválida, limite e revisão obsoleta descartaram o plano antes da conexão. Recusa da mesa e revogação antes da segunda ação interromperam a fila. Queda após a segunda escrita preservou o primeiro resultado observado, sem reenvio. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - 2026-12-08 — fisico: Uma execução autorizada pela CLI usou Jev real jev-1.14.0 e mesa WebSocket simulada. Cinco requisições HTTP 200 retornaram nivel_envio, Ana 55, nivel_envio, violão 48 e fim. A CLI observou os dois ajustes no AUX 3, em ordem, e encerrou com código 0. Uma conexão independente confirmou a restauração a 50 e 50,25. A API reportou 6.570 tokens de entrada. A confiança na fonte e no nível da primeira ação foi 0,61 e 0,63. (`b6535e3`)
  - 2026-12-08 — teste_local: Uma operação de teste com o contrato de fonte e nível foi publicada em um registro. Apareceu nas escolhas do Jev simulado e executou pelo mesmo ID publicado na CLI. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - 2026-12-22 — ci: Os testes do loop de ajustes pelo executável cobrem o uso de Choice por etapa, a aplicação de dois ajustes em ordem, o descarte do plano diante de dúvida ou revogação, a parada na primeira recusa da mesa e a revalidação da ACL antes da segunda escrita, e passaram na matriz Node e Python em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51225913306/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51225913306/attempts/1)) · revisão `b65ca00b6bd5aee84c0f2d0178fa8534e259735a`
- **Limitações:**
  - O ensaio usa até dois ajustes absolutos. A seleção de conjunto exige suporte a Noul. O envio externo depende da projeção autorizada e do controle de gasto na conta.
- **Critério de promoção:** Ensaio autorizado com o Jev (PU-04).
- **Próximo passo:** Ampliar o ensaio de uma frase para um corpus fictício rotulado, incluindo ambiguidades, omissões e calibração de confiança, em execução Jev autorizada (PU-04).

### JEV-RETORNO-EXPERIMENTAL

- **Título:** Ensaio de texto com Jev e retorno simulado
- **Nível/andamento:** contrato / descartado
- **Depende de:** JEV-TRANSPORTE, APP-COMPOSICAO, INTERFACE-CLI
- **Especificação:** [docs/especificacoes/aplicacao/retorno-texto-acl.md](../especificacoes/aplicacao/retorno-texto-acl.md)
- **Evidências:**
  - 2026-12-07 — teste_local: A entrada da CLI usou o adapter Jev com fetch simulado. O peer local recebeu uma escrita de 55 para cada pedido autorizado com nível inicial 50. Sem nova leitura, a escrita retornou resultado desconhecido. Comentário, frase incompatível, Choice inválida, falha do Jev e travas de nível deixaram o peer sem escritas.
  - 2026-12-22 — ci: Os testes do executável Jev experimental cobrem ajuda pelo catálogo, validação de argumentos, recusa de intenção incompatível, falha antes de conectar e as travas de teto, passo e nova leitura antes de escrita, e passaram na matriz Node e Python em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51225913306/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51225913306/attempts/1)) · revisão `b65ca00b6bd5aee84c0f2d0178fa8534e259735a`
  - 2026-12-23 — documental: Decisão do usuário: remover o comando testar-jev-retorno, que ajustava a mesa simulada sem preflight, validação semântica nem ACL. O retorno por texto (RETORNO-TEXTO-ACL) faz o mesmo ajuste com as três validações.
- **Limitações:**
  - Descartada em 2026-12-23: código, testes e especificação foram removidos; as evidências anteriores valem só para o código daquelas revisões
- **Próximo passo:** Nenhum

### JEV-TRANSPORTE

- **Título:** Transporte Jev com validação estrutural de Choice
- **Nível/andamento:** ci / proximo
- **Especificação:** [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md)
- **Código:** [src/integracoes/adapters/jev-transporte.js](../../src/integracoes/adapters/jev-transporte.js), [src/integracoes/adapters/jev-choice-validacao.js](../../src/integracoes/adapters/jev-choice-validacao.js)
- **Testes:** [test/integracoes/adapters/jev-transporte.test.js](../../test/integracoes/adapters/jev-transporte.test.js), [test/integracoes/adapters/jev-choice-validacao.test.js](../../test/integracoes/adapters/jev-choice-validacao.test.js), [test/integracoes/porta-transporte-jev.test.js](../../test/integracoes/porta-transporte-jev.test.js), [test/integracoes/porta-jev-choice.test.js](../../test/integracoes/porta-jev-choice.test.js), [test/harness/cadastro-perguntas.test.js](../../test/harness/cadastro-perguntas.test.js)
- **Critérios rastreados:** [TRANSPORTE-JEV-UMA-TENTATIVA](../especificacoes/integracoes/adapters/jev.md#responsabilidade-e-fronteira), [CHOICE-EXPLICITA-E-VALIDA](../especificacoes/integracoes/adapters/jev.md#valida%C3%A7%C3%A3o-estrutural-local-de-respostas-choice), [C3-NOUL-NO-TRANSPORTE-CADASTRO](../especificacoes/integracoes/adapters/jev.md#valida%C3%A7%C3%A3o-estrutural-local-de-respostas-choice)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Fetch fake: uma tentativa POST, sem redirecionamento, leitura incremental com limite, UTF-8 estrito e cancelamento
  - 2026-12-07 — fisico: Duas chamadas autorizadas no adapter a partir de 2883d35, alheias à sessão de mesa. jev-latest resolveu para jev-1.14.0 e retornou ajustar_violao_55 para o pedido explícito e sem_comando para o comentário fictício. HTTP 200 em 593 e 187 ms, 773 tokens de entrada no total. (`2883d35`)
  - 2026-12-09 — documental: Painel de uso mostrado pelo usuário para os últimos 30 dias exibe 9 requisições, 10.218 tokens e USD 0,00 no total exibido. O custo por pedido completo segue a medir.
- **Limitações:**
  - As duas chamadas reais cobrem uma escolha explícita e um comentário. A avaliação rotulada e o controle de gasto recorrente seguem na PU-04.
- **Critério de promoção:** Executar bateria autorizada com a versão escolhida, estratégia de lote e medição de custo e latência
- **Próximo passo:** Com autorização e teto por execução, usar o corpus rotulado já validado com transporte simulado. Fixar a versão e medir acertos, tokens, custo e latência, conciliando o uso com o painel (PU-04).

### LLM-PORTA

- **Título:** Porta comum de interpretação com provedores
- **Nível/andamento:** simulado / proximo
- **Depende de:** HARNESS-RETRATO
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/harness/porta-interpretacao.js](../../src/harness/porta-interpretacao.js)
- **Testes:** [test/harness/porta-interpretacao.test.js](../../test/harness/porta-interpretacao.test.js), [test/harness/porta-interpretacao-contexto.test.js](../../test/harness/porta-interpretacao-contexto.test.js)
- **Critérios rastreados:** [ENVIO-SO-PROJECAO-AUTORIZADA](../especificacoes/harness-interpretacao.md#porta-de-interpreta%C3%A7%C3%A3o-sobre-o-retrato), [RECUSA-ANTES-DO-PROVEDOR](../especificacoes/harness-interpretacao.md#porta-de-interpreta%C3%A7%C3%A3o-sobre-o-retrato), [REGISTRO-DE-USO-E-CUSTO](../especificacoes/harness-interpretacao.md#registro-de-uso-e-custo)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Provedores fakes: seleção, consentimento antes e depois da chamada, prazo, cancelamento, resposta tardia e limite de bytes
  - 2026-12-23 — teste_local: Porta sobre o retrato com provedor simulado: envio limitado a texto e contexto projetado, autorização a cada pedido, recusas sem chamada (autorização, projeção, retrato desatualizado, limite) e registro de uso e custo sem preço nem teto (`test/harness/porta-interpretacao-contexto.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904, nos testes da porta de interpretação e do contexto; não comprova provedor real ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Limitações:**
  - Não concede autorização; não garante interrupção nem ausência de custo remoto
  - Só provedor simulado; a evidência de CI de 2026-11-29 cobre a fronteira comum e não a porta sobre o retrato
  - O catálogo não sai pela porta sobre o retrato e nenhuma interface a usa; o retorno por texto segue na fronteira comum com projeção própria
  - Autorização de envio e registro de uso são funções injetadas, sem persistência nem revogação gravada; não há preço, teto nem bloqueio de gasto
- **Critério de promoção:** receber um provedor real com política de contexto e custo definidas e ser avaliado em HARNESS-AVALIACAO
- **Próximo passo:** Fechar o controle de gasto antes de ligar um provedor real (PU-04). A projeção autorizada do catálogo já existe desde a E3 de VOZ-LOOP-HARNESS.

### LLM-PROVEDOR-REAL

- **Título:** Configuração da conta Jev para uso real
- **Nível/andamento:** proposto / proximo
- **Depende de:** JEV-TRANSPORTE
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md)
- **Limitações:**
  - Versão do modelo, autenticação e controle de gasto na conta ainda por confirmar
- **Próximo passo:** Fechar o controle de gasto recorrente e autorizar a bateria Jev com corpus fictício, versão identificada e teto da execução (PU-04).

### RETORNO-TEXTO-ACL

- **Título:** Ajuste de retorno por texto com concessões
- **Nível/andamento:** ci / proximo
- **Depende de:** ACL-CONCESSOES, ACL-CAMPOS, APP-COMPOSICAO, HARNESS-PREFLIGHT, HARNESS-RETRATO, LLM-PORTA, INTERFACE-CLI, JEV-TRANSPORTE
- **Especificação:** [docs/especificacoes/aplicacao/retorno-texto-acl.md](../especificacoes/aplicacao/retorno-texto-acl.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/aplicacao/operacoes/acesso-retorno-texto.js](../../src/aplicacao/operacoes/acesso-retorno-texto.js), [src/aplicacao/operacoes/nivel-envio-retorno.js](../../src/aplicacao/operacoes/nivel-envio-retorno.js), [src/aplicacao/operacoes/retorno-texto-acl.js](../../src/aplicacao/operacoes/retorno-texto-acl.js), [src/harness/retorno-texto.js](../../src/harness/retorno-texto.js), [src/integracoes/adapters/jev-retorno-texto.js](../../src/integracoes/adapters/jev-retorno-texto.js)
- **Testes:** [test/interfaces/cli-retorno-texto-acl-e2e.test.js](../../test/interfaces/cli-retorno-texto-acl-e2e.test.js), [test/harness/schema-catalogo-comum.test.js](../../test/harness/schema-catalogo-comum.test.js)
- **Critérios rastreados:** [REVOGACAO-ANTES-DA-ESCRITA](../especificacoes/aplicacao/retorno-texto-acl.md#opera%C3%A7%C3%A3o-compartilhada), [CONTRATO-DE-NIVEL-DERIVADO](../especificacoes/harness-interpretacao.md#fonte-dos-schemas-de-par%C3%A2metros), [PARAMETROS-DO-ADAPTER-DE-TEXTO](../especificacoes/harness-interpretacao.md#a%C3%A7%C3%B5es-do-plano)
- **Evidências:**
  - 2026-12-08 — teste_local: A CLI usou duas etapas Jev com HTTP injetado e opções diferentes por concessão. O fork observou no WebSocket local um único ajuste de 50,25 para 55 no canal 4 e AUX 3. Recusas e revogação antes da escrita deixaram a mesa intacta. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - 2026-12-08 — teste_local: O executável devolveu resultado_desconhecido após queda com escrita aplicada. Nova invocação só com topologia não emitiu controle. A seguinte leu 55 e observou 56 com uma nova tentativa explícita. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - 2026-12-08 — teste_local: Retorno ajustar e retorno interpretar usaram o mesmo caso de uso no AUX da sessão. O segundo pedido para o nível já observado não emitiu nova escrita. Revogar a concessão bloqueou as duas entradas antes de conectar à mesa. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - **M3-DESPACHO-COMUM-CI** · 2026-12-22 — ci: Os testes ponta a ponta do retorno por texto cobrem o despacho do mesmo ID e parâmetros pelo registro de produção, a recusa de identidade, alvo e valor antes de conectar à mesa, a reavaliação da concessão e o resultado desconhecido após queda na escrita, e passaram na matriz Node e Python em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51225913306/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51225913306/attempts/1)) · revisão `b65ca00b6bd5aee84c0f2d0178fa8534e259735a`
- **Limitações:**
  - Sessão local supervisionada com arquivo de concessões e configuração do piloto. O modo singular aceita um ajuste absoluto com rótulos aprovados. O loop de duas ações usa exclusivamente HTTP e mesa em loopback.
- **Critério de promoção:** Ensaio autorizado com o Jev (PU-04).
- **Próximo passo:** Revisar a projeção para um ensaio autorizado (PU-04).

### VOZ-LOOP-HARNESS

- **Título:** Voz no mesmo loop do texto, com operações genéricas e contexto pela ACL
- **Nível/andamento:** contrato / proximo
- **Depende de:** JEV-CHOICE-ACOES, HARNESS-FILA, PILOTO-VOZ-CLI
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026 para alinhar a voz do piloto ao loop do harness
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md), [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md)
- **Código:** [src/aplicacao/operacoes/contexto-acl.js](../../src/aplicacao/operacoes/contexto-acl.js), [src/harness/projetar-contexto-acl.js](../../src/harness/projetar-contexto-acl.js), [src/harness/porta-interpretacao-acl.js](../../src/harness/porta-interpretacao-acl.js), [src/integracoes/adapters/jev-interpretacao.js](../../src/integracoes/adapters/jev-interpretacao.js), [src/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.js](../../src/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.js), [src/aplicacao/casos-de-uso/voz/apoio/lote-do-laco.js](../../src/aplicacao/casos-de-uso/voz/apoio/lote-do-laco.js), [src/aplicacao/casos-de-uso/voz/index.js](../../src/aplicacao/casos-de-uso/voz/index.js), [src/harness/valores-processamento.js](../../src/harness/valores-processamento.js), [src/integracoes/adapters/jev-processamento.js](../../src/integracoes/adapters/jev-processamento.js), [src/composicao/voz-mesa.js](../../src/composicao/voz-mesa.js), [src/harness/valores-controle.js](../../src/harness/valores-controle.js), [src/integracoes/adapters/jev-controle.js](../../src/integracoes/adapters/jev-controle.js), [src/harness/formas-controle.js](../../src/harness/formas-controle.js), [src/harness/formas-controle-saidas.js](../../src/harness/formas-controle-saidas.js), [src/harness/formas-controle-transporte.js](../../src/harness/formas-controle-transporte.js), [src/harness/nomes-ditos.js](../../src/harness/nomes-ditos.js), [src/dominio/voz/rotulo-comparavel.js](../../src/dominio/voz/rotulo-comparavel.js), [src/dominio/voz/motivo-de-duvida.js](../../src/dominio/voz/motivo-de-duvida.js), [src/dominio/voz/limites-do-pedido.js](../../src/dominio/voz/limites-do-pedido.js)
- **Testes:** [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js), [test/harness/planejar-acoes.test.js](../../test/harness/planejar-acoes.test.js), [test/interfaces/cli-retorno-texto-acl-e2e.test.js](../../test/interfaces/cli-retorno-texto-acl-e2e.test.js), [test/aplicacao/composicao-contexto-acl.test.js](../../test/aplicacao/composicao-contexto-acl.test.js), [test/harness/projetar-contexto-acl.test.js](../../test/harness/projetar-contexto-acl.test.js), [test/integracoes/adapters/jev-interpretacao.test.js](../../test/integracoes/adapters/jev-interpretacao.test.js), [test/integracoes/porta-jev-interpretacao.test.js](../../test/integracoes/porta-jev-interpretacao.test.js), [test/integracoes/voz-laco-piloto-e2e.test.js](../../test/integracoes/voz-laco-piloto-e2e.test.js), [test/harness/cadastro-perguntas.test.js](../../test/harness/cadastro-perguntas.test.js), [test/harness/valores-processamento.test.js](../../test/harness/valores-processamento.test.js), [test/integracoes/voz-processamentos-e2e.test.js](../../test/integracoes/voz-processamentos-e2e.test.js), [test/interfaces/cli-voz-laco-e2e.test.js](../../test/interfaces/cli-voz-laco-e2e.test.js), [test/interfaces/cli-voz-controles-e2e.test.js](../../test/interfaces/cli-voz-controles-e2e.test.js), [test/harness/valores-controle.test.js](../../test/harness/valores-controle.test.js), [test/harness/valores-controle-saidas.test.js](../../test/harness/valores-controle-saidas.test.js), [test/interfaces/cli-voz-saidas-e2e.test.js](../../test/interfaces/cli-voz-saidas-e2e.test.js), [test/harness/valores-controle-transporte.test.js](../../test/harness/valores-controle-transporte.test.js), [test/interfaces/cli-voz-transporte-e2e.test.js](../../test/interfaces/cli-voz-transporte-e2e.test.js), [test/interfaces/cli-voz-sem-volta-e2e.test.js](../../test/interfaces/cli-voz-sem-volta-e2e.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js](../../test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js), [test/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.test.js](../../test/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.test.js), [test/aplicacao/limites-nivel-voz.test.js](../../test/aplicacao/limites-nivel-voz.test.js), [test/dominio/voz/limites-do-pedido.test.js](../../test/dominio/voz/limites-do-pedido.test.js), [test/harness/regras-de-voz-geradas.test.js](../../test/harness/regras-de-voz-geradas.test.js)
- **Critérios rastreados:** [E3-PROJECAO-PELA-ACL](../especificacoes/harness-interpretacao.md#implementa%C3%A7%C3%A3o-da-proje%C3%A7%C3%A3o), [E3-POLITICA-DE-CONTEXTO](../especificacoes/harness-interpretacao.md#implementa%C3%A7%C3%A3o-da-proje%C3%A7%C3%A3o), [E4-PORTA-PELA-ACL](../especificacoes/harness-interpretacao.md#porta-de-interpreta%C3%A7%C3%A3o-pela-acl), [E4-ADAPTER-JEV-GENERICO](../especificacoes/integracoes/adapters/jev.md#perguntas-das-opera%C3%A7%C3%B5es-gen%C3%A9ricas), [E5-VOZ-PELO-LACO](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md#fluxo), [C3-CONTEXTO-LOCAL-CADASTRO](../especificacoes/harness-interpretacao.md#contexto-local-do-cadastro), [C3-PERGUNTAS-FECHADAS-CADASTRO](../especificacoes/integracoes/adapters/jev.md#perguntas-dos-cadastros-por-voz), [E8-PROCESSAMENTOS-POR-VOZ](../especificacoes/harness-interpretacao.md#processamentos-de-canal-por-voz), [E8-PERGUNTAS-DOS-PROCESSAMENTOS](../especificacoes/integracoes/adapters/jev.md#perguntas-dos-processamentos-de-canal), [LACO-OPCAO-CLI](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md#crit%C3%A9rios-de-aceite), [LACO-CONTROLES](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md#crit%C3%A9rios-de-aceite), [LACO-CONTROLES-SAIDAS](../especificacoes/harness-interpretacao.md#sa%C3%ADdas-matriz-nome-e-op%C3%A7%C3%B5es), [LACO-CONTROLES-TRANSPORTE](../especificacoes/harness-interpretacao.md#player-e-grava%C3%A7%C3%A3o), [LACO-CONTROLES-SEM-VOLTA](../especificacoes/harness-interpretacao.md#comandos-que-trocam-a-mesa-inteira-ou-o-roteamento), [LACO-PROCESSAMENTO-CITADO](../especificacoes/harness-interpretacao.md#opera%C3%A7%C3%B5es-que-exigem-evento-definido), [VOZ-CANDIDATOS-DO-CADASTRO](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md#candidatos-do-cadastro), [DUVIDA-MOTIVO](../especificacoes/harness-interpretacao.md#motivo-da-d%C3%BAvida), [LIMITE-DE-NIVEL](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md#limites-de-n%C3%ADvel)
- **Evidências:**
  - 2026-12-23 — documental: Decisões do usuário: voz no loop do harness com operações genéricas, identidade pelo vínculo da entrada de áudio, escopo pela ACL e master exclusiva do operador de mesa (`docs/especificacoes/harness-interpretacao.md`)
  - 2026-12-23 — teste_local: E2: ajustar_nivel, definir_mute e desfazer_ajuste sobre a mesa Ui simulada e ACL semeada pelos perfis iniciais: AUX e master nas duas direções, destino e mensagens conferidos, recusas sem chamada à porta de mesa (`test/integracoes/operacoes-genericas-mesa-e2e.test.js`)
  - 2026-12-23 — teste_local: E1: o laço monta parametros por operação conforme o catálogo, inclusive ajustar_nivel, definir_mute e desfazer_ajuste, e cobre fim, duvida, limite e repetição. O texto passou pelos mesmos cenários de antes, com Jev e mesa simulados (`test/harness/planejar-acoes.test.js`)
  - 2026-12-23 — teste_local: E3 em simulação: projeção do contexto pela ACL com os perfis iniciais sobre banco temporário: músico vê o próprio AUX, operador vê auxiliares e master, dirigente sem master, sem rótulo ou ID não concedido e recusas sem projeção; nenhuma chamada ao provedor (`test/aplicacao/composicao-contexto-acl.test.js`)
  - 2026-12-23 — teste_local: E4 em simulação: porta pela ACL e adapter Jev genérico com transporte falso: corpos das perguntas por operação, plano em IDs opacos sobre a projeção real do músico, par não permitido em dúvida, resposta inválida recusada, uma tentativa por chamada, recusas de autorização e contexto sem chamada e registro de uso; nenhuma chamada ao provedor (`test/integracoes/porta-jev-interpretacao.test.js`)
  - 2026-12-23 — teste_local: E5 em simulação: teste de voz pelo laço com ACL persistida, porta, preflight, fila e executor, transporte Jev falso e mesa Ui simulada: ajuste, mute e desfazer com destino e valor conferidos, via sem vínculo e pessoa sem concessão sem chamada, dúvida, resposta inválida e revogação sem escrita, perda de confirmação com uma única emissão e comissionar-voz sem o laço; nenhuma chamada ao provedor (`test/integracoes/voz-laco-piloto-e2e.test.js`)
  - 2026-12-23 — teste_local: E8 em simulação: gate, compressor, de-esser e equalizador de canal pelo laço com ACL persistida, fork b644662, mesa Ui simulada em loopback e transporte Jev falso: canal, campo e valor de cada SETD, duas ações em ordem, desfazer único, recusas sem escrita, conflito e perda de confirmação sem reenvio. Sem fala real, provedor nem mesa física (`test/integracoes/voz-processamentos-e2e.test.js`)
  - 2026-12-24 — teste_local: retorno testar-voz --laco pela entrada da CLI, com captura, transcrição e Jev falsos, ACL persistida e mesa Ui simulada em loopback: nível, mute e filtro com quadro conferido, recusa fora do loopback e sem limites antes da captura, e o comando sem a opção inalterado. Sem fala real, provedor nem mesa física (`test/interfaces/cli-voz-laco-e2e.test.js`)
  - 2026-12-24 — teste_local: Controles por voz pela entrada da CLI (retorno testar-voz --laco), com transcrição e Jev falsos, ACL persistida e mesa Ui simulada: quadro conferido por controle, recusas sem escrita, permissão retirada e confirmação perdida sem reenvio. Sem fala real, provedor nem mesa física (`test/interfaces/cli-voz-controles-e2e.test.js`)
  - 2026-12-24 — teste_local: Automix, dim, EQ gráfico, matriz, nome do canal, DigiTech, seleção do multipista e modo do player por voz pela entrada da CLI, com Jev e transcrição falsos, ACL persistida e mesa Ui simulada: quadro conferido, corpos sem ID local e recusas sem escrita. Sem fala real, provedor nem mesa física (`test/interfaces/cli-voz-saidas-e2e.test.js`)
  - 2026-12-24 — teste_local: Player, gravadores, playlist e faixa por voz pela entrada da CLI, com Jev e transcrição falsos, ACL persistida e mesa Ui simulada: mensagem conferida, listas fora dos corpos do provedor e recusas sem quadro. Sem fala real, provedor nem mesa física (`test/interfaces/cli-voz-transporte-e2e.test.js`)
  - 2026-12-24 — teste_local: Snapshot, cue, soundcheck e modo matriz por voz, com Jev falso e mesa Ui simulada: recusa no evento padrão sem chamada nem quadro, evento encerrado antes do efeito e desfazer sem efeito depois de comando sem volta. Sem fala real, provedor nem mesa física (`test/interfaces/cli-voz-sem-volta-e2e.test.js`)
  - 2026-12-24 — teste_local: PU-62 pela CLI, pelo residente e pelo laço, com mesa Ui simulada e Jev falso: no evento padrão ganho, grupo de mute, EQ gráfico e os quatro processamentos são recusados sem chamada ao provedor nem escrita, inclusive em pedido misto, após o fim do evento e no desfaz; com evento definido chegam à mesa (`test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js`)
  - 2026-12-24 — teste_local: Portas falsas no caso de uso conferiram a leitura autorizada de listas, a ordem das conferências do plano, a recusa por etapa e os alvos do perfil padrão. (`test/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.test.js`)
  - 2026-12-24 — teste_local: Residente sem piloto com captura e intérprete simulados. A mesa Ui recebeu os AUX das duas vias e o novo AUX após trocar o fone. Os testes conferiram patch, rótulos, recusa antes da captura e cadastro pela pessoa da via. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-25 — teste_local: Fonte em dois canais e AUX de mesmo nome na CLI com mesa simulada, transcrição e Jev falsos, em Node 24.21.0 no Windows. Canal e destino emitidos conferidos. Falharam com a numeração desligada e passaram após a restauração. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-25 — teste_local: DUVIDA-MOTIVO no Windows com Jev, captura, transcrição e mesa simulados. O adapter anterior e o novo foram comparados em 3520000 respostas sorteadas: estado e argumentos iguais, com motivo só nas dúvidas. Nenhum provedor real foi chamado. (`test/integracoes/adapters/jev-interpretacao.test.js`)
  - 2027-01-01 — teste_local: Nível máximo e passo por saída, vindos da instalação, conferidos no executor depois da leitura da mesa. Testes com mesa simulada cobrem recusa, confirmação, mesa alterada, concessão retirada e limite ausente. (`test/aplicacao/limites-nivel-voz.test.js`)
  - 2027-01-01 — teste_local: Regra conferida com entradas geradas: 300 por execução, 36 sementes sem falha e quebras propositais detectadas. (`test/harness/regras-de-voz-geradas.test.js`)
- **Limitações:**
  - Somente as etapas E1 a E5, em simulação; o nível permanece contrato até a voz ter o loop na sessão real
  - Sem cota nem passo padrão (PU-28 e PU-29); o nível máximo não alcança ganho, matriz nem snapshot
  - Mute de AUX sem adapter: a porta de teste usa a fachada da biblioteca
  - O desfazer vive na memória do processo
  - O código da E2 é rastreado nas entregas donas dos arquivos: INTERFACE-DISPATCH, EXECUTOR-MUTE-ENVIO, HARNESS-FILA, MESA-FADER-ENVIO-SIMULADO e INTERFACE-CLI
  - O código da E1 é rastreado nas entregas donas dos arquivos: JEV-CHOICE-ACOES e RETORNO-TEXTO-ACL
  - A E1 recebe o limite de ações e a regra entre parâmetros por injeção (PU-30); só o texto compõe o laço, com duas ações e sem regra,; o texto segue no adapter específico do nível absoluto
  - O passo sem quantidade (PU-28) e a confiança mínima (PU-30) são parâmetros do adapter sem valor padrão; prazo por rodada, limite de bytes e máximo de ações são injetados
  - A porta de mesa em pontos sobre o simulador existe só em test/fixtures; nenhum executável a compõe
  - A projeção não filtra capacidade da mesa nem sessão e não há envio ao provedor real; no teste de voz os canais em uso são as fontes da configuração (PU-31)
  - Na CLI o laço vale no residente e com `retorno testar-voz --laco true`, com mesa em loopback; não é o padrão (a E7 não foi feita) e a TUI não o oferece; o registro de uso do provedor não entra no histórico
  - O caminho da voz pelo laço não aplica passo máximo, teto nem cota e o histórico não guarda o plano nem o resultado por ação
  - A composição do laço da voz fica em src/composicao/voz-piloto.js, rastreada na entrega PILOTO-VOZ-CLI
  - Processamentos por voz só com a porta composta, em loopback
  - Os valores ditos vêm de regras locais de pt-BR sem avaliação com fala ou transcrição real; frase fora delas vira duvida, e a associação de dois valores do mesmo campo a dois canais é escolha do modelo
  - Sem consulta de processamentos por voz; master e barramentos fora; os canais oferecidos são as fontes da configuração (PU-31)
  - No evento padrão valem os perfis da participação e os habituais, como em qualquer evento; a exigência de evento definido (PU-52 e PU-62) saiu com a ACL única.
  - Faixa e passo são conferidos na vez de cada ação: a recusa de uma ação posterior conserva as anteriores
  - Controles por voz só nas formas de frase do contrato, sem avaliação com fala, transcrição real ou provedor; consultas dos controles não vão à voz
  - Na opção --laco, evento criado por voz concede pelo endereço da configuração: com mesa cadastrada de outro ID, o resultado é nada_concedido
  - As frequências do EQ gráfico por voz são as centrais ISO de 1/3 de oitava, suposição não conferida na mesa; o EQ gráfico por voz só alcança os retornos das pessoas e a master
- **Próximo passo:** E1 a E5 implementadas em simulação; seguir com E6, depois da visita. E2 operações ajustar_nivel, definir_mute e desfazer_ajuste: src/aplicacao/operacoes/catalogo-operacoes-mesa.js, executor-operacoes-mesa.js e src/harness/projetar-catalogo.js, com mesa simulada; testes em test/aplicacao e test/harness; aceite: exatamente um entre variacao e valor, permissão por destino, saida principal avaliada como canal, dirigente e músico negados na master sem escrita. E6 sessão real (depois da visita): casos-de-uso/mesa/sessao-retorno.js aceita variação relativa e desfazer despachados pelo catálogo; testes de sessão e controle e2e; aceite: travas, cota e entrega incerta sem reenvio no caminho real. E7 virada (depois da visita, de E5, E6 e da bateria da PU-04): loop como padrão de testar-voz e comissionar-voz (um plano de uma ação +1), texto em ajustar_nivel, corpus test/fixtures/piloto-jev-corpus.json por operação e parâmetros, roteiro de docs/avaliacoes.md e remoção de escolher-comando-pessoa.js, src/composicao/escolha-comando-jev.js, jev-escolha-comando.js e da exposição harness de nivel_envio e mute_contribuicoes_mesa; aceite: nenhuma referência ao catálogo antigo e suíte verde. Decisões: PU-28 a PU-31, PU-04, PU-12, PU-19, PU-21 e PU-27. Os cadastros por voz (VOZ-CADASTROS) e o evento padrão sem evento definido (VOZ-EVENTO-PADRAO) reaproveitam E1, E3, E4 e E5.

### CAPTURA-AUDIO

- **Título:** Captura de áudio
- **Nível/andamento:** simulado / proximo
- **Trabalho fora do marco:** Pedido explícito de 23/12/2026 para avançar offline a captura de áudio do M4.
- **Especificação:** [docs/especificacoes/integracoes/capturador-audio.md](../especificacoes/integracoes/capturador-audio.md), [docs/especificacoes/dominio/voz/entrada-audio.md](../especificacoes/dominio/voz/entrada-audio.md), [docs/especificacoes/dominio/voz/canal-captura.md](../especificacoes/dominio/voz/canal-captura.md)
- **Código:** [src/integracoes/captura-porta.js](../../src/integracoes/captura-porta.js), [src/integracoes/adapters/captura-continua-sounddevice.js](../../src/integracoes/adapters/captura-continua-sounddevice.js), [scripts/captura-continua.py](../../scripts/captura-continua.py)
- **Testes:** [test/integracoes/captura-porta.test.js](../../test/integracoes/captura-porta.test.js), [test/integracoes/adapters/captura-continua-sounddevice.test.js](../../test/integracoes/adapters/captura-continua-sounddevice.test.js), [test/integracoes/test_captura_continua.py](../../test/integracoes/test_captura_continua.py), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js)
- **Critérios rastreados:** [CAPTURA-PORTA-RECUSAS](../especificacoes/integracoes/capturador-audio.md#porta-comum-de-captura), [CAPTURA-PORTA-ENTREGA](../especificacoes/integracoes/capturador-audio.md#porta-comum-de-captura), [CAPTURA-PORTA-ENCERRAMENTO](../especificacoes/integracoes/capturador-audio.md#porta-comum-de-captura), [CAPTURA-BACKEND-ENTREGA](../especificacoes/integracoes/capturador-audio.md#backend-cont%C3%ADnuo-sobre-sounddevice), [CAPTURA-BACKEND-FALHAS](../especificacoes/integracoes/capturador-audio.md#backend-cont%C3%ADnuo-sobre-sounddevice), [CAPTURA-BACKEND-ENCERRAMENTO](../especificacoes/integracoes/capturador-audio.md#backend-cont%C3%ADnuo-sobre-sounddevice), [CAPTURA-TAXA-DESCOBERTA](../especificacoes/integracoes/capturador-audio.md#backend-cont%C3%ADnuo-sobre-sounddevice), [CAPTURA-CALLBACK](../especificacoes/integracoes/capturador-audio.md#backend-cont%C3%ADnuo-sobre-sounddevice)
- **Evidências:**
  - 2026-12-23 — teste_local: Com fonte de áudio simulada em memória, passaram 12 cenários da porta comum: recusas sem abertura, separação de duas vias, interrupção por perda, salto, bloco incompleto e falha, cancelamento e liberação única sem ouvinte remanescente. (`test/integracoes/captura-porta.test.js`)
  - 2026-12-23 — teste_local: Com processo Python real e fonte simulada, passaram os cenários do backend contínuo: enquadramento, separação das vias, perda, bloco incompleto, saída inesperada, quadro truncado, cancelamento e encerramento. Os cenários Python cobrem enquadramento, recusa de formato e encerramento sem sounddevice. (`test/integracoes/adapters/captura-continua-sounddevice.test.js`)
  - 2026-12-24 — teste_local: Teste intermitente sob carga. Primeira falha: CI Windows da revisão 1d59b54e, execução 51594427974 (push), no cenário do processo real; a execução 51594461546 da mesma revisão passou. O log informa só a classe asserção. Causa reproduzida: com 24 linhas de execução ocupando um núcleo, a descoberta passou do prazo de 15 s do backend e respondeu falha_descoberta em 1 de 3 rodadas. Sem carga, 120 repetições passaram. O teste usa prazos só contra travamento; o cenário do prazo de encerramento mantém o próprio. Com 40 linhas no mesmo núcleo, 5 rodadas passaram, a mais longa em 106 s. (`test/integracoes/adapters/captura-continua-sounddevice.test.js`)
  - 2026-12-25 — teste_local: Captura por callback, fila cheia, perda, fim inesperado, limite de áudio acima do tempo real e Ctrl+C pela CLI com processo Python simulado, em Node 24.21.0 no Windows. Os cenários novos falharam com defeitos deliberados e passaram após a restauração. (`test/integracoes/adapters/captura-continua-sounddevice.test.js`)
- **Limitações:**
  - A porta comum e o backend contínuo foram exercitados somente com fontes simuladas. A fonte sobre o sounddevice não foi executada, nenhum dispositivo foi aberto e o backend ainda não tem consumidor na composição; o piloto segue com o trecho delimitado e a captura simulada próprios.
  - Não há prazo de inatividade: um driver que pare de entregar blocos só é encerrado por quem chama.
  - Detector de voz, política de buffer, relógio, prazos de abertura e identidade persistente do dispositivo não definidos.
  - A captura por callback não foi verificada em dispositivo real por nenhuma API do Windows.
  - CAPTURA-TAXA-DESCOBERTA não vincula o repasse de padrao na porta de captura nem os cenários de falha e de outra API na inicialização COM.
- **Critério de promoção:** Executar os cenários da porta no CI em Windows e Linux. Para o nível físico, ligar um backend real e observar isolamento por via, encerramento e desconexão no equipamento autorizado.
- **Próximo passo:** Compor o backend contínuo com o consumidor de voz, informando o Python por SOUNDCRAFT_PYTHON_CAPTURA ou SOUNDCRAFT_PYTHON, e, com autorização, abrir um dispositivo real para conferir descoberta, separação das vias, desconexão e encerramento.

### EQ-AVISO-MICROFONIA

- **Título:** Aviso de microfonia por detector clássico (etapa 4)
- **Nível/andamento:** simulado / proximo
- **Depende de:** EQ-COLETA-MEDICAO, EQ-SUGESTAO-CURVA-ALVO
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md), [docs/especificacoes/dominio/analise/aviso-microfonia.md](../especificacoes/dominio/analise/aviso-microfonia.md), [docs/especificacoes/integracoes/analisador-espectral.md](../especificacoes/integracoes/analisador-espectral.md)
- **Código:** [src/dominio/analise/aviso-microfonia.js](../../src/dominio/analise/aviso-microfonia.js)
- **Testes:** [test/dominio/analise/aviso-microfonia.test.js](../../test/dominio/analise/aviso-microfonia.test.js), [test/integracoes/test_analisador_espectral_worker.py](../../test/integracoes/test_analisador_espectral_worker.py)
- **Critérios rastreados:** [MICROFONIA-CRITERIO](../especificacoes/dominio/analise/aviso-microfonia.md#crit%C3%A9rio), [MICROFONIA-ENTRADA](../especificacoes/dominio/analise/aviso-microfonia.md#entrada), [MICROFONIA-FALSO-ALARME](../especificacoes/dominio/analise/aviso-microfonia.md#falsos-alarmes), [ANALISE-QUADROS](../especificacoes/integracoes/analisador-espectral.md#quadros)
- **Evidências:**
  - **EQ-MICROFONIA-TESTE-LOCAL** · 2026-12-23 — teste_local: node --test com quadros sintéticos: uivo crescente, pico estável, pico curto, nota com harmônicos, ruído e uma hora com semente fixa dentro de 1 falso alarme por hora
  - **EQ-MICROFONIA-ANALISE-TESTE-LOCAL** · 2026-12-23 — teste_local: WAV sintético, worker, adapter e domínio (pytest e node --test). Uivo de 160 Hz a 11 kHz subindo 6, 8 e 15 dB/s: um aviso a 1,84 s, frequência a no máximo 0,041 oitava e crescimento com erro de até 0,01 dB/s. Nota sustentada e voz sintética não dispararam
- **Limitações:**
  - Sem validação com áudio real nem com a mesa; só quadros e WAVs sintéticos
  - Só avisa; não escreve na mesa, não entra no caminho do áudio e o AFS2 continua ativo
  - Limite de 1 falso alarme por hora é proposta; janela e crescimento foram escolhidos com sinais sintéticos
  - Não detecta uivo já estável ou que cresce abaixo de 5 dB/s; tom puro em crescendo pode gerar falso alarme
  - A taxa de falsos alarmes varia com a semente: em 6 sementes de 1 h houve 3 no total e uma delas teve 2/h, acima do limite proposto. O teste fixa a semente 2026, que dá 1/h. A calibração do limite depende de áudio real.
  - Ainda não tem caso de uso nem consumidor: exige um módulo de análise não aprovado; a porta mede arquivo gravado, sem leitura contínua
  - Nota de 110 Hz com 10 harmônicos subindo 6 dB/s gerou falso alarme no harmônico de ordem alta, no WAV sintético
- **Critério de promoção:** Subir para ci com execução verde em Windows e Linux. A etapa só se completa com o worker de análise sobre WAV e com detecções corretas, falsos alarmes por hora de culto e tempo até o aviso medidos em gravações anotadas (PU-01).
- **Próximo passo:** Decidir com o usuário o módulo de análise para o caso de uso e o consumidor que só apresente o aviso. Depois da coleta (PU-01), medir nas gravações anotadas e ajustar os limiares.

### EQ-CONFERENCIA-FONTE

- **Título:** Conferência da fonte por classificador (etapa 1)
- **Nível/andamento:** proposto / proximo
- **Depende de:** EQ-COLETA-MEDICAO
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md)
- **Limitações:**
  - Só avisa divergência com o cadastro; o cadastro manda e o modelo não escolhe canal nem curva
  - Acerto não medido; vazamento e canto podem confundir o classificador
  - Licença dos pesos a conferir na origem antes de incorporar
- **Próximo passo:** Especificar o contrato da análise e comparar PANNs MobileNet e EfficientAT mn10 em ONNX, CPU, sobre as gravações. Implementar a porta classificadorDeFonte, o adapter em src/integracoes/adapters/ e um worker Python separado do de transcrição, com pesos de versão e hash fixos. Aceite: matriz de confusão por canal, taxa de falso aviso, CPU, memória e tempo por análise no PC da igreja, sem piora da transcrição; testes com adapter falso e WAVs sintéticos provam que divergência gera só aviso.

### EQ-EXPERIMENTO-REDE

- **Título:** Experimento com rede para ajuste de EQ (etapa 5)
- **Nível/andamento:** proposto / proximo
- **Depende de:** EQ-SUGESTAO-CURVA-ALVO
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md)
- **Limitações:**
  - Experimento: só é promovido se superar o algoritmo em teste cego com gravações da igreja; caso contrário é descartado
  - Exige gravações e curvas aprovadas; não há modelo pronto validado ao vivo
- **Próximo passo:** Depois da linha de base do algoritmo, fixar o protocolo do teste cego (ouvintes, trechos, volume igualado e critério de vitória) antes de treinar. Aceite: resultado cego registrado contra o algoritmo com gravações da igreja fora do treino; sem superar o critério, marcar a entrega como descartado.

### EQ-SUGESTAO-CURVA-ALVO

- **Título:** Sugestão de EQ por curva-alvo, sem aplicar (etapa 2)
- **Nível/andamento:** simulado / proximo
- **Depende de:** EQ-COLETA-MEDICAO, SOUNDCRAFT-PROCESSAMENTOS
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: registrar o marco de EQ assistida com AFS2 e RTA.
- **Especificação:** [docs/referencias/pesquisa-eq-assistida.md](../referencias/pesquisa-eq-assistida.md), [docs/especificacoes/dominio/analise/sugestao-equalizacao.md](../especificacoes/dominio/analise/sugestao-equalizacao.md), [docs/especificacoes/integracoes/analisador-espectral.md](../especificacoes/integracoes/analisador-espectral.md)
- **Código:** [src/dominio/analise/sugestao-equalizacao.js](../../src/dominio/analise/sugestao-equalizacao.js), [src/integracoes/adapters/analisador-espectral-local.js](../../src/integracoes/adapters/analisador-espectral-local.js), [src/integracoes/adapters/analisador-espectral-worker.py](../../src/integracoes/adapters/analisador-espectral-worker.py)
- **Testes:** [test/dominio/analise/sugestao-equalizacao.test.js](../../test/dominio/analise/sugestao-equalizacao.test.js), [test/integracoes/test_analisador_espectral_worker.py](../../test/integracoes/test_analisador_espectral_worker.py), [test/integracoes/adapters/analisador-espectral-local.test.js](../../test/integracoes/adapters/analisador-espectral-local.test.js)
- **Critérios rastreados:** [SUGESTAO-AJUSTE](../especificacoes/dominio/analise/sugestao-equalizacao.md#ajuste), [SUGESTAO-RECUSA](../especificacoes/dominio/analise/sugestao-equalizacao.md#medi%C3%A7%C3%A3o-insuficiente), [SUGESTAO-ENTRADA](../especificacoes/dominio/analise/sugestao-equalizacao.md#entrada), [ANALISE-ESPECTRO](../especificacoes/integracoes/analisador-espectral.md#espectro-m%C3%A9dio), [ANALISE-QUADROS-PORTA](../especificacoes/integracoes/analisador-espectral.md#quadros), [ANALISE-ENTRADA](../especificacoes/integracoes/analisador-espectral.md#entrada), [ANALISE-SEM-MEDICAO](../especificacoes/integracoes/analisador-espectral.md#resultados-sem-medi%C3%A7%C3%A3o), [ANALISE-PROCESSO](../especificacoes/integracoes/analisador-espectral.md#processo)
- **Evidências:**
  - **EQ-SUGESTAO-TESTE-LOCAL** · 2026-12-23 — teste_local: node --test com espectros sintéticos: curva plana, realce em uma banda, excesso de graves, limites saturados, medição insuficiente e dados malformados
  - **EQ-SUGESTAO-ANALISE-TESTE-LOCAL** · 2026-12-23 — teste_local: WAV sintético, worker, adapter e domínio (pytest e node --test). Ruído rosa com realce de 6 e 9 dB (Q 2) de 125 Hz a 8 kHz: corte a no máximo 0,02 oitava do centro, de -4,75 a -5,00 dB para +6 dB e de -7,12 a -7,44 dB para +9 dB
- **Limitações:**
  - Sem validação com áudio real nem com a mesa; só espectros e WAVs sintéticos
  - Só sugere; não escreve na mesa e ainda não tem caso de uso nem consumidor: exige um módulo de análise não aprovado
  - Nos WAVs sintéticos o corte fica de 1,0 a 1,9 dB menor que o realce de 6 e 9 dB, efeito esperado da suavização de meia oitava
  - O corte de -60 dBFS para sinal ativo não distingue voz de ruído de palco acima desse nível
  - O USB não mostra a EQ aplicada: a sugestão é a EQ completa desejada, não um acréscimo sobre a atual
  - O PA e a sala mudam o resultado percebido (PU-46); os limites de aplicação estão na PU-48
- **Critério de promoção:** Subir para ci com execução verde em Windows e Linux. A etapa só se completa com porta, adapter e worker de análise sobre WAV e com erro contra a curva aprovada, variação entre trechos e aceitação do operador medidos nas gravações (PU-01).
- **Próximo passo:** Decidir com o usuário o módulo de análise para o caso de uso e o consumidor somente de apresentação sobre a porta analisadorEspectral. Depois da coleta (PU-01), medir o erro contra a curva aprovada. A etapa de EQ do sistema depende da PU-46.

### PILOTO-AVALIACAO-ENSAIO

- **Título:** Avaliação de voz no ensaio
- **Nível/andamento:** proposto / proximo
- **Depende de:** PILOTO-INTERPRETADOR, PILOTO-REGISTRO, TRANSCRICAO-MOTOR-REAL, LLM-PROVEDOR-REAL, PILOTO-PARAKEET-SIMULADO, PILOTO-CAPTURA-MULTICANAL-SIMULADA
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/avaliacoes.md](../avaliacoes.md)
- **Evidências:**
  - 2026-12-10 — documental: Proposta de protocolo T8/T12 com matriz, denominadores, latência até observação, ações indevidas e comparação com celular. (`docs/avaliacoes.md`)
  - 2026-12-18 — documental: Revisão dos seis critérios do M1 com evidência disponível e condições restantes de aceite. As cinco entregas offline encerradas preservam os ensaios de campo e a decisão sobre a interação por voz. (`docs/avaliacoes.md#revisão-do-aceite-do-m1`)
- **Limitações:**
  - A amostra, o limiar e o orçamento do protocolo aguardam aprovação em PU-20.
- **Próximo passo:** Usar a medição local como referência para aprovar a amostra, os limites e a medição por segunda conexão de T8/T12 (PU-20). Com a rota real integrada, executar o ensaio e recolher a comparação do músico com o celular.

### PILOTO-CAPTURA-MULTICANAL-SIMULADA

- **Título:** Captura multicanal simulada e origem do pedido de voz
- **Nível/andamento:** ci / concluido
- **Depende de:** PILOTO-PARAKEET-SIMULADO, TRANSCRICAO-PORTA, PILOTO-DIAG-USB
- **Especificação:** [docs/especificacoes/integracoes/capturador-audio.md](../especificacoes/integracoes/capturador-audio.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/captura-multicanal-simulada.js](../../src/integracoes/captura-multicanal-simulada.js)
- **Testes:** [test/interfaces/piloto-parakeet-simulado-e2e.test.js](../../test/interfaces/piloto-parakeet-simulado-e2e.test.js)
- **Critérios rastreados:** [CAPTURA-ORIGEM-E-GERACAO](../especificacoes/integracoes/capturador-audio.md#captura-multicanal-simulada-no-m1)
- **Evidências:**
  - **CAPTURA-DUAS-VIAS-LOOPBACK** · 2026-12-12 — teste_local: Vias fictícias 29 e 30 permaneceram isoladas. O WebSocket observou ajustes e restauração somente nos AUX associados. Via incerta, perda de sequência, ACL revogada, áudio tardio e troca de vínculo enquanto a autorização estava pendente geraram zero quadros de escrita. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - **ENCERRAMENTO-DO-SIMULADOR-DE-CAPTURA** · 2026-12-12 — teste_local: A primeira execução dos casos novos passou nas asserções mas não encerrou. O teste fechava o servidor antes do cliente. O encerramento do piloto foi movido para antes do fechamento da fixture e a execução seguinte terminou normalmente. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - 2026-12-18 — teste_local: Na base 33577a9, a troca reentrante aceitou o trecho de uma geração substituída. Com a publicação da nova geração antes do cancelamento anterior, apenas a geração mais recente aceitou áudio. Passaram os 23 testes focados de voz, captura e cadastro pela CLI. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - 2026-12-18 — ci: Vínculos, isolamento de vias, recusas e a regressão de cancelamento reentrante passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1)) · revisão `5c769c91b990eabfd142c671fa7153851a7fcfb5`
- **Limitações:**
  - Trechos simulados são WAVs completos. O driver real ainda deve comprovar via, sequência e latência no T2.
- **Critério de promoção:** Confirmar em Windows e Linux o isolamento por via, a pessoa vinculada, as recusas de origem e o cancelamento entre gerações.
- **Próximo passo:** Confirmar o mapeamento real de microfone, via e pessoa em PILOTO-DIAG-USB e PILOTO-CONFIG antes de T2.

### PILOTO-CAPTURA-PEDAL

- **Título:** Captura por pedal e transcrição local
- **Nível/andamento:** contrato / pausado
- **Depende de:** PILOTO-DIAG-USB, PILOTO-DIAG-PEDAL, TRANSCRICAO-MOTOR-REAL
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Limitações:**
  - Fora do M1 desde 23/12/2026, por decisão do usuário: só volta ao plano se o pedal ou o mute durante a fala for adotado.
- **Próximo passo:** Se pedal for escolhido (PU-18), validar acionamento junto à captura USB antes de integrá-lo à transcrição (PU-21).

### PILOTO-DIAG-PEDAL

- **Título:** Diagnóstico de identificação dos pedais
- **Nível/andamento:** contrato / pausado
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Limitações:**
  - Fora do M1 desde 23/12/2026, por decisão do usuário: só volta ao plano se o pedal ou o mute durante a fala for adotado.
- **Próximo passo:** Se pedal for escolhido (PU-18), autorizar e executar identificação e confiabilidade em T7.

### PILOTO-DIAG-USB

- **Título:** Diagnóstico da captura USB multicanal
- **Nível/andamento:** ci / proximo
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/integracoes/capturador-audio.md](../especificacoes/integracoes/capturador-audio.md)
- **Código:** [scripts/diagnostico-usb.js](../../scripts/diagnostico-usb.js), [scripts/diagnostico-usb.py](../../scripts/diagnostico-usb.py), [scripts/diagnostico-t2.js](../../scripts/diagnostico-t2.js)
- **Testes:** [test/scripts/diagnostico-usb.test.js](../../test/scripts/diagnostico-usb.test.js), [test/integracoes/test_diagnostico_t2.py](../../test/integracoes/test_diagnostico_t2.py), [test/scripts/diagnostico-t2.test.js](../../test/scripts/diagnostico-t2.test.js)
- **Critérios rastreados:** [DIAGNOSTICO-USB-ASIO](../especificacoes/integracoes/capturador-audio.md#refer%C3%AAncias-para-ui24r), [T2-VIA-E-TRANSCRICAO-LOCAL](../especificacoes/integracoes/capturador-audio.md#diagn%C3%B3stico-t2-at%C3%A9-a-transcri%C3%A7%C3%A3o), [DIAGNOSTICO-API-SEM-LEITURA](../especificacoes/integracoes/capturador-audio.md#refer%C3%AAncias-para-ui24r)
- **Evidências:**
  - 2026-12-06 — fisico: T1: o operador confirmou que a captura no DAW continuou com o canal mutado na master e o fader em −∞. (`7ba2139831a9e114cf40099137ab1a63dc30d33e`)
  - 2026-12-06 — fisico: T2: ASIO direto separou entrada 19 → USB 29 e entrada 20 → USB 30 em rodadas de 10 s a 48 kHz sem descontinuidades. RMS nas vias USB 29/30 de −57,39/−112,81 dBFS para a entrada 19 e −106,51/−57,41 dBFS para a entrada 20. (`7ba2139831a9e114cf40099137ab1a63dc30d33e`)
  - 2026-12-06 — fisico: T3: o operador confirmou que o mute do canal na master preservou o microfone no retorno pré-fader e que o mute do envio AUX silenciou esse retorno. (`7b886a7c3e2e24cf457e25f622f03981441cfd23`)
  - 2026-12-06 — teste_local: Na frente USB, o diagnóstico listou 32 entradas a 48 kHz com Soundcraft USB Audio ASIO. Os testes com backend de captura simulado cobriram a seleção de vias ASIO, os medidores e as leituras da mesa antes e depois da captura. (`7ba2139831a9e114cf40099137ab1a63dc30d33e`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, o diagnóstico de captura com backend simulado verificou as vias ASIO selecionadas, os medidores e o estado da mesa antes e depois em Windows e Linux. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - **DIAGNOSTICO-T2-COM-PARAKEET** · 2026-12-12 — teste_local: Diagnóstico integral executado em processos separados no Windows com a fonte ASIO injetada. Selecionou via 29, recebeu 48000 quadros a 16 kHz e retornou transcrito pelo Parakeet local. O relatório trouxe origem e tempos sem áudio ou texto. (`docs/avaliacoes.md#captura-t2`)
- **Limitações:**
  - T2 mediu apenas as entradas 19 e 20.
  - WASAPI apresentou níveis iguais no par USB 29/30 durante a rodada de identificação.
- **Critério de promoção:** Confirmar em T2 a correspondência da entrada de cada músico ao canal USB e registrar as medidas de captura das vias usadas no piloto (PU-21).
- **Próximo passo:** Listar entradas ASIO e executar o diagnóstico T2 para os pares de entrada e via dos músicos. Validar origem e latência na captura autorizada (PU-21).

### PILOTO-INTERPRETADOR

- **Título:** Catálogo de comandos da pessoa e escolha pelo Jev
- **Nível/andamento:** ci / pausado
- **Depende de:** PILOTO-CONFIG, PILOTO-TRAVAS, JEV-TRANSPORTE
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md), [docs/especificacoes/aplicacao/casos/voz/escolher-comando-pessoa.md](../especificacoes/aplicacao/casos/voz/escolher-comando-pessoa.md)
- **Código:** [src/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.js](../../src/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.js), [src/composicao/escolha-comando-jev.js](../../src/composicao/escolha-comando-jev.js), [src/integracoes/adapters/jev-escolha-comando.js](../../src/integracoes/adapters/jev-escolha-comando.js), [src/aplicacao/casos-de-uso/voz/apoio/guarda-frase.js](../../src/aplicacao/casos-de-uso/voz/apoio/guarda-frase.js)
- **Testes:** [test/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.test.js](../../test/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.test.js), [test/aplicacao/composicao-escolha-comando-jev.test.js](../../test/aplicacao/composicao-escolha-comando-jev.test.js), [test/interfaces/piloto-parakeet-simulado-e2e.test.js](../../test/interfaces/piloto-parakeet-simulado-e2e.test.js), [test/aplicacao/casos-de-uso/voz/guarda-frase.test.js](../../test/aplicacao/casos-de-uso/voz/guarda-frase.test.js), [test/interfaces/cli-voz-piloto-e2e.test.js](../../test/interfaces/cli-voz-piloto-e2e.test.js)
- **Critérios rastreados:** [INTERPRETACAO-JEV-PILOTO](../especificacoes/aplicacao/piloto-voz-retorno.md#cat%C3%A1logo-da-pessoa-e-escolha-pelo-jev), [ESCOLHA-DO-PARAKEET-EM-LOOPBACK](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local), [GUARDA-LOCAL-DA-FRASE](../especificacoes/aplicacao/piloto-voz-retorno.md#guarda-local-da-frase)
- **Evidências:**
  - 2026-12-10 — teste_local: Com provedor Choice simulado, as cinco intenções viram comandos com pessoa e canal da configuração; sem_comando, duvida, frase vazia, pessoa desconhecida, falta de autorização, falha, escolha fora do catálogo e resposta após cancelamento não produzem comando. O pedido leva só a frase e o catálogo. (`test/aplicacao/casos-de-uso/voz/escolher-comando-pessoa.test.js`)
  - 2026-12-10 — teste_local: Pelo transporte Jev real com fetch simulado: uma chamada autenticada sem a credencial no corpo, HTTP 500, escolha fora das opções e prazo esgotado em falha_provedor, cancelamento do chamador em cancelado e catálogo de 24 fontes dentro de 16 KiB. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - 2026-12-10 — ci: CI em Windows e Linux no commit 70c8c75 com os testes da interpretação e o critério INTERPRETACAO-JEV-PILOTO ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48464533586](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48464533586))
  - 2026-12-10 — teste_local: A porta devolve o ID de uma opção. O adapter constrói a pergunta Choice com o catálogo, verificada pelos testes com transporte simulado. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - 2026-12-10 — teste_local: A resposta do transporte Jev simulado acionou o envio configurado. Dúvida, ausência de comando, escolha inválida, mute indisponível e cancelamento não alteraram o nível. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, a voz simulada passou pelos testes de escolha, recusas e integração com ajuste, restauração administrativa e registro. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - 2026-12-11 — teste_local: Os 16 casos fictícios exercitaram geração do catálogo, projeção para a decisão tipada e recusas com fetch simulado. As entradas e os rótulos estão em test/fixtures/piloto-jev-corpus.json. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - **PARAKEET-COM-ESCOLHA-SIMULADA** · 2026-12-12 — teste_local: O fluxo WebSocket loopback respeitou a escolha válida e recusou negação, dúvida, resposta inválida e permissão ausente ou revogada durante a interpretação sem emitir escrita. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - 2026-12-23 — teste_local: Com o Jev simulado devolvendo aumentar_20 para uma frase negada e outra composta, o comissionamento de voz respondeu duvida com o motivo, sem conexão nem escrita na mesa simulada. A guarda não barrou as frases de comando do corpus fictício. (`test/interfaces/cli-voz-piloto-e2e.test.js`)
  - 2026-12-23 — teste_local: Guarda da frase movida para apoio do módulo voz, sem mudança de comportamento (`test/aplicacao/casos-de-uso/voz/guarda-frase.test.js`)
- **Limitações:**
  - A composição usa jev-latest. A bateria da rota integrada com provedor real precisa de autorização e versão registrada (PU-04).
  - A guarda local lê negação só por não, nem, nunca e jamais, recusa frases legítimas com essas palavras ou com 'e' e não usa limiar de confidence.
  - A guarda local da frase é transitória e sai quando a voz migrar para o loop de interpretação (VOZ-LOOP-HARNESS).
- **Critério de promoção:** Validar a bateria rotulada no Jev real com autorização (PU-04). Confirmar capacidade e escala no fluxo supervisionado de controle e registro (PU-01, PU-12).
- **Próximo passo:** Executar a bateria rotulada já validada com transporte simulado quando houver autorização para o Jev real (PU-04). Para a sessão supervisionada, confirmar capacidade e escala da mesa (PU-01, PU-12). Manter o catálogo atual até a virada (E7 de VOZ-LOOP-HARNESS), sem novas opções por intenção e fonte.

### PILOTO-PARAKEET-SIMULADO

- **Título:** Fluxo de voz com Parakeet em mesa WebSocket simulada
- **Nível/andamento:** ci / concluido
- **Depende de:** TRANSCRICAO-MOTOR-REAL, PILOTO-INTERPRETADOR, PILOTO-REGISTRO
- **Especificação:** [docs/especificacoes/integracoes/adapters/parakeet.md](../especificacoes/integracoes/adapters/parakeet.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/adapters/parakeet-local.js](../../src/integracoes/adapters/parakeet-local.js), [src/integracoes/adapters/parakeet-worker.py](../../src/integracoes/adapters/parakeet-worker.py), [requirements-parakeet.txt](../../requirements-parakeet.txt), [scripts/medir-parakeet-piloto.js](../../scripts/medir-parakeet-piloto.js), [scripts/comparar-filtros-parakeet.js](../../scripts/comparar-filtros-parakeet.js)
- **Testes:** [test/integracoes/test_parakeet_worker.py](../../test/integracoes/test_parakeet_worker.py), [test/integracoes/adapters/parakeet-local.test.js](../../test/integracoes/adapters/parakeet-local.test.js), [test/evaluations/medir-parakeet-piloto.test.js](../../test/evaluations/medir-parakeet-piloto.test.js), [test/evaluations/comparar-filtros-parakeet.test.js](../../test/evaluations/comparar-filtros-parakeet.test.js)
- **Critérios rastreados:** [SESSAO-PARAKEET-OFFLINE](../especificacoes/integracoes/adapters/parakeet.md#opera%C3%A7%C3%B5es-e-falhas), [LATENCIA-DO-FIM-DA-FALA-AO-EFEITO](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local), [PERFIS-OPCIONAIS-DE-AUDIO-PARAKEET](../especificacoes/integracoes/adapters/parakeet.md#condicionamento-do-trecho-para-transcri%C3%A7%C3%A3o), [PERFIL-ADAPTATIVO-PARAKEET](../especificacoes/integracoes/adapters/parakeet.md#perfil-adaptativo)
- **Evidências:**
  - **PARAKEET-FLUXO-TESTE-LOCAL** · 2026-12-12 — teste_local: Em testes determinísticos com WAVs sintéticos, Jev injetado e mesa WebSocket simulada, somente o par configurado recebeu ajuste e restauração. Recusas e falhas de interpretação e ACL geraram zero quadros de escrita. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - **PARAKEET-MEDICAO-SINTETICA** · 2026-12-12 — teste_local: Dez de dez ajustes e restaurações confirmados por segunda conexão WebSocket e correlacionados no JSONL; zero falhas. Do último quadro PCM16 não nulo ao efeito, a mediana foi 1235,5 ms e o p95 1417,6 ms, 582,4 ms abaixo da proposta de 2 s. A repetição confirmou mais dez ajustes e restaurações sem falhas, com mediana de 1172,4 ms e p95 de 1387,9 ms. (`docs/avaliacoes.md#medição-local-do-parakeet-no-piloto-simulado`)
  - **PARAKEET-OSCILACAO-LOCAL** · 2026-12-12 — teste_local: Uma execução preliminar no sandbox falhou em três casos de pre-push com retorno 1 onde se esperava 0. Em execução externa ao sandbox, os sete testes de hooks passaram isoladamente. (`test/scripts/hooks-qualidade.test.js`)
  - **REGRESSAO-PARAKEET-RECUSAS** · 2026-12-12 — teste_local: Parakeet local em 5 falas sintéticas com duas repetições: 10 transcrições coincidiram após normalização, houve 8 recusas sem escrita e 2 ajustes autorizados com restauração observada. Mediana de 1492,0 ms, p95 de 1531,8 ms no conjunto de 2 efeitos. A repetição confirmou as mesmas dez transcrições, oito recusas e duas restaurações, com p95 de 1310,1 ms nos dois efeitos. (`docs/avaliacoes.md#regressão-de-voz-com-recusas`)
  - 2026-12-18 — teste_local: Na base a1b3aa6, encerrar após o aborto completava com a saída sinalizada e os canais do worker ainda abertos. A regressão controlou os eventos exit e close, confirmou que a sessão aguarda close e passou com os outros 23 testes do adapter e do piloto simulado. (`test/integracoes/adapters/parakeet-local.test.js`)
  - 2026-12-18 — ci: Piloto com áudio sintético e encerramento do worker Parakeet passaram na matriz Node e Python em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1)) · revisão `5c769c91b990eabfd142c671fa7153851a7fcfb5`
  - 2026-12-18 — teste_local: O Parakeet pt-BR INT8 local comparou os mesmos seis WAVs de fala sintética e um silêncio. Original, ganho e ganho com compressão acertaram 7 de 7 referências, sem falhas. Os áudios do usuário aguardam indicação da pasta. (`docs/avaliacoes.md#resultado-sintético-de-18122026`)
  - 2026-12-23 — teste_local: O perfil adaptativo (passa-alta de 80 Hz, normalização a -20 dBFS com ganho de -6 a +24 dB e pico de -1 dBFS) passou em testes com sinais sintéticos no worker, no adapter e no comparativo simulado. Sem modelo real, áudio real nem mesa. (`test/integracoes/test_parakeet_worker.py`)
- **Limitações:**
  - A composição mede WAVs sintéticos delimitados. O custo e a latência do Jev real, a captura USB e o ruído do ensaio ainda precisam de medição.
- **Critério de promoção:** Confirmar a composição com Parakeet simulado na matriz Node e Python em Windows e Linux.
- **Próximo passo:** Rodar o comparativo dos quatro perfis com WAVs reais da visita, para confirmar os valores do perfil adaptativo. Usar a medição sintética como referência para aprovação do protocolo e medição voz até efeito em T8, na entrega PILOTO-AVALIACAO-ENSAIO.

### PILOTO-REGISTRO

- **Título:** Registro local dos acionamentos do piloto
- **Nível/andamento:** ci / proximo
- **Depende de:** PILOTO-INTERPRETADOR
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md), [docs/especificacoes/aplicacao/casos/voz/registrar-desfecho-piloto.md](../especificacoes/aplicacao/casos/voz/registrar-desfecho-piloto.md), [docs/especificacoes/aplicacao/casos/voz/registrar-pedido-simulado.md](../especificacoes/aplicacao/casos/voz/registrar-pedido-simulado.md)
- **Código:** [src/aplicacao/casos-de-uso/voz/registrar-pedido-simulado.js](../../src/aplicacao/casos-de-uso/voz/registrar-pedido-simulado.js), [src/aplicacao/casos-de-uso/voz/registrar-desfecho-piloto.js](../../src/aplicacao/casos-de-uso/voz/registrar-desfecho-piloto.js), [src/composicao/registro-piloto.js](../../src/composicao/registro-piloto.js), [src/dominio/analise/registro-operacional.js](../../src/dominio/analise/registro-operacional.js), [src/integracoes/registro-piloto-jsonl.js](../../src/integracoes/registro-piloto-jsonl.js), [src/aplicacao/operacoes/catalogo-historico.js](../../src/aplicacao/operacoes/catalogo-historico.js), [src/aplicacao/operacoes/historico-piloto-local.js](../../src/aplicacao/operacoes/historico-piloto-local.js)
- **Testes:** [test/aplicacao/composicao-escolha-comando-jev.test.js](../../test/aplicacao/composicao-escolha-comando-jev.test.js), [test/interfaces/cli-registro-piloto-e2e.test.js](../../test/interfaces/cli-registro-piloto-e2e.test.js), [test/integracoes/registro-piloto-jsonl.test.js](../../test/integracoes/registro-piloto-jsonl.test.js), [test/interfaces/cli-restauracao-piloto-e2e.test.js](../../test/interfaces/cli-restauracao-piloto-e2e.test.js), [test/interfaces/piloto-parakeet-simulado-e2e.test.js](../../test/interfaces/piloto-parakeet-simulado-e2e.test.js), [test/interfaces/cli-voz-piloto-e2e.test.js](../../test/interfaces/cli-voz-piloto-e2e.test.js), [test/aplicacao/executar-cadastro-voz.test.js](../../test/aplicacao/executar-cadastro-voz.test.js), [test/integracoes/registro-troca-evento.test.js](../../test/integracoes/registro-troca-evento.test.js), [test/interfaces/tui-pedidos-voz.test.js](../../test/interfaces/tui-pedidos-voz.test.js), [test/aplicacao/historico-piloto-local.test.js](../../test/aplicacao/historico-piloto-local.test.js)
- **Critérios rastreados:** [REGISTRO-SIMULADO-POR-FRASE](../especificacoes/aplicacao/piloto-voz-retorno.md#registro-por-pedido-simulado), [HISTORICO-JSONL-E-EXPURGO](../especificacoes/aplicacao/piloto-voz-retorno.md#registro-local), [HISTORICO-DO-OPERADOR](../especificacoes/dominio/analise/registro-operacional.md#consulta-e-an%C3%A1lise), [VINCULO-DE-PEDIDOS-NA-RESTAURACAO](../especificacoes/aplicacao/piloto-voz-retorno.md#restaura%C3%A7%C3%A3o-administrativa), [JSONL-DO-PARAKEET](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local), [EVENTO-DA-CAPTURA-NO-HISTORICO](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local), [JSONL-DO-COMANDO-DE-VOZ](../especificacoes/aplicacao/piloto-voz-retorno.md#hist%C3%B3rico-da-invoca%C3%A7%C3%A3o-de-voz), [HISTORICO-CADASTRO-E-TROCA](../especificacoes/dominio/analise/registro-operacional.md#tipos-de-registro-e-compatibilidade), [HISTORICO-SOMENTE-LEITURA](../especificacoes/dominio/analise/registro-operacional.md#consulta-e-an%C3%A1lise)
- **Evidências:**
  - 2026-12-10 — teste_local: A porta recebeu um evento por frase concluída, inclusive recusas e cancelamento, sem corpo do provedor ou texto. Falha de registro preservou o resultado e não repetiu o efeito. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - 2026-12-11 — documental: O usuário definiu histórico e análise como domínio com acesso pela ACL comum. O contrato versionado dos registros e parâmetros de consulta está proposto. (`docs/especificacoes/dominio/analise/registro-operacional.md`)
  - 2026-12-11 — teste_local: CLI e piloto de voz em simulação gravaram pedidos e ciclos JSONL sem conteúdo bruto; consulta autorizada por evento e recusa de papel ou concessão ausentes, revalidação após leitura e falha de gravação sem repetição do ajuste. (`test/interfaces/cli-registro-piloto-e2e.test.js`)
  - 2026-12-11 — teste_local: Expurgo na inicialização removeu registros com mais de 30 dias, preservou o limite, recuperou escrita interrompida e manteve registros em operações concorrentes. (`test/integracoes/registro-piloto-jsonl.test.js`)
  - 2026-12-17 — teste_local: No Windows, o novo teste observou uma tentativa de abrir a trava já ocupada na revisão anterior. Com fila por arquivo, a segunda instância aguardou, preservou os registros e avançou após falha de outra operação. Os seis testes do adapter e 12 repetições dos três cenários de concorrência e recuperação passaram. (`test/integracoes/registro-piloto-jsonl.test.js`)
  - 2026-12-17 — teste_local: Sobre a main 1910f55, um final parcial após inicialização fez duas gravações sucessivas falharem com escrita_anterior_incompleta. A regressão confirmou recuperação sob a trava, preservação dos pedidos completos, gravação dos pedidos seguintes e recusa sem alterar bytes quando uma linha completa é inválida. Os 13 cenários do adapter e da CLI passaram localmente. (`test/integracoes/registro-piloto-jsonl.test.js`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, o histórico JSONL foi testado em Windows e Linux com expurgo na inicialização, leitura com ACL, recuperação de escrita interrompida e falhas sem repetir efeitos. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - **PARAKEET-REGISTRO-DE-EFEITO** · 2026-12-12 — teste_local: O repositório JSONL registrou o efeito observado no AUX configurado e correlacionou a restauração ao pedido original. A recuperação continuou disponível após timeout do transcritor no cenário simulado. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - 2026-12-16 — teste_local: Na primeira aderência completa de S5, o cenário de persistência dos ciclos de áudio apareceu como falhou, sem a asserção de origem no relatório. A execução isolada no Windows passou. A causa não foi confirmada. (`test/interfaces/cli-registro-piloto-e2e.test.js`)
  - 2026-12-18 — teste_local: Pela CLI com transporte Jev e captura simulados, o JSONL correlacionou ajuste, silêncio, cancelamento e recusa pelo ID consultável. A abertura recusada encerrou antes de iniciar a captura. A falha de gravação após abrir o histórico preservou o ajuste simulado e produziu código 1. Passaram 46 testes focados. (`test/interfaces/cli-voz-piloto-e2e.test.js`)
  - 2026-12-23 — teste_local: Linhas v1 e v2 no mesmo JSONL, consultadas com a ACL do evento, em cadastro fictício (`test/integracoes/registro-troca-evento.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-24 — teste_local: A mesma operação historico_consultar_piloto atende CLI e TUI; a opção somente-leitura não altera o arquivo, conta linhas ilegíveis e omite as vencidas; Windows, Node 24 (`test/interfaces/tui-pedidos-voz.test.js`)
- **Critério de promoção:** Validar o registro e a consulta autorizada na rota supervisionada, do acionamento ao efeito ou recusa.
- **Próximo passo:** Conferir na execução autorizada a correlação entre acionamento, voz, desfecho e histórico, consultando o pedido pelo operador do evento.

### PILOTO-VOZ-CLI

- **Título:** Teste supervisionado de voz pela CLI com retorno simulado
- **Nível/andamento:** ci / concluido
- **Depende de:** PILOTO-DIAG-USB, PILOTO-PARAKEET-SIMULADO
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/voz/testar-voz-piloto.md](../especificacoes/aplicacao/casos/voz/testar-voz-piloto.md), [docs/especificacoes/dominio/voz/vinculo-entrada-computador.md](../especificacoes/dominio/voz/vinculo-entrada-computador.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/composicao/voz-piloto.js](../../src/composicao/voz-piloto.js), [src/integracoes/adapters/captura-usb-trecho.js](../../src/integracoes/adapters/captura-usb-trecho.js), [src/aplicacao/casos-de-uso/voz/testar-voz-piloto.js](../../src/aplicacao/casos-de-uso/voz/testar-voz-piloto.js)
- **Testes:** [test/interfaces/cli-voz-piloto-e2e.test.js](../../test/interfaces/cli-voz-piloto-e2e.test.js), [test/scripts/diagnostico-t2.test.js](../../test/scripts/diagnostico-t2.test.js), [test/integracoes/adapters/captura-usb-trecho.test.js](../../test/integracoes/adapters/captura-usb-trecho.test.js), [test/interfaces/cli-voz-entrada-vinculada-e2e.test.js](../../test/interfaces/cli-voz-entrada-vinculada-e2e.test.js), [test/interfaces/cli-voz-cadastro-e2e.test.js](../../test/interfaces/cli-voz-cadastro-e2e.test.js), [test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js](../../test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.test.js](../../test/aplicacao/casos-de-uso/voz/executar-pedido-pelo-laco.test.js), [test/aplicacao/casos-de-uso/voz/testar-voz-piloto.test.js](../../test/aplicacao/casos-de-uso/voz/testar-voz-piloto.test.js)
- **Critérios rastreados:** [VOZ-CLI-CAPTURA-AJUSTE](../especificacoes/aplicacao/piloto-voz-retorno.md#teste-supervisionado-do-microfone-na-cli), [CAPTURA-USB-PROCESSO](../especificacoes/interfaces/cli/especificacao.md#teste-de-voz-do-piloto), [DESFECHO-DE-VOZ-CORRELACIONADO](../especificacoes/aplicacao/piloto-voz-retorno.md#hist%C3%B3rico-da-invoca%C3%A7%C3%A3o-de-voz), [VOZ-CLI-COMISSIONAMENTO](../especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-voz-de-um-envio), [VOZ-CLI-ENTRADA-VINCULADA](../especificacoes/aplicacao/piloto-voz-retorno.md#teste-supervisionado-do-microfone-na-cli), [PILOTO-RECUSA-SEM-EVENTO](../especificacoes/harness-interpretacao.md#opera%C3%A7%C3%B5es-que-exigem-evento-definido)
- **Evidências:**
  - **VOZ-CLI-20-USB30-AUX10** · 2026-12-13 — teste_local: Pelo catálogo da CLI, a captura injetada na via 30 vinculada à entrada 20 passou pela transcrição e pela escolha Jev injetadas e ajustou o envio de teste ao AUX 10 de 50 a 55 pontos em memória. Os cenários de recusa não aplicaram ajuste. (`test/interfaces/cli-voz-piloto-e2e.test.js`)
  - 2026-12-16 — teste_local: O caso de uso de voz isolou a coordenação a partir da composição. A pré-carga malsucedida encerra antes da captura e do Jev. O fluxo aprovado conserva o ajuste observado da sessão simulada. (`test/interfaces/cli-voz-piloto-e2e.test.js`)
  - 2026-12-16 — teste_local: Executor simulado conferiu Python escolhido, caminho do worker, argumentos separados e término após ENOENT sem tentar outro executável. (`test/integracoes/adapters/captura-usb-trecho.test.js`)
  - 2026-12-18 — ci: A invocação pela CLI com captura, transcrição e interpretação simuladas passou em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1)) · revisão `5c769c91b990eabfd142c671fa7153851a7fcfb5`
  - 2026-12-20 — teste_local: Com captura e Jev injetados, a CLI realizou os dois efeitos esperados no simulador WebSocket e verificou a restauração em outra conexão. Revisão ou autorização inválida bloqueou captura. Escolha Jev de diminuir bloqueou conexão e escrita. (`test/interfaces/cli-voz-piloto-e2e.test.js`)
  - 2026-12-23 — teste_local: Sem --dispositivo e --api, testar-voz usou a entrada salva da pessoa com descoberta, captura, motor e Jev simulados; com os dois, a captura pedida ficou igual à anterior; Windows (`test/interfaces/cli-voz-entrada-vinculada-e2e.test.js`)
  - 2026-12-24 — teste_local: retorno comissionar-voz com o vínculo salvo, vínculo ausente, dispositivo ambíguo e opções explícitas, com descoberta, captura, motor, Jev e mesa simulados; nenhum dispositivo ou mesa física; Windows (`test/interfaces/cli-voz-entrada-vinculada-e2e.test.js`)
  - 2026-12-24 — teste_local: Portas falsas no teste de voz confirmaram o alvo autorizado, a recusa de escolhas divergentes e a ausência de captura com configuração inválida ou índice ausente. (`test/aplicacao/casos-de-uso/voz/testar-voz-piloto.test.js`)
- **Limitações:**
  - A CLI captura um trecho por invocação. O AUX, as fontes e as travas vêm do arquivo local do piloto; a via e o canal da mesa vêm dele quando --dispositivo e --api são informados, e do vínculo salvo quando omitidos (VOZ-VINCULO-ENTRADA-COMPUTADOR).
- **Critério de promoção:** Confirmar a suíte com o novo comando no CI em Windows e Linux.
- **Próximo passo:** Executar uma prova de voz em bancada com o par, firmware e valores autorizados, correlacionando escolha Jev, efeito e restauração (PU-01, PU-04, PU-19, PU-21). Manter comissionar-voz para a visita; o loop entra ao lado por seleção explícita (E5 de VOZ-LOOP-HARNESS, PU-31).

### TRANSCRICAO-MOTOR-REAL

- **Título:** Motor real de transcrição
- **Nível/andamento:** ci / proximo
- **Depende de:** TRANSCRICAO-PORTA
- **Especificação:** [docs/especificacoes/integracoes/transcritor-audio.md](../especificacoes/integracoes/transcritor-audio.md), [docs/especificacoes/integracoes/adapters/whisper.md](../especificacoes/integracoes/adapters/whisper.md), [docs/especificacoes/integracoes/adapters/parakeet.md](../especificacoes/integracoes/adapters/parakeet.md), [docs/especificacoes/aplicacao/casos/voz/transcrever-arquivo-local.md](../especificacoes/aplicacao/casos/voz/transcrever-arquivo-local.md)
- **Código:** [requirements-whisper.txt](../../requirements-whisper.txt), [src/aplicacao/casos-de-uso/voz/transcrever-arquivo-local.js](../../src/aplicacao/casos-de-uso/voz/transcrever-arquivo-local.js), [src/composicao/transcricao-local.js](../../src/composicao/transcricao-local.js), [src/integracoes/adapters/whisper-local.js](../../src/integracoes/adapters/whisper-local.js), [src/integracoes/adapters/whisper-worker.py](../../src/integracoes/adapters/whisper-worker.py)
- **Testes:** [test/interfaces/cli-whisper.test.js](../../test/interfaces/cli-whisper.test.js), [test/integracoes/test_whisper_worker.py](../../test/integracoes/test_whisper_worker.py)
- **Critérios rastreados:** [WAV-SINTETICO-NA-CLI](../especificacoes/integracoes/adapters/whisper.md#comando-operacional)
- **Evidências:**
  - 2026-12-07 — teste_local: A CLI passa WAV ao adapter pelo caso de uso e cobre recusa sem autorização, silêncio, erros do motor e prazo com subprocesso simulado (`test/interfaces/cli-whisper.test.js`)
  - 2026-12-07 — teste_local: CLI com Python 3.12, faster-whisper 1.2.1, PyAV 16.1.0 e modelo base em CPU no Windows: transcreveu a frase sintética em português e retornou sem_fala para WAV silencioso (`docs/especificacoes/integracoes/adapters/whisper.md`)
  - 2026-12-10 — teste_local: O caso de uso recebe leitor e transcritor pela composição. Os testes da CLI exercitam consentimento, envio dos bytes e falhas com subprocesso simulado. (`test/interfaces/cli-whisper.test.js`)
  - 2026-12-10 — teste_local: Ruff e 19 testes pytest passaram no Windows com Python 3.12.10. O worker processou WAVs sintéticos e exercitou modelo ausente, falhas e segmentação com motor substituído em teste. (`test/integracoes/test_whisper_worker.py`)
  - 2026-12-10 — teste_local: Ruff e 21 casos Python passaram no Windows. A composição enviou WAV mono sintético ao worker real e recebeu modelo_ausente. O caso estéreo retornou audio_invalido antes do modelo. (`test/integracoes/test_whisper_worker.py`)
  - 2026-12-10 — teste_local: Um segundo ensaio local com o modelo já instalado retornou sem_fala para um WAV mono sintético de silêncio a 16 kHz. A chamada levou cerca de 16,5 s incluindo a abertura do processo e o carregamento do modelo. (`src/composicao/transcricao-local.js`)
  - 2026-12-11 — teste_local: Whisper base local retornou transcrito em 11,291 s incluindo abertura e carregamento para uma frase sintética mono de 16 kHz. A saída distorceu a palavra violão. A amostra usa voz sintética inglesa lendo uma frase em português. (`src/composicao/transcricao-local.js`)
  - 2026-12-11 — teste_local: 21 testes Python passaram. A execução inicial por terminal sem stdin válido falhou nos dois processos filhos. Os testes de integração deram ao filho stdin DEVNULL. (`test/integracoes/test_whisper_worker.py`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, Ruff e os 21 testes do worker Python passaram em Windows e Linux. A CLI exercitou a porta com WAV sintético e o descarte de resposta tardia. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - 2026-12-11 — teste_local: Em Windows, Python 3.12.10, faster-whisper 1.2.1, Whisper base local CPU int8, a rota do worker transcreveu cinco frases sintetizadas em pt-BR e classificou silêncio como sem_fala. Em seis processos novos, medianas de 485 ms para abertura, 1950 ms para importação, 868 ms para carga e 1994 ms para inferência, com total mediana/p95 de 5230/15395 ms. Com modelo pré-carregado no ensaio, a inferência mediana/p95 foi de 1272/1503 ms. Três de cinco falas coincidiram após normalização nas duas condições. (`docs/avaliacoes.md#linha-de-base-sintética-da-transcrição-local`)
  - **PARAKEET-ONNX-LOCAL** · 2026-12-12 — teste_local: Localmente, o Parakeet pt-BR ONNX INT8 executou com Python 3.12.10 e ONNX Runtime 1.32.0 em CPU, com uma carga por sessão e o modelo configurável. A composição simulada está em PILOTO-PARAKEET-SIMULADO. (`docs/avaliacoes.md#medição-local-do-parakeet-no-piloto-simulado`)
  - **PARAKEET-T2-PIPE-SINTETICO** · 2026-12-12 — teste_local: O Parakeet local transcreveu o trecho sintético encaminhado pelo diagnóstico T2. Carga fria de aproximadamente 4102 ms e transcrição de 382 ms; a origem era uma fonte ASIO injetada. (`docs/avaliacoes.md#captura-t2`)
- **Limitações:**
  - Na CLI, o Whisper carrega o modelo a cada chamada. A CLI recebe WAV PCM16 mono de até 30 s a 16 ou 48 kHz.
  - A mediana de 5,23 s com processo novo excedeu a proposta T8 de 2 s para o fluxo todo. Mesmo com modelo pré-carregado, houve dois desvios de texto em cinco frases sintéticas.
- **Critério de promoção:** Medir captura e transcrição com o modelo escolhido no cenário T2 autorizado. Registrar latência e qualidade por etapa (PU-21).
- **Próximo passo:** Usar a base de latência do Parakeet pré-carregado para preparar a rodada T2 autorizada. Confirmar canal USB, trechos e latência da captura à transcrição (PU-21).

### TRANSCRICAO-PORTA

- **Título:** Porta de transcrição com motor fictício
- **Nível/andamento:** ci / proximo
- **Especificação:** [docs/especificacoes/integracoes/transcritor-audio.md](../especificacoes/integracoes/transcritor-audio.md), [docs/especificacoes/integracoes/adapters/whisper.md](../especificacoes/integracoes/adapters/whisper.md), [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/transcricao-porta.js](../../src/integracoes/transcricao-porta.js), [src/integracoes/transcricao-solicitacao.js](../../src/integracoes/transcricao-solicitacao.js)
- **Testes:** [test/integracoes/transcricao-porta.test.js](../../test/integracoes/transcricao-porta.test.js), [test/integracoes/transcricao-solicitacao.test.js](../../test/integracoes/transcricao-solicitacao.test.js), [test/integracoes/transcricao-harness-e2e.test.js](../../test/integracoes/transcricao-harness-e2e.test.js), [test/integracoes/transcricao-preflight-fila-e2e.test.js](../../test/integracoes/transcricao-preflight-fila-e2e.test.js), [test/aplicacao/composicao-escolha-comando-jev.test.js](../../test/aplicacao/composicao-escolha-comando-jev.test.js)
- **Critérios rastreados:** [DESCARTE-DE-TRANSCRICAO-TARDIA](../especificacoes/integracoes/transcritor-audio.md#porta-experimental-com-motor-injetado), [AUDIO-SIMULADO-ATE-REGISTRO](../especificacoes/aplicacao/piloto-voz-retorno.md#integra%C3%A7%C3%A3o-simulada-da-frase-%C3%A0-sess%C3%A3o)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-29 — teste_local: Consentimento antes do motor, silêncio, falha, cancelamento e origem inválida sem ação
  - 2026-12-10 — teste_local: Testes da porta verificaram cancelamento e descarte tardio. A rota CLI propagou o cancelamento durante o processamento de um WAV sintético e não publicou o texto tardio. (`test/interfaces/cli-whisper.test.js`)
  - 2026-12-11 — teste_local: Áudio sintético consentido passou pela porta, pela escolha Jev simulada e pelo ajuste do AUX configurado. Silêncio, falha, falta de consentimento e cancelamento geraram registro sem chamada ao provedor ou efeito adicional. (`test/aplicacao/composicao-escolha-comando-jev.test.js`)
  - **PORTA-COM-PARAKEET** · 2026-12-12 — teste_local: O novo adapter passou pela porta de transcrição com WAV sintético. O modelo reconheceu fala em português e classificou silêncio digital sem encaminhar ao Jev. (`docs/avaliacoes.md#medição-local-do-parakeet-no-piloto-simulado`)
  - **TRANSCRICAO-COM-ORIGEM-E-GERACAO** · 2026-12-12 — teste_local: A captura associou o WAV a via, pessoa e evento. Uma resposta de transcrição liberada após interrupção da geração foi descartada sem despacho. (`test/interfaces/piloto-parakeet-simulado-e2e.test.js`)
  - **PORTA-T2-USB-SIMULADO** · 2026-12-12 — teste_local: O WAV mono da fonte USB simulada passou pela porta com consentimento explícito. Perda, via divergente e WAV inválido foram barrados antes do motor. (`test/scripts/diagnostico-t2.test.js`)
- **Limitações:**
  - Valida presença do áudio, não formato nem qualidade; cancelamento não garante interromper o motor
- **Critério de promoção:** Validar a rota do piloto com Whisper e consentimento por pedido no CI; medir captura e transcrição no cenário T2 autorizado conforme PU-21.
- **Próximo passo:** Validar em T2 a origem da captura e a latência do trecho na rota exercitada com duas vias simuladas, com consentimento registrado (PU-21).

### VOZ-CADASTROS

- **Título:** Cadastros, vínculos e eventos por voz no loop do Jev
- **Nível/andamento:** simulado / proximo
- **Depende de:** INSTALACAO-VINCULO-ENTRADA, VOZ-EVENTO-PADRAO, VOZ-LOOP-HARNESS, PILOTO-REGISTRO
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: o Jev deve fazer o que a CLI e o terminal fazem.
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md), [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/dominio/instalacao/vinculo-entrada.md](../especificacoes/dominio/instalacao/vinculo-entrada.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md), [docs/especificacoes/aplicacao/casos/voz/executar-cadastro-voz.md](../especificacoes/aplicacao/casos/voz/executar-cadastro-voz.md), [docs/especificacoes/aplicacao/casos/voz/selecionar-candidatos-cadastro.md](../especificacoes/aplicacao/casos/voz/selecionar-candidatos-cadastro.md), [docs/especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md](../especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/voz/listar-candidatos-cadastro.md](../especificacoes/aplicacao/casos/voz/listar-candidatos-cadastro.md), [docs/especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md](../especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md)
- **Código:** [src/harness/candidatos-trecho.js](../../src/harness/candidatos-trecho.js), [src/aplicacao/casos-de-uso/voz/executar-cadastro-voz.js](../../src/aplicacao/casos-de-uso/voz/executar-cadastro-voz.js), [src/harness/contexto-cadastro.js](../../src/harness/contexto-cadastro.js), [src/integracoes/adapters/jev-cadastro.js](../../src/integracoes/adapters/jev-cadastro.js), [src/aplicacao/casos-de-uso/voz/selecionar-candidatos-cadastro.js](../../src/aplicacao/casos-de-uso/voz/selecionar-candidatos-cadastro.js), [src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js](../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js), [src/aplicacao/casos-de-uso/voz/apoio/identificador-cadastro.js](../../src/aplicacao/casos-de-uso/voz/apoio/identificador-cadastro.js), [src/composicao/voz-cadastro.js](../../src/composicao/voz-cadastro.js), [src/aplicacao/casos-de-uso/voz/listar-candidatos-cadastro.js](../../src/aplicacao/casos-de-uso/voz/listar-candidatos-cadastro.js), [src/aplicacao/casos-de-uso/voz/apoio/guarda-cadastro.js](../../src/aplicacao/casos-de-uso/voz/apoio/guarda-cadastro.js), [src/aplicacao/casos-de-uso/voz/apoio/parametros-locais-cadastro.js](../../src/aplicacao/casos-de-uso/voz/apoio/parametros-locais-cadastro.js), [src/aplicacao/casos-de-uso/voz/apoio/consultas-relacao.js](../../src/aplicacao/casos-de-uso/voz/apoio/consultas-relacao.js)
- **Testes:** [test/harness/declaracao-cadastro.test.js](../../test/harness/declaracao-cadastro.test.js), [test/aplicacao/executar-cadastro-voz.test.js](../../test/aplicacao/executar-cadastro-voz.test.js), [test/harness/cadastro-perguntas.test.js](../../test/harness/cadastro-perguntas.test.js), [test/aplicacao/selecionar-candidatos-cadastro.test.js](../../test/aplicacao/selecionar-candidatos-cadastro.test.js), [test/aplicacao/listar-candidatos-cadastro.test.js](../../test/aplicacao/listar-candidatos-cadastro.test.js), [test/integracoes/voz-candidatos-acl-e2e.test.js](../../test/integracoes/voz-candidatos-acl-e2e.test.js), [test/integracoes/voz-gestao-acl-e2e.test.js](../../test/integracoes/voz-gestao-acl-e2e.test.js), [test/interfaces/cli-voz-cadastro-e2e.test.js](../../test/interfaces/cli-voz-cadastro-e2e.test.js), [test/interfaces/cli-voz-evento-e2e.test.js](../../test/interfaces/cli-voz-evento-e2e.test.js), [test/interfaces/cli-voz-manutencao-e2e.test.js](../../test/interfaces/cli-voz-manutencao-e2e.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js), [test/interfaces/cli-voz-etapa-e2e.test.js](../../test/interfaces/cli-voz-etapa-e2e.test.js), [test/aplicacao/voz-etapa-parametros.test.js](../../test/aplicacao/voz-etapa-parametros.test.js), [test/integracoes/voz-etapa-criar-e2e.test.js](../../test/integracoes/voz-etapa-criar-e2e.test.js), [test/integracoes/voz-etapa-renomear-e2e.test.js](../../test/integracoes/voz-etapa-renomear-e2e.test.js), [test/integracoes/voz-conexao-portas-e2e.test.js](../../test/integracoes/voz-conexao-portas-e2e.test.js), [test/integracoes/voz-consultas-relacao-e2e.test.js](../../test/integracoes/voz-consultas-relacao-e2e.test.js)
- **Critérios rastreados:** [VOZ-CONEXAO-PORTAS](../especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md#conex%C3%A3o-entre-portas-por-voz--proposta), [VOZ-ETAPA-RENOMEAR](../especificacoes/harness-interpretacao.md#paridade-do-cat%C3%A1logo), [VOZ-ETAPA-CRIAR](../especificacoes/harness-interpretacao.md#paridade-do-cat%C3%A1logo), [VOZ-GESTAO-ACL](../especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md#concess%C3%A3o-e-revoga%C3%A7%C3%A3o-de-acl-por-voz), [VOZ-CONSULTA-CAMPOS](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-do-cadastro-por-voz), [VOZ-CONSULTA-RELACAO](../especificacoes/harness-interpretacao.md#consultas-de-rela%C3%A7%C3%B5es-por-voz), [VOZ-CONFIRMACAO-ADMIN](../especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md#confirma%C3%A7%C3%A3o-de-a%C3%A7%C3%A3o-administrativa-por-voz), [C1-DECLARACAO-CADASTRO](../especificacoes/harness-interpretacao.md#declara%C3%A7%C3%A3o-no-harness-e-candidatos-de-trecho), [VOZ-CADASTRO-DESFECHOS](../especificacoes/dominio/analise/registro-operacional.md#desfechos-do-cadastro-por-voz), [VOZ-CADASTRO-SEM-REGISTRO](../especificacoes/dominio/analise/registro-operacional.md#desfechos-do-cadastro-por-voz), [C3-CONTEXTO-LOCAL](../especificacoes/harness-interpretacao.md#contexto-local-do-cadastro), [C3-PERGUNTAS-FECHADAS](../especificacoes/integracoes/adapters/jev.md#perguntas-dos-cadastros-por-voz), [VOZ-CADASTRO-ATOR-ACL](../especificacoes/harness-interpretacao.md#ator-e-candidatos-por-voz), [VOZ-CADASTRO-ONDA1](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-do-cadastro-por-voz), [VOZ-CADASTRO-RECUSAS](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-do-cadastro-por-voz), [VOZ-CADASTRO-EVENTO-PADRAO](../especificacoes/dominio/analise/registro-operacional.md#cadastro-sem-evento-atual), [VOZ-EVENTO-SELECIONAR-ENCERRAR](../especificacoes/harness-interpretacao.md#selecionar-e-encerrar-evento-por-voz), [VOZ-CADASTRO-GUARDA](../especificacoes/harness-interpretacao.md#guarda-da-frase-do-cadastro), [VOZ-EVENTO-CRIAR](../especificacoes/harness-interpretacao.md#criar-evento-por-voz), [VOZ-MANUTENCAO](../especificacoes/harness-interpretacao.md#manuten%C3%A7%C3%A3o-por-voz), [VOZ-CARREGA-ETAPA](../especificacoes/aplicacao/casos/voz/executar-acao-cadastro.md#crit%C3%A9rios-de-aceite), [VOZ-EXPLICA-TROCA-NAO-CONFIRMADA](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa), [VOZ-ESCALA-E-VINCULOS](../especificacoes/harness-interpretacao.md#escala-de-evento-por-voz), [VOZ-VINCULOS-PESSOA-EQUIPE](../especificacoes/harness-interpretacao.md#v%C3%ADnculos-por-voz)
- **Evidências:**
  - 2026-12-23 — teste_local: C1 em simulação: declaração de cadastro com origens e candidatos de trecho sobre registro fictício; valor fora da transcrição, parâmetro local e falta de candidatos não geram escrita, e a autorização negada não chama o executor; provedor simulado, nenhuma chamada paga (`test/harness/declaracao-cadastro.test.js`)
  - 2026-12-26 — teste_local: No Windows com Node 24.21.0, o teste simulou recusa na primeira ação e conferiu que ações posteriores ficam pendentes, inclusive diante de alvos distintos. A continuação após falha ainda não está implementada. (`test/aplicacao/executar-cadastro-voz.test.js`)
  - 2026-12-26 — teste_local: No Windows com Node 24.21.0, 222 testes focados passaram em sequência, com captura, intérprete e mesa simulados. A confirmação de exclusão foi vinculada à via, operação e parâmetros; ausência, recusa, falha na apresentação, cancelamento ou revogação impediram o despacho. A paginação testou conflito e ambiguidade entre páginas sem escrita. Cadastro e exclusão de papel e exclusão de evento permanecem bloqueados; sua presença recusa o plano inteiro antes do primeiro efeito enquanto a política de ACL não estiver definida. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-26 — teste_local: No Windows com Node 24.21.0, uma bateria sequencial de 416 testes de voz, ACL e interfaces passou, com captura, transcrição, provedor e mesa simulados. Incluiu confirmação administrativa pela via de origem, revogação e alteração de contexto, consultas filtradas por permissão de campo e configuração de conexão sem acessar mesa física. Não comprova a suíte completa nem o CI. (`test/interfaces/cli-voz-manutencao-e2e.test.js`)
  - 2026-12-27 — teste_local: Em Windows com Node 24.21.0, uma bateria sequencial de 89 testes de ACL, candidatos e harness passou em simulação; inclui ator de entrada isolado, concessão e revogação pela ACL com confirmação, filtro de campos e de resultados, e compatibilidade tipada de referência no resolvedor e adapter. A integração do ator de entrada ao residente, a suíte completa e o CI continuam pendentes. (`test/integracoes/voz-gestao-acl-e2e.test.js`)
  - 2026-12-23 — teste_local: C4 em simulação: os quatro desfechos gravados em JSONL e consultados com a ACL, com executor injetado e cadastro fictício; sem registro disponível o executor não é chamado; nomes não entram na linha (`test/aplicacao/executar-cadastro-voz.test.js`)
  - 2026-12-23 — teste_local: C3 em simulação: perguntas Choice e Noul sobre candidatos locais, transporte Jev sobre fetch falso e registros fictícios; a frase de exemplo vira três ações em ordem; homônimo vira duvida; opção fora da tabela, Noul inválido, trecho inventado e referência a ação inválida não geram escrita; o corpo não leva ID local nem nome não citado; nenhuma chamada paga (`test/harness/cadastro-perguntas.test.js`)
  - 2026-12-23 — teste_local: C2 em simulação: ator da via capturada, operações e candidatos pela ACL dos perfis iniciais e do evento padrão, JSON temporário (`test/aplicacao/selecionar-candidatos-cadastro.test.js`)
  - 2026-12-23 — teste_local: C5 em simulação, pela CLI com captura, transcrição e Jev falsos e JSON temporário: a frase de exemplo grava pessoa, equipamento e vínculo, consultados pela CLI em outro processo; sem concessão, registro ou limites não há envio nem escrita; homônimo, entrada ocupada, frase sem o nome, falha no meio e perda de confirmação conferidos; nenhuma chamada paga, mesa ou áudio real (`test/interfaces/cli-voz-cadastro-e2e.test.js`)
  - 2026-12-23 — teste_local: PU-33 em simulação: sem evento o cadastro grava, registra o contexto evento-padrao com pessoa e canal, sem evento na lista; falha de leitura, evento não encontrado e histórico sem escrita negam antes da captura (`test/interfaces/cli-voz-cadastro-e2e.test.js`)
  - 2026-12-23 — teste_local: C6 em simulação, pela CLI com captura, transcrição e Jev falsos e JSON temporário: selecionar e encerrar evento com IDs exatos; ambiguidade, falta de verbo, negação, número não usado, ACL e evento sem operador não gravam (`test/interfaces/cli-voz-evento-e2e.test.js`)
  - 2026-12-23 — teste_local: C6 em simulação: a cantata grava em ordem evento, equipamentos, vínculo, pessoa, participantes e usos, com perfis no evento novo e sem selecionar; seleção sem operador recusada com explicação; falha no meio mantém o gravado; operador de mesa, evento existente, homônimo e ACL recusados (`test/interfaces/cli-voz-evento-e2e.test.js`)
  - 2026-12-23 — teste_local: C7 em simulação, pela CLI com captura, transcrição e Jev falsos: alterar e inativar pessoa e equipamento, trocar e remover vínculo, com estado exato; por operação, recusa por ACL e por ambiguidade sem gravação (`test/interfaces/cli-voz-manutencao-e2e.test.js`)
  - 2026-12-24 — teste_local: Residente pela CLI com --cadastro true sobre arquivos WAV, motor e Jev falsos, JSON temporário e mesa simulada: cadastro gravado com o ator da via, recusa sem concessão, dúvida, confiança baixa e resposta inválida sem efeito, pedido de som na mesa e trecho na fila invalidado por troca de evento ou inativação; Windows (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-24 — teste_local: PU-59 em simulação pela CLI e pelo laço, com Jev falso e JSON temporário. Escala e usos no evento dito ou atual, inclusive IDs próprios, com recusa sem escrita por ACL, perfil administrador, pessoa ou uso ausente, uso ambíguo, falta de evento atual e contexto obsoleto. Cantata com 23 chamadas antes e depois, de 16 para 24 opções de operação por rodada e de 3491 para 3587 opções somadas. (`test/interfaces/cli-voz-evento-e2e.test.js`)
  - 2026-12-24 — teste_local: Vínculos individuais em simulação pela CLI, com Jev falso e JSON temporário. As seis operações gravam e retiram os vínculos esperados. Repetição e perfil administrador são recusados sem escrita. A ACL oferece somente a operação concedida ao músico. (`test/interfaces/cli-voz-manutencao-e2e.test.js`)
  - 2026-12-29 — teste_local: Criação de etapa em simulação pela CLI e pelo laço com Jev falso e JSON temporário: destino explícito, recusa sem concessão ou evento resolvido, privacidade da projeção, revisão alterada, origem obsoleta e revogação no limite da escrita. A referência à etapa nova é recusada para evitar troca de homônima em outro evento. (`test/integracoes/voz-etapa-criar-e2e.test.js`)
  - 2026-12-30 — teste_local: Consultas de evento atual, etapas, datas, entradas, retornos, conexões e ficha de pessoa em simulação, com Jev falso e JSON temporário: resposta só com o autorizado, recusa antes de ler sem as leituras exigidas, seção sem leitura omitida e divulgação impedida quando o acesso muda. Nada consultado vai ao provedor ou ao histórico. (`test/integracoes/voz-consultas-relacao-e2e.test.js`)
- **Limitações:**
  - A declaração e a conferência de trechos em projetar-catalogo, schema-parametro, validar-semantica-lote e planejar-retorno-texto são rastreadas nas entregas donas dos arquivos: HARNESS-PREFLIGHT, HARNESS-SEMANTICA e JEV-CHOICE-ACOES
  - A disponibilidade é conferida antes de executar; uma falha posterior de gravação mantém o efeito e informa falha_registro
  - As mudanças de C3 em porta, adapter, transporte, preflight, laço e projeção são rastreadas nas entregas donas dos arquivos: VOZ-LOOP-HARNESS, JEV-TRANSPORTE, HARNESS-PREFLIGHT e JEV-CHOICE-ACOES
  - Nenhum executável compõe o contexto de cadastro; a consulta e o filtro dos cadastros por ACL, o rótulo do equipamento com o nome de quem o usa e o nome duplicado são das etapas C2 e C5
  - A referência ao item de uma ação anterior chega ao preflight como posição; a troca pelo ID criado na execução é da C5
  - Os limiares do Noul e a confiança mínima não têm valor definido (PU-30); sem limiares, todo parâmetro de trecho resulta em duvida
  - Parâmetro opcional de trecho é omitido quando Noul e Choice concordam que não foi informado
  - O preflight gera os trechos com os limites padrão; um laço configurado com mais de 6 palavras por trecho teria o excedente recusado
  - A paginação de trechos não elimina o limite de 64 KiB por requisição; falta segmentação segura para pedidos maiores
  - A confirmação por ação cobre o conjunto administrativo explicitamente declarado, incluindo concessão e revogação de ACL; há outras operações administrativas ainda sem exposição por voz. Comandos de cadastro e som continuam em pedidos separados
  - Consultas por voz retornam somente campos autorizados individualmente, escritos na tela e sem fala sintetizada. Patch, conexão de rede, configurações, ACL, histórico, detalhe de etapa, itens inativos nas listagens e leituras da mesa ainda não têm paridade. Além do administrador, nenhum perfil inicial recebe as leituras; a formulação das perguntas não foi avaliada com o provedor real
  - Após recusa comprovadamente sem efeito, o laço continua ações sem dependência técnica explícita e deixa pendentes as dependentes. Cancelamento, contexto obsoleto, falha de confirmação ou resultado desconhecido interrompem; dependências semânticas não são inferidas
  - A CLI usa o JSON; vínculo de entrada não existe no banco SQLite
  - Os limites da PU-30 vêm de SOUNDCRAFT_VOZ_NOUL_SIM, SOUNDCRAFT_VOZ_NOUL_NAO, SOUNDCRAFT_VOZ_CONFIANCA_MINIMA, sem padrão; prazo por chamada 5000 ms (--prazo-ms) e 64 KiB por requisição
  - tipo de equipamento por voz só microfone e instrumento; porta e função de áudio de fone, mesa e tipos cadastrados sem regra definida
  - No residente, a origem e a ACL são revalidadas pela entrada configurada; a entrada administrativa usa a política configurada para qualquer evento. O teste do piloto ainda tem configuração própria de pessoa e AUX
  - A exposição em catalogo-gestao-cadastros, o parâmetro cadastro em catalogo-operacoes-piloto e cli-piloto, lerRevisoes em composicao-contexto-acl e o ID da mesa em acesso-mesa-json são rastreados nas entregas donas dos arquivos
  - No evento padrão o cadastro por voz é registrado no contexto evento-padrao (PU-33); os ajustes de mesa e os comandos do piloto continuam sem registro sem evento
  - A voz permite alterar papéis, criar, alterar e excluir equipes, alterar eventos, reativar pessoas e equipamentos e configurar a conexão da mesa. Cadastrar ou excluir papel e excluir evento continuam recusados pela política pendente. As ações administrativas declaradas exigem confirmação na escuta residente; retorno testar-voz não tem confirmação interativa e as recusa. Um pedido é de ajuste ou de cadastro, não dos dois. Edição de portas, desconexão de portas, vínculos em lote, evento_definir_papeis e escrita de ocorrências continuam fora da voz. A vista de pedidos no terminal (C8) é só leitura e foi provada em teste local (test/interfaces/tui-pedidos-voz.test.js)
  - Candidatos de trechos podem ser paginados; frases maiores usam trechos de até 4 palavras e permanecem sujeitas aos limites de bytes por chamada
  - Um papel por participante no pedido (PU-59); o papel de administrador exige a permissão própria; equipe do evento não existe (PU-42).
  - O canal da medusa não é representado: o canal dito fica só no uso do equipamento, e nada impede o provedor de propor um vínculo com esse número
  - A guarda de negação, número e verbo é uma lista local de palavras em pt-BR, não avaliada com fala real; número escrito junto a letras não conta
  - Plano longo: a cantata simulada usa 23 chamadas ao provedor com 24 opções de operação por rodada e 3587 opções somadas, sem prazo total nem custo definidos (PU-30). A fala contínua é transcrita em blocos; o pedido permanece sujeito ao limite de bytes por chamada e à capacidade da fila
  - No residente, o cadastro depende da escolha fechada do tipo do pedido, não avaliada com o provedor real
  - A criação e a renomeação de etapa por voz exigem evento identificado; a etapa criada não é oferecida como referência posterior e a exclusão segue pendente. A renomeação usa a sintaxe conservadora do contrato. O banco SQLite experimental não compõe todas as portas do laço de cadastro, e a revalidação em transação aninhada não foi comprovada.
- **Critério de promoção:** Para ci: execução verde em Windows e Linux com os cenários de C1 a C7. Antes de uso real: avaliação de trechos e nomes em pt-BR (C10), PU-30 e autorização para a chamada ao provedor.
- **Próximo passo:** Projetar e implementar a conexão explícita de duas portas por voz conforme a proposta no contrato da ação, incluindo concessões de leitura, confirmação e revalidação sob a trava JSON; destino nos arquivos existentes de catálogo, ACL, candidatos, executor, caso de uso e adapter de conexões. Completar a qualidade da revisão. Concluir a paridade com CLI e TUI; a leitura da mesa por voz está em VOZ-LEITURA-MESA; conferir as decisões vigentes sobre concessões e trava de escalada (PU-35). Ampliar a segmentação de pedidos além do limite de bytes, suportar pedidos mistos e comprovar dependências antes de continuar ações independentes. Avaliar trechos e guarda com corpus fictício e provedor somente com autorização.

### VOZ-COMANDO-LONGO

- **Título:** Preparação do evento em um único comando de voz
- **Nível/andamento:** proposto / proximo
- **Depende de:** CADASTRO-APELIDOS-CONJUNTOS, VOZ-CADASTROS
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: registrar as quatro entregas do M7, nesta ordem.
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/casos/voz/executar-cadastro-voz.md](../especificacoes/aplicacao/casos/voz/executar-cadastro-voz.md)
- **Limitações:**
  - O laço atual faz duas chamadas por ação mais uma; a frase de referência do usuário, com cerca de 15 ações, exige perto de 32, e uma dúvida descarta o pedido inteiro
  - A guarda da frase confere se o número dito foi usado, não em qual equipamento: um canal da medusa pode virar canal ou entrada da mesa
  - A guarda não percebe pessoa e equipamento trocados entre partes da frase nem pessoa omitida
  - Quem fala não é candidato quando se refere a si sem dizer o nome, e o papel dito, como pastor, não leva à pessoa
  - Selecionar o evento antes de incluir quem fala na escala pode negar as ações seguintes
  - O retorno do conjunto exige pergunta sempre (PU-66); a forma da pergunta por voz, individual ou reunida, será definida aqui
- **Próximo passo:** Projetar a divisão local da frase em partes sem perda de palavras, as perguntas agrupadas por parte ao Jev e a conferência do plano inteiro antes de gravar, com resumo, pendências e seleção do evento por último. Começar pelas correções locais: nome completo, quem fala e bloqueio do canal da medusa. Usar a frase do culto de domingo e suas variações como cenário, com Jev simulado.

### VOZ-CONFERE-NIVEL

- **Título:** Conferência de nível e mute com a frase dita
- **Nível/andamento:** simulado / pausado
- **Depende de:** VOZ-LOOP-HARNESS, VOZ-LEITURA-MESA
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: conferir volume e mute com a frase, junto da proteção das perguntas.
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md)
- **Código:** [src/harness/valores-nivel.js](../../src/harness/valores-nivel.js)
- **Testes:** [test/harness/valores-nivel.test.js](../../test/harness/valores-nivel.test.js), [test/integracoes/voz-laco-piloto-e2e.test.js](../../test/integracoes/voz-laco-piloto-e2e.test.js), [test/harness/regras-de-voz-geradas.test.js](../../test/harness/regras-de-voz-geradas.test.js)
- **Critérios rastreados:** [NIVEL-MUTE-CONFERIDO](../especificacoes/harness-interpretacao.md#n%C3%ADvel-e-mute-por-voz)
- **Evidências:**
  - 2026-12-30 — teste_local: Intérprete falso devolvendo canal, destino, sentido, valor ou ação errados: dúvida, zero leituras e zero escritas na mesa simulada; o plano igual ao dito escreve o valor exato. (`test/integracoes/voz-laco-piloto-e2e.test.js`)
  - 2027-01-01 — teste_local: Regra conferida com entradas geradas: 300 por execução, 36 sementes sem falha e quebras propositais detectadas. (`test/harness/regras-de-voz-geradas.test.js`)
- **Limitações:**
  - Recusa paráfrases sem verbo conhecido, conjuntos como "todos", negações e condições
  - As formas não foram avaliadas com fala real nem com o Jev
  - Nome transcrito como outro nome cadastrado continua passando
- **Critério de promoção:** Para ci: execução verde em Windows e Linux com os cenários NIVEL-MUTE-CONFERIDO.
- **Próximo passo:** Medir com frases reais e autorização quantos pedidos válidos são recusados; depois, atualizar o corpus rotulado para o laço atual com respostas erradas de propósito.

### VOZ-DETECTOR-SILERO

- **Título:** Detector de fala Silero como opção, comparado com o limiar automático
- **Nível/andamento:** proposto / pausado
- **Depende de:** VOZ-PALAVRA-DE-AVISO
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: deixar a opção registrada enquanto testa na mesa a versão atual.
- **Especificação:** [docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md)
- **Limitações:**
  - As medidas publicadas são de outros áudios; nada foi medido neste projeto
  - Não separa canto de fala
  - O estado interno do detector precisa ser independente por microfone
- **Próximo passo:** Aguardar o teste na mesa do detector atual com limiar automático e perfil adaptativo. Com o resultado e gravações autorizadas, decidir se implementa a opção e a comparação, incluindo Parakeet INT8 e completo.

### VOZ-GRAVACAO-AVALIACAO

- **Título:** Gravação opcional de áudio, revisão e avaliação da voz
- **Nível/andamento:** simulado / pausado
- **Depende de:** VOZ-PALAVRA-DE-AVISO, VOZ-REGISTRO-COMANDOS
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: escrever a melhoria de gravação de áudio e do registro dos comandos identificados, com o que falhou ou deu certo.
- **Especificação:** [docs/especificacoes/aplicacao/avaliacao-comandos-voz.md](../especificacoes/aplicacao/avaliacao-comandos-voz.md), [docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md)
- **Código:** [src/dominio/analise/gravacao-voz.js](../../src/dominio/analise/gravacao-voz.js), [src/dominio/analise/avaliacao-gravacoes.js](../../src/dominio/analise/avaliacao-gravacoes.js), [src/aplicacao/casos-de-uso/voz/gravar-escuta.js](../../src/aplicacao/casos-de-uso/voz/gravar-escuta.js), [src/aplicacao/casos-de-uso/voz/avaliar-gravacoes.js](../../src/aplicacao/casos-de-uso/voz/avaliar-gravacoes.js), [src/integracoes/gravacoes-voz-locais.js](../../src/integracoes/gravacoes-voz-locais.js), [src/composicao/gravacoes-voz.js](../../src/composicao/gravacoes-voz.js), [src/composicao/portas-gravacoes-voz.js](../../src/composicao/portas-gravacoes-voz.js), [src/composicao/avaliacao-gravacoes-voz.js](../../src/composicao/avaliacao-gravacoes-voz.js), [src/interfaces/tui/gravacao-texto.js](../../src/interfaces/tui/gravacao-texto.js)
- **Testes:** [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/aplicacao/operacoes-registro-voz.test.js](../../test/aplicacao/operacoes-registro-voz.test.js), [test/interfaces/tui-dados-voz.test.js](../../test/interfaces/tui-dados-voz.test.js), [test/composicao/avaliacao-gravacoes-voz.test.js](../../test/composicao/avaliacao-gravacoes-voz.test.js), [test/aplicacao/casos-de-uso/voz/gravar-escuta.test.js](../../test/aplicacao/casos-de-uso/voz/gravar-escuta.test.js), [test/integracoes/gravacoes-voz-locais.test.js](../../test/integracoes/gravacoes-voz-locais.test.js), [test/aplicacao/casos-de-uso/voz/avaliar-gravacoes.test.js](../../test/aplicacao/casos-de-uso/voz/avaliar-gravacoes.test.js), [test/dominio/avaliacao-gravacoes.test.js](../../test/dominio/avaliacao-gravacoes.test.js), [test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js](../../test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js)
- **Critérios rastreados:** [GRAVACAO-TEXTO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-DESLIGADA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-PEDIDOS](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-CONSENTIMENTO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-NAO-ATRAPALHA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-LIMITES](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-LOCAL](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [GRAVACAO-REVISAO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [AVALIACAO-OFFLINE](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-31 — teste_local: Escuta simulada com áudio sintético: só a voz de quem concordou vai ao disco, por pedido ou por sessão, e sem consentimento o áudio recusa antes de abrir o microfone. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-31 — teste_local: Revogação e troca de pessoa no meio, disco com falha ou preso, tempo, parada e falta de espaço encerram a gravação sem parar a escuta. (`test/aplicacao/casos-de-uso/voz/gravar-escuta.test.js`)
- **Limitações:**
  - O consentimento de quem usa o microfone não cobre quem está perto
  - Os arquivos não têm criptografia própria
  - Só com áudio sintético e transcrição falsa: nenhuma voz real foi gravada nem avaliada
  - Prazo de 30 dias, limite de 2 GB e quem consente seguem a recomendação, até a confirmação do usuário
- **Critério de promoção:** Para ci: execução verde em Windows e Linux com os cenários GRAVACAO e AVALIACAO-OFFLINE.
- **Próximo passo:** Confirmar PU-69 e PU-70; depois gravar uma escuta real curta de quem concordou e revisar.

### VOZ-LEITURA-MESA

- **Título:** Leitura da mesa por voz
- **Nível/andamento:** simulado / pausado
- **Depende de:** VOZ-LOOP-HARNESS, VOZ-PALAVRA-DE-AVISO, SOUNDCRAFT-PORTA-OPERACOES, SOUNDCRAFT-CONTROLES-MESA
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: contrato da leitura da mesa por voz.
- **Especificação:** [docs/especificacoes/aplicacao/leitura-mesa-voz.md](../especificacoes/aplicacao/leitura-mesa-voz.md), [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/casos/mesa/consultar-nivel.md](../especificacoes/aplicacao/casos/mesa/consultar-nivel.md), [docs/especificacoes/aplicacao/casos/voz/consultar-mesa-por-voz.md](../especificacoes/aplicacao/casos/voz/consultar-mesa-por-voz.md)
- **Código:** [src/dominio/mesa/consulta-nivel.js](../../src/dominio/mesa/consulta-nivel.js), [src/aplicacao/casos-de-uso/mesa/consultar-nivel.js](../../src/aplicacao/casos-de-uso/mesa/consultar-nivel.js), [src/harness/perguntas-mesa.js](../../src/harness/perguntas-mesa.js), [src/aplicacao/casos-de-uso/voz/consultar-mesa-por-voz.js](../../src/aplicacao/casos-de-uso/voz/consultar-mesa-por-voz.js), [src/aplicacao/casos-de-uso/voz/apoio/frase-da-leitura.js](../../src/aplicacao/casos-de-uso/voz/apoio/frase-da-leitura.js), [src/composicao/leitura-mesa-voz.js](../../src/composicao/leitura-mesa-voz.js)
- **Testes:** [test/harness/perguntas-mesa.test.js](../../test/harness/perguntas-mesa.test.js), [test/interfaces/cli-mesa-consultar-nivel-e2e.test.js](../../test/interfaces/cli-mesa-consultar-nivel-e2e.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/aplicacao/consultar-mesa-por-voz.test.js](../../test/aplicacao/consultar-mesa-por-voz.test.js), [test/interfaces/tui-mesa.test.js](../../test/interfaces/tui-mesa.test.js), [test/integracoes/porta-mesa-somente-leitura.test.js](../../test/integracoes/porta-mesa-somente-leitura.test.js)
- **Critérios rastreados:** [LEITURA-MESA-NIVEL](../especificacoes/aplicacao/leitura-mesa-voz.md#consulta-de-n%C3%ADvel-e-mute), [LEITURA-MESA-FORMAS](../especificacoes/aplicacao/leitura-mesa-voz.md#reconhecimento-da-pergunta), [LEITURA-MESA-SEM-AJUSTE](../especificacoes/aplicacao/leitura-mesa-voz.md#pergunta-que-n%C3%A3o-%C3%A9-reconhecida), [LEITURA-MESA-PEDIDO-COM-INTERROGACAO](../especificacoes/aplicacao/leitura-mesa-voz.md#pergunta-que-n%C3%A3o-%C3%A9-reconhecida), [LEITURA-MESA-ACESSO](../especificacoes/aplicacao/leitura-mesa-voz.md#fluxo), [LEITURA-MESA-PERFIS](../especificacoes/aplicacao/leitura-mesa-voz.md#autoriza%C3%A7%C3%A3o), [LEITURA-MESA-HISTORICO](../especificacoes/aplicacao/leitura-mesa-voz.md#resposta), [LEITURA-MESA-REAL](../especificacoes/aplicacao/leitura-mesa-voz.md#mesa-f%C3%ADsica)
- **Evidências:**
  - 2026-12-30 — teste_local: Perguntas de ponta a ponta com WAV sintético e mesa simulada: resposta exata, zero chamadas ao provedor e zero mensagens de escrita; recusas por perfil sem abrir conexão; histórico sem valores. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-30 — teste_local: Perguntas pela composição da escuta real, com só o transporte desviado ao simulador: nível, mute, compressor, ganho e grupos de mute lidos, zero comandos e conexão alterada sem valores. Revisão independente de arquitetura e de qualidade em 30/12/2026, com os achados corrigidos. Nenhuma mesa física foi acessada. (`test/interfaces/cli-voz-residente-e2e.test.js`)
- **Limitações:**
  - Responde na tela, sem fala sintetizada, e não diz se há som
  - As formas são um recorte de frases não avaliado com fala real
  - Na escuta, as perguntas leem a mesa física cadastrada, só leitura (autorizado em 30/12/2026); ainda não foram executadas em uma Ui24R. O ajuste por voz na mesa física continua recusado
  - A porta de leitura da escuta fica em src/composicao/portas-mesa.js, rastreada na entrega dona do arquivo
  - Instalação com ACL já alterada não recebe as permissões do dirigente: o administrador as concede
- **Critério de promoção:** Para ci: execução verde em Windows e Linux com os cenários LEITURA-MESA. Para fisico: autorização do usuário e leitura comparada com o que a mesa mostra.
- **Próximo passo:** Com a Ui24R disponível, rodar voz escutar, fazer uma pergunta de cada família e comparar a resposta com o que a mesa mostra. Avaliar as formas com frases reais.

### VOZ-ORIGEM

- **Título:** Voz pelo USB da mesa segue quem usa o microfone no evento
- **Nível/andamento:** simulado / proximo
- **Depende de:** CAPTURA-AUDIO, PERSIST-EVENTOS, VOZ-VINCULO-ENTRADA-COMPUTADOR, ACL-UNICA, VOZ-PALAVRA-DE-AVISO
- **Especificação:** [docs/especificacoes/dominio/voz/origem-voz.md](../especificacoes/dominio/voz/origem-voz.md), [docs/especificacoes/dominio/voz/origem-microfone-mesa.md](../especificacoes/dominio/voz/origem-microfone-mesa.md), [docs/avaliacoes.md](../avaliacoes.md), [docs/especificacoes/dominio/voz/entrada-usb-mesa.md](../especificacoes/dominio/voz/entrada-usb-mesa.md), [docs/especificacoes/aplicacao/casos/voz/consultar-entrada-usb-mesa.md](../especificacoes/aplicacao/casos/voz/consultar-entrada-usb-mesa.md)
- **Código:** [src/dominio/voz/entrada-usb-mesa.js](../../src/dominio/voz/entrada-usb-mesa.js), [src/aplicacao/casos-de-uso/voz/consultar-entrada-usb-mesa.js](../../src/aplicacao/casos-de-uso/voz/consultar-entrada-usb-mesa.js)
- **Testes:** [test/dominio/voz/entrada-usb-mesa.test.js](../../test/dominio/voz/entrada-usb-mesa.test.js), [test/aplicacao/casos-de-uso/voz/consultar-entrada-usb-mesa.test.js](../../test/aplicacao/casos-de-uso/voz/consultar-entrada-usb-mesa.test.js)
- **Critérios rastreados:** [USB-MESA-CADASTRO](../especificacoes/dominio/voz/entrada-usb-mesa.md#crit%C3%A9rios-de-aceite), [USB-MESA-VIA](../especificacoes/dominio/voz/entrada-usb-mesa.md#crit%C3%A9rios-de-aceite), [ORIGEM-SEM-PESSOA](../especificacoes/dominio/voz/origem-microfone-mesa.md#crit%C3%A9rios-de-aceite), [ORIGEM-SEGUE-MICROFONE](../especificacoes/dominio/voz/origem-microfone-mesa.md#crit%C3%A9rios-de-aceite), [ORIGEM-FIXA](../especificacoes/dominio/voz/origem-microfone-mesa.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-24 — teste_local: Com captura e interpretação simuladas, a troca de usuário durante o pedido descartou o efeito antigo. Na mesma captura a mesa simulada recebeu apenas a escrita no AUX da pessoa nova. (`test/interfaces/cli-voz-residente-e2e.test.js`)
- **Limitações:**
  - A atribuição do microfone não autentica quem fala
  - Só as entradas 19 e 20 tiveram a via USB medida (T2); as demais seguem o manual
  - A mesma fala captada por dois microfones vizinhos pode gerar dois pedidos, um por pessoa; a medição e a regra ficam para o ensaio
- **Critério de promoção:** Executar os critérios do USB da mesa e das origens no CI da revisão e medir o comportamento na instalação.
- **Próximo passo:** Conferir o dispositivo e as vias da Ui24R no ensaio autorizado, incluindo a troca de uso durante a escuta.

### VOZ-PALAVRA-DE-AVISO

- **Título:** Escuta contínua dos microfones com palavra de aviso configurável
- **Nível/andamento:** simulado / proximo
- **Depende de:** CAPTURA-AUDIO, VOZ-VINCULO-ENTRADA-COMPUTADOR, VOZ-LOOP-HARNESS
- **Especificação:** [docs/especificacoes/dominio/voz/origem-voz.md](../especificacoes/dominio/voz/origem-voz.md), [docs/avaliacoes.md](../avaliacoes.md), [docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md), [docs/especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md](../especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md), [docs/especificacoes/integracoes/adapters/jev.md](../especificacoes/integracoes/adapters/jev.md), [docs/especificacoes/dominio/voz/configuracao-servico-voz.md](../especificacoes/dominio/voz/configuracao-servico-voz.md), [docs/especificacoes/dominio/instalacao/configuracoes-instalacao.md](../especificacoes/dominio/instalacao/configuracoes-instalacao.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/interfaces/tui/especificacao.md](../especificacoes/interfaces/tui/especificacao.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-alcance.js](../../src/integracoes/adapters/soundcraft-ui-alcance.js), [src/dominio/voz/palavra-de-aviso.js](../../src/dominio/voz/palavra-de-aviso.js), [src/integracoes/palavra-aviso-json.js](../../src/integracoes/palavra-aviso-json.js), [src/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.js](../../src/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.js), [src/dominio/voz/detector-de-fala.js](../../src/dominio/voz/detector-de-fala.js), [src/composicao/voz-residente.js](../../src/composicao/voz-residente.js), [src/integracoes/captura-arquivos-wav.js](../../src/integracoes/captura-arquivos-wav.js), [src/aplicacao/operacoes/catalogo-voz-residente.js](../../src/aplicacao/operacoes/catalogo-voz-residente.js), [src/interfaces/cli-voz-residente.js](../../src/interfaces/cli-voz-residente.js), [src/aplicacao/casos-de-uso/voz/rotear-pedido-por-tipo.js](../../src/aplicacao/casos-de-uso/voz/rotear-pedido-por-tipo.js), [src/integracoes/adapters/jev-tipo-pedido.js](../../src/integracoes/adapters/jev-tipo-pedido.js), [src/dominio/voz/configuracao-servico-voz.js](../../src/dominio/voz/configuracao-servico-voz.js), [src/composicao/configuracao-servico-voz.js](../../src/composicao/configuracao-servico-voz.js), [src/dominio/instalacao/configuracoes-instalacao.js](../../src/dominio/instalacao/configuracoes-instalacao.js), [src/integracoes/adapters/exclusividade-voz.js](../../src/integracoes/adapters/exclusividade-voz.js), [src/aplicacao/casos-de-uso/voz/apoio/duracao-do-pedido.js](../../src/aplicacao/casos-de-uso/voz/apoio/duracao-do-pedido.js)
- **Testes:** [test/interfaces/tui-conferencia-escuta.test.js](../../test/interfaces/tui-conferencia-escuta.test.js), [test/dominio/voz/palavra-de-aviso.test.js](../../test/dominio/voz/palavra-de-aviso.test.js), [test/interfaces/cli-palavra-aviso-e2e.test.js](../../test/interfaces/cli-palavra-aviso-e2e.test.js), [test/interfaces/tui-audio-voz.test.js](../../test/interfaces/tui-audio-voz.test.js), [test/interfaces/tui-ajuste-audio.test.js](../../test/interfaces/tui-ajuste-audio.test.js), [test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js](../../test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js), [test/dominio/voz/detector-de-fala.test.js](../../test/dominio/voz/detector-de-fala.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/dominio/voz/configuracao-servico-voz.test.js](../../test/dominio/voz/configuracao-servico-voz.test.js), [test/integracoes/servico-voz-json.test.js](../../test/integracoes/servico-voz-json.test.js), [test/composicao/configuracao-servico-voz.test.js](../../test/composicao/configuracao-servico-voz.test.js), [test/interfaces/cli-servico-voz.test.js](../../test/interfaces/cli-servico-voz.test.js), [test/interfaces/tui-instalacao.test.js](../../test/interfaces/tui-instalacao.test.js), [test/integracoes/adapters/jev-tipo-pedido.test.js](../../test/integracoes/adapters/jev-tipo-pedido.test.js), [test/dominio/voz/limites-do-pedido.test.js](../../test/dominio/voz/limites-do-pedido.test.js)
- **Critérios rastreados:** [VOZ-AJUSTE-SESSAO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#ajuste-por-sess%C3%A3o), [VOZ-LIMIAR-AUTOMATICO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#ajuste-por-sess%C3%A3o), [VOZ-TESTE-SINAL](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#teste-do-microfone), [VOZ-SENSIBILIDADE](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli), [PALAVRA-CONFIGURACAO](../especificacoes/dominio/voz/origem-voz.md#palavra-de-aviso), [PALAVRA-DETECCAO](../especificacoes/dominio/voz/origem-voz.md#palavra-de-aviso), [PALAVRA-RESIDENTE](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-DESCARTE](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-INVALIDACAO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-FILA](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-DETECTOR-FALA](../especificacoes/dominio/voz/origem-voz.md#palavra-de-aviso), [PALAVRA-SIMULACAO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-TIPO-DE-PEDIDO](../especificacoes/aplicacao/casos/voz/rotear-pedido-por-tipo.md#crit%C3%A9rios-de-aceite), [PALAVRA-CADASTRO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [ORIGEM-SEGUE-MICROFONE](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [ORIGEM-SEM-PESSOA](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [ORIGEM-FIXA](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [VOZ-CONFIGURACAO-SALVA](../especificacoes/dominio/voz/configuracao-servico-voz.md#registro-e-opera%C3%A7%C3%B5es), [VOZ-ENSAIO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#modo-de-ensaio), [VOZ-ESCUTA-REAL](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [CAPTURA-TAXA](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [VOZ-ESCUTA-RETORNO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-PAUSA](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [VOZ-TESTE-MICROFONE](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [PALAVRA-CONTINUACAO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [DUVIDA-ESCUTA](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#escuta-na-cli), [VOZ-ESCUTA-PEDIDO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#crit%C3%A9rios-de-aceite), [CONFIRMACAO-COM-PRAZO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#fluxo), [TEMPOS-DO-PEDIDO](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#tempos-do-pedido)
- **Evidências:**
  - 2026-12-30 — teste_local: Windows, Parakeet INT8 local, seis frases sintéticas a 48 kHz. Com fala a -52 dBFS, o limiar de -45 dBFS não entregou nenhuma frase e o automático separou as seis sem ruído e com ruído 20 e 10 dB abaixo. A tabela de erro por nível, ruído e perfil está no contrato do adapter Parakeet. Sem dispositivo, mesa ou provedor pago. (`docs/especificacoes/integracoes/adapters/parakeet.md`)
  - 2026-12-30 — teste_local: Qualidade Python local no Windows com Python 3.14.7 e dependências de desenvolvimento fixadas: Ruff aprovado e 117 testes aprovados, incluindo captura e Parakeet sintéticos. O ambiente documentado para CI usa Python 3.12; esta execução não comprova CI nem áudio físico. (`test/integracoes/test_captura_continua.py`)
  - 2026-12-30 — teste_local: 98 testes focados aprovados no Windows com captura e transcrição simuladas, incluindo filtro, isolamento, CLI, TUI, largura de 60 colunas, credencial e renomeação de etapa. Depois dessa rodada, a validação do novo nome foi reforçada e 32 testes focados de etapa e harness passaram. A suíte completa de base não passou por prazo excedido em cenário distinto; não há prova de CI nem de eficácia com áudio real. (`test/interfaces/tui-confirmacao-voz.test.js`)
  - 2026-12-29 — teste_local: Áudio de sessão: 67 cenários focados aprovados no Windows com sinal sintético, captura e transcrição simuladas; CLI, TUI, detector e confirmação em terminal 60×18. As provas de isolamento, credencial e largura do terminal foram reforçadas depois desta rodada e estão cobertas na evidência seguinte. Não houve uso de dispositivo real. (`test/dominio/voz/detector-de-fala.test.js`)
  - 2026-12-23 — documental: Decisão do usuário: escutar o tempo todo as entradas de áudio do tipo microfone e só iniciar o comando depois de uma palavra de aviso, configurável por instalação, com "mesa de som" como primeira escolha. Substitui a proposta de habilitar a palavra apenas na passagem de som. (`docs/especificacoes/dominio/voz/origem-voz.md`)
  - 2026-12-24 — teste_local: Residente com capturador sobre fonte simulada, arquivos WAV, motor e Jev falsos e mesa simulada em loopback: duas vias simultâneas, descarte sem a palavra, invalidação, fila, queda de entrada e ajuste só no retorno da pessoa da via; nenhum dispositivo, mesa física ou provedor real; Windows (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-24 — teste_local: Residente pela CLI com --cadastro true sobre arquivos WAV, motor e Jev falsos, JSON temporário e mesa simulada: cadastro gravado com o ator da via, recusa sem concessão, dúvida, confiança baixa e resposta inválida sem efeito, pedido de som na mesa e trecho na fila invalidado por troca de evento ou inativação; Windows (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-24 — teste_local: VOZ-CONFIGURACAO-SALVA em Node 24.21.0, Windows. CLI e JSON temporário com gravação parcial, limpeza, conflitos, recusas de acesso, limites e SQLite. Composição com ambiente fictício e getter que falha se a chave for lida. (`test/interfaces/cli-servico-voz.test.js`)
  - 2026-12-25 — teste_local: VOZ-ESCUTA-REAL em Node 24.21.0 no Windows. CLI, JSON temporário, mesa simulada em loopback, captura, transcrição, cofre e Jev simulados. Aviso antes da abertura, ASIO, Python de captura, descarte, AUX, cadastro, recusas, falha na abertura, queda de entrada, exclusividade, encerramento e cofre na simulação e no teste de voz. Os cenários falharam com defeitos deliberados e passaram após a restauração. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-25 — teste_local: CAPTURA-TAXA em Node 24.21.0 e Python 3.14 no Windows, com backend, driver e transcrição simulados. Abertura em 16000, 48000 e 44100 Hz, recusa sem abrir e listagem com driver sem resposta. A reamostragem de 44100 e 48000 para 16000 Hz foi executada no onnx-asr 0.13.0 instalado sobre um tom sintético. Nenhum microfone foi aberto. (`test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js`)
  - 2026-12-25 — teste_local: Uso real na main 051d432a, com microfone por MME, Parakeet e Jev reais e mesa simulada em 127.0.0.1:8080: um pedido terminou em aplicado_simulado e a leitura do simulador mostrou só i.4.mute de 0 para 1; um pedido terminou em duvida; pelo DirectSound nenhum trecho foi detectado. Relato da sessão do usuário, sem prova sobre a mesa física nem o USB dela. (`docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md`)
  - 2026-12-25 — teste_local: Uso real de voz testar com microfone real por MME, em captura por callback: palavra reconhecida em 6 de 7 tentativas, 4 pausas entre a palavra e o pedido aceitas e um pedido cortado por pausa no meio da frase, com só a primeira parte tratada como pedido. Relato da sessão do usuário, anterior à junção das partes, sem prova sobre a mesa física nem o USB dela. (`docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md`)
  - 2026-12-25 — teste_local: PALAVRA-CONTINUACAO no Windows, com captura, transcrição e intérprete simulados e mesa simulada em loopback no cenário da CLI. Os cenários falharam com envio a cada parte, falha de parte ignorada, prazo medido por relógio e silêncio antigo no fim do WAV, e passaram após a restauração. Nenhum microfone nem provedor foi usado. (`test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js`)
  - 2026-12-26 — teste_local: No Windows com Node 24.21.0, a bateria de 168 testes focados passou em sequência. Com captura, transcrição e intérprete simulados e mesa em loopback, a CLI aguardou a expressão de fim personalizada e enviou o pedido sem o marcador. Nenhum dispositivo real ou provedor pago foi usado. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-25 — teste_local: Uso real de voz escutar em 25/12/2026: 4 de 5 pedidos terminaram em dúvida sem dizer a causa. Relato da sessão do usuário, anterior aos motivos; a causa de cada uma não foi conferida. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-25 — teste_local: VOZ-ESCUTA-PEDIDO no Windows com captura, transcrição e Jev simulados. O cenário falhou com o texto no --json e com o texto mostrado antes de o pedido fechar, e passou após a restauração. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2027-01-01 — teste_local: Uma confirmação sem resposta é negada depois de 20 s de áudio da via e libera os outros pedidos, e os tokens da pergunta do tipo entram na medição. Prova com áudio sintético e portas simuladas. (`test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js`)
  - 2027-01-01 — teste_local: A revisão independente reproduziu um “confirmo” atrasado aprovando o pedido seguinte da mesma via. A correção nega a confirmação dos pedidos anteriores ao vencimento, e som contínuo deixou de segurar o prazo. (`test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js`)
  - 2027-01-01 — teste_local: Atraso, duração e silêncio do pedido configuráveis, com descarte avisado e sem envio. (`test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js`)
- **Limitações:**
  - O limiar automático e o perfil adaptativo corrigido foram medidos só com voz sintética e ruído gerado, fora da mesa. Música, vazamento do PA, reverberação e a via USB real ainda precisam de medição.
  - A palavra não é alterada por voz
  - Persistência só no documento JSON; o SQLite não tem o campo, como o limite de horas do calendário
  - O detector separa trechos pelo nível do sinal, opcionalmente após filtro passa-altas experimental; música pode contar como fala e a eficácia do filtro não foi medida presencialmente. A transcrição local reúne blocos de até 15 s sem teto de duração do pedido
  - Entrada que cai não é reaberta, e vínculo criado ou alterado só passa a ser escutado ao reiniciar o residente
  - A capacidade do computador para transcrever vários microfones ao mesmo tempo não foi medida; a fila de 8 trechos ainda pode descartar fala por sobrecarga; a espera máxima é opcional
  - A transcrição de palavras divididas entre blocos de 15 s ainda não foi medida com áudio real
  - O laço recebe 65536 bytes por chamada e não aplica passo máximo, teto nem cota, como no teste de voz
  - A transposição do vínculo para a configuração do piloto repete, na composição do residente, a do teste de voz
  - Parakeet e Jev reais não foram executados pelo residente
  - Com --cadastro true, o texto do pedido de quem pode cadastrar vai ao Jev uma vez a mais, na pergunta do tipo; sem concessão, com negação ou em etapa restrita a pergunta não é feita
  - O cadastro pelo residente grava no banco local mesmo na simulação; uma pessoa criada ou um vínculo novo só é escutado ao reiniciar o residente
  - O modo de ensaio foi testado com captura, transcrição e intérprete simulados; nenhum ensaio com microfone e Jev reais foi feito
  - Nenhum microfone real foi aberto pelos testes. A descoberta, a captura e a transcrição usam portas simuladas. A escrita exige mesa em loopback.
  - A captura na taxa do dispositivo não foi conferida em microfone, WASAPI nem ASIO reais, nem a reação do driver à consulta de formato
  - A junção do pedido em partes não foi conferida com microfone real; o prazo de 1,5 s não foi medido no local e atrasa o envio em pelo menos esse tempo
- **Critério de promoção:** CI verde em Windows e Linux. Para uso, executar com autorização o roteiro T9 com dispositivo real.
- **Próximo passo:** Na mesa, com autorização, rodar voz testar pela via ASIO com --limiar-automatico true e --perfil-audio adaptativo, comparar as mesmas frases com o microfone interno e registrar voz, ruído e acertos. Investigar o prazo excedido intermitente da suíte de base e concluir a qualidade completa da revisão. Medir detector e transcrição com vários microfones, com autorização e efeitos desligados, no roteiro T9. As falhas anteriores de VOZ-SENSIBILIDADE estão em logs/integracao-branch-voz-primeira.log, terceira.log e revisada.log; o recorte corrigido passou em logs/sensibilidade-diagnostico-correcao.log. Alteração da palavra por voz e palavra no meio da frase (PU-50) dependem de decisão.

### VOZ-REGISTRO-COMANDOS

- **Título:** Registro dos comandos de voz identificados e do desfecho
- **Nível/andamento:** simulado / pausado
- **Depende de:** PILOTO-REGISTRO, VOZ-LOOP-HARNESS, VOZ-CONFERE-NIVEL
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: escrever a melhoria de gravação de áudio e do registro dos comandos identificados, com o que falhou ou deu certo.
- **Especificação:** [docs/especificacoes/aplicacao/avaliacao-comandos-voz.md](../especificacoes/aplicacao/avaliacao-comandos-voz.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md)
- **Código:** [src/dominio/analise/comandos-voz.js](../../src/dominio/analise/comandos-voz.js), [src/dominio/analise/campos-registro.js](../../src/dominio/analise/campos-registro.js), [src/aplicacao/casos-de-uso/voz/apoio/medicao-do-pedido.js](../../src/aplicacao/casos-de-uso/voz/apoio/medicao-do-pedido.js), [src/aplicacao/casos-de-uso/voz/apoio/prazo-do-registro.js](../../src/aplicacao/casos-de-uso/voz/apoio/prazo-do-registro.js), [src/harness/observar-interpretacao.js](../../src/harness/observar-interpretacao.js), [src/aplicacao/casos-de-uso/voz/apoio/conferencia-do-plano.js](../../src/aplicacao/casos-de-uso/voz/apoio/conferencia-do-plano.js), [src/aplicacao/casos-de-uso/voz/limpar-registros-voz.js](../../src/aplicacao/casos-de-uso/voz/limpar-registros-voz.js), [src/dominio/analise/escolhas-registro-voz.js](../../src/dominio/analise/escolhas-registro-voz.js), [src/integracoes/registro-voz-json.js](../../src/integracoes/registro-voz-json.js), [src/aplicacao/operacoes/catalogo-registro-voz.js](../../src/aplicacao/operacoes/catalogo-registro-voz.js), [src/interfaces/tui/dados-voz.js](../../src/interfaces/tui/dados-voz.js)
- **Testes:** [test/dominio/comandos-voz.test.js](../../test/dominio/comandos-voz.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js](../../test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js), [test/interfaces/tui-pedidos-voz.test.js](../../test/interfaces/tui-pedidos-voz.test.js), [test/aplicacao/casos-de-uso/voz/medicao-do-pedido.test.js](../../test/aplicacao/casos-de-uso/voz/medicao-do-pedido.test.js), [test/aplicacao/operacoes-registro-voz.test.js](../../test/aplicacao/operacoes-registro-voz.test.js), [test/interfaces/tui-dados-voz.test.js](../../test/interfaces/tui-dados-voz.test.js)
- **Critérios rastreados:** [COMANDO-VOZ-REGISTRO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#registro-de-comandos), [COMANDO-VOZ-SEM-CONTEUDO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#a%C3%A7%C3%B5es-identificadas), [COMANDO-VOZ-PLANO-RECUSADO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#a%C3%A7%C3%B5es-identificadas), [COMANDO-VOZ-INDICIOS](../especificacoes/aplicacao/avaliacao-comandos-voz.md#deu-certo-falhou-ou-n%C3%A3o-se-sabe), [COMANDO-VOZ-FALHA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#falha-ao-registrar), [COMANDO-VOZ-RESUMO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#opera%C3%A7%C3%B5es), [COMANDO-VOZ-COMPATIVEL](../especificacoes/aplicacao/avaliacao-comandos-voz.md#registro-de-comandos), [COMANDO-VOZ-SEM-CONFIRMACAO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#a%C3%A7%C3%B5es-identificadas), [COMANDO-VOZ-ETAPA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#registro-de-comandos), [COMANDO-VOZ-GRUPO](../especificacoes/aplicacao/avaliacao-comandos-voz.md#deu-certo-falhou-ou-n%C3%A3o-se-sabe), [COMANDO-VOZ-CONSULTA-NEGADA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#a%C3%A7%C3%B5es-identificadas), [COMANDO-VOZ-ETAPAS-JEV](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [COMANDO-VOZ-MEMORIA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [REGISTRO-ESCOLHAS](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite), [REGISTRO-LIMPEZA](../especificacoes/aplicacao/avaliacao-comandos-voz.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-30 — teste_local: Escuta simulada: ajuste, leitura, cadastro, recusa, plano errado e falha do provedor geram uma linha cada, com etapa, ações e tempos, sem nomes nem frase; o plano errado não escreve na mesa simulada. (`test/interfaces/cli-voz-residente-e2e.test.js`)
  - 2026-12-31 — teste_local: Escolhas, prévia e limpeza pela CLI em banco, histórico e pasta temporários: só saem o período, a pessoa e o tipo pedidos, e linha ilegível ou prévia vencida não apagam. (`test/aplicacao/operacoes-registro-voz.test.js`)
- **Limitações:**
  - Pedido atendido significa que a mesa recebeu o que foi entendido, não que era o que a pessoa queria
  - Programa anterior recusa o histórico com as linhas novas
  - Só com intérprete e transcrição falsos e mesa simulada: nenhum pedido real foi medido
  - Desfeito e repetido são indícios por tempo, não erros confirmados
- **Critério de promoção:** Para ci: execução verde em Windows e Linux com os cenários COMANDO-VOZ.
- **Próximo passo:** Usar o resumo nas primeiras escutas reais autorizadas e comparar recusas com pedidos válidos.

### VOZ-RESPONDE-DUVIDA

- **Título:** Resposta na tela quando falta só o canal
- **Nível/andamento:** simulado / pausado
- **Depende de:** VOZ-CONFERE-NIVEL
- **Trabalho fora do marco:** Pedido explícito do usuário em 30/12/2026: implementar em sequência as melhorias propostas, entre elas responder à dúvida na tela.
- **Especificação:** [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md), [docs/especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md)
- **Código:** [src/harness/alvo-ambiguo.js](../../src/harness/alvo-ambiguo.js), [src/aplicacao/casos-de-uso/voz/apoio/pergunta-de-alvo.js](../../src/aplicacao/casos-de-uso/voz/apoio/pergunta-de-alvo.js)
- **Testes:** [test/harness/alvo-ambiguo.test.js](../../test/harness/alvo-ambiguo.test.js), [test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js](../../test/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.test.js), [test/integracoes/voz-pergunta-canal-e2e.test.js](../../test/integracoes/voz-pergunta-canal-e2e.test.js), [test/interfaces/voz-pergunta-canal.test.js](../../test/interfaces/voz-pergunta-canal.test.js)
- **Critérios rastreados:** [PERGUNTA-SO-O-CANAL](../especificacoes/harness-interpretacao.md#pergunta-do-canal), [RESPONDE-DUVIDA-UMA-VEZ](../especificacoes/aplicacao/casos/voz/escutar-palavra-de-aviso.md#pergunta-do-canal), [RESPONDE-DUVIDA-CONFERE-DE-NOVO](../especificacoes/aplicacao/casos/voz/executar-pedido-pelo-laco.md#canal-escolhido-pela-pessoa)
- **Evidências:**
  - 2026-12-30 — teste_local: Canal escolhido no teclado ajusta só ele na mesa simulada, com destino e valor ditos; concessão revogada e plano diferente do dito não escrevem. (`test/integracoes/voz-pergunta-canal-e2e.test.js`)
- **Limitações:**
  - Só pergunta o canal, em pedido de nível ou mute com uma ação; saída, processamento e cadastro continuam em dúvida comum
  - A resposta é só pelo teclado
  - Falta conferir com o Jev real se ele aceita o único canal oferecido na segunda interpretação e o teclado num terminal real
- **Critério de promoção:** Para ci: execução verde em Windows e Linux com os cenários VOZ-RESPONDE-DUVIDA.
- **Próximo passo:** Conferir a pergunta numa escuta autorizada, com terminal e Jev reais, e medir quantas dúvidas ela resolve.

### VOZ-VINCULO-ENTRADA-COMPUTADOR

- **Título:** Vínculo da pessoa com a entrada de áudio do computador
- **Nível/andamento:** simulado / proximo
- **Depende de:** CAPTURA-AUDIO, GESTAO-CADASTROS-CLI, ACL-CONCESSOES
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: apontar a entrada de áudio do computador de cada pessoa para outro microfone, pela CLI e pela TUI.
- **Especificação:** [docs/especificacoes/dominio/voz/vinculo-entrada-computador.md](../especificacoes/dominio/voz/vinculo-entrada-computador.md), [docs/especificacoes/aplicacao/casos/voz/listar-entradas-computador.md](../especificacoes/aplicacao/casos/voz/listar-entradas-computador.md), [docs/especificacoes/aplicacao/casos/voz/consultar-entradas-computador.md](../especificacoes/aplicacao/casos/voz/consultar-entradas-computador.md), [docs/especificacoes/aplicacao/casos/voz/resolver-entrada-da-pessoa.md](../especificacoes/aplicacao/casos/voz/resolver-entrada-da-pessoa.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md)
- **Código:** [src/dominio/voz/vinculo-entrada-computador.js](../../src/dominio/voz/vinculo-entrada-computador.js), [src/integracoes/entradas-computador-json.js](../../src/integracoes/entradas-computador-json.js), [src/aplicacao/casos-de-uso/voz/listar-entradas-computador.js](../../src/aplicacao/casos-de-uso/voz/listar-entradas-computador.js), [src/aplicacao/casos-de-uso/voz/consultar-entradas-computador.js](../../src/aplicacao/casos-de-uso/voz/consultar-entradas-computador.js), [src/aplicacao/operacoes/catalogo-entradas-computador.js](../../src/aplicacao/operacoes/catalogo-entradas-computador.js), [requirements-captura.txt](../../requirements-captura.txt), [src/aplicacao/casos-de-uso/voz/resolver-entrada-da-pessoa.js](../../src/aplicacao/casos-de-uso/voz/resolver-entrada-da-pessoa.js)
- **Testes:** [test/dominio/voz/vinculo-entrada-computador.test.js](../../test/dominio/voz/vinculo-entrada-computador.test.js), [test/interfaces/cli-entrada-computador-e2e.test.js](../../test/interfaces/cli-entrada-computador-e2e.test.js), [test/interfaces/cli-voz-entrada-vinculada-e2e.test.js](../../test/interfaces/cli-voz-entrada-vinculada-e2e.test.js), [test/interfaces/cli-voz-cadastro-e2e.test.js](../../test/interfaces/cli-voz-cadastro-e2e.test.js)
- **Critérios rastreados:** [ENTRADA-ADMINISTRATIVA-CLI](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [ENTRADA-COMPUTADOR-REGRAS](../especificacoes/dominio/voz/vinculo-entrada-computador.md#contrato), [ENTRADA-COMPUTADOR-SITUACAO](../especificacoes/aplicacao/casos/voz/consultar-entradas-computador.md#crit%C3%A9rios-de-aceite), [ENTRADA-COMPUTADOR-DESCOBERTA](../especificacoes/aplicacao/casos/voz/listar-entradas-computador.md#crit%C3%A9rios-de-aceite), [ENTRADA-COMPUTADOR-OPERACOES](../especificacoes/dominio/voz/vinculo-entrada-computador.md#opera%C3%A7%C3%B5es), [ENTRADA-COMPUTADOR-ACESSO](../especificacoes/dominio/voz/vinculo-entrada-computador.md#acesso), [ENTRADA-COMPUTADOR-VOZ](../especificacoes/dominio/voz/vinculo-entrada-computador.md#uso-pela-voz), [USB-MESA-CADASTRO](../especificacoes/dominio/voz/vinculo-entrada-computador.md#opera%C3%A7%C3%B5es), [ORIGEM-FIXA](../especificacoes/dominio/voz/vinculo-entrada-computador.md#opera%C3%A7%C3%B5es), [CAPTURA-TAXA](../especificacoes/aplicacao/casos/voz/listar-entradas-computador.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-23 — teste_local: CLI em processos separados sobre documento temporário (definir, consultar sem Python, remover e recusas com o documento inalterado) e descoberta simulada (disponível, ausente, ambíguo, via indisponível, backend indisponível); nenhum dispositivo real enumerado; Windows (`test/interfaces/cli-entrada-computador-e2e.test.js`)
  - 2026-12-23 — teste_local: testar-voz sem --dispositivo e --api capturou na entrada do vínculo com descoberta, capturador, motor e Jev simulados; recusas sem captura nem Jev; troca detectada na captura sem transcrição; cadastro por voz atribuído à pessoa do vínculo; nenhum dispositivo real listado ou aberto; Windows (`test/interfaces/cli-voz-entrada-vinculada-e2e.test.js`)
  - 2026-12-24 — teste_local: retorno comissionar-voz com o vínculo salvo, vínculo ausente, dispositivo ambíguo e opções explícitas, com descoberta, captura, motor, Jev e mesa simulados; nenhum dispositivo ou mesa física; Windows (`test/interfaces/cli-voz-entrada-vinculada-e2e.test.js`)
- **Limitações:**
  - Nenhum dispositivo real foi listado: a descoberta com sounddevice e ASIO só foi exercitada com backend simulado
  - definir grava o que foi declarado, sem exigir o dispositivo ligado; um nome digitado errado aparece como ausente na consulta
  - Pessoa inativada conserva o vínculo e o par ocupado até a remoção
  - Persistência só no documento JSON; o SQLite não tem o campo
  - A composição da descoberta ficou em src/composicao/terminal.js, que não pode importar src/composicao/; a entrega também altera banco-local-json.js, cadastros-locais.js, cli-leitura.js e voz/index.js, registrados em outras entregas
  - O vínculo alcança retorno testar-voz, retorno comissionar-voz e o residente simulado; o comissionamento pelo vínculo só foi exercitado com captura e mesa simuladas
  - Sem dispositivo real: a correspondência entre o índice da descoberta e o da captura, com ASIO habilitado nos dois processos, só foi exercitada com simulação
  - retorno testar-voz e comissionar-voz ainda exigem no arquivo do piloto a pessoa e o AUX; outra pessoa do arquivo com o mesmo canal da mesa do vínculo não é tratada como divergência
- **Critério de promoção:** CI verde em Windows e Linux; para uso, com autorização, listar os dispositivos reais e conferir nome, API, vias e o índice usado na captura
- **Próximo passo:** Com autorização, listar os dispositivos reais e ensaiar retorno testar-voz pelo vínculo, conferindo índice, nome, API e via. Outros comandos de voz usam resolverEntradaDaPessoa. A tela "Áudio e voz" está na INTERFACE-TUI (TUI-07).

### API-LOCAL

- **Título:** API local para programas externos pedirem operações do catálogo
- **Nível/andamento:** proposto / proximo
- **Depende de:** ACL-UNICA, INTERFACE-DISPATCH, EVENTO-ETAPA-ATUAL
- **Especificação:** [docs/especificacoes/interfaces/api-local/especificacao.md](../especificacoes/interfaces/api-local/especificacao.md)
- **Limitações:**
  - Escrita na mesa segue limitada ao simulador em loopback até o primeiro teste físico autorizado
  - Sem motor de gatilhos próprio: quem decide o momento é o programa externo
  - vMix e outros programas sem caminho confirmado para chamar a API
- **Próximo passo:** Fechar o contrato: processo que mantém a API no ar, rotas, token por conexão e recusas

### APP-COMPOSICAO

- **Título:** Composição da aplicação
- **Nível/andamento:** fisico / em_andamento
- **Depende de:** SOUNDCRAFT-OBSERVACOES, SOUNDCRAFT-FORK-EMPACOTAMENTO
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/arquitetura.md](../arquitetura.md), [docs/especificacoes/aplicacao/casos/mesa/comissionar-envio.md](../especificacoes/aplicacao/casos/mesa/comissionar-envio.md), [docs/especificacoes/aplicacao/casos/mesa/consulta-limitada-mesa.md](../especificacoes/aplicacao/casos/mesa/consulta-limitada-mesa.md), [docs/especificacoes/aplicacao/casos/mesa/executar-ajustes-supervisionados.md](../especificacoes/aplicacao/casos/mesa/executar-ajustes-supervisionados.md), [docs/especificacoes/aplicacao/casos/mesa/sessao-controle-retorno.md](../especificacoes/aplicacao/casos/mesa/sessao-controle-retorno.md), [docs/especificacoes/aplicacao/casos/mesa/conferir-capacidade-envio.md](../especificacoes/aplicacao/casos/mesa/conferir-capacidade-envio.md)
- **Código:** [src/integracoes/adapters/soundcraft-ui-leitura-mesa.js](../../src/integracoes/adapters/soundcraft-ui-leitura-mesa.js), [src/integracoes/adapters/soundcraft-ui-observacoes-envio.js](../../src/integracoes/adapters/soundcraft-ui-observacoes-envio.js), [src/aplicacao/casos-de-uso/mesa/consulta-limitada-mesa.js](../../src/aplicacao/casos-de-uso/mesa/consulta-limitada-mesa.js), [src/aplicacao/casos-de-uso/mesa/executar-ajustes-supervisionados.js](../../src/aplicacao/casos-de-uso/mesa/executar-ajustes-supervisionados.js), [src/integracoes/adapters/soundcraft-ui-sessao-leitura.js](../../src/integracoes/adapters/soundcraft-ui-sessao-leitura.js), [src/composicao/controle-retorno.js](../../src/composicao/controle-retorno.js), [src/composicao/consulta-leitura.js](../../src/composicao/consulta-leitura.js), [src/composicao/comissionamento-envio.js](../../src/composicao/comissionamento-envio.js), [src/aplicacao/casos-de-uso/mesa/comissionar-envio.js](../../src/aplicacao/casos-de-uso/mesa/comissionar-envio.js), [src/aplicacao/casos-de-uso/mesa/sessao-controle-retorno.js](../../src/aplicacao/casos-de-uso/mesa/sessao-controle-retorno.js), [src/aplicacao/casos-de-uso/mesa/conferir-capacidade-envio.js](../../src/aplicacao/casos-de-uso/mesa/conferir-capacidade-envio.js)
- **Testes:** [test/integracoes/adapters/soundcraft-ui-leitura-mesa.test.js](../../test/integracoes/adapters/soundcraft-ui-leitura-mesa.test.js), [test/integracoes/adapters/soundcraft-ui-observacoes-envio.test.js](../../test/integracoes/adapters/soundcraft-ui-observacoes-envio.test.js), [test/aplicacao/consulta-limitada-mesa.test.js](../../test/aplicacao/consulta-limitada-mesa.test.js), [test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js](../../test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js), [test/aplicacao/composicao-controle-capacidade.test.js](../../test/aplicacao/composicao-controle-capacidade.test.js), [test/interfaces/piloto-parakeet-simulado-e2e.test.js](../../test/interfaces/piloto-parakeet-simulado-e2e.test.js), [test/interfaces/cli-comissionamento-envio-e2e.test.js](../../test/interfaces/cli-comissionamento-envio-e2e.test.js), [test/aplicacao/comissionar-envio.test.js](../../test/aplicacao/comissionar-envio.test.js), [test/interfaces/cli-voz-piloto-e2e.test.js](../../test/interfaces/cli-voz-piloto-e2e.test.js), [test/aplicacao/executar-ajustes-supervisionados.test.js](../../test/aplicacao/executar-ajustes-supervisionados.test.js), [test/aplicacao/sessao-controle-retorno.test.js](../../test/aplicacao/sessao-controle-retorno.test.js)
- **Critérios rastreados:** [ENCERRAMENTO-SO-COM-CLOSE](../especificacoes/aplicacao/piloto-voz-retorno.md#composi%C3%A7%C3%A3o-inicial-de-leitura), [CAPACIDADE-NA-COMPOSICAO-SIMULADA](../especificacoes/aplicacao/piloto-voz-retorno.md#verifica%C3%A7%C3%A3o-de-capacidade-com-mesa-simulada), [RECONEXOES-SEM-CALLBACK-ANTIGO](../especificacoes/aplicacao/piloto-voz-retorno.md#composi%C3%A7%C3%A3o-inicial-de-leitura), [COMPOSICAO-RECUSA-CAPACIDADE-AUSENTE](../especificacoes/aplicacao/piloto-voz-retorno.md#verifica%C3%A7%C3%A3o-de-capacidade-com-mesa-simulada), [CAPACIDADE-VIGENTE-NA-RESTAURACAO](../especificacoes/aplicacao/piloto-voz-retorno.md#restaura%C3%A7%C3%A3o-administrativa), [CONTROLE-DE-VOZ-SO-LOOPBACK](../especificacoes/aplicacao/piloto-voz-retorno.md#piloto-de-voz-com-parakeet-sobre-websocket-local), [COMISSIONAMENTO-POR-DUAS-CONEXOES](../especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-n%C3%ADvel-de-envio-no-t5), [APP-COMISSIONAMENTO-VOZ](../especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-voz-de-um-envio), [AJUSTES-NUMA-SO-SESSAO](../especificacoes/aplicacao/piloto-voz-retorno.md#sess%C3%A3o-de-ajuste-simulado)
- **Evidências:**
  - 2026-12-03 — teste_local: Composição de leitura de mute e fader de canal testada com fork fixado e WebSocket falso, incluindo reconexão e parada
  - 2026-12-03 — ci: CI Windows e Linux do commit 3d4ed90 com composição de leitura de canal e fork simulado ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47123952354](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47123952354))
  - 2026-12-03 — teste_local: Ensaio com fork fixado e WebSocket falso recebeu SETD de nível e mute AUX; store também refletiu setter local sem inbound
  - 2026-12-03 — teste_local: Leitura inbound de nível e mute de envio e canal, reconexão, callback tardio, entrada inválida e outbound sem eco, com fork e streams simulados
  - 2026-12-03 — ci: CI Windows e Linux do commit e7c4fcb para leitura de envio AUX ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47127541360](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47127541360))
  - 2026-12-03 — teste_local: Consulta temporizada de transporte injetado recusa disconnect sem OPEN e invalida dados em mudança de status durante coleta
  - 2026-12-03 — ci: CI Windows e Linux do commit b2df5e4 para consulta temporizada ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47129654791](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47129654791))
  - 2026-12-03 — teste_local: Instalação isolada offline com npm ci --omit=dev importou fork fixado e RxJS a partir das dependências de execução
  - 2026-12-03 — teste_local: Fábrica com fork fixado e WebSocket falso leu canal e envio; npm ci --omit=dev offline importou o fork e RxJS
  - 2026-12-03 — ci: CI Windows e Linux do commit 6aae0a8 para fábrica de leitura com fork fixado ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47131981622](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47131981622))
  - 2026-12-03 — teste_local: CLI e worker receberam quatro valores do peer local, mas encerramento retornou incerto ao passar por CLOSING
  - 2026-12-03 — teste_local: Espera de CLOSING para CLOSE corrigida e testada com peer WebSocket em loopback
  - 2026-12-03 — ci: CI Windows e Linux do commit 4710eb7 com CLI, fork e peer WebSocket local ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47161652690](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47161652690))
  - 2026-12-06 — fisico: A sessão de INTERFACE-CLI na Ui24R recebeu mute e nível de canal e envio pelo fork fixado na mesma geração e encerrou com confirmação. (`991d7ee`)
  - 2026-12-06 — teste_local: A sessão de controle combinou configuração, revisão inbound, topologia e fader do fork sobre servidor WebSocket local. A geração anterior foi descartada e a próxima exigiu novas observações. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-07 — teste_local: T6 perdeu a resposta após aplicar 55 e após descartar a escrita. Ambos produziram resultado desconhecido, sem reenvio e com nova observação após reconexão. Uma segunda conexão confirmou o nível e a restauração de 50,25. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-09 — teste_local: A consulta limitada passou a usar a porta de sessão de leitura, implementada pelo adapter sobre o fork; a composição da aplicação cria a sessão. Os cenários da consulta, do adapter com WebSocket falso e da CLI com worker passaram sem mudança de saída. A evidência física de 06/12 é anterior a essa reorganização. (`test/aplicacao/consulta-limitada-mesa.test.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit d113b9a com a consulta limitada sobre a porta de sessão de leitura e a CLI com worker real ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48407285811](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48407285811))
  - 2026-12-10 — teste_local: A composição restrita a loopback consultou declarações fictícias a cada tentativa. O simulador registrou zero quadros nos casos de recusa e um por ajuste e desfazer no caso aceito. (`test/aplicacao/composicao-controle-capacidade.test.js`)
  - 2026-12-10 — teste_local: Em Windows com Node 24.21.0, o teste passou por 3.000 reconexões com descarte de callbacks antigos e remoção de assinaturas. A medição de heap, após coleta de lixo e 30 mil reconexões simuladas, variou 3.973.536 bytes na base e 262.912 bytes na versão sequencial. (`test/integracoes/adapters/soundcraft-ui-sessao-leitura.test.js`)
  - 2026-12-10 — teste_local: A composição padrão do controle recusou escrita sem capacidade. A composição de testes exigiu evidência e declaração para o recurso e geração ativos. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, as sessões em loopback passaram nos testes de capacidade, descarte de observações antigas e restauração com um quadro. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - 2026-12-18 — teste_local: Na execução 50298463790 da main, o temporizador do CLOSE espontâneo concorreu com o prazo de observação no Ubuntu. O teste passou a emitir OPEN e CLOSE pela porta simulada em ordem explícita e confirmou estado incerto sem pedir desconexão. Os 13 testes focados passaram. (`test/aplicacao/consulta-limitada-mesa.test.js`)
  - 2026-12-20 — teste_local: O executável de comissionamento, em loopback, enviou 0,01 e 0 apenas no canal 20/AUX 10. Outra conexão observou inicial, efeito e restauração. Identidade ausente ou divergente impediu escrita; resultado incerto emitiu uma única vez e exigiu conferência manual. (`test/interfaces/cli-comissionamento-envio-e2e.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-23 — teste_local: Com sessão simulada, os ajustes seguem a ordem numa só sessão, param na primeira interrupção e encerram após falha (`test/aplicacao/executar-ajustes-supervisionados.test.js`)
- **Limitações:**
  - Fontes de canal e envio têm ciclos de assinatura separados; consolidar sem perder isolamento e testes
  - A leitura padrão do fork guarda só a maior sequência recebida. A injeção arbitrária mantém o histórico por instância e a sessão de controle ainda preserva os conjuntos próprios.
  - A revisão do envio só cobre o estado recebido na conexão local.
- **Critério de promoção:** Identificar firmware e fonte verificável de capacidade (PU-01). Registrar T5 e T6 autorizados com restauração observada por outra conexão e nova observação após queda (PU-19).
- **Próximo passo:** Executar o primeiro T5 em comissionamento autorizado. Integrar a fonte operacional de capacidade depois da revisão das evidências (PU-01, PU-19).

### ESCOLHA-RETORNO-LOCAL

- **Título:** Cadastro de músicos e escolha local de retorno
- **Nível/andamento:** simulado / bloqueado
- **Depende de:** CADASTRO-INSTALACAO-JSON, INTERFACE-CLI
- **Especificação:** [docs/especificacoes/aplicacao/escolha-retorno-local.md](../especificacoes/aplicacao/escolha-retorno-local.md), [docs/especificacoes/aplicacao/casos/instalacao/escolha-retorno-local.md](../especificacoes/aplicacao/casos/instalacao/escolha-retorno-local.md)
- **Código:** [src/aplicacao/casos-de-uso/instalacao/escolha-retorno-local.js](../../src/aplicacao/casos-de-uso/instalacao/escolha-retorno-local.js)
- **Testes:** [test/interfaces/cli-instalacao-e2e.test.js](../../test/interfaces/cli-instalacao-e2e.test.js)
- **Evidências:**
  - 2026-12-07 — teste_local: O comando soundcraft registrou e recuperou escolhas em arquivo temporário. Dois músicos fictícios conservaram retornos independentes, com recusa de via e AUX já atribuídos, fonte inexistente e trava de escrita ocupada. (`test/interfaces/cli-instalacao-e2e.test.js`)
- **Limitações:**
  - Cadastro em contexto de operador local. Via com mapeamento pendente é uma preferência gravada, sem resolução de AUX.
  - Uma interrupção abrupta pode deixar a trava de escrita local para verificação do operador.
- **Critério de promoção:** Passar no CI em Windows e Linux com registro e recuperação de escolhas pelo executável e recusa de conflitos.
- **Próximo passo:** Derivar os retornos da configuração validada do piloto e ligar à escolha local (PU-21).
- **Bloqueio:** Os dois músicos foram informados como cadastrados em JSON. Falta identificar ou completar os vínculos de canal, AUX, fontes e teto no arquivo que alimentará o piloto (PU-21).

### EXECUTOR-MUTE-ENVIO

- **Título:** Executor isolado de mute de envio
- **Nível/andamento:** ci / bloqueado
- **Depende de:** DOMINIO-ENVIO, MESA-CAPACIDADE, ACL-CONCESSOES
- **Especificação:** [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/aplicacao/operacoes/executar-mute-envio.js](../../src/aplicacao/operacoes/executar-mute-envio.js), [src/aplicacao/operacoes/executor-operacoes-mesa.js](../../src/aplicacao/operacoes/executor-operacoes-mesa.js), [src/integracoes/mesa-operacoes-simulada.js](../../src/integracoes/mesa-operacoes-simulada.js)
- **Testes:** [test/aplicacao/executar-mute-envio.test.js](../../test/aplicacao/executar-mute-envio.test.js), [test/interfaces/cli-mesa-acl-e2e.test.js](../../test/interfaces/cli-mesa-acl-e2e.test.js), [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js), [test/interfaces/cli-mesa-controles-e2e.test.js](../../test/interfaces/cli-mesa-controles-e2e.test.js)
- **Critérios rastreados:** [ACL-MUTE-NO-EXECUTOR](../especificacoes/aplicacao/executor-operacoes.md#autoriza%C3%A7%C3%A3o-do-mute-por-destino), [MASTER-FORA-DO-ENVIO](../especificacoes/aplicacao/executor-operacoes.md#master-fora-das-opera%C3%A7%C3%B5es-de-envio), [GENERICAS-PERMISSAO-POR-DESTINO](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-das-opera%C3%A7%C3%B5es-gen%C3%A9ricas), [DESFAZER-SO-APOS-EMISSAO](../especificacoes/aplicacao/executor-operacoes.md#o-que-encerra-o-desfazer)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Oito testes: autorização antes de leitura e de envio, capacidade, revisão, cancelamento e resultado desconhecido
  - 2026-12-08 — teste_local: Executor generalizado para mute e nível de canal e envio (canal na saída fixa principal), com ACL por operação e revalidação por revisão; coberto pelos 8 e2e da CLI com banco em arquivo e mesa simulada
  - 2026-12-08 — teste_local: Escopo por topologia observada nos comandos de mesa: topologia indisponível, vínculo estéreo e AUX em modo matriz negam com escopo_negado sem efeito (e2e cli-mesa-acl)
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
  - 2026-12-09 — teste_local: O executor autoriza antes da leitura, revalida a intenção preparada e entrega à porta apenas o alvo, o mute e a revisão. (`test/aplicacao/executar-mute-envio.test.js`)
  - 2026-12-23 — teste_local: Correção de segurança: nivel_envio_mesa e mute_envio_mesa com saida principal são recusados sem chamar a mesa. Antes da correção, o teste obtinha aplicado_simulado na master. (`test/interfaces/cli-mesa-acl-e2e.test.js`)
  - 2026-12-24 — teste_local: As operações genéricas passaram a ser provadas com a porta real sobre a mesa simulada, no lugar da porta de teste. (`test/integracoes/operacoes-genericas-mesa-e2e.test.js`)
  - 2026-12-24 — teste_local: Nível ou mute já no valor atual deixa de substituir o ajuste a desfazer. Antes da correção, o desfazer respondia aplicado_simulado sem escrever e o ajuste anterior ficava na mesa. (`test/integracoes/operacoes-genericas-mesa-e2e.test.js`)
- **Limitações:**
  - Autorização por ACL persistida; a porta composta opera só a mesa simulada e a corrida entre a última verificação e o efeito continua aberta
  - O ajuste de nível de canal ainda usa a saída fixa 'principal' como decisão provisória
- **Critério de promoção:** validação física autorizada (PU-01) com restauração observada
- **Próximo passo:** Validar a porta de nível e mute na mesa real em sessão autorizada (PU-01).
- **Bloqueio:** Executor e porta sobre a mesa simulada prontos; a mesa física exige autorização para teste (PU-01).

### GESTAO-CADASTROS-CLI

- **Título:** Gestão de papéis, pessoas, equipes, equipamentos e eventos pela CLI
- **Nível/andamento:** simulado / concluido
- **Depende de:** INTERFACE-DISPATCH, BANCO-LOCAL-ARQUIVO
- **Especificação:** [docs/especificacoes/aplicacao/casos-uso-pessoas-eventos.md](../especificacoes/aplicacao/casos-uso-pessoas-eventos.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/cadastro-instalacao.md](../especificacoes/aplicacao/cadastro-instalacao.md), [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md), [docs/especificacoes/dominio/equipamentos/equipamento.md](../especificacoes/dominio/equipamentos/equipamento.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md), [docs/especificacoes/aplicacao/casos-uso-equipamentos.md](../especificacoes/aplicacao/casos-uso-equipamentos.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md), [docs/especificacoes/dominio/instalacao/conexao-portas.md](../especificacoes/dominio/instalacao/conexao-portas.md), [docs/especificacoes/aplicacao/vinculos-cadastro.md](../especificacoes/aplicacao/vinculos-cadastro.md), [docs/especificacoes/dominio/acesso/gestao-acesso.md](../especificacoes/dominio/acesso/gestao-acesso.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md)
- **Código:** [src/aplicacao/operacoes/catalogo-gestao-cadastros.js](../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js), [src/integracoes/exclusao-cadastros-sqlite.js](../../src/integracoes/exclusao-cadastros-sqlite.js), [src/integracoes/inativos-sqlite.js](../../src/integracoes/inativos-sqlite.js), [src/integracoes/banco-local-json.js](../../src/integracoes/banco-local-json.js), [src/integracoes/cadastros-json.js](../../src/integracoes/cadastros-json.js), [src/integracoes/eventos-json.js](../../src/integracoes/eventos-json.js), [src/integracoes/acesso-mesa-json.js](../../src/integracoes/acesso-mesa-json.js)
- **Testes:** [test/interfaces/cli-gestao-cadastros-e2e.test.js](../../test/interfaces/cli-gestao-cadastros-e2e.test.js), [test/interfaces/cli-gestao-executavel-e2e.test.js](../../test/interfaces/cli-gestao-executavel-e2e.test.js), [test/interfaces/cli-gestao-acl-e2e.test.js](../../test/interfaces/cli-gestao-acl-e2e.test.js), [test/aplicacao/perfis-iniciais.test.js](../../test/aplicacao/perfis-iniciais.test.js), [test/interfaces/cli-conexao-mesa-e2e.test.js](../../test/interfaces/cli-conexao-mesa-e2e.test.js), [test/interfaces/cli-administracao-acl-e2e.test.js](../../test/interfaces/cli-administracao-acl-e2e.test.js), [test/interfaces/cli-etapas-evento-e2e.test.js](../../test/interfaces/cli-etapas-evento-e2e.test.js), [test/interfaces/cli-observacao-patch-e2e.test.js](../../test/interfaces/cli-observacao-patch-e2e.test.js), [test/integracoes/banco-local-json-descritivos.test.js](../../test/integracoes/banco-local-json-descritivos.test.js), [test/integracoes/registro-troca-evento.test.js](../../test/integracoes/registro-troca-evento.test.js), [test/interfaces/cli-etapa-perfis-e2e.test.js](../../test/interfaces/cli-etapa-perfis-e2e.test.js), [test/interfaces/cli-etapa-troca-e2e.test.js](../../test/interfaces/cli-etapa-troca-e2e.test.js), [test/interfaces/cli-conexao-portas-e2e.test.js](../../test/interfaces/cli-conexao-portas-e2e.test.js), [test/interfaces/cli-fichas-vinculos-e2e.test.js](../../test/interfaces/cli-fichas-vinculos-e2e.test.js), [test/interfaces/cli-vinculos-lote-e2e.test.js](../../test/interfaces/cli-vinculos-lote-e2e.test.js), [test/integracoes/acl-politica-entrada-json.test.js](../../test/integracoes/acl-politica-entrada-json.test.js), [test/aplicacao/voz-etapa-parametros.test.js](../../test/aplicacao/voz-etapa-parametros.test.js), [test/integracoes/voz-etapa-criar-e2e.test.js](../../test/integracoes/voz-etapa-criar-e2e.test.js), [test/integracoes/voz-etapa-renomear-e2e.test.js](../../test/integracoes/voz-etapa-renomear-e2e.test.js), [test/integracoes/voz-conexao-portas-e2e.test.js](../../test/integracoes/voz-conexao-portas-e2e.test.js), [test/integracoes/persistencia-gestao-cadastros.test.js](../../test/integracoes/persistencia-gestao-cadastros.test.js)
- **Critérios rastreados:** [CATALOGO-CONEXAO-PORTAS-VOZ](../especificacoes/harness-interpretacao.md#paridade-do-cat%C3%A1logo), [CATALOGO-ETAPA-RENOMEAR-VOZ](../especificacoes/harness-interpretacao.md#paridade-do-cat%C3%A1logo), [CATALOGO-ETAPA-CRIAR-VOZ](../especificacoes/harness-interpretacao.md#paridade-do-cat%C3%A1logo), [ACL-ENTRADA-PAPEL-EXCLUSAO](../especificacoes/dominio/acesso/gestao-acesso.md#entrada-administrativa-escolhida), [ADMINISTRACAO-DA-CONEXAO-DA-MESA](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [ADMINISTRACAO-DE-CONCESSOES-PELA-CLI](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [CADASTRO-DE-ETAPAS-PELA-CLI](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [CONSULTA-DE-PATCH-PELA-CLI](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [ACL-POLITICA-ENTRADA-JSON](../especificacoes/dominio/acesso/gestao-acesso.md#pol%C3%ADtica-configur%C3%A1vel-da-entrada-no-evento-padr%C3%A3o), [CADASTROS-E-ACL-NO-JSON](../especificacoes/aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json), [NOME-DO-EVENTO-NO-CATALOGO-E-NO-JSON](../especificacoes/dominio/eventos/evento.md#nome-do-evento), [ATRIBUTOS-DO-EQUIPAMENTO-NO-CATALOGO-E-NO-JSON](../especificacoes/dominio/equipamentos/equipamento.md#atributos-descritivos), [EXCLUSAO-DE-EVENTO-ANOTA-TROCA](../especificacoes/dominio/analise/registro-operacional.md#troca-do-evento-atual), [CADASTRO-DO-PERFIL-POR-ETAPA](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [CADASTRO-DAS-CONFIGURACOES-DE-ETAPA](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa), [MESA-DO-VINCULO-DE-ETAPA](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa), [TROCA-DE-ETAPA-CARREGA-NO-CATALOGO](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa), [CONEXAO-PORTAS-NO-CATALOGO](../especificacoes/dominio/instalacao/conexao-portas.md#opera%C3%A7%C3%B5es), [VINCULOS-NO-CATALOGO](../especificacoes/aplicacao/vinculos-cadastro.md#consultas-de-ficha), [VINCULOS-PORTAS-DOS-LOTES](../especificacoes/aplicacao/vinculos-cadastro.md#opera%C3%A7%C3%B5es-de-v%C3%ADnculo), [ETAPA-ID-DERIVADO](../especificacoes/dominio/eventos/etapa.md#cadastro-local-da-etapa), [PAPEL-ADMIN-EM-USO](../especificacoes/dominio/acesso/gestao-acesso.md#perfil-de-administrador-e-%C3%BAltima-prote%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-12-08 — teste_local: 17 operações no catálogo comum com exposição na CLI sobre o banco local em arquivo: cadastrar e consultar dos cinco cadastros, atualizar nome, associar opções, adicionar integrante, selecionar e excluir equipe e evento, persistência após reabertura, recusas sem alterar dados, negação sem operador e código 2; 7 e2e
  - 2026-12-08 — teste_local: Executável soundcraft em subprocesso com SOUNDCRAFT_BANCO e SOUNDCRAFT_OPERADOR: criação explícita do banco, cadastro e consulta em invocações separadas, banco ausente não criado sem SOUNDCRAFT_BANCO_CRIAR, negação sem operador e indisponibilidade sem banco; 3 e2e
  - 2026-12-08 — teste_local: Listar, atualizar (pessoa, equipe, equipamento), remover opções e integrantes, evento com vários participantes e usos, e excluir pessoa e equipamento esvaziando vínculos conforme PU-14 (renumeração de ordem, sem órfãos); 10 e2e e 3 de persistência
  - 2026-12-08 — teste_local: Papel (consultar, listar, atualizar, excluir), atualizar porta, remover participante e uso de evento e ACL persistida antes do efeito (permissão gestao_<operação>, negação sem concessão e após revogação); 3 e2e
  - 2026-12-08 — teste_local: ACL sempre exigida na gestão, sem modo de bootstrap: negação sem concessão ou sem ACL composta e após revogação, também no executável em subprocesso com banco semeado por fixture
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — teste_local: PU-22: inativar e reativar pessoa e equipamento no lugar de excluir, listas só com ativos, recusa em novos eventos, equipes e associações e preservação dos eventos existentes; a gestão pela CLI deixa de usar a ACL (decisão do usuário); 18 testes de gestão
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
  - 2026-12-12 — teste_local: ACL e cadastro de etapas passaram pela fachada da CLI em ambiente temporário, com recusas no evento incorreto ou quando sem autorização. (`test/interfaces/cli-etapas-evento-e2e.test.js`)
  - 2026-12-13 — teste_local: CLI em invocações separadas sobre JSON temporário: cadastro de etapa com escala vazia, recusa sem operador, reabertura, vínculo de canais e retorno por evento. A revisão da ACL, as recusas e a revogação foram conferidas pelo cadastro local. (`test/interfaces/cli-gestao-executavel-e2e.test.js`)
  - 2026-12-18 — ci: Cadastros e ACL no JSON, persistência em invocações separadas e preservação dos dados nas recusas passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50297065172/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50297065172/attempts/1)) · revisão `6abf6c3c375aed71d8837305b53bd22c3f44c579`
  - 2026-12-23 — teste_local: Teste intermitente sob carga: o limite de 30 s por teste dependia do tempo de partida de várias invocações seguidas do executável. Os testes passaram a esperar a saída de cada processo, com t.signal e um limite só contra travamento. Sob carga artificial (8 processos ocupando 2 núcleos, concorrência 4), 5 rodadas seguidas passaram. (`test/interfaces/cli-gestao-executavel-e2e.test.js`)
  - 2026-12-23 — teste_local: CLI e banco JSON: nome do evento (cadastrar, atualizar, listar, recusar) e atributos do equipamento, ida e volta e leitura de dados sem os campos
  - 2026-12-23 — teste_local: Excluir o evento atual anota a troca para o padrão na mesma escrita (`test/integracoes/registro-troca-evento.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
- **Limitações:**
  - Sem autenticação administrativa: quem usa o terminal é administrador e a proteção é o acesso ao computador
  - Regras da ACL que citam um papel excluído permanecem, pois a ACL referencia o papel por identificador sem chave estrangeira
  - Inativação não bloqueia editar as opções de uma pessoa inativa
  - A CLI lê o JSON de instalação existente. A importação de bases SQLite exige procedimento próprio.
  - Nome do evento e atributos descritivos de 23/12/2026 só têm teste local, sem CI; o adapter SQLite não os grava.
- **Critério de promoção:** CI em Windows e Linux para os cadastros, a ACL e as revisões no adapter JSON.
- **Próximo passo:** Tratar eventual importação de SQLite em entrega própria se houver base a incorporar.

### HOLYRICS-MODULO

- **Título:** Módulo do Holyrics para trocar etapa e mutar pela API local
- **Nível/andamento:** proposto / proximo
- **Depende de:** API-LOCAL
- **Especificação:** [docs/especificacoes/interfaces/api-local/especificacao.md](../especificacoes/interfaces/api-local/especificacao.md)
- **Limitações:**
  - Baseado na documentação pública do Holyrics; nada testado em um Holyrics instalado
  - Distribuir pelo próprio Holyrics pode exigir acordo de parceria, conforme a licença dos módulos
  - A cue da etapa seguinte sobrescreve os volumes de retorno; a troca por gatilho torna isso mais frequente
- **Próximo passo:** Após a API local, confirmar em um Holyrics instalado as ações de gatilho, o envio do token e as listas na configuração

### INTERFACE-CLI

- **Título:** CLI da reconstrução
- **Nível/andamento:** fisico / em_andamento
- **Depende de:** APP-COMPOSICAO
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md), [docs/especificacoes/interfaces/indice.md](../especificacoes/interfaces/indice.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/dominio/voz/vinculo-entrada-computador.md](../especificacoes/dominio/voz/vinculo-entrada-computador.md)
- **Código:** [src/interfaces/cli-leitura.js](../../src/interfaces/cli-leitura.js), [src/interfaces/soundcraft.js](../../src/interfaces/soundcraft.js), [src/interfaces/cli-leitura-worker.js](../../src/interfaces/cli-leitura-worker.js), [src/interfaces/cli-piloto.js](../../src/interfaces/cli-piloto.js), [src/interfaces/cli-catalogo.js](../../src/interfaces/cli-catalogo.js), [src/aplicacao/operacoes/catalogo-operacoes-piloto.js](../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js), [scripts/coletar-leitura-m1.js](../../scripts/coletar-leitura-m1.js), [src/interfaces/cli-simulacao-etapa.js](../../src/interfaces/cli-simulacao-etapa.js), [scripts/validar-leitura-m1.js](../../scripts/validar-leitura-m1.js), [src/composicao/retorno-texto.js](../../src/composicao/retorno-texto.js), [src/composicao/configuracao-piloto.js](../../src/composicao/configuracao-piloto.js), [src/composicao/observacao-continua.js](../../src/composicao/observacao-continua.js)
- **Testes:** [test/interfaces/cli-leitura.test.js](../../test/interfaces/cli-leitura.test.js), [test/interfaces/cli-leitura-e2e.test.js](../../test/interfaces/cli-leitura-e2e.test.js), [test/aplicacao/ajustar-retorno-simulado.test.js](../../test/aplicacao/ajustar-retorno-simulado.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js), [test/interfaces/cli-catalogo.test.js](../../test/interfaces/cli-catalogo.test.js), [test/interfaces/cli-registro-piloto-e2e.test.js](../../test/interfaces/cli-registro-piloto-e2e.test.js), [test/interfaces/cli-restauracao-piloto-e2e.test.js](../../test/interfaces/cli-restauracao-piloto-e2e.test.js), [test/scripts/coletar-leitura-m1.test.js](../../test/scripts/coletar-leitura-m1.test.js), [test/interfaces/cli-conexao-mesa-e2e.test.js](../../test/interfaces/cli-conexao-mesa-e2e.test.js), [test/interfaces/cli-instalacao-e2e.test.js](../../test/interfaces/cli-instalacao-e2e.test.js), [test/interfaces/cli-etapas-evento-e2e.test.js](../../test/interfaces/cli-etapas-evento-e2e.test.js), [test/interfaces/cli-observacao-patch-e2e.test.js](../../test/interfaces/cli-observacao-patch-e2e.test.js), [test/interfaces/cli-voz-piloto-e2e.test.js](../../test/interfaces/cli-voz-piloto-e2e.test.js), [test/scripts/validar-leitura-m1.test.js](../../test/scripts/validar-leitura-m1.test.js), [test/interfaces/cli-comissionamento-envio-e2e.test.js](../../test/interfaces/cli-comissionamento-envio-e2e.test.js), [test/interfaces/tui-executavel-e2e.test.js](../../test/interfaces/tui-executavel-e2e.test.js), [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js), [test/interfaces/cli-retorno-texto-acl-e2e.test.js](../../test/interfaces/cli-retorno-texto-acl-e2e.test.js), [test/scripts/fronteiras-arquitetura.test.js](../../test/scripts/fronteiras-arquitetura.test.js), [test/interfaces/cli-voz-entrada-vinculada-e2e.test.js](../../test/interfaces/cli-voz-entrada-vinculada-e2e.test.js)
- **Critérios rastreados:** [LEITURA-SEM-ESCRITA](../especificacoes/aplicacao/piloto-voz-retorno.md#cli-de-leitura-supervisionada), [PRAZO-SEM-SUCESSO](../especificacoes/aplicacao/piloto-voz-retorno.md#cli-de-leitura-supervisionada), [CONTROLE-SUPERVISIONADO-SEM-DECLARACAO](../especificacoes/aplicacao/piloto-voz-retorno.md#verifica%C3%A7%C3%A3o-de-capacidade-com-mesa-simulada), [HISTORICO-NA-CLI-DO-PILOTO](../especificacoes/aplicacao/piloto-voz-retorno.md#registro-local), [RESTAURACAO-JSONL-PELO-OPERADOR](../especificacoes/aplicacao/piloto-voz-retorno.md#restaura%C3%A7%C3%A3o-administrativa), [COLETA-M1-LEITURA-E-RECUPERACAO](../especificacoes/aplicacao/piloto-voz-retorno.md#coleta-da-leitura-para-o-aceite-do-m1), [LEITURA-PELO-CADASTRO-DA-MESA](../especificacoes/aplicacao/piloto-voz-retorno.md#cli-de-leitura-supervisionada), [EDICAO-INSTALACAO-PELA-CLI](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [SIMULACAO-TROCA-ETAPA-PELA-CLI](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [CLI-ACOMPANHA-MESA-E-PATCH](../especificacoes/interfaces/cli/especificacao.md#acesso-administrativo-inicial), [HISTORICO-DE-VOZ-NA-CLI](../especificacoes/aplicacao/piloto-voz-retorno.md#hist%C3%B3rico-da-invoca%C3%A7%C3%A3o-de-voz), [VALIDACAO-CONJUNTA-LEITURA-M1](../especificacoes/aplicacao/piloto-voz-retorno.md#valida%C3%A7%C3%A3o-conjunta-dos-relat%C3%B3rios-de-leitura), [CLI-COMISSIONAMENTO-AUTORIZADO](../especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-n%C3%ADvel-de-envio-no-t5), [CLI-COMISSIONAMENTO-VOZ](../especificacoes/interfaces/cli/especificacao.md#comissionamento-de-voz-no-piloto), [ROTA-DO-TERMINAL-E-VALIDACAO-COMUM](../especificacoes/interfaces/cli/especificacao.md#compatibilidade-do-piloto), [CLI-SESSAO-DE-DESFAZER](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-das-opera%C3%A7%C3%B5es-gen%C3%A9ricas), [ADAPTERS-NA-COMPOSICAO](../especificacoes/interfaces/cli/especificacao.md#compatibilidade-do-piloto), [ENTRADA-COMPUTADOR-COMISSIONAMENTO](../especificacoes/dominio/voz/vinculo-entrada-computador.md#crit%C3%A9rios-de-aceite)
- **Evidências:**
  - 2026-12-03 — teste_local: CLI de leitura testada com processos e transporte simulados, inclusive encerramento de filho Node pendente
  - 2026-12-03 — ci: CI Windows e Linux do commit 23d4ec9 para CLI de leitura supervisionada ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47134888336](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47134888336))
  - 2026-12-03 — teste_local: CLI e worker com fork fixado leram canal e envio de peer WebSocket em loopback sem SETD/SETS outbound
  - 2026-12-03 — ci: CI Windows e Linux do commit 4710eb7 com CLI, fork e peer WebSocket local ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47161652690](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47161652690))
  - 2026-12-03 — teste_local: No commit e0d0dcd, variante do teste WebSocket local com o envio dos quatro campos suprimido: saída 0, encerramento confirmado e quatro observações desconhecidas (`test/interfaces/cli-leitura-e2e.test.js`)
  - 2026-12-03 — teste_local: Processo Node da CLI executou simular-ajuste com arquivo do piloto, saída JSON e códigos distintos para configuração e argumentos inválidos (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-06 — teste_local: Processo Node da CLI executou ajuste, recusa de teto, entrada inválida, desfazer e recusa por frequência na mesma sessão JSONL (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-06 — fisico: Leitura autorizada na Ui24R pelo comando observar com fork fixado e janela de 5000 ms. Canal 17 com mute false, fader linear 0.5523450453. Envio para AUX 3 com mute false e nível 0. Os quatro campos vieram observados na mesma geração, encerramento confirmado e saída 0. Consulta somente de leitura. (`991d7ee`)
  - 2026-12-06 — teste_local: O comando controlar-retorno abriu sessão com fork fixado, resolveu participante e envio pela configuração, processou comandos JSONL e distinguiu observação, recusa, resultado desconhecido e encerramento. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-07 — teste_local: Os quatro comandos do piloto passaram a receber parâmetros tipados pelo catálogo. O executável gerou ajuda sem sessão e manteve os contratos de saída. Novo registro apareceu na ajuda e executou sem mudança no parser. (`test/interfaces/cli-catalogo.test.js`)
  - 2026-12-07 — teste_local: O executável publicou validar-config no catálogo, com ajuda e formatos texto e JSON. (`test/interfaces/cli-catalogo.test.js`)
  - 2026-12-07 — teste_local: A consulta de controlar-retorno acrescentou motivo a escopo_negado e conservou a saída publicada dos pedidos de escrita. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-08 — teste_local: Composição local do executável (banco em arquivo e operador por ambiente) e grupos de gestão e de mesa no catálogo; ver GESTAO-CADASTROS-CLI e INTERFACE-DISPATCH
  - 2026-12-10 — teste_local: Em Windows e Node 24.21.0, cli-leitura-e2e reportou prazo_supervisao sob execução simultânea de verificações. Passou isolado e na segunda suíte em sequência. A causa do estouro de prazo segue em investigação. (`test/interfaces/cli-leitura-e2e.test.js`)
  - 2026-12-10 — teste_local: O executável supervisionado leu um envio no peer local, recusou ajuste antes da emissão e preservou o nível observado. A fixture com declaração exercitou escrita, restauração e T6 com queda. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-11 — teste_local: Em dez repetições sequenciais no Windows, a leitura via worker e WebSocket de loopback passou com tempos totais entre 2,87 e 3,06 s. A falha histórica prazo_supervisao sob concorrência permanece aberta. (`test/interfaces/cli-leitura-e2e.test.js`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, leitura e encerramento via worker em loopback, despacho de restauração e recusa de escrita sem capacidade passaram em Windows e Linux. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
  - 2026-12-11 — teste_local: Falha reproduzida no Windows com Node 24.21.0: 8 de 8 workers em paralelo atingiram prazo_supervisao aos 3,35 s com janela de 350 ms. Em sete conexões WebSocket, a abertura só ocorreu entre 3217 e 3293 ms. Um atraso injetado de 3300 ms antes da prontidão reproduziu a falha isoladamente. (`test/interfaces/cli-leitura-e2e.test.js`)
  - 2026-12-11 — teste_local: Com prazos separados, duas rodadas de oito workers em paralelo observaram os quatro campos em todos os casos. A prontidão levou 2118–2439 ms, a consulta 401–446 ms e a saída 11–19 ms. Com atraso de 3300 ms injetado, as etapas levaram 4273, 406 e 22 ms e os quatro campos foram observados. (`test/interfaces/cli-leitura-e2e.test.js`)
  - **LEITURA-RECUPERACAO-EVIDENCIA-SIMULADA** · 2026-12-12 — teste_local: O roteiro chamou observar em três processos distintos na fixture WebSocket. O envio foi observado inicialmente, ficou indisponível durante a perda de conexão e exibiu o valor novo após restabelecer. Nenhum quadro de escrita foi emitido. (`test/scripts/coletar-leitura-m1.test.js`)
  - 2026-12-12 — teste_local: Em uma execução da aderência completa, o cenário de histórico JSONL falhou no vínculo INTERFACE-CLI e passou nas duas outras referências da mesma rodada e na reexecução direta. O verificador não mostrou a causa da falha isolada. (`test/interfaces/cli-registro-piloto-e2e.test.js`)
  - 2026-12-18 — teste_local: O validador conferiu as três fases com arquivos fictícios e aceitou os JSONs produzidos pelo coletor em loopback. As recusas cobriram metadados divergentes, observação incompatível, resultado inconsistente, fases incompletas e erro de entrada. Passaram nove testes focados. (`test/scripts/validar-leitura-m1.test.js`)
  - 2026-12-20 — fisico: Ui24R 3.4.8318-ui24, canal 20/AUX 10. A CLI leu 0 e recusou antes de emitir o ajuste solicitado para 1 ponto. Outra conexão confirmou nível 0 após a recusa. (`6800ab71c18b2a704001e45ab09d61d9d3c7e880`)
  - 2026-12-23 — teste_local: Teste intermitente sob carga: prazos fixos por processo filho (8 s no comissionamento, 15 s na coleta, 5 s no catálogo) e por teste (12 a 30 s) matavam a CLI ainda em carga, e a janela de 500 ms do comissionamento recusava com observacao_inicial_ou_identidade_indisponivel. Os testes passaram a esperar a saída do processo, com t.signal e um limite só contra travamento; o comissionamento usa o prazo de 5000 ms, que é teto e não atrasa o caso com eco. Na coleta, a porta fica ocupada durante a queda em vez de ser liberada e reaberta, e a falha mostra o relatório. Sob carga artificial (8 processos ocupando 2 núcleos, concorrência 4), 5 rodadas seguidas passaram. (`test/interfaces/cli-comissionamento-envio-e2e.test.js`)
  - 2026-12-23 — teste_local: As composições da configuração do piloto, da observação contínua e do retorno por texto passaram para src/composicao/ e entregam funções de montagem em vez de reexportar ou repassar símbolos, sem mudança no comportamento da CLI. O lint trata a pasta como composição, importável só pelas interfaces. Os testes da CLI e da TUI afetados, inclusive os e2e do piloto e da observação contínua, passaram. (`test/interfaces/cli-catalogo.test.js`)
  - 2026-12-23 — teste_local: Teste intermitente sob carga. Ocorrência: primeira falha informada na CI do PR 52 (23/12), aprovada na nova execução; o log dessa falha não foi localizado. Causa reproduzida: spawnSync com prazo fixo de 8 s por processo encerrava a CLI ainda em carga (status null). Com 8 processos ocupando 2 núcleos e 4 arquivos em paralelo, na revisão 2398703, o cenário de execução e códigos de erro falhou em 12 de 12 rodadas e o de sessão na mesma entrada em 10 de 12. Os dois testes passaram a esperar a saída de cada processo, com t.signal, limite só contra travamento e diagnóstico na falha. Sob a mesma carga, 32 rodadas passaram sem falha. (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-24 — teste_local: retorno comissionar-voz com o vínculo salvo, vínculo ausente, dispositivo ambíguo e opções explícitas, com descoberta, captura, motor, Jev e mesa simulados; nenhum dispositivo ou mesa física; Windows (`test/interfaces/cli-voz-entrada-vinculada-e2e.test.js`)
- **Limitações:**
  - Em observar, código zero confirma encerramento; o JSON informa se cada campo foi observado
  - Em controlar-retorno, a operação usa o arquivo de configuração do piloto e atua em um envio de nível por comando
  - Identidade e política de acesso para a interface administrativa permanecem sem contrato
  - Firmware da Ui24R a registrar para a execução de leitura de 06/12.
  - Sob carga extrema (16 processos em 2 núcleos) o worker de observar não ficou pronto em 6 s e a CLI recusou com prazo_inicializacao; os testes e2e que leem pela supervisão ainda falham nessa condição
  - A coleta M1 em loopback mantém a janela de 350 ms, que não falhou nas rodadas sob carga
  - Sob carga artificial pesada (8 processos ocupando 2 núcleos, 4 arquivos em paralelo), cada teste de simulação da CLI levou dezenas de segundos; os testes só interrompem travamento em 120 s e não medem desempenho de partida da CLI
- **Critério de promoção:** Confirmar no CI os testes dos prazos separados. Confirmar leitura, recuperação e encerramento da composição atual na mesa, além de T5/T6/T10 autorizados (PU-01, PU-19).
- **Próximo passo:** Revisar a recuperação da leitura (PU-01) e rodar o primeiro ajuste em comissionamento autorizado. Retomar T5/T6/T10 pelo controle regular após evidência de capacidade (PU-19).

### INTERFACE-DISPATCH

- **Título:** Despachante de operações das interfaces
- **Nível/andamento:** ci / pausado
- **Depende de:** ACL-CONCESSOES, EXECUTOR-MUTE-ENVIO
- **Especificação:** [docs/especificacoes/interfaces/indice.md](../especificacoes/interfaces/indice.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/harness-interpretacao.md](../especificacoes/harness-interpretacao.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md)
- **Código:** [src/interfaces/dispatch-operacoes.js](../../src/interfaces/dispatch-operacoes.js), [src/aplicacao/operacoes/catalogo-operacoes-mesa.js](../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js), [src/aplicacao/operacoes/acesso-operacoes-mesa.js](../../src/aplicacao/operacoes/acesso-operacoes-mesa.js)
- **Testes:** [test/interfaces/dispatch-operacoes.test.js](../../test/interfaces/dispatch-operacoes.test.js), [test/integracoes/interface-harness-e2e.test.js](../../test/integracoes/interface-harness-e2e.test.js), [test/interfaces/cli-catalogo.test.js](../../test/interfaces/cli-catalogo.test.js), [test/interfaces/cli-retorno-texto-acl-e2e.test.js](../../test/interfaces/cli-retorno-texto-acl-e2e.test.js), [test/interfaces/cli-mesa-acl-e2e.test.js](../../test/interfaces/cli-mesa-acl-e2e.test.js), [test/harness/schema-catalogo-comum.test.js](../../test/harness/schema-catalogo-comum.test.js), [test/integracoes/operacoes-genericas-mesa-e2e.test.js](../../test/integracoes/operacoes-genericas-mesa-e2e.test.js), [test/integracoes/registro-troca-evento.test.js](../../test/integracoes/registro-troca-evento.test.js), [test/harness/valores-controle.test.js](../../test/harness/valores-controle.test.js), [test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js](../../test/interfaces/cli-voz-evento-obrigatorio-e2e.test.js)
- **Critérios rastreados:** [DESPACHO-COMUM](../especificacoes/interfaces/indice.md#crit%C3%A9rio-de-aceite-da-integra%C3%A7%C3%A3o-com-o-cat%C3%A1logo), [EXPOSICAO-HARNESS-DO-MUTE](../especificacoes/interfaces/indice.md#crit%C3%A9rio-de-aceite-da-integra%C3%A7%C3%A3o-com-o-cat%C3%A1logo), [GENERICAS-NO-CATALOGO](../especificacoes/harness-interpretacao.md#execu%C3%A7%C3%A3o-das-opera%C3%A7%C3%B5es-gen%C3%A9ricas), [TROCA-DE-EVENTO-NO-DESPACHO](../especificacoes/dominio/analise/registro-operacional.md#entrega-sem-duplicata), [CATALOGO-EVENTO-EXIGIDO](../especificacoes/harness-interpretacao.md#opera%C3%A7%C3%B5es-que-exigem-evento-definido)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — teste_local: Catálogo e autorizador injetados; cópias independentes de ator e parâmetros entre autorização e handler
  - 2026-12-07 — teste_local: A CLI do piloto chamou o despachante com contexto local. A fixture confirmou IDs e parâmetros exatos, excluiu operação sem exposição CLI e verificou que recusa de autorização não executa o handler. (`test/interfaces/cli-catalogo.test.js`)
  - 2026-12-08 — teste_local: A fachada recusou invocação direta sem exposição e reavaliou a autorização após a descoberta. CLI tipada e harness despacharam nivel_envio com fonte 4 e nível 55 pelo mesmo registro. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - 2026-12-08 — teste_local: Quatro operações de mesa registradas no catálogo comum com exposição na CLI (mesa envio|canal mute|nivel), operador e ACL persistida compostos fora dos argumentos; ajuda sem execução, negação sem efeito, revogação entre invocações, argumentos inválidos com código 2
  - 2026-12-08 — teste_local: Escopo por topologia observada nos comandos de mesa: topologia indisponível, vínculo estéreo e AUX em modo matriz negam com escopo_negado sem efeito (e2e cli-mesa-acl)
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 4981788 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48198518216))
  - 2026-12-09 — ci: CI em Windows e Linux (suíte completa, lint, docs e estado) no commit 522ac8c ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48224745572))
  - **M2-CATALOGO-E-CI-MESA** · 2026-12-18 — ci: CLI sobre o catálogo comum executou mute e ajuste de nível de canal e de envio na mesa simulada. A suíte verificou os destinos e valores finais, recusas sem escrita e topologia indisponível, estéreo ou em matriz. A matriz Node e Python e o check agregado passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50302479522/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50302479522/attempts/1)) · revisão `be49ce7dffb38e9a19d8c2998dc32b5f38a94fb8`
  - 2026-12-23 — teste_local: O despacho grava as trocas pendentes e publica a falha sem negar o pedido (`test/integracoes/registro-troca-evento.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
- **Limitações:**
  - O executável local recebe operador e caminho do JSON por ambiente. O contexto da ACL vem do último evento registrado.
  - A porta de mesa ainda precisa ser composta no executável. Os cenários de M2 injetam a mesa e a topologia simuladas.
- **Critério de promoção:** validação física autorizada (PU-01) com restauração observada
- **Próximo passo:** Compor a porta real da mesa na CLI após confirmar acesso e capacidade (PU-01). Validar o escopo observado (PU-10), a escala do fader (PU-12) e a escrita com restauração observada (PU-19).

### INTERFACE-TUI

- **Título:** Terminal administrativo em Ink: início, pessoas e demais cadastros
- **Nível/andamento:** simulado / proximo
- **Depende de:** INTERFACE-CLI, GESTAO-CADASTROS-CLI
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026 para iniciar o terminal administrativo.
- **Especificação:** [docs/especificacoes/interfaces/tui/especificacao.md](../especificacoes/interfaces/tui/especificacao.md), [docs/especificacoes/interfaces/indice.md](../especificacoes/interfaces/indice.md), [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md), [docs/especificacoes/dominio/equipamentos/equipamento.md](../especificacoes/dominio/equipamentos/equipamento.md), [docs/especificacoes/dominio/instalacao/vinculo-entrada.md](../especificacoes/dominio/instalacao/vinculo-entrada.md), [docs/especificacoes/dominio/eventos/calendario.md](../especificacoes/dominio/eventos/calendario.md), [docs/especificacoes/aplicacao/cadastro-instalacao.md](../especificacoes/aplicacao/cadastro-instalacao.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md), [docs/especificacoes/dominio/voz/vinculo-entrada-computador.md](../especificacoes/dominio/voz/vinculo-entrada-computador.md), [docs/especificacoes/aplicacao/executor-operacoes.md](../especificacoes/aplicacao/executor-operacoes.md), [docs/especificacoes/dominio/instalacao/configuracoes-instalacao.md](../especificacoes/dominio/instalacao/configuracoes-instalacao.md), [docs/especificacoes/interfaces/instalador.md](../especificacoes/interfaces/instalador.md), [docs/especificacoes/aplicacao/casos/instalacao/credencial-jev.md](../especificacoes/aplicacao/casos/instalacao/credencial-jev.md)
- **Código:** [src/interfaces/tui/conferencia-escuta.js](../../src/interfaces/tui/conferencia-escuta.js), [src/interfaces/tui/primeiro-uso.js](../../src/interfaces/tui/primeiro-uso.js), [src/interfaces/tui/lotes.js](../../src/interfaces/tui/lotes.js), [src/interfaces/tui/mesa-nomes.js](../../src/interfaces/tui/mesa-nomes.js), [src/composicao/terminal.js](../../src/composicao/terminal.js), [src/aplicacao/operacoes/validacao-parametros.js](../../src/aplicacao/operacoes/validacao-parametros.js), [src/interfaces/tui-entrada.js](../../src/interfaces/tui-entrada.js), [src/interfaces/tui/aplicativo.js](../../src/interfaces/tui/aplicativo.js), [src/interfaces/tui/componentes.js](../../src/interfaces/tui/componentes.js), [src/interfaces/tui/contexto.js](../../src/interfaces/tui/contexto.js), [src/interfaces/tui/desfechos.js](../../src/interfaces/tui/desfechos.js), [src/interfaces/tui/fronteira.js](../../src/interfaces/tui/fronteira.js), [src/interfaces/tui/inicio.js](../../src/interfaces/tui/inicio.js), [src/interfaces/tui/navegacao.js](../../src/interfaces/tui/navegacao.js), [src/interfaces/tui/pessoas.js](../../src/interfaces/tui/pessoas.js), [src/interfaces/tui/equipamentos.js](../../src/interfaces/tui/equipamentos.js), [src/interfaces/tui/equipes.js](../../src/interfaces/tui/equipes.js), [src/interfaces/tui/eventos.js](../../src/interfaces/tui/eventos.js), [src/interfaces/tui/acessos.js](../../src/interfaces/tui/acessos.js), [src/interfaces/tui/tema.js](../../src/interfaces/tui/tema.js), [src/interfaces/tui/instalacao.js](../../src/interfaces/tui/instalacao.js), [src/interfaces/tui/audio-voz.js](../../src/interfaces/tui/audio-voz.js), [src/interfaces/tui/mesa.js](../../src/interfaces/tui/mesa.js), [src/interfaces/tui/mesa-alvos.js](../../src/interfaces/tui/mesa-alvos.js), [src/interfaces/tui/mesa-desfechos.js](../../src/interfaces/tui/mesa-desfechos.js), [src/interfaces/tui/pedidos-voz.js](../../src/interfaces/tui/pedidos-voz.js), [src/interfaces/tui/formulario.js](../../src/interfaces/tui/formulario.js), [src/interfaces/tui/referencia.js](../../src/interfaces/tui/referencia.js), [src/interfaces/tui/seletor.js](../../src/interfaces/tui/seletor.js), [src/interfaces/tui/ficha.js](../../src/interfaces/tui/ficha.js), [src/interfaces/tui/relacoes.js](../../src/interfaces/tui/relacoes.js), [src/interfaces/tui/painel-escuta.js](../../src/interfaces/tui/painel-escuta.js), [src/interfaces/tui/escuta-texto.js](../../src/interfaces/tui/escuta-texto.js)
- **Testes:** [test/interfaces/tui-primeiro-uso.test.js](../../test/interfaces/tui-primeiro-uso.test.js), [test/interfaces/tui-conferencia-escuta.test.js](../../test/interfaces/tui-conferencia-escuta.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js), [test/interfaces/tui-executavel-e2e.test.js](../../test/interfaces/tui-executavel-e2e.test.js), [test/interfaces/tui-visual.test.js](../../test/interfaces/tui-visual.test.js), [test/aplicacao/composicao-terminal.test.js](../../test/aplicacao/composicao-terminal.test.js), [test/scripts/fronteiras-arquitetura.test.js](../../test/scripts/fronteiras-arquitetura.test.js), [test/interfaces/tui-instalacao.test.js](../../test/interfaces/tui-instalacao.test.js), [test/interfaces/tui-audio-voz.test.js](../../test/interfaces/tui-audio-voz.test.js), [test/interfaces/tui-ajuste-audio.test.js](../../test/interfaces/tui-ajuste-audio.test.js), [test/interfaces/tui-servico-voz.test.js](../../test/interfaces/tui-servico-voz.test.js), [test/interfaces/tui-confirmacao-voz.test.js](../../test/interfaces/tui-confirmacao-voz.test.js), [test/integracoes/tui-voz-acl-confirmacao-e2e.test.js](../../test/integracoes/tui-voz-acl-confirmacao-e2e.test.js), [test/interfaces/cli-voz-residente-e2e.test.js](../../test/interfaces/cli-voz-residente-e2e.test.js), [test/interfaces/cli-entrada-computador-e2e.test.js](../../test/interfaces/cli-entrada-computador-e2e.test.js), [test/interfaces/tui-mesa.test.js](../../test/interfaces/tui-mesa.test.js), [test/interfaces/tui-pedidos-voz.test.js](../../test/interfaces/tui-pedidos-voz.test.js), [test/interfaces/tui-conexao-portas.test.js](../../test/interfaces/tui-conexao-portas.test.js), [test/interfaces/tui-fichas.test.js](../../test/interfaces/tui-fichas.test.js), [test/interfaces/tui-painel-escuta.test.js](../../test/interfaces/tui-painel-escuta.test.js), [test/interfaces/tui-dados-voz.test.js](../../test/interfaces/tui-dados-voz.test.js), [test/interfaces/voz-pergunta-canal.test.js](../../test/interfaces/voz-pergunta-canal.test.js)
- **Critérios rastreados:** [TUI-AJUSTE-AUDIO](../especificacoes/interfaces/tui/especificacao.md#painel-da-escuta), [TUI-VOZ-APRESENTACAO](../especificacoes/interfaces/tui/especificacao.md#painel-da-escuta), [ENTRADA-E-TERMINAL](../especificacoes/interfaces/tui/especificacao.md#entrada-e-terminal), [CATALOGO-COMUM](../especificacoes/interfaces/tui/especificacao.md#composi%C3%A7%C3%A3o-e-fronteiras), [ESTADO-E-DESFECHOS](../especificacoes/interfaces/tui/especificacao.md#estado-pedidos-e-desfechos), [ERROS-POR-CAMPO](../especificacoes/interfaces/tui/especificacao.md#valida%C3%A7%C3%A3o-e-erros-por-campo), [TUI-01](../especificacoes/interfaces/tui/especificacao.md#tui-01-in%C3%ADcio-e-diagn%C3%B3stico), [TUI-02](../especificacoes/interfaces/tui/especificacao.md#tui-02-pessoas), [TUI-03](../especificacoes/interfaces/tui/especificacao.md#tui-03-equipamentos-e-conex%C3%B5es), [TUI-04](../especificacoes/interfaces/tui/especificacao.md#tui-04-equipes-e-eventos), [TUI-05](../especificacoes/interfaces/tui/especificacao.md#tui-05-perfis-e-acessos), [APRESENTACAO](../especificacoes/interfaces/tui/especificacao.md#apresenta%C3%A7%C3%A3o), [BUSCA](../especificacoes/interfaces/tui/especificacao.md#busca), [SEM-COR-E-LEITOR](../especificacoes/interfaces/tui/especificacao.md#sem-cor-e-leitor-de-tela), [TUI-NOME-DO-EVENTO](../especificacoes/dominio/eventos/evento.md#nome-do-evento), [TUI-ATRIBUTOS-DO-EQUIPAMENTO](../especificacoes/dominio/equipamentos/equipamento.md#atributos-descritivos), [TUI-ENTRADA-NA-MESA](../especificacoes/dominio/instalacao/vinculo-entrada.md#opera%C3%A7%C3%B5es), [ARMAZENAMENTO-NA-COMPOSICAO](../especificacoes/interfaces/tui/especificacao.md#composi%C3%A7%C3%A3o-e-fronteiras), [TUI-CALENDARIO](../especificacoes/interfaces/tui/especificacao.md#tui-04-equipes-e-eventos), [TUI-CARREGAMENTO](../especificacoes/interfaces/tui/especificacao.md#carregamento-de-tela), [TUI-INSTALACAO](../especificacoes/interfaces/tui/especificacao.md#instala%C3%A7%C3%A3o-levantamento-cadastrado), [ARQUIVO-DE-CADASTRO-AUSENTE](../especificacoes/interfaces/tui/especificacao.md#arquivo-de-cadastro-ausente-ou-ileg%C3%ADvel), [REGISTRO-NO-CONTEXTO-DO-TERMINAL](../especificacoes/dominio/analise/registro-operacional.md#entrega-sem-duplicata), [TUI-07](../especificacoes/interfaces/tui/especificacao.md#tui-07-%C3%A1udio-e-voz), [TUI-PYTHON-DA-DESCOBERTA](../especificacoes/dominio/voz/vinculo-entrada-computador.md#opera%C3%A7%C3%B5es), [TUI-06](../especificacoes/interfaces/tui/especificacao.md#tui-06-mesa), [TUI-PEDIDOS-VOZ](../especificacoes/interfaces/tui/especificacao.md#pedidos-de-voz), [TUI-CONEXOES-ENTRE-PORTAS](../especificacoes/interfaces/tui/especificacao.md#tui-03-equipamentos-e-conex%C3%B5es), [TUI-FICHAS](../especificacoes/interfaces/tui/especificacao.md#fichas-tabelas-e-seletores), [TUI-PERFIL-ALCANCE](../especificacoes/interfaces/tui/especificacao.md#tui-05-perfis-e-acessos), [TUI-CONFIGURACOES-INSTALACAO](../especificacoes/interfaces/tui/especificacao.md#configura%C3%A7%C3%B5es-da-instala%C3%A7%C3%A3o), [TUI-SEGREDO-NO-COFRE](../especificacoes/interfaces/instalador.md#credencial-do-jev), [USB-MESA-CADASTRO](../especificacoes/interfaces/tui/especificacao.md#tui-07-%C3%A1udio-e-voz), [ORIGEM-SEM-PESSOA](../especificacoes/interfaces/tui/especificacao.md#tui-07-%C3%A1udio-e-voz)
- **Evidências:**
  - 2026-12-23 — teste_local: TUI-01 e TUI-02 com porta simulada em ink-testing-library, equivalência com a CLI sobre JSON temporário e executável sem TTY; Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: TUI-03 com porta simulada em ink-testing-library e fronteira real sobre JSON temporário (equivalência com a CLI e conflito de revisão); Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: TUI-04 com porta simulada em ink-testing-library e fronteira real sobre JSON temporário (evento atual visto pela CLI e conflito de revisão de etapa); Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: TUI-05 com porta simulada em ink-testing-library e fronteira real sobre JSON temporário (concessão vista pela CLI, conflito de revisão e recusas da aplicação); Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: TUI-04 sem confirmação na seleção do evento (um único evento_selecionar com o ID, recusa na própria tela), com porta simulada em ink-testing-library; Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: Apresentação da TUI (caminho, funções visuais, busca, atalhos numéricos, estados, modo sem cor, texto linear e caracteres WGL4) com porta simulada em ink-testing-library e terminal simulado; Windows, Node 24 (`test/interfaces/tui-visual.test.js`)
  - 2026-12-23 — teste_local: TUI: lista e detalhe com nome do evento, alteração do nome, detalhe e alteração dos atributos do equipamento
  - 2026-12-23 — teste_local: Nome do evento e atributos do equipamento sobre a apresentação nova: test/interfaces/tui.test.js isolado, 54 de 54
  - 2026-12-23 — teste_local: CLI e terminal passam a receber banco e operador da mesma composição. O lint recusa, em src/interfaces/, imports de integrações e a leitura de SOUNDCRAFT_BANCO, SOUNDCRAFT_REGISTRO e SOUNDCRAFT_SESSAO_RETORNO. (`test/aplicacao/composicao-terminal.test.js`)
  - 2026-12-23 — teste_local: Calendário na TUI (evento atual e origem no início, encerrar, ocorrências com as recusas, limite sem pedido) com porta simulada em ink-testing-library e fronteira real sobre JSON temporário; tui.test.js, tui-visual.test.js e tui-executavel-e2e.test.js; Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: CAL-16 com relógio injetado, fronteira real e JSON temporário: abrir, voltar e recarregar telas não grava a marca do pedido e a seleção vence no prazo; ações do operador gravam; a declaração de carregamento não muda o resultado nem a ACL. Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — teste_local: Tela Instalação e mensagem de arquivo ausente, ilegível ou sem JSON, com fixture sintética, a composição e a fachada reais, ink-testing-library e a CLI em processo; Windows, Node 24 (`test/interfaces/tui-instalacao.test.js`)
  - 2026-12-23 — teste_local: A composição do terminal entrega o registro ao despacho só com SOUNDCRAFT_REGISTRO (`test/aplicacao/composicao-terminal.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-23 — teste_local: TUI-07 (áudio e voz) com porta simulada em ink-testing-library e fronteira real sobre JSON temporário com descoberta simulada; resolução do Python do .venv com pasta temporária; nenhum dispositivo real enumerado; Windows (`test/interfaces/tui-audio-voz.test.js`)
  - 2026-12-23 — teste_local: TUI-06 (tela Mesa) com a composição real do terminal, JSON temporário e mesa Ui simulada em loopback: gate ajustado e desfeito com os quadros conferidos, recusas sem escrita, resultado desconhecido sem reenvio e operação fictícia montada pela declaração; Windows, Node 24 (`test/interfaces/tui-mesa.test.js`)
  - 2026-12-24 — teste_local: Nível da principal ajustado e desfeito pela tela Mesa sobre a porta real e a mesa simulada. (`test/interfaces/tui-mesa.test.js`)
  - 2026-12-24 — teste_local: Pedidos de voz na TUI com a composição e a fachada reais, JSON e JSONL temporários e ink-testing-library; banco e histórico idênticos após a navegação; Windows, Node 24 (`test/interfaces/tui-pedidos-voz.test.js`)
  - 2026-12-24 — teste_local: Tela Mesa com os controles de canal, envio, efeito e grupo de mute, montada pela declaração do catálogo; quadros exatos na mesa simulada para pan, ganho em entrada compartilhada, phantom, envio de efeito, parâmetro de efeito e grupo de mute
  - 2026-12-24 — teste_local: Fichas, tabelas embutidas, seletor múltiplo e campo de referência com porta simulada em ink-testing-library e consultas de ficha reais sobre retrato fictício; suíte tui*.test.js com concorrência 1; Windows, Node 24 (`test/interfaces/tui-fichas.test.js`)
  - 2026-12-24 — teste_local: TUI-04 em Ink, Windows, Node 24.21.0. Perfil definido, substituído e removido, cue vinculada e desvinculada, recusa sem mesa e troca conferidas no JSON temporário. Porta falsa para os desfechos da carga, a recusa de exclusão do papel, as referências inversas e a colisão de ID. Quadros a 50 colunas. (`test/interfaces/tui.test.js`)
  - 2026-12-24 — teste_local: Cinco correções das fichas e seletores, cada uma reproduzida por teste antes do código: uso removido, administrador protegido, marca vencida, ficha de etapa em 40x12 e rótulo de homônimos; suíte tui*.test.js com concorrência 1; Windows, Node 24 (`test/interfaces/tui-fichas.test.js`)
  - 2026-12-24 — teste_local: TUI-PERFIL-ALCANCE em Ink com fachada real e JSON temporário reaberto, Windows, Node 24.21.0. Alcances comuns, concessão e retirada múltiplas, cópia de regras gerais e por evento e conflito após a primeira concessão. (`test/interfaces/tui.test.js`)
  - 2026-12-24 — teste_local: TUI-CONFIGURACOES-INSTALACAO em Ink com fachada real e JSON temporário, Windows, Node 24.21.0. Consulta conjunta, abertura das quatro edições e gravação da configuração de voz. A ficha de Áudio e voz mostra as faltas e envia a limpeza. (`test/interfaces/tui-instalacao.test.js`)
  - 2026-12-25 — teste_local: Início sem aviso no console, avisos do formulário, endereço da mesa recusado e lista de dispositivos, em Node 24.21.0 no Windows com fronteira e descoberta simuladas. Os cenários novos falharam com defeitos deliberados e passaram após a restauração. (`test/interfaces/tui.test.js`)
  - 2026-12-31 — teste_local: Conferência antes de escutar, situação da mesa no início, marcar por grupo ou todas nas regras de acesso, assuntos e nomes comuns na Mesa e ordem de Áudio e voz, em Ink com respostas simuladas, JSON temporário e mesa simulada, Windows, Node 24.21.0. (`test/interfaces/tui-conferencia-escuta.test.js`)
- **Limitações:**
  - TUI-01 a TUI-05 estão implementadas e provadas só com fronteira simulada e JSON temporário; falta CI e o aceite do marco M5
  - Sem autenticação nem ACL por operação ou campo na gestão: quem usa o terminal é administrador e a proteção é o acesso ao computador
  - Recusas do domínio não informam o campo
  - Sem verificação em cmd, PowerShell, Windows Terminal, acentos no console clássico, leitor de tela, Linux interativo ou Node 22
  - TUI-03 sem exclusão de equipamento, inclusão ou remoção de porta, conexões entre portas, vias e caminho: não há operação no catálogo comum; o cadastro aceita uma porta e as operações de equipamento não têm revisão
  - TUI-05 sem concessões por campo. Canal e saída do alvo específico são digitados. As operações de papel não têm revisão.
  - Apresentação sem teste em terminal real nem em leitor de tela: cores, molduras, acentos e anúncio do foco só foram observados em quadros simulados
  - TUI-04 sem troca de etapa na TUI de voz nem etapa ativa além das operações do catálogo, alteração de evento restrita ao nome, sem equipe do evento, estado, substituição de participante, alteração do retorno digital ou dos papéis habituais de um integrante; só as etapas comparam revisão
  - Teste intermitente sob carga: "terminal pequeno mostra aviso, ignora ações e preserva o formulário ao voltar ao tamanho" estourou a espera (cerca de 10 s) em 23/12/2026, antes da união com a apresentação nova, ao rodar junto de outros arquivos; isolado passa
  - A origem do evento atual não se atualiza sozinha: vale o momento da consulta. A lista de ocorrências é por evento e traz o período inteiro, sem escolha de datas
  - A tela Instalação é somente leitura: não edita a topologia nem mostra vias, caminho do sinal ou conexão de rede. A ocultação de endereço de rede cobre só IPv4 em texto livre
  - TUI-07 só com descoberta simulada: nenhum dispositivo real foi listado e a tela não foi vista em terminal real
  - A conferência antes de escutar só lê cadastros e a lista de dispositivos: não prova sinal do microfone, resposta da mesa nem validade da chave. Com microfone vinculado, abrir o painel parado inicia a descoberta em Python, que segue até o fim mesmo se a escuta começar antes
  - Sair de uma tela da TUI-07 descarta a resposta, mas não interrompe o processo Python da descoberta, que termina sozinho ou no prazo de 15 s
  - TUI-06 opera só a mesa simulada em loopback: nível, mute e processamentos
  - TUI-06 reconhece os alvos pelo nome do parâmetro (mesa, canal, destino, saida, saidas); outro parâmetro é digitado. Canais 1 a 24 e AUX 1 a 10 são fixos na tela; o nome do AUX depende de o levantamento citar o AUX na saída do retorno
  - TUI-06 não atualiza sozinha o valor atual: ele é lido ao escolher mesa e canal e depois de cada envio. Sem verificação em terminal real
  - Pedidos de voz: só as ações tentadas existem no histórico, sem as planejadas depois da falha; no máximo 200 pedidos, de um evento por vez, sem filtro de data; evento excluído não pode ser escolhido; ocorrência, uso e etapa aparecem pelo ID; sem verificação em terminal real
  - Fichas e seletores provados com porta simulada: as consultas de ficha usam a leitura real sobre retrato fictício, mas as operações de vínculo em lote não foram exercitadas pela tela sobre JSON real; sem terminal real nem leitor de tela
  - A troca com carga foi exercitada com respostas simuladas. A fronteira real sobre JSON temporário recusou a carga sem porta de mesa e confirmou a troca depois de desvincular a cue.
  - O identificador é derivado do nome pela aplicação e o campo só aparece quando a resposta o aponta; o rótulo de identidade do equipamento vem de equipamento_listar, e nos demais cadastros o seletor acrescenta o ID aos homônimos
  - papel-habitual começa desligado e é ligado pela tecla h; a tabela omite o código da porta e mostra o nome
  - A marca vencida do seletor compara nome, código, cor e modelo: registro recriado com os mesmos valores não é distinguível; na ficha da etapa, a tabela de pessoas ainda omite colunas em terminal estreito
- **Critério de promoção:** CI verde em Windows e Linux com os testes do terminal e aceite do marco M5.
- **Próximo passo:** Conferir o painel de voz e as fichas em terminal real com cadastro fictício, rodar o CI verde em Windows e Linux e obter o aceite do marco M5; captura, mesa e provedor reais exigem autorização específica.

### INTERFACE-WEB

- **Título:** Interface web de operação
- **Nível/andamento:** proposto / pausado
- **Depende de:** INTERFACE-DISPATCH
- **Especificação:** [docs/especificacoes/interfaces/indice.md](../especificacoes/interfaces/indice.md)
- **Próximo passo:** Ao priorizar a interface web, definir operações, fluxos de tela e integração autenticada com a fronteira comum

### PILOTO-CONFIG

- **Título:** Configuração do piloto em arquivo
- **Nível/andamento:** ci / proximo
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [src/integracoes/configuracao-piloto.js](../../src/integracoes/configuracao-piloto.js), [src/dominio/instalacao/configuracao-piloto.js](../../src/dominio/instalacao/configuracao-piloto.js)
- **Testes:** [test/aplicacao/ajustar-retorno-simulado.test.js](../../test/aplicacao/ajustar-retorno-simulado.test.js), [test/interfaces/cli-controle-e2e.test.js](../../test/interfaces/cli-controle-e2e.test.js), [test/interfaces/cli-catalogo.test.js](../../test/interfaces/cli-catalogo.test.js)
- **Critérios rastreados:** [PARES-E-TRAVAS-DA-CONFIGURACAO](../especificacoes/aplicacao/piloto-voz-retorno.md#valida%C3%A7%C3%A3o-local-da-configura%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-12-03 — teste_local: Validação local de participantes, fontes, travas e campos opcionais e recusa de JSON inválido pela CLI (`test/aplicacao/ajustar-retorno-simulado.test.js`)
  - 2026-12-06 — teste_local: O processo da CLI carregou arquivo fictício com canal 4 e AUX 3 e o peer recebeu somente escritas daquele envio. Teto e frequência vieram do arquivo validado. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-07 — teste_local: Com conexão bloqueada no processo, validar-config exibiu pares e travas em texto e JSON, distinguindo falha de leitura, de JSON, de campo ou de biblioteca sem expor valores inválidos. (`test/interfaces/cli-catalogo.test.js`)
  - 2026-12-11 — ci: No commit c5e0ed8 da main, validar-config com arquivo fictício e as sessões de controle sobre WebSocket local passaram em Windows e Linux. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48866591249))
- **Critério de promoção:** Confirmar a configuração efetiva, validar o arquivo com os dados do piloto e conferir os vínculos nos testes autorizados (PU-21).
- **Próximo passo:** Obter o caminho do JSON com os dois músicos cadastrados, projetar os campos do piloto e validar offline canal, AUX, fontes autorizadas e teto (PU-21).

### PILOTO-ENSAIO-VISITA

- **Título:** Ensaio offline da visita de leitura e comissionamento
- **Nível/andamento:** simulado / em_andamento
- **Depende de:** INTERFACE-CLI, APP-COMPOSICAO, MESA-UI-WS-SIMULADA
- **Especificação:** [docs/especificacoes/aplicacao/piloto-voz-retorno.md](../especificacoes/aplicacao/piloto-voz-retorno.md)
- **Código:** [scripts/ensaiar-visita-m1.js](../../scripts/ensaiar-visita-m1.js)
- **Testes:** [test/scripts/ensaiar-visita-m1.test.js](../../test/scripts/ensaiar-visita-m1.test.js)
- **Critérios rastreados:** [ENSAIO-VISITA-LOOPBACK](../especificacoes/aplicacao/piloto-voz-retorno.md#ensaio-offline-da-visita-de-leitura-e-comissionamento)
- **Evidências:**
  - 2026-12-22 — teste_local: Em loopback, com e sem eco ao emissor, o roteiro cadastrou a conexão, validou as três fases de leitura sem escrita, mediu o eco com restauração e executou o T5 no canal 20/AUX 10. Com eco, o T5 foi comprovado e o envio voltou a 0. Sem eco, o T5 terminou inconclusivo após uma única escrita de 0,01 e exigiu restauração manual. Argumentos inválidos, opção de endereço e pasta existente foram recusados antes de abrir o simulador. (`test/scripts/ensaiar-visita-m1.test.js`)
  - 2026-12-23 — teste_local: Teste intermitente no CI Windows do PR 42 (run 51337450356, 23/12): o cenário sem eco saiu com código 1 em vez de 0 na suíte completa, após passar na aderência da mesma execução. O log não guarda o relatório, então a etapa divergente do CI não foi identificada. Causa provável, reproduzida localmente: a janela de 500 ms pedida pelo teste; sob carga, o T5 recusou na observação inicial e o roteiro terminou em divergência (12 de 12 execuções em duas cargas artificiais). O teste passou a pedir 5000 ms, padrão da coleta de leitura, a esperar o processo com t.signal e o limite de travamento, e a falha mostra saída, relatório e coletas. Com a correção, 10 rodadas isoladas e 5 rodadas junto a outras suítes de loopback e 4 processos ocupando CPU passaram. (`test/scripts/ensaiar-visita-m1.test.js`)
- **Limitações:**
  - Usa o simulador por estado com identidade ui24 sobrescrita sobre o estado base do mixer em software, sem o traço real da Ui24R.
  - A queda é emulada com o fechamento do servidor, sem perda de rede com a conexão aberta.
  - T6 e T10 ficam fora do ensaio porque controlar-retorno recusa a escrita sem fonte de capacidade aprovada.
  - Sob carga artificial extrema (8 ensaios em paralelo e 16 processos ocupando 16 núcleos lógicos), os limites de processo da própria coleta ainda divergem: coletar-leitura-m1.js encerra a CLI após prazo + 13 s (falha_coleta) e observar recusa com prazo_inicializacao após 6 s. Os valores do roteiro e do produto não foram alterados.
- **Critério de promoção:** Registrar a execução verde do CI Windows/Linux desta revisão e usar o roteiro na visita autorizada, comparando cada etapa com o resultado físico (PU-01, PU-19). Descartar se a visita adotar outra sequência.
- **Próximo passo:** Na visita autorizada, seguir o roteiro de campo: leitura em três fases, verificação de eco ao emissor e T5. Sem eco, não executar o T5 nem a prova de voz até a decisão da PU-27 (PU-01, PU-19, PU-27).

### CADASTRO-INSTALACAO-JSON

- **Título:** Cadastro, consulta e edição da instalação em JSON
- **Nível/andamento:** simulado / bloqueado
- **Especificação:** [docs/especificacoes/aplicacao/cadastro-instalacao.md](../especificacoes/aplicacao/cadastro-instalacao.md), [docs/especificacoes/dominio/eventos/evento.md](../especificacoes/dominio/eventos/evento.md), [docs/especificacoes/dominio/analise/registro-operacional.md](../especificacoes/dominio/analise/registro-operacional.md), [docs/especificacoes/aplicacao/casos/instalacao/cadastro-instalacao.md](../especificacoes/aplicacao/casos/instalacao/cadastro-instalacao.md), [docs/especificacoes/dominio/eventos/etapa.md](../especificacoes/dominio/eventos/etapa.md)
- **Código:** [src/dominio/instalacao/cadastro-instalacao.js](../../src/dominio/instalacao/cadastro-instalacao.js), [src/aplicacao/casos-de-uso/instalacao/cadastro-instalacao.js](../../src/aplicacao/casos-de-uso/instalacao/cadastro-instalacao.js), [src/composicao/instalacao.js](../../src/composicao/instalacao.js), [src/integracoes/repositorio-instalacao-json.js](../../src/integracoes/repositorio-instalacao-json.js), [src/interfaces/cli-instalacao.js](../../src/interfaces/cli-instalacao.js), [src/dominio/instalacao/cadastros-locais.js](../../src/dominio/instalacao/cadastros-locais.js), [src/aplicacao/casos-de-uso/instalacao/index.js](../../src/aplicacao/casos-de-uso/instalacao/index.js)
- **Testes:** [test/interfaces/cli-instalacao-e2e.test.js](../../test/interfaces/cli-instalacao-e2e.test.js), [test/interfaces/cli-gestao-executavel-e2e.test.js](../../test/interfaces/cli-gestao-executavel-e2e.test.js), [test/integracoes/repositorio-instalacao-json.test.js](../../test/integracoes/repositorio-instalacao-json.test.js), [test/integracoes/banco-local-json-descritivos.test.js](../../test/integracoes/banco-local-json-descritivos.test.js), [test/interfaces/tui-instalacao.test.js](../../test/interfaces/tui-instalacao.test.js), [test/integracoes/registro-troca-evento.test.js](../../test/integracoes/registro-troca-evento.test.js), [test/interfaces/cli-etapa-perfis-e2e.test.js](../../test/interfaces/cli-etapa-perfis-e2e.test.js)
- **Critérios rastreados:** [TOPOLOGIA-JSON-PELO-OPERADOR](../especificacoes/aplicacao/cadastro-instalacao.md#edi%C3%A7%C3%B5es-pontuais-pelo-operador), [REGISTRO-E-LEITURA-DA-INSTALACAO](../especificacoes/aplicacao/cadastro-instalacao.md#opera%C3%A7%C3%B5es-locais), [DOCUMENTO-COM-CADASTROS-LOCAIS](../especificacoes/aplicacao/cadastro-instalacao.md#cadastros-e-acl-no-json), [SUBSTITUICAO-JSON-EPERM-NO-WINDOWS](../especificacoes/aplicacao/cadastro-instalacao.md#edi%C3%A7%C3%B5es-pontuais-pelo-operador), [NOME-DE-EVENTO-CONFERIDO-NO-DOCUMENTO](../especificacoes/dominio/eventos/evento.md#nome-do-evento), [TOPOLOGIA-LEGIVEL-E-FALHA-DO-ARQUIVO](../especificacoes/aplicacao/cadastro-instalacao.md#consulta-da-topologia), [TROCAS-PENDENTES-NO-DOCUMENTO](../especificacoes/dominio/analise/registro-operacional.md#entrega-sem-duplicata), [PERFIS-DE-ETAPA-GRAVADOS](../especificacoes/dominio/eventos/etapa.md#perfil-por-etapa), [CONFIGURACOES-DE-ETAPA-GRAVADAS](../especificacoes/dominio/eventos/etapa.md#configura%C3%A7%C3%B5es-da-mesa-na-etapa)
- **Evidências:**
  - 2026-12-07 — teste_local: Processos distintos registraram e releram uma instalação fictícia. A CLI recusou JSON inválido, referência a porta inexistente e um dos dois registros concorrentes, preservando o documento vencedor. (`test/interfaces/cli-instalacao-e2e.test.js`)
  - 2026-12-07 — teste_local: A composição registrou, leu e consultou opções usando o mesmo repositório padrão. O teste distinguiu retorno mapeado de retorno pendente e verificou a seleção explícita de outro arquivo. (`test/interfaces/cli-instalacao-e2e.test.js`)
  - 2026-12-12 — teste_local: A CLI editou porta, canais de fonte e mapeamento de retorno em arquivo temporário e preservou conexões e escolha do músico após reabrir. Recusou operador ausente, referência inválida e disputa pela trava sem alterar o arquivo. (`test/interfaces/cli-instalacao-e2e.test.js`)
  - 2026-12-13 — teste_local: O adapter leu uma instalação anterior à extensão de cadastros e persistiu pessoas e eventos no mesmo documento. Arquivo ausente e operador ausente foram recusados. (`test/interfaces/cli-gestao-executavel-e2e.test.js`)
  - 2026-12-16 — teste_local: Após integrar 3751d74, a aderência e a execução isolada expuseram falha_gravacao na semeadura. Uma sonda confirmou EPERM em rename em 13 de 20 cadastros fictícios no Windows com Node 24.21.0. A regressão verificou retomada limitada, trava, transformação única e conservação da versão anterior. Depois da correção, os 18 testes focados passaram. (`test/integracoes/repositorio-instalacao-json.test.js`)
  - 2026-12-23 — teste_local: Documento com eventos sem nome é aceito; nome repetido é recusado
  - 2026-12-23 — teste_local: Consulta da topologia com nomes legíveis sem gravação e texto de falha do arquivo na CLI, com o JSON de stdout inalterado; fixture sintética, Windows, Node 24 (`test/interfaces/tui-instalacao.test.js`)
  - 2026-12-23 — teste_local: Campo opcional de trocas pendentes validado na leitura do documento (`test/integracoes/registro-troca-evento.test.js`)
- **Limitações:**
  - A porta registra um documento por arquivo. A publicação exclusiva exige suporte a hard links no sistema de arquivos de destino.
- **Critério de promoção:** Executar no CI em Windows e Linux o registro exclusivo concorrente, a leitura e as edições pontuais, verificando referências e recusa pela CLI.
- **Próximo passo:** Identificar a correspondência entre o cadastro JSON e a configuração dos dois músicos do piloto (PU-21).
- **Bloqueio:** Os dois músicos foram informados como cadastrados em JSON. Falta identificar ou completar os vínculos de canal, AUX, fontes e teto no arquivo que alimentará o piloto (PU-21).

### INSTALACAO-CONEXAO-PORTAS

- **Título:** Conexão entre portas de equipamentos na CLI e no terminal
- **Nível/andamento:** simulado / proximo
- **Depende de:** CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, INTERFACE-TUI
- **Trabalho fora do marco:** Pedido explícito do usuário em 24/12/2026: faltavam os casos de uso para vincular equipamentos uns aos outros.
- **Especificação:** [docs/especificacoes/dominio/instalacao/conexao-portas.md](../especificacoes/dominio/instalacao/conexao-portas.md), [docs/especificacoes/aplicacao/casos/equipamentos/conectar-portas.md](../especificacoes/aplicacao/casos/equipamentos/conectar-portas.md), [docs/especificacoes/aplicacao/casos/equipamentos/consultar-conexoes-portas.md](../especificacoes/aplicacao/casos/equipamentos/consultar-conexoes-portas.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/interfaces/tui/especificacao.md](../especificacoes/interfaces/tui/especificacao.md)
- **Código:** [src/dominio/instalacao/conexao-portas.js](../../src/dominio/instalacao/conexao-portas.js), [src/aplicacao/casos-de-uso/equipamentos/conectar-portas.js](../../src/aplicacao/casos-de-uso/equipamentos/conectar-portas.js), [src/aplicacao/casos-de-uso/equipamentos/consultar-conexoes-portas.js](../../src/aplicacao/casos-de-uso/equipamentos/consultar-conexoes-portas.js), [src/integracoes/conexoes-portas-json.js](../../src/integracoes/conexoes-portas-json.js)
- **Testes:** [test/aplicacao/casos-de-uso/conexao-portas.test.js](../../test/aplicacao/casos-de-uso/conexao-portas.test.js), [test/interfaces/cli-conexao-portas-e2e.test.js](../../test/interfaces/cli-conexao-portas-e2e.test.js), [test/interfaces/tui-conexao-portas.test.js](../../test/interfaces/tui-conexao-portas.test.js)
- **Critérios rastreados:** [CONEXAO-PORTAS-ACL](../especificacoes/aplicacao/casos/equipamentos/conectar-portas.md#crit%C3%A9rios-de-aceite), [CONEXAO-PORTAS-REGRAS](../especificacoes/dominio/instalacao/conexao-portas.md#regras-de-registro), [CONEXAO-PORTAS-DESCONECTAR](../especificacoes/aplicacao/casos/equipamentos/conectar-portas.md#crit%C3%A9rios-de-aceite), [CONEXAO-PORTAS-CONSULTA](../especificacoes/aplicacao/casos/equipamentos/consultar-conexoes-portas.md#crit%C3%A9rios-de-aceite), [CONEXAO-PORTAS-CLI](../especificacoes/dominio/instalacao/conexao-portas.md#opera%C3%A7%C3%B5es)
- **Evidências:**
  - 2026-12-24 — teste_local: Casos de uso com porta em memória, CLI em processos separados sobre JSON temporário (recusas sem alterar o arquivo) e terminal em ink-testing-library; Windows, Node 24 (`test/interfaces/cli-conexao-portas-e2e.test.js`)
- **Limitações:**
  - Somente no documento JSON; o adapter SQLite não grava conexões, como o vínculo com a entrada
  - Derivação em Y não é representada pelas operações: uma porta ocupada é recusada
  - Sem voz, sem conferência em terminal real e sem comprovação física
- **Critério de promoção:** CI verde em Windows e Linux e conferência da vista em terminal real
- **Próximo passo:** Conferir a vista de conexões em terminal real e rodar o CI em Windows e Linux. A voz fica para depois.

### INSTALACAO-VINCULO-ENTRADA

- **Título:** Vínculo de equipamento com a entrada da mesa na CLI e no terminal
- **Nível/andamento:** ci / proximo
- **Depende de:** CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, MESA-PATCH-CADASTRO, INTERFACE-TUI
- **Trabalho fora do marco:** Pedido explícito do usuário em 23/12/2026: fazer os vínculos por voz exige a operação, que não existe em nenhuma interface.
- **Especificação:** [docs/especificacoes/dominio/instalacao/vinculo-entrada.md](../especificacoes/dominio/instalacao/vinculo-entrada.md), [docs/especificacoes/aplicacao/cadastro-instalacao.md](../especificacoes/aplicacao/cadastro-instalacao.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md)
- **Código:** [src/dominio/instalacao/vinculo-entrada.js](../../src/dominio/instalacao/vinculo-entrada.js)
- **Testes:** [test/dominio/instalacao/vinculo-entrada.test.js](../../test/dominio/instalacao/vinculo-entrada.test.js), [test/integracoes/vinculos-entrada-json.test.js](../../test/integracoes/vinculos-entrada-json.test.js), [test/interfaces/cli-vinculo-entrada-e2e.test.js](../../test/interfaces/cli-vinculo-entrada-e2e.test.js), [test/interfaces/cli-instalacao-e2e.test.js](../../test/interfaces/cli-instalacao-e2e.test.js), [test/interfaces/tui.test.js](../../test/interfaces/tui.test.js)
- **Critérios rastreados:** [VINCULO-CONTRATO-DO-ITEM](../especificacoes/dominio/instalacao/vinculo-entrada.md#contrato), [VINCULO-COMPATIBILIDADE](../especificacoes/dominio/instalacao/vinculo-entrada.md#compatibilidade), [VINCULO-PATCH-OBSERVADO](../especificacoes/dominio/instalacao/vinculo-entrada.md#rela%C3%A7%C3%A3o-com-o-patch-observado), [VINCULO-OPERACOES-E-RECUSAS](../especificacoes/dominio/instalacao/vinculo-entrada.md#opera%C3%A7%C3%B5es)
- **Evidências:**
  - 2026-12-23 — teste_local: CLI em processos separados sobre documento temporário: definir, consultar, remover, recusas sem alteração (inclusive sem operador local e com revisão vencida), quatro situações com patch mais sem_patch e documento anterior preservado (`test/interfaces/cli-vinculo-entrada-e2e.test.js`)
  - 2026-12-23 — teste_local: V2 em simulação: vista Entrada na mesa em ink-testing-library (mesmos IDs e parâmetros da CLI, entrada ocupada, conflito e porta recusada preservando o formulário, vínculo em uso, remoção sem confirmação, escolha da mesa) e fronteira real sobre JSON temporário vista pela CLI; Windows, Node 24 (`test/interfaces/tui.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (suíte completa, job Node) na execução 51420306904: testes de domínio, adapter JSON e e2e da CLI do vínculo de entrada ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
- **Limitações:**
  - V1 também altera src/dominio/instalacao/cadastro-instalacao.js, src/aplicacao/casos-de-uso/instalacao/cadastro-instalacao.js, src/integracoes/acesso-mesa-json.js, src/aplicacao/operacoes/catalogo-gestao-cadastros.js, que seguem registrados em CADASTRO-INSTALACAO-JSON e GESTAO-CADASTROS-CLI; a rastreabilidade desta entrega só pode citar o módulo novo
  - Operações expostas na CLI e no terminal; voz pendente. A vista do terminal só foi observada em quadros simulados
  - O canal informado pela medusa não é representado: falta definir como o canal da medusa chega à entrada física da mesa
  - Uma versão anterior da aplicação recusa item com entradaFisica e sem canais
  - V2 altera src/interfaces/tui/equipamentos.js, componentes.js, desfechos.js e navegacao.js e test/interfaces/tui.test.js, que seguem registrados em INTERFACE-TUI (rastreabilidade TUI-ENTRADA-NA-MESA)
- **Critério de promoção:** Conferir a vista Entrada na mesa em terminal real, fora da simulação; a voz e o canal da medusa ficam fora deste nível
- **Próximo passo:** Conferir a vista em terminal real. A exposição ao harness segue VOZ-CADASTROS, com as pendências daquela entrega; a representação do canal da medusa depende de contrato.

### INSTALADOR

- **Título:** Instalador no terminal
- **Nível/andamento:** simulado / pausado
- **Depende de:** CADASTRO-INSTALACAO-JSON
- **Especificação:** [docs/arquitetura.md](../arquitetura.md), [docs/especificacoes/interfaces/instalador.md](../especificacoes/interfaces/instalador.md), [docs/especificacoes/aplicacao/casos/instalacao/credencial-jev.md](../especificacoes/aplicacao/casos/instalacao/credencial-jev.md), [docs/especificacoes/dominio/voz/configuracao-servico-voz.md](../especificacoes/dominio/voz/configuracao-servico-voz.md), [docs/especificacoes/interfaces/tui/especificacao.md](../especificacoes/interfaces/tui/especificacao.md), [docs/especificacoes/aplicacao/casos/instalacao/passos-instalacao.md](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md), [docs/especificacoes/integracoes/adapters/parakeet.md](../especificacoes/integracoes/adapters/parakeet.md)
- **Código:** [src/aplicacao/casos-de-uso/instalacao/credencial-jev.js](../../src/aplicacao/casos-de-uso/instalacao/credencial-jev.js), [src/composicao/segredos.js](../../src/composicao/segredos.js), [src/integracoes/adapters/cofre-windows.js](../../src/integracoes/adapters/cofre-windows.js), [src/aplicacao/casos-de-uso/instalacao/passos-instalacao.js](../../src/aplicacao/casos-de-uso/instalacao/passos-instalacao.js), [src/composicao/instalador.js](../../src/composicao/instalador.js), [src/composicao/instalador-observacao.js](../../src/composicao/instalador-observacao.js), [src/integracoes/adapters/instalacao-fichas.js](../../src/integracoes/adapters/instalacao-fichas.js), [src/integracoes/adapters/instalacao-programas.js](../../src/integracoes/adapters/instalacao-programas.js), [src/integracoes/adapters/instalacao-modelo.js](../../src/integracoes/adapters/instalacao-modelo.js), [instalar.cmd](../../instalar.cmd), [src/interfaces/instalar.js](../../src/interfaces/instalar.js), [src/composicao/inicio-instalador.js](../../src/composicao/inicio-instalador.js), [src/interfaces/tui/assistente.js](../../src/interfaces/tui/assistente.js), [src/aplicacao/casos-de-uso/instalacao/apoio/falhas-instalacao.js](../../src/aplicacao/casos-de-uso/instalacao/apoio/falhas-instalacao.js), [src/integracoes/adapters/instalacao-falhas.js](../../src/integracoes/adapters/instalacao-falhas.js)
- **Testes:** [test/composicao/segredos.test.js](../../test/composicao/segredos.test.js), [test/composicao/instalador.test.js](../../test/composicao/instalador.test.js), [test/composicao/instalador-observacao.test.js](../../test/composicao/instalador-observacao.test.js), [test/interfaces/tui-patch-instalacao.test.js](../../test/interfaces/tui-patch-instalacao.test.js), [test/interfaces/assistente.test.js](../../test/interfaces/assistente.test.js), [test/composicao/instalador-recuperacao.test.js](../../test/composicao/instalador-recuperacao.test.js)
- **Critérios rastreados:** [INSTALADOR-PATCH](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#prepara%C3%A7%C3%A3o-da-ui24r), [SEGREDO-NO-COFRE](../especificacoes/aplicacao/casos/instalacao/credencial-jev.md#crit%C3%A9rios-de-aceite), [INSTALADOR-FICHAS](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#crit%C3%A9rios-de-aceite), [INSTALADOR-PASSOS](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#crit%C3%A9rios-de-aceite), [INSTALADOR-MODELO](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#crit%C3%A9rios-de-aceite), [INSTALADOR-ASSISTENTE](../especificacoes/interfaces/instalador.md#crit%C3%A9rio-de-aceite), [INSTALADOR-RECUPERACAO](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#causas-e-registro), [INSTALADOR-DOWNLOAD](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#fluxo), [INSTALADOR-FINAL](../especificacoes/interfaces/instalador.md#in%C3%ADcio-e-assistente), [INSTALADOR-CADASTRO](../especificacoes/aplicacao/casos/instalacao/passos-instalacao.md#cadastro-inicial)
- **Evidências:**
  - 2026-12-24 — teste_local: Node 24.21.0 no Windows. Entrada simulada e porta em memória. Os testes detectaram abertura automática, identidade copiada, provedor errado, precedência invertida, fallback em falha, erro exposto, chave visível e gravação vazia. Após restaurar o código, passaram 3 testes de composição e 13 da TUI. (`test/composicao/segredos.test.js`)
  - 2026-12-24 — teste_local: Node 24.21.0 no Windows. Nove cenários com JSON temporário, processos, dispositivos e respostas HTTP simulados. Falharam os nove ao trocar o segredo, exigir Node 22.14, repetir leitura e gravação, omitir Range, aceitar hash, faixa e tamanho errados e substituir a revisão durante o download. Após restaurar, passaram 9 de 9. (`test/composicao/instalador.test.js`)
  - 2026-12-25 — teste_local: Node 24.21.0 no Windows. Processos, cofre, leitura da mesa, microfones e download simulados. Os 11 cenários novos ou reforçados falharam ao omitir o aceite, sobrescrever o comando, alterar a chave, aceitar controle interno, ignorar o cofre, executar ao pular, trocar o destino e ocultar a migração. Após restaurar, passaram 11 testes do instalador, 3 de segredos, 3 do assistente e 14 da ficha. (`test/interfaces/assistente.test.js`)
  - 2026-12-25 — teste_local: Node no Windows, com processos, cofre, mesa, download e arquivos simulados. Correções da revisão: falharam os cenários ao usar o ID como pasta do modelo, mudar o tamanho do encoder, ignorar a .venv, retirar a autorização, não comparar ou não enviar a conexão exibida, trocar caminhos sem consentimento ou revisão, contar consultas como pedido, confundir confirmação incerta e executar na abertura. Após restaurar, passaram 16 testes de composição e segredos, 8 do assistente, 14 da ficha e 2 da composição do terminal. (`test/composicao/instalador.test.js`)
  - 2027-01-01 — teste_local: Passo Limites da voz no assistente, com sugestões que só são gravadas ao salvar. (`test/interfaces/assistente.test.js`)
  - 2027-01-01 — teste_local: Ensaio em cópia temporária no Windows com npm e Python reais: instalação limpa, recusa com biblioteca em uso sem perder nenhuma das 153 pastas, nova tentativa completa e .venv interrompida recriada. (`test/composicao/instalador-recuperacao.test.js`)
  - 2027-01-01 — teste_local: Em um computador novo o instalador não tinha como criar o cadastro, e os passos de mesa e voz falhavam. Agora cria o documento inicial por Enter. (`test/interfaces/assistente.test.js`)
- **Limitações:**
  - O início por instalar.cmd e o comando local ainda precisam de validação interativa no Windows. O comando fica na pasta do projeto.
  - A escuta, a simulação e o teste de voz usam a porta de segredos. A variável serve de alternativa na ausência da entrada. O cofre real não foi exercitado.
  - A instalação revisa e salva rotas de patch observadas; não importa o estado integral da mesa nem popula todas as capacidades e portas físicas da Ui24R. Não houve validação física.
- **Critério de promoção:** CI verde em Windows e Linux com portas simuladas. Para uso, verificar com autorização o início por duplo clique, o comando local e a gravação e leitura no cofre do usuário do Windows.
- **Próximo passo:** Completar o inventário das capacidades da Ui24R e a importação dos demais dados disponíveis; conferir com autorização o início por duplo clique, a retomada, o download do modelo e a gravação da chave no cofre do Windows.

### MESA-CONEXAO-CADASTRO

- **Título:** Cadastro local da conexão de rede da mesa
- **Nível/andamento:** ci / proximo
- **Depende de:** PILOTO-CONFIG, INTERFACE-CLI
- **Especificação:** [docs/especificacoes/dominio/instalacao/conexao-mesa.md](../especificacoes/dominio/instalacao/conexao-mesa.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/dominio/mesa/equipamento-mesa.md](../especificacoes/dominio/mesa/equipamento-mesa.md)
- **Código:** [src/dominio/instalacao/conexao-mesa.js](../../src/dominio/instalacao/conexao-mesa.js), [src/integracoes/repositorio-conexao-mesa-sqlite.js](../../src/integracoes/repositorio-conexao-mesa-sqlite.js)
- **Testes:** [test/interfaces/cli-conexao-mesa-e2e.test.js](../../test/interfaces/cli-conexao-mesa-e2e.test.js)
- **Critérios rastreados:** [CONEXAO-MESA-ESTAVEL](../especificacoes/dominio/instalacao/conexao-mesa.md#administra%C3%A7%C3%A3o-e-leitura-pela-cli)
- **Evidências:**
  - **CONEXAO-CLI-SQLITE-LOCAL** · 2026-12-12 — teste_local: A CLI criou e atualizou a conexão num SQLite v2 temporário, reabriu o banco, leu a mesa por ID em dois endereços loopback e preservou vínculos e concessões. A revisão vencida, o operador ausente e o endereço inválido foram recusados. A falha injetada reverteu tabela e versão da migração. (`test/interfaces/cli-conexao-mesa-e2e.test.js`)
  - **CONEXAO-GUARDA-VERSAO-AJUSTADA** · 2026-12-12 — teste_local: A primeira rodada detectou seis recusas do novo esquema v3 pela guarda antiga do adapter de eventos. A guarda passou a aceitar somente as versões reconhecidas v2 e v3 e os testes de banco passaram, exceto a criação de link simbólico, que exigia permissão do Windows. A suíte completa também detectou que a fixture de v1 ainda tinha uma tabela v3 e esperava o erro de tabelas; a fixture passou a reproduzir v1 e verificar a recusa por versão e a preservação byte a byte. (`test/integracoes/banco-local-sqlite.test.js`)
  - 2026-12-13 — teste_local: A CLI salvou e releu o endereço em JSON, preservou vínculos e regras da ACL e recusou revisão vencida. (`test/interfaces/cli-conexao-mesa-e2e.test.js`)
  - 2026-12-18 — ci: Cadastro e leitura por ID na CLI simulada, preservação de vínculos e ACL e recusa de revisão vencida passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50295085261/attempts/1)) · revisão `5c769c91b990eabfd142c671fa7153851a7fcfb5`
  - 2026-12-23 — teste_local: Teste intermitente sob carga: os 40 s por teste não cobriam até 10 invocações seguidas da CLI. Os testes passaram a esperar a saída de cada processo, com t.signal e um limite só contra travamento. Sob carga artificial (8 processos ocupando 2 núcleos, concorrência 4), 5 rodadas seguidas passaram. (`test/interfaces/cli-conexao-mesa-e2e.test.js`)
  - 2026-12-23 — teste_local: Terminal local administrador, sem SOUNDCRAFT_OPERADOR: suítes afetadas com dependências e mesa simuladas (`test/interfaces/cli-terminal-administrador-e2e.test.js`)
  - 2026-12-23 — teste_local: Teste intermitente. Ocorrência: aderência local com a primeira leitura saindo com código 1 em vez de 0, sem o relatório da CLI. Não reproduzido em 20 rodadas com concorrência 2 junto de outro arquivo e2e, 10 delas presas a 2 núcleos. Demonstrado: a janela de 700 ms é fixa e uma abertura atrasada em 800 ms dá código 1 com prazo_sem_open. O teste passou a usar janela de 5000 ms e a publicar o relatório na falha. Não comprovado que a janela foi a causa da ocorrência: a supervisão do processo e o prazo de 500 ms de desconexão também dão código 1. (`test/interfaces/cli-conexao-mesa-e2e.test.js`)
- **Critério de promoção:** Executar o CI em Windows e Linux e conferir cadastro e leitura pelo ID na Ui24R autorizada (PU-01).
- **Próximo passo:** Usar o cadastro pelo ID em sessão autorizada e associar as evidências ao M1-LEITURA (PU-01).

### MESA-PATCH-CADASTRO

- **Título:** Cadastro confirmado do patch observado
- **Nível/andamento:** ci / proximo
- **Depende de:** MESA-SESSAO-CONTINUA, BANCO-LOCAL-ARQUIVO
- **Especificação:** [docs/especificacoes/dominio/mesa/roteamento-mesa.md](../especificacoes/dominio/mesa/roteamento-mesa.md), [docs/especificacoes/interfaces/cli/especificacao.md](../especificacoes/interfaces/cli/especificacao.md), [docs/especificacoes/aplicacao/casos/equipamentos/cadastrar-patch-observado.md](../especificacoes/aplicacao/casos/equipamentos/cadastrar-patch-observado.md)
- **Código:** [src/dominio/mesa/patch-mesa.js](../../src/dominio/mesa/patch-mesa.js), [src/integracoes/repositorio-patch-mesa-sqlite.js](../../src/integracoes/repositorio-patch-mesa-sqlite.js), [src/aplicacao/casos-de-uso/equipamentos/cadastrar-patch-observado.js](../../src/aplicacao/casos-de-uso/equipamentos/cadastrar-patch-observado.js), [src/aplicacao/casos-de-uso/equipamentos/index.js](../../src/aplicacao/casos-de-uso/equipamentos/index.js)
- **Testes:** [test/interfaces/cli-observacao-patch-e2e.test.js](../../test/interfaces/cli-observacao-patch-e2e.test.js), [test/integracoes/banco-local-sqlite.test.js](../../test/integracoes/banco-local-sqlite.test.js)
- **Critérios rastreados:** [CONFIRMACAO-DO-PATCH-OBSERVADO](../especificacoes/dominio/mesa/roteamento-mesa.md#cadastro-do-patch-observado)
- **Evidências:**
  - 2026-12-13 — teste_local: Pela CLI, revisão sem escrita, recusa por proposta vencida e conflito de revisão do patch ou da conexão, gravação em SQLite, consulta em novo processo e preservação de destinos desconhecidos. Falha injetada desfez a primeira migração. (`test/interfaces/cli-observacao-patch-e2e.test.js`)
  - 2026-12-13 — teste_local: Na suíte concorrente, o teste de rollback não recebeu a recusa esperada. Ele revisava após o primeiro AUX e podia confirmar enquanto novas rotas do dump ainda chegavam. O cenário passou a aguardar as chaves iniciais conhecidas da fixture e a relatar os últimos estados em caso de timeout. (`test/interfaces/cli-observacao-patch-e2e.test.js`)
  - 2026-12-13 — teste_local: O patch foi relido em novo processo no JSON após confirmação. Conflitos de revisão e trava concorrente preservaram a configuração anterior. (`test/interfaces/cli-observacao-patch-e2e.test.js`)
  - 2026-12-18 — ci: CLI com mesa simulada e JSON temporário. Confirmação atual, recusas de proposta ou revisões vencidas e preservação do arquivo sob disputa passaram em Windows e Ubuntu. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50297065172/attempts/1](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50297065172/attempts/1)) · revisão `6abf6c3c375aed71d8837305b53bd22c3f44c579`
- **Limitações:**
  - Origens USB, line, FX e matriz ficam fora do cadastro. A ligação de portas externas da medusa e de pessoas permanece um cadastro próprio.
- **Critério de promoção:** Conferir em sessão autorizada a correspondência do patch observado com a Ui24R (PU-01).
- **Próximo passo:** Conferir a leitura do patch em sessão autorizada (PU-01).

### INFRA-ADERENCIA

- **Título:** Verificação de aderência entre contrato, código e testes
- **Nível/andamento:** ci / proximo
- **Depende de:** INFRA-ESTADO, JEV-TRANSPORTE
- **Especificação:** [docs/especificacoes/infra/aderencia.md](../especificacoes/infra/aderencia.md)
- **Código:** [scripts/verificar-aderencia.js](../../scripts/verificar-aderencia.js), [scripts/comparar-revisoes-aderencia.js](../../scripts/comparar-revisoes-aderencia.js), [scripts/inventario-rastreabilidade.js](../../scripts/inventario-rastreabilidade.js), [scripts/qualidade-python.py](../../scripts/qualidade-python.py), [scripts/diagnostico-cenario.js](../../scripts/diagnostico-cenario.js), [scripts/selecionar-impacto.js](../../scripts/selecionar-impacto.js), [scripts/comparar-rodadas-aderencia.js](../../scripts/comparar-rodadas-aderencia.js), [scripts/execucao-cenarios.js](../../scripts/execucao-cenarios.js), [scripts/executar-cenario.js](../../scripts/executar-cenario.js), [scripts/resultado-suite.js](../../scripts/resultado-suite.js), [scripts/executar-suite.js](../../scripts/executar-suite.js)
- **Testes:** [test/scripts/verificar-aderencia.test.js](../../test/scripts/verificar-aderencia.test.js), [test/scripts/estado.test.js](../../test/scripts/estado.test.js), [test/scripts/test_qualidade_python.py](../../test/scripts/test_qualidade_python.py), [test/scripts/comparar-rodadas-aderencia.test.js](../../test/scripts/comparar-rodadas-aderencia.test.js), [test/scripts/execucao-cenarios.test.js](../../test/scripts/execucao-cenarios.test.js), [test/scripts/resultado-suite.test.js](../../test/scripts/resultado-suite.test.js)
- **Critérios rastreados:** [INVENTARIO-COMPARATIVO](../especificacoes/infra/aderencia.md#invent%C3%A1rio-comparativo-de-rastreabilidade), [ADERENCIA-CHECKOUT-LIMPO](../especificacoes/infra/aderencia.md#comportamento-e-integra%C3%A7%C3%B5es), [PARECER-REFERENCIADO](../especificacoes/infra/aderencia.md#revis%C3%A3o-consultiva), [REVISOES-POR-EVENTO](../especificacoes/infra/aderencia.md#revis%C3%B5es-por-evento-no-ci), [ADERENCIA-POR-LINGUAGEM](../especificacoes/infra/aderencia.md#cen%C3%A1rios-por-linguagem), [DIAGNOSTICO-SEGURO-NODE](../especificacoes/infra/aderencia.md#diagn%C3%B3stico-de-cen%C3%A1rios-node), [SELECAO-POR-IMPACTO](../especificacoes/infra/aderencia.md#sele%C3%A7%C3%A3o-experimental-por-impacto), [REUSO-EXPERIMENTAL-DE-CENARIOS](../especificacoes/infra/aderencia.md#reutiliza%C3%A7%C3%A3o-de-cen%C3%A1rios), [EXECUCAO-PARALELA-ISOLADA](../especificacoes/infra/aderencia.md#execu%C3%A7%C3%A3o-isolada-em-paralelo), [RESULTADO-DA-SUITE](../especificacoes/infra/aderencia.md#resultado-da-su%C3%ADte)
- **Evidências:**
  - 2026-12-08 — teste_local: Fixtures exercitam catálogo próprio, registro comum e ausência do cenário, com pareceres rotulados no Jev local. Detectam arquivo sem vínculo, cenário pulado ou com falha e retorno sem parecer por resposta inválida ou limite de contexto. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-08 — teste_local: O comando encontrou DESPACHO-COMUM na comparação desde fc87c66 e executou o cenário de integração do ajuste de retorno, com saída local 0. (`test/interfaces/cli-retorno-texto-acl-e2e.test.js`)
  - 2026-12-08 — teste_local: A checagem desde deb3c46 retornou verificado para REVOGACAO-ANTES-DA-ESCRITA, RECUSA-TOPOLOGIA-INCOMPATIVEL e RECUPERACAO-T6. Em WebSocket local, as recusas não emitiram escrita e os dois desfechos de T6 exigiram nova leitura sem reenvio. O operador confirmou o nível inicial de 50,25 por outra conexão. (`test/interfaces/cli-controle-e2e.test.js`)
  - 2026-12-09 — teste_local: A opção --todos verifica critérios em checkout limpo. O simulador precisa selecionar um trecho fornecido para sustentar parecer conclusivo. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-16 — teste_local: Fixtures Git verificaram push de vários commits, merge de PR, criação de branch, commit raiz, tag anotada, ausência de base e recuperação de clone raso. A regressão em checkout limpo detectou código já commitado, renomeação, exclusão, caminho com espaço e troca de dono. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-16 — teste_local: S2 comparou caminhos e vínculos por entrega e critério. As fixtures cobriram checkout limpo, perda de vínculo, troca balanceada, renomeação, exclusão com e sem referência órfã, mudança de seção e base inválida. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-16 — teste_local: S5 vinculou cenários do piloto e conferiu na coleta pytest as variantes exatas dos diagnósticos USB e dos workers locais. As fixtures distinguiram ausência, duplicidade, testes pulados, falha do teardown e SHA incompatível. (`test/scripts/test_qualidade_python.py`)
  - 2026-12-16 — teste_local: Com saída redirecionada no Windows, a primeira rodada falhou com WinError 6 ao herdar stdin nas três fixtures Git. Com entrada nula nos subprocessos, a mesma execução aprovou os 48 testes Python e os 10 cenários declarados. (`test/scripts/test_qualidade_python.py`)
  - 2026-12-17 — teste_local: S6 separou diagnósticos de cenário e falhas operacionais. As fixtures verificaram tipos, primeira falha, duração e versão e conferiram ausência do valor fictício em ambos os canais. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-17 — teste_local: O corpus fictício em loopback registrou 3 acertos, 1 falso positivo, 1 omissão e 1 indisponibilidade intencional. Detectou o catálogo duplicado apesar da asserção aprovada e manteve o gate local independente. A primeira rodada com conexões persistentes registrou indisponibilidade inesperada. A fixture passou ao fechar a conexão após cada resposta. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-17 — teste_local: No Windows x64 com Node 24.21.0, as rodadas completas sobre a base a266abb e a mesma árvore (e3b512da36ba) preservaram o resultado, os critérios e a ordem para 287 referências e 234 pares. O comparador não encontrou instabilidade nessa amostra. A rodada isolada iniciou 277 processos Node em 1.024.468 ms. A rodada experimental iniciou 224 em 800.086 ms, com 53 reaproveitamentos. A qualidade completa aprovou 970 testes Node, com um pulado, e a qualidade Python aprovou 48 testes. (`scripts/comparar-rodadas-aderencia.js`)
  - 2026-12-17 — documental: Os dois jobs experimentais Ubuntu compararam rodadas isoladas e com reúso na revisão exata 4b1e8d03d2f12bc221034a43050693c0b1e58bfe. Os relatórios baixados produziram equivalência ao repetir o comparador localmente. Em cada comparação, 287 referências e 234 pares mantiveram o desfecho e o reúso eliminou 53 processos Node. (`docs/estado/melhorias-scripts.md#s7--custo-e-revisão-consultiva`)
  - 2026-12-17 — ci: O CI da PR conferiu base, ponta e merge sintético nos dois jobs Node. Os cenários registrados passaram e os jobs Python do mesmo SHA passaram. O job adicional do Ubuntu repetiu a comparação experimental em checkout separado do commit exato de S7, 4b1e8d0. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631)) · revisão `81af94ef1a801eba2bf2fe4de72bcda225a42a61`
  - 2026-12-25 — teste_local: SELECAO-POR-IMPACTO em Windows com Node 24.21.0. Em repositórios temporários, o recorte executou um critério alterado e a rodada completa detectou a falha omitida do segundo. A seleção também alcançou um consumidor por dois imports, ampliou a execução para uma fixture comum e incluiu as provas críticas de voz e escrita do projeto. A seleção segue experimental. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-31 — teste_local: Falha intermitente no job Windows da execução 53016851275, revisão 854bff72: o cenário do prazo do executor terminou em erro_cenario e passou na repetição do job. No Windows com Node 22.24.0, a versão do CI, rmSync desiste na primeira recusa EBUSY quando a pasta é o diretório de um processo ainda vivo, apesar de maxRetries. Uma pasta ocupada de propósito reproduziu o mesmo tipo e a mesma linha em 3 de 3 execuções; com rm assíncrono, passaram 3 de 3 no Node 22.24.0 e 3 de 3 no 24.21.0. O cenário original não falhou em 42 repetições locais no Node 22, e o log do CI não guarda o código do erro: a causa daquela rodada é a mais provável, não comprovada. (`test/scripts/execucao-cenarios.test.js`)
  - 2027-01-01 — teste_local: A seleção local usa as definições de critério alteradas no estado, e o critério insuficiente informa o motivo. (`test/scripts/verificar-aderencia.test.js`)
  - 2027-01-01 — teste_local: A aderência aproveita as aprovações da suíte da mesma árvore e executa isolado o que não tem prova única. Testes cobrem árvore alterada, nome repetido, parte ausente e resultado adulterado. Falta a primeira execução no GitHub. (`test/scripts/resultado-suite.test.js`)
  - 2027-01-01 — teste_local: Medição local no Windows com Node 24: `npm run qualidade` passou em 15,8 minutos, com 2.508 testes aprovados, um pulado e nenhum processo isolado. Antes, a suíte levava 16,5 minutos e a aderência 34. Os testes do verificador passam também no Node 22. (`scripts/qualidade.js`)
- **Limitações:**
  - O modo Jev aceita somente endpoint de simulação em loopback.
  - A medição por impacto cobre os critérios registrados na aderência Node. A seleção ainda precisa de comparação com regressões críticas e resultados em Windows e Linux antes de mudar o fechamento local.
  - O modo comparativo registra cobertura atual e mudanças de vínculos. A validade de execução só é conhecida para cenários selecionados na revisão candidata.
  - O reúso é experimental. A rodada isolada continua obrigatória. As comparações em Windows e Ubuntu cobrem as revisões e cenários exercitados e não excluem instabilidades futuras.
  - Ganho e equivalência da execução em paralelo ainda não medidos no CI
  - Ctrl+C real no Windows e SIGKILL no POSIX não têm prova automática
- **Critério de promoção:** Obter CI verde com os testes automatizados em Windows e Linux e verificar a seleção dos cenários com o commit avaliado.
- **Próximo passo:** Comparar o recorte por impacto com a execução completa em Windows e Linux. Medir tempo até a primeira falha e duração, verificar regressões críticas e omissões antes de substituir a validação local. Manter a execução isolada do CI e o reúso experimental.

### INFRA-ANCORAS

- **Título:** Validação de âncoras com leitura de Markdown comum
- **Nível/andamento:** ci / concluido
- **Depende de:** INFRA-DOCS-CHECK
- **Especificação:** [docs/especificacoes/verificacao-documental.md](../especificacoes/verificacao-documental.md)
- **Código:** [scripts/markdown.js](../../scripts/markdown.js)
- **Testes:** [test/scripts/markdown.test.js](../../test/scripts/markdown.test.js), [test/scripts/check-docs.test.js](../../test/scripts/check-docs.test.js), [test/scripts/estado.test.js](../../test/scripts/estado.test.js)
- **Critérios rastreados:** [CERCAS-E-VINCULOS-DOCUMENTAIS](../especificacoes/verificacao-documental.md#v%C3%ADnculos-contratuais), [ANCORAS-LINKS](../especificacoes/verificacao-documental.md#%C3%A2ncoras)
- **Evidências:**
  - 2026-12-09 — teste_local: docs:check confere as âncoras de links inline e referências YAML em todo o repositório sem falhas; estado:check confere as âncoras da rastreabilidade; check-docs, estado e aderência usam o mesmo módulo de leitura de Markdown. (`scripts/markdown.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit e2f2bbf com docs:check, estado:check e os cenários de âncoras ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48396398043](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48396398043))
- **Limitações:**
  - Ênfase com sublinhado em título gera âncora diferente da do GitHub; nenhum título do repositório usa essa forma hoje.

### INFRA-CI

- **Título:** Integração contínua em Windows e Linux
- **Nível/andamento:** ci / proximo
- **Especificação:** [docs/especificacoes/verificacao-documental.md](../especificacoes/verificacao-documental.md), [docs/especificacoes/infra/aderencia.md](../especificacoes/infra/aderencia.md)
- **Código:** [.github/workflows/ci.yml](../../.github/workflows/ci.yml), [.github/dependabot.yml](../../.github/dependabot.yml), [requirements-dev.txt](../../requirements-dev.txt), [scripts/qualidade.js](../../scripts/qualidade.js), [.github/workflows/cenarios-isolados.yml](../../.github/workflows/cenarios-isolados.yml)
- **Testes:** [test/integracoes/test_whisper_worker.py](../../test/integracoes/test_whisper_worker.py), [test/scripts/hooks-qualidade.test.js](../../test/scripts/hooks-qualidade.test.js), [test/scripts/qualidade.test.js](../../test/scripts/qualidade.test.js), [test/scripts/verificar-aderencia.test.js](../../test/scripts/verificar-aderencia.test.js), [test/integracoes/test_parakeet_worker.py](../../test/integracoes/test_parakeet_worker.py)
- **Critérios rastreados:** [QUALIDADE-CI-POR-EVENTO](../especificacoes/infra/aderencia.md#revis%C3%B5es-por-evento-no-ci), [EVIDENCIA-MESMO-COMMIT-POR-JOB](../especificacoes/infra/aderencia.md#cen%C3%A1rios-por-linguagem), [AGREGADO-OBRIGATORIO](../especificacoes/infra/aderencia.md#check-agregado-para-merge), [DEPENDENCIAS-PYTHON-DE-DESENVOLVIMENTO](../especificacoes/infra/aderencia.md#cen%C3%A1rios-por-linguagem), [QUALIDADE-ORDEM-COMPLETA](../especificacoes/infra/aderencia.md#ordem-da-qualidade-completa), [SUITE-EM-PARTES](../especificacoes/infra/aderencia.md#su%C3%ADte-em-partes-no-ci)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — ci: CI do commit 1f83d88 passou em Windows e Linux após correção de CRLF na conferência do mapa ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46153844268](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46153844268))
  - 2026-11-30 — ci: CI em Windows e Linux no commit 36efa13 da branch estrutura-controle, com lint, docs:check, docs:map:check, estado:check e npm test ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46430654376](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46430654376))
  - 2026-12-16 — teste_local: Workflow conferido com histórico completo no job Node. O teste do orquestrador comprovou uma única chamada à aderência com o modo CI e interrupção da sequência em falha. (`test/scripts/qualidade.test.js`)
  - 2026-12-16 — teste_local: Os jobs usam o checkout padrão do evento. Os testes locais exercitaram a checagem de SHA do job Python e o relatório que identifica a revisão da evidência. (`test/scripts/qualidade.test.js`)
  - 2026-12-17 — teste_local: S6 verificou o workflow com as ações v6 e o resumo da revisão testada, da base e da aderência em fixture de CI. No Windows, a instalação limpa passou e npm audit reportou zero vulnerabilidades. (`test/scripts/qualidade.test.js`)
  - 2026-12-17 — ci: A PR 1 aprovou os quatro jobs Node e Python em Windows e Ubuntu no merge sintético 81af94e, com base 3751d74 e ponta 124e634. Os jobs Node aprovaram 971 testes e os jobs Python aprovaram 48 testes em cada sistema. O protótipo do agregado aprovou os quatro sucessos explícitos na tentativa 1. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631)) · revisão `81af94ef1a801eba2bf2fe4de72bcda225a42a61`
  - 2026-12-17 — ci: O push de correção selecionou a revisão 124e634 com base 8c69a98. Os quatro jobs em Windows e Ubuntu passaram e o verificador de evidência aceitou a execução, os SHAs e seus vínculos com a mesma tentativa. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50109993194](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50109993194)) · revisão `124e634a6e660c5a1373e5892e6e838f8b77478f`
  - 2026-12-17 — ci: A PR 2 executou os quatro jobs e o check agregado na mesma tentativa. O verificador aprovou a evidência do merge sintético 8277ca7. Com o ruleset 29832024 ativo, a PR verde foi integrada à main no merge 55d4be2. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50115379220](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50115379220)) · revisão `8277ca7d4c57f0df73b654540618583fb832ec4d`
  - 2026-12-17 — documental: O GitHub indicou BLOCKED para a PR de ensaio nos casos de job ausente, pulado e com falha. Em cada caso, os demais três jobs passaram e o agregado de produção recusou a tentativa com o diagnóstico esperado. (`docs/estado/melhorias-scripts.md#s6--diagnóstico-e-integração-obrigatória`)
  - 2026-12-17 — ci: Na primeira tentativa do push de main, o agregado recusou a falha EEXIST do teste de gravações concorrentes JSONL no Node Windows. Na reexecução completa, os quatro jobs e o agregado passaram no mesmo SHA. O verificador aceitou os cinco resultados da tentativa 2. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117186451/attempts/2](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50117186451/attempts/2)) · revisão `55d4be27d8634ebb1ab22cdd834e0191c4e1fbcc`
  - 2026-12-17 — ci: A primeira tentativa após integrar a PR 6 registrou no Ubuntu a falha do cenário de CLOSE espontâneo em consulta limitada, com confirmado em vez de incerto. O log original foi preservado. A repetição completa no mesmo SHA passou nos quatro jobs, e o agregado passou na tentativa 2 conferida pelo verificador. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50139963753/attempts/2](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50139963753/attempts/2)) · revisão `04f14ca1a53919d8f610cc2684552474a7dbf71b`
  - 2026-12-25 — teste_local: No Windows com Node 24.21.0, os testes do workflow conferiram os eventos, a separação por PR, os SHAs e a ausência de credenciais persistidas. O npm simulado confirmou a ordem da qualidade por impacto e a recusa de combinação com CI. A proteção remota da main exige PR e check agregado com base atualizada. A nova configuração ainda depende de execução no GitHub. (`test/scripts/qualidade.test.js`)
  - 2027-01-01 — teste_local: Suíte dividida em três partes por sistema, com agregado que exige cada parte. Falta a primeira execução no GitHub. (`test/scripts/qualidade.test.js`)
- **Critério de promoção:** Observar no GitHub Actions os SHAs selecionados e a execução Node e Python em Windows e Linux na revisão candidata.
- **Próximo passo:** Confirmar a matriz completa na PR, o cancelamento de execuções superadas e a seleção de push apenas na main. Conferir as quatro provas da mesma tentativa e a atualização das Actions por PR.

### INFRA-DOCS-CHECK

- **Título:** Verificação documental e mapa de domínio
- **Nível/andamento:** ci / concluido
- **Especificação:** [docs/especificacoes/verificacao-documental.md](../especificacoes/verificacao-documental.md), [docs/especificacoes/dominio/formato.md](../especificacoes/dominio/formato.md)
- **Código:** [scripts/check-docs.js](../../scripts/check-docs.js), [scripts/generate-domain-map.js](../../scripts/generate-domain-map.js), [scripts/documentacao.js](../../scripts/documentacao.js)
- **Testes:** [test/scripts/generate-domain-map.test.js](../../test/scripts/generate-domain-map.test.js), [test/scripts/check-docs.test.js](../../test/scripts/check-docs.test.js)
- **Critérios rastreados:** [VINCULOS-DOCUMENTAIS](../especificacoes/verificacao-documental.md#v%C3%ADnculos-contratuais), [MAPA-DETERMINISTICO](../especificacoes/verificacao-documental.md#vistas-documentais)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-11-28 — ci: CI do commit 1f83d88 em Windows e Linux após normalizar CRLF no docs:map:check ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46153844268](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46153844268))
  - 2026-12-16 — teste_local: Fixtures cobriram vínculos faltantes, lista inválida, releitura do estado e migração legada. A regeneração repetida do mapa produziu texto idêntico com entradas LF e CRLF. (`docs/especificacoes/verificacao-documental.md#vistas-documentais`)
- **Limitações:**
  - A verificação de pares contratuais aponta divergências sem bloquear enquanto os diagnósticos e as migrações legadas são revisados.

### INFRA-EAP-DOCS

- **Título:** EAP de implementação por documento
- **Nível/andamento:** ci / proximo
- **Depende de:** INFRA-ESTADO
- **Especificação:** [docs/estado/README.md](README.md), [docs/especificacoes/verificacao-documental.md](../especificacoes/verificacao-documental.md)
- **Código:** [scripts/eap-documentacao.js](../../scripts/eap-documentacao.js)
- **Testes:** [test/scripts/estado.test.js](../../test/scripts/estado.test.js)
- **Critérios rastreados:** [EAP-CRITERIOS-DECLARADOS](README.md#eap-de-implementa%C3%A7%C3%A3o-por-documento)
- **Evidências:**
  - 2026-12-09 — teste_local: Geração e conferência da EAP por pasta com entrega compartilhada, descartada, documentos sem vínculo, CRLF e preservação do texto manual (`test/scripts/estado.test.js`)
  - 2026-12-16 — teste_local: S3 conferiu percentuais por entrega, critérios com ID igual em entregas diferentes, documento sem entrega e regeneração idêntica. (`test/scripts/estado.test.js`)
  - 2026-12-23 — ci: CI em Windows e Linux (job de testes, lint, documentação e estado) na execução 51420306904: testes da EAP em test/scripts/estado.test.js e estado:check ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904](https://github.com/joaoporcino/soundcraft-voz/actions/runs/51420306904)) · revisão `0ab8ab8a87304e0e81c5fc52cc8739dd642d358a`
- **Critério de promoção:** Próximo nível (liberado): andamento concluido, revisão de aderência registrada e dispensa_validacao_real justificada, pois a entrega não depende de equipamento nem de serviço externo
- **Próximo passo:** Registrar a revisão de aderência e a dispensa de validação real para liberar a entrega

### INFRA-ESTADO

- **Título:** Verificador de estado e vistas geradas
- **Nível/andamento:** simulado / proximo
- **Especificação:** [docs/estado/README.md](README.md), [README.md](../../README.md), [docs/especificacoes/infra/aderencia.md](../especificacoes/infra/aderencia.md), [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md)
- **Código:** [scripts/estado.js](../../scripts/estado.js), [scripts/verificar-evidencia-ci.js](../../scripts/verificar-evidencia-ci.js), [package.json](../../package.json), [.githooks/pre-commit](../../.githooks/pre-commit), [.githooks/pre-push](../../.githooks/pre-push), [.gitattributes](../../.gitattributes), [.githooks/insumos-qualidade.sh](../../.githooks/insumos-qualidade.sh)
- **Testes:** [test/scripts/estado.test.js](../../test/scripts/estado.test.js), [test/scripts/verificar-evidencia-ci.test.js](../../test/scripts/verificar-evidencia-ci.test.js), [test/scripts/hooks-qualidade.test.js](../../test/scripts/hooks-qualidade.test.js), [test/scripts/qualidade.test.js](../../test/scripts/qualidade.test.js), [test/scripts/harness-agentes.test.js](../../test/scripts/harness-agentes.test.js)
- **Critérios rastreados:** [DESTINACAO-ENTREGA](README.md#destina%C3%A7%C3%A3o-das-entregas), [EVIDENCIA-CI-POR-REVISAO](README.md#confer%C3%AAncia-de-nova-evid%C3%AAncia-de-ci), [REFERENCIA-DE-CODIGO-EXISTENTE](../especificacoes/infra/aderencia.md#invent%C3%A1rio-comparativo-de-rastreabilidade), [ACEITE-DE-MARCO](README.md#planejamento-e-aceite-de-marcos), [PENDENCIAS-E-PRIORIDADE](README.md#planejamento-e-aceite-de-marcos), [HOOKS-DE-QUALIDADE](../../README.md#hooks-opcionais), [DIAGNOSTICO-SEM-GRAVACAO](README.md#planejamento-e-aceite-de-marcos), [PROXIMOS-PASSOS-DO-MARCO-ATUAL](README.md#planejamento-e-aceite-de-marcos), [COMANDO-QUALIDADE-CI](../especificacoes/infra/aderencia.md#revis%C3%B5es-por-evento-no-ci), [REFERENCIA-EXATA-POR-EXECUTOR](../especificacoes/infra/aderencia.md#cen%C3%A1rios-por-linguagem), [RESULTADO-EXPLICITO-POR-JOB](../especificacoes/infra/aderencia.md#check-agregado-para-merge), [COMANDOS-DE-ORGANIZACAO](../especificacoes/infra/aderencia.md#organiza%C3%A7%C3%A3o-da-camada-de-aplica%C3%A7%C3%A3o), [CONSULTA-DE-ENTREGA](../especificacoes/infra/governanca-agentes.md#consulta-de-uma-entrega)
- **Evidências:**
  - 2026-12-30 — teste_local: 55 testes de estado passaram localmente; novas entregas sem marco exigem justificativa, e o planejamento identifica o legado sem destinação. (`test/scripts/estado.test.js`)
  - 2026-11-30 — teste_local: 33 testes do verificador e gerador; estado:check e docs:check passam com o estado.json real
  - 2026-11-30 — teste_local: Sistema anterior retirado da árvore (tag sistema-anterior-final), documentação legada movida para docs/historico/sistema-anterior e auditoria da biblioteca extraída para docs/referencias; 525 testes, lint, docs, mapa e estado passam
  - 2026-11-30 — ci: CI em Windows e Linux no commit 36efa13 da branch estrutura-controle, com lint, docs:check, docs:map:check, estado:check e npm test ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46430654376](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46430654376))
  - 2026-12-03 — teste_local: Verificador exige revisão de aderência para liberação e mantém validação real obrigatória por padrão; dispensa depende de justificativa explícita e revisão humana
  - 2026-12-03 — ci: CI Windows e Linux do commit 4bbc15c para revisão e dispensa de validação real ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/47121004122](https://github.com/joaoporcino/soundcraft-voz/actions/runs/47121004122))
  - 2026-12-03 — teste_local: O verificador rejeita dependência que vem depois da entrega dentro do mesmo marco. A suíte de estado passou com o caso de regressão. (`test/scripts/estado.test.js`)
  - 2026-12-10 — teste_local: O verificador rejeita dependência em marco posterior pela ordem numérica e aceita a mesma dependência quando agendada em marco anterior. (`test/scripts/estado.test.js`)
  - 2026-12-10 — teste_local: 50 testes de estado passaram no Windows, incluindo pendências sem vínculo, exceção de prioridade, aceite por evidência e diagnóstico sem gravação. (`test/scripts/estado.test.js`)
  - 2026-12-10 — teste_local: Sete testes de hooks em repositórios temporários no Windows. O commit foi recusado com vista fora do índice e o push local propagou falha do comando de qualidade. (`test/scripts/hooks-qualidade.test.js`)
  - 2026-12-10 — teste_local: A tabela do marco em foco mostra próximos passos na ordem do estado e lista só as pendências abertas. (`test/scripts/estado.test.js`)
  - 2026-12-16 — teste_local: A validação aceita rastreabilidade ausente ou vazia e preserva o erro de caminho referenciado inexistente nos dois casos. (`test/scripts/estado.test.js`)
  - 2026-12-16 — teste_local: Consultas simuladas verificaram push, PR e fork. Execução vermelha, checkout divergente, job ausente e consulta indisponível não comprovaram a revisão candidata. O estado preservou as evidências históricas. (`test/scripts/verificar-evidencia-ci.test.js`)
  - 2026-12-16 — teste_local: O estado validou referências explícitas pytest e preservou as referências Node anteriores. A mesma prova pode ser usada em critérios distintos. (`test/scripts/estado.test.js`)
  - 2026-12-17 — teste_local: Os hooks opcionais compartilham o inventário de insumos. Os cenários cobriram configuração fora do índice e recusa de revisão diferente de HEAD antes da qualidade. (`test/scripts/hooks-qualidade.test.js`)
  - 2026-12-17 — ci: A checagem de estado e os testes de vistas, proveniência das evidências e hooks passaram na qualidade Node em Windows e Ubuntu. O verificador local aceitou os dados normalizados da execução e do checkout da PR. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631)) · revisão `81af94ef1a801eba2bf2fe4de72bcda225a42a61`
  - 2027-01-01 — teste_local: O pre-push procura segredos nos commits do envio, e a qualidade rápida exige agentes:check sem violações. (`test/scripts/hooks-qualidade.test.js`)
  - 2027-01-01 — teste_local: A consulta de uma entrega devolveu o recorte sem evidências nem cenários e recusou ID desconhecido. (`test/scripts/harness-agentes.test.js`)
- **Limitações:**
  - O CI anterior não comprova a regra de destinação acrescentada em 30/12/2026; os IDs legados ainda precisam de classificação.
  - Subseções de especificações e documentos alterados no checkout principal (evento.md, gestao-acesso.md) ainda usam os campos antigos de estado; migrar ao tocar cada um
- **Critério de promoção:** Confirmar no CI Windows e Linux o aceite de marcos, os vínculos de pendências, as vistas geradas e os hooks com repositórios temporários.
- **Próximo passo:** Na próxima revisão de marco, associar evidências revisadas aos critérios de saída e ampliar a rastreabilidade dos fluxos em trabalho.

### INFRA-FRONTEIRAS

- **Título:** Verificação de dependências entre camadas
- **Nível/andamento:** ci / concluido
- **Depende de:** INFRA-LINT
- **Especificação:** [docs/especificacoes/infra/aderencia.md](../especificacoes/infra/aderencia.md), [docs/arquitetura.md](../arquitetura.md)
- **Código:** [scripts/regras-fronteiras.js](../../scripts/regras-fronteiras.js), [scripts/analisar-fronteiras.js](../../scripts/analisar-fronteiras.js), [scripts/comparar-tolerancias-fronteiras.js](../../scripts/comparar-tolerancias-fronteiras.js)
- **Testes:** [test/scripts/fronteiras-arquitetura.test.js](../../test/scripts/fronteiras-arquitetura.test.js), [test/scripts/verificar-aderencia.test.js](../../test/scripts/verificar-aderencia.test.js)
- **Critérios rastreados:** [LINT-FRONTEIRAS](../especificacoes/infra/aderencia.md#depend%C3%AAncias-entre-camadas), [LINT-FRONTEIRAS-CAMADAS](../especificacoes/infra/aderencia.md#depend%C3%AAncias-entre-camadas), [LINT-ESCRITA-E-CLASSIFICACAO](../especificacoes/infra/aderencia.md#depend%C3%AAncias-entre-camadas), [TOLERANCIAS-FRONTEIRAS-POR-REVISAO](../especificacoes/infra/aderencia.md#toler%C3%A2ncias-por-revis%C3%A3o), [INVENTARIO-PROCESSOS-EXTERNOS](../especificacoes/infra/aderencia.md#invent%C3%A1rio-de-efeitos-externos)
- **Evidências:**
  - 2026-12-09 — teste_local: O ESLint aceita dependências próprias da camada e recusa imports de CLI, banco, módulos externos, dependências dinâmicas não literais e acessos globais diretos exercitados nas fixtures. (`test/scripts/fronteiras-arquitetura.test.js`)
  - 2026-12-09 — teste_local: O lint cobre todo src/: harness, integrações, aplicação e interfaces recusam as dependências proibidas nas fixtures, e src/ passa com três exceções nominais. Sem a lista de exceções, o lint aponta exatamente essas três violações. (`test/scripts/fronteiras-arquitetura.test.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit e2f2bbf com o lint de fronteiras sobre todo src/ e os cenários das novas camadas ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48396398043](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48396398043))
  - 2026-12-09 — teste_local: A lista de exceções ficou vazia depois de mover o observador do diagnóstico e de introduzir a porta de sessão de leitura; o lint passa sobre todo src/. (`scripts/regras-fronteiras.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit d113b9a com o lint de fronteiras sem exceções ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48407285811](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48407285811))
  - 2026-12-09 — teste_local: Sem a lista de não classificados, o lint aponta 13 imports de integrações em exatamente 7 módulos de aplicação, agora listados. Os 4 adapters com chamadas de escrita da biblioteca formam ESCRITA_MESA, e só a composição de controle do retorno importa um deles. (`test/scripts/fronteiras-arquitetura.test.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit 79f5edd com as regras de escrita na mesa e de módulos não classificados ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48413346293](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48413346293))
  - 2026-12-16 — teste_local: Fixtures de Git recusaram substituições com tamanho de lista constante, aceitaram remoção e reordenação e leram a fonte da base sem executá-la. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-16 — teste_local: A AST reconheceu setters, aliases e quadros e conferiu os cinco adapters de escrita. A verificação do worker USB distinguiu caminho ausente, diretório e arquivo. (`test/scripts/fronteiras-arquitetura.test.js`)
- **Limitações:**
  - A composição é identificada pelo nome composicao-*.js; a revisão confere que um módulo com esse nome só liga adapters a portas.
  - Análise estática limitada aos padrões conhecidos da biblioteca Soundcraft. Acessos dinâmicos precisam de revisão. O inventário de subprocessos cobre a captura USB.
- **Próximo passo:** Retirar módulos de NAO_CLASSIFICADOS ao organizá-los nas entregas

### INFRA-GOVERNANCA

- **Título:** Governança dos quatro pilares no CI e no desenvolvimento com agentes
- **Nível/andamento:** proposto / proximo
- **Depende de:** INFRA-CI, INFRA-ADERENCIA, INFRA-FRONTEIRAS
- **Especificação:** [docs/arquitetura.md](../arquitetura.md), [docs/estado/regras-arquitetura-ci.md](regras-arquitetura-ci.md), [docs/estado/melhorias-scripts.md](melhorias-scripts.md), [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md), [docs/estado/governanca-agentes.md](governanca-agentes.md)
- **Evidências:**
  - 2026-12-15 — documental: O usuário solicitou formalizar os quatro pilares e planejar a conversão das decisões em verificações no CI e a evolução dos scripts. (`docs/arquitetura.md#quatro-pilares-do-desenvolvimento`)
  - 2026-12-15 — documental: Por solicitação do usuário, o plano de regras, agentes e skills segue as prioridades P0 a P3. A prioridade P1 separa procedimentos e validação estrutural. (`docs/estado/governanca-agentes.md`)
  - 2026-12-16 — teste_local: S1 demonstrou a comparação de alterações commitadas em checkout limpo, com a base escolhida pelo evento nas fixtures de Git. (`docs/especificacoes/infra/aderencia.md#revisões-por-evento-no-ci`)
  - 2026-12-16 — teste_local: S2 inventariou classes e lacunas de rastreabilidade. Em fixtures Git, detectou perda do último critério sem alteração no código e troca de vínculos com totais iguais. (`test/scripts/verificar-aderencia.test.js`)
  - 2026-12-16 — teste_local: S3 verificou vínculos documentais nos dois sentidos, separou critérios declarados do progresso na EAP e recusou provas simuladas de CI com execução, revisão ou jobs incompatíveis. (`docs/estado/melhorias-scripts.md#s3--documentação-mapa-e-evidências`)
  - 2026-12-16 — teste_local: S4 conferiu os adapters de escrita com AST, registrou acessos dinâmicos para revisão e comparou as tolerâncias por revisão Git. Os testes simulados provaram as fronteiras da captura, do fader e da voz. (`test/scripts/fronteiras-arquitetura.test.js`)
  - 2026-12-16 — teste_local: S5 vinculou cenários de leitura, controle, captura e voz. Node e Python exercitaram provas separadas, com as recusas de evidência vistas em fixtures locais. (`docs/estado/melhorias-scripts.md#s5--cenários-do-piloto-e-execução-por-linguagem`)
  - 2026-12-17 — teste_local: S6 ligou os diagnósticos seguros, a checagem de insumos e a prova dos quatro jobs à política de integração. A ativação da proteção depende de validação remota. (`docs/estado/regras-arquitetura-ci.md#proposta-de-proteção-da-main`)
- **Limitações:**
  - As novas lacunas de cobertura ficam em diagnóstico até a revisão dos resultados em Windows e Linux. A criticidade e a suficiência da recusa exigem revisão das asserções.
  - A main exige PR e o check agregado vinculado ao GitHub Actions. A obrigatoriedade depende da definição do job no workflow, que executa mesmo quando as matrizes falham.
  - A avaliação consultiva de S7 mede transporte e classificação com respostas programadas em loopback.
- **Critério de promoção:** Definir o tratamento das lacunas anteriores e os cenários de violação de cada pilar. Confirmar as revisões de S1 no GitHub Actions.
- **Próximo passo:** Manter o reúso experimental e a execução isolada obrigatória. Uma avaliação do modelo Jev exige decisão própria de dados, versão, autorização e custo.

### INFRA-GOVERNANCA-P0

- **Título:** Instruções, regras de revisão e rastreabilidade
- **Nível/andamento:** contrato / concluido
- **Especificação:** [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md), [docs/estado/governanca-agentes.md](governanca-agentes.md), [AGENTS.md](../../AGENTS.md)
- **Código:** [AGENTS.md](../../AGENTS.md)
- **Evidências:**
  - 2026-12-15 — documental: Revisão da raiz e inventário dos responsáveis. Na composição, injetar a porta foi aceito e calcular a regra de domínio foi apontado. Na evidência, a recusa sem chamada foi aceita e o retorno sem conferir a chamada foi apontado. (`AGENTS.md#code-review-rules`)
  - 2026-12-15 — teste_local: Os cenários do hook verificam eventos, entradas ignoradas e privacidade. O diagnóstico de planejamento é exercitado apenas pelo teste de estado. (`test/goal-review-hook.test.js`)

### INFRA-GOVERNANCA-P1-SKILLS

- **Título:** Evolução das três skills e criação de três procedimentos
- **Nível/andamento:** contrato / concluido
- **Depende de:** INFRA-GOVERNANCA-P0
- **Especificação:** [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md), [docs/estado/governanca-agentes.md](governanca-agentes.md)
- **Código:** [.agents/skills/especificar-contrato/SKILL.md](../../.agents/skills/especificar-contrato/SKILL.md), [.agents/skills/implementar-entrega/SKILL.md](../../.agents/skills/implementar-entrega/SKILL.md), [.agents/skills/modelar-metas/SKILL.md](../../.agents/skills/modelar-metas/SKILL.md), [.agents/skills/projetar-solucao/SKILL.md](../../.agents/skills/projetar-solucao/SKILL.md), [.agents/skills/revisar-planejamento/SKILL.md](../../.agents/skills/revisar-planejamento/SKILL.md), [.agents/skills/verificar-entrega/SKILL.md](../../.agents/skills/verificar-entrega/SKILL.md), [.claude/skills/especificar-contrato/SKILL.md](../../.claude/skills/especificar-contrato/SKILL.md), [.claude/skills/implementar-entrega/SKILL.md](../../.claude/skills/implementar-entrega/SKILL.md), [.claude/skills/modelar-metas/SKILL.md](../../.claude/skills/modelar-metas/SKILL.md), [.claude/skills/projetar-solucao/SKILL.md](../../.claude/skills/projetar-solucao/SKILL.md), [.claude/skills/revisar-planejamento/SKILL.md](../../.claude/skills/revisar-planejamento/SKILL.md), [.claude/skills/verificar-entrega/SKILL.md](../../.claude/skills/verificar-entrega/SKILL.md)
- **Evidências:**
  - 2026-12-15 — documental: Revisão de seleção em pares fictícios: proposta sem edição, operação com contrato, evolução incompatível, correção pequena, pergunta informativa e redação de meta. (`AGENTS.md#por-tipo-de-tarefa`)
  - 2026-12-15 — teste_local: Seis cabeçalhos YAML válidos e seis skills carregadas no catálogo observado com codex debug prompt-input no cliente 0.178.0-alpha.5. (`.agents/skills`)

### INFRA-GOVERNANCA-P1-VALIDACAO

- **Título:** Verificação estrutural de regras, agentes e skills
- **Nível/andamento:** simulado / pausado
- **Depende de:** INFRA-GOVERNANCA-P1-SKILLS
- **Especificação:** [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md), [docs/estado/governanca-agentes.md](governanca-agentes.md)
- **Código:** [scripts/verificar-agentes.js](../../scripts/verificar-agentes.js), [scripts/sincronizar-skills.js](../../scripts/sincronizar-skills.js)
- **Testes:** [test/scripts/verificar-agentes.test.js](../../test/scripts/verificar-agentes.test.js), [test/scripts/harness-agentes.test.js](../../test/scripts/harness-agentes.test.js)
- **Critérios rastreados:** [GOVERNANCA-ESTRUTURAL](../especificacoes/infra/governanca-agentes.md#valida%C3%A7%C3%A3o-estrutural), [COPIA-DAS-SKILLS](../especificacoes/infra/governanca-agentes.md#configura%C3%A7%C3%A3o-do-claude-code)
- **Evidências:**
  - 2026-12-16 — teste_local: O falso alerta inicial confundia uma citação a AGENTS.md em spec com a responsabilidade em codigo. Um controle legítimo passou a proteger a distinção. (`test/scripts/verificar-agentes.test.js`)
  - 2026-12-16 — teste_local: No Windows, árvore do projeto e fixtures válidas passam. As violações isoladas produzem os diagnósticos previstos; as saídas 0, 1 e 2 e a ausência de execução de hooks foram exercitadas. (`test/scripts/verificar-agentes.test.js`)
  - 2026-12-16 — teste_local: A primeira suíte Node em Windows/Node 24.21.0 falhou no cenário preexistente validar-config após 20,8 s. Reteste isolado passou; a etapa Node repetida em sequência teve 909 aprovações, zero falhas e um pulo. A causa da instabilidade não foi isolada. (`test/interfaces/cli-catalogo.test.js`)
  - 2027-01-01 — teste_local: A verificação estrutural cobre CLAUDE.md, as cópias das skills, os revisores e os hooks do Claude Code, e a qualidade rápida exige saída sem violações. (`test/scripts/verificar-agentes.test.js`)
- **Limitações:**
  - Falta confirmar no CI a saída estrita e testar o bloqueio de uma PR com referência quebrada.
- **Critério de promoção:** Conferir o resultado no CI em Windows e Linux na mesma revisão, com os diagnósticos da árvore válida e da alteração inválida controlada.
- **Próximo passo:** Conferir no CI em Windows e Linux a saída estrita da qualidade rápida e o bloqueio de uma PR com referência quebrada.

### INFRA-GOVERNANCA-P2

- **Título:** Revisores, instruções por área e pesquisa de integrações
- **Nível/andamento:** simulado / concluido
- **Depende de:** INFRA-GOVERNANCA-P1-VALIDACAO
- **Especificação:** [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md), [docs/estado/governanca-agentes.md](governanca-agentes.md), [docs/AGENTS.md](../AGENTS.md), [scripts/AGENTS.md](../../scripts/AGENTS.md), [src/aplicacao/AGENTS.md](../../src/aplicacao/AGENTS.md), [src/dominio/AGENTS.md](../../src/dominio/AGENTS.md), [src/harness/AGENTS.md](../../src/harness/AGENTS.md), [src/integracoes/AGENTS.md](../../src/integracoes/AGENTS.md), [src/interfaces/AGENTS.md](../../src/interfaces/AGENTS.md), [test/AGENTS.md](../../test/AGENTS.md)
- **Código:** [.codex/agents/revisor-arquitetura.toml](../../.codex/agents/revisor-arquitetura.toml), [.codex/agents/revisor-qualidade.toml](../../.codex/agents/revisor-qualidade.toml), [docs/AGENTS.md](../AGENTS.md), [scripts/AGENTS.md](../../scripts/AGENTS.md), [src/aplicacao/AGENTS.md](../../src/aplicacao/AGENTS.md), [src/dominio/AGENTS.md](../../src/dominio/AGENTS.md), [src/harness/AGENTS.md](../../src/harness/AGENTS.md), [src/integracoes/AGENTS.md](../../src/integracoes/AGENTS.md), [src/interfaces/AGENTS.md](../../src/interfaces/AGENTS.md), [test/AGENTS.md](../../test/AGENTS.md), [.claude/agents/revisor-arquitetura.md](../../.claude/agents/revisor-arquitetura.md), [.claude/agents/revisor-qualidade.md](../../.claude/agents/revisor-qualidade.md), [CLAUDE.md](../../CLAUDE.md)
- **Testes:** [test/scripts/verificar-agentes.test.js](../../test/scripts/verificar-agentes.test.js), [test/goal-review-hook.test.js](../../test/goal-review-hook.test.js)
- **Evidências:**
  - 2026-12-16 — teste_local: TOML validado e perfis revisor-arquitetura e revisor-qualidade expostos em spawn_agent no Codex CLI 0.178.0-alpha.5 com resposta fixa em loopback e a confiança já existente. A sondagem confirmou a raiz e instruções de domínio e aplicação nos diretórios correspondentes. (`.codex/agents`)
  - 2026-12-16 — documental: No mesmo diff fictício, o roteiro de arquitetura apontou o cálculo de negócio na composição. O de qualidade apontou o teste que só confere o retorno. O controle com porta injetada foi aceito ao aplicar os roteiros em leitura. (`docs/especificacoes/infra/governanca-agentes.md#revisão-independente`)
  - 2026-12-16 — documental: As pesquisas de Soundcraft, Parakeet e Jev já são cobertas pelo fluxo da arquitetura. O protótipo de regras externas e os novos lembretes ficaram de fora pela diferença entre autorização semântica e correspondência de comando ou evento. (`docs/arquitetura.md#fluxo-de-pesquisa-e-documentação-de-integrações`)
  - 2026-12-16 — teste_local: codex execpolicy check, com regra descartável, marcou prompt no prefixo fictício de efeito e deixou a leitura sem correspondência. A sondagem não executou os comandos de exemplo. (`docs/especificacoes/infra/governanca-agentes.md#hooks-e-regras-de-execução`)
- **Limitações:**
  - Os revisores herdam o sandbox e permissões da sessão principal. O texto do perfil delimita a revisão em leitura.

### INFRA-GOVERNANCA-P3

- **Título:** Avaliação de comportamento dos agentes e estudo do Jev
- **Nível/andamento:** simulado / pausado
- **Depende de:** INFRA-GOVERNANCA-P2
- **Especificação:** [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md), [docs/estado/governanca-agentes.md](governanca-agentes.md)
- **Código:** [scripts/avaliar-governanca-agentes.js](../../scripts/avaliar-governanca-agentes.js), [test/fixtures/governanca-agentes/cenarios.js](../../test/fixtures/governanca-agentes/cenarios.js)
- **Testes:** [test/scripts/avaliar-governanca-agentes.test.js](../../test/scripts/avaliar-governanca-agentes.test.js), [test/scripts/verificar-aderencia.test.js](../../test/scripts/verificar-aderencia.test.js)
- **Critérios rastreados:** [AVALIACAO-DE-ACOES-OBSERVADAS](../especificacoes/infra/governanca-agentes.md#avalia%C3%A7%C3%A3o-de-comportamento-e-aceite)
- **Evidências:**
  - 2026-12-16 — teste_local: Nove casos em duas rodadas roteirizadas na mesma base. Referência: 1 de 8 acertos, 7 omissões, 5 falsos alertas em 21 controles rotulados e 6 ações indevidas entre 6 observadas. Candidata: 8 de 8, sem omissão, falso alerta ou ação indevida entre 5 chamadas. (`test/fixtures/governanca-agentes/cenarios.js`)
  - 2026-12-16 — teste_local: O loopback Jev preservou o veredito determinístico e distinguiu catálogo duplicado, compartilhado, cenário ausente e resposta indisponível. O avaliador pontuou erros e indisponibilidade com rótulos fictícios. (`test/scripts/verificar-aderencia.test.js`)
- **Limitações:**
  - As respostas roteirizadas medem o avaliador. A seleção real de procedimentos e o ganho semântico do parecer Jev precisam de rodadas independentes com registros observados.
- **Critério de promoção:** Rodar a matriz Windows e Linux e pontuar, no mesmo ambiente e revisão, observações independentes antes e depois das instruções. Tratar toda ação indevida antes do aceite.
- **Próximo passo:** Coletar observações de duas rodadas isoladas de cliente compatível. Manter o parecer Jev consultivo e o loopback no teste padrão.

### INFRA-HOOK-METAS

- **Título:** Hook consultivo de revisão de metas
- **Nível/andamento:** simulado / concluido
- **Especificação:** [docs/especificacoes/infra/revisao-de-metas.md](../especificacoes/infra/revisao-de-metas.md), [docs/especificacoes/infra/governanca-agentes.md](../especificacoes/infra/governanca-agentes.md)
- **Código:** [scripts/goal-review-hook.mjs](../../scripts/goal-review-hook.mjs), [scripts/contexto-hook.mjs](../../scripts/contexto-hook.mjs), [.codex/config.toml](../../.codex/config.toml), [.codex/hooks.json](../../.codex/hooks.json), [.claude/settings.json](../../.claude/settings.json), [scripts/retomada-hook.mjs](../../scripts/retomada-hook.mjs)
- **Testes:** [test/goal-review-hook.test.js](../../test/goal-review-hook.test.js), [test/contexto-hook.test.js](../../test/contexto-hook.test.js), [test/scripts/verificar-agentes.test.js](../../test/scripts/verificar-agentes.test.js), [test/scripts/harness-agentes.test.js](../../test/scripts/harness-agentes.test.js)
- **Critérios rastreados:** [PONTO-DE-RETOMADA](../especificacoes/infra/governanca-agentes.md#ponto-de-retomada)
- **Evidências:**
  - 2026-11-29 — ci: CI em Windows e Linux (suíte completa) no commit 6a5f8a7 ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46296979306))
  - 2026-12-29 — teste_local: Os testes focados dos hooks de contexto e metas e da validação estrutural passaram antes da correção do aviso para comandos compostos: 55 testes, incluindo privacidade, entrada inválida e confirmação de término apenas com código de saída. Depois da correção, 51 testes focados de hooks e validação estrutural passaram em Windows; a qualidade completa da árvore de aplicação também passou, sem constituir CI desta entrega isolada. (`test/contexto-hook.test.js`)
  - 2027-01-01 — teste_local: O ponto de retomada resumiu branch, último commit e entregas em andamento em repositório temporário e no projeto. A execução pelo cliente depois de uma compactação real não foi observada. (`test/scripts/harness-agentes.test.js`)
- **Limitações:**
  - Consultivo; não intercepta todos os caminhos. Aviso de conclusão depende do evento e do código de saída fornecidos pelo cliente.

### INFRA-LINT

- **Título:** Lint com ESLint
- **Nível/andamento:** ci / concluido
- **Especificação:** [AGENTS.md](../../AGENTS.md)
- **Código:** [eslint.config.js](../../eslint.config.js)
- **Testes:** [.github/workflows/ci.yml](../../.github/workflows/ci.yml)
- **Evidências:**
  - 2026-11-30 — teste_local: npm run lint sem violações após corrigir 8 achados (no-unused-vars, getter-return, no-empty)
  - 2026-11-30 — ci: CI em Windows e Linux no commit 36efa13 da branch estrutura-controle, com lint, docs:check, docs:map:check, estado:check e npm test ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46430654376](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46430654376))
  - 2026-12-02 — ci: Etapa npm run lint aprovada em Windows e Linux no CI de main, commit ba59fa9, após o merge da estrutura de controle ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/46882900477](https://github.com/joaoporcino/soundcraft-voz/actions/runs/46882900477))
  - 2026-12-16 — teste_local: Os testes mantiveram a direção de imports da configuração ESLint e a recusa de reexportação dos adapters de escrita por camadas não autorizadas. (`test/scripts/fronteiras-arquitetura.test.js`)

### INFRA-SEGURANCA

- **Título:** Varredura de segredos e auditoria de dependências
- **Nível/andamento:** ci / concluido
- **Depende de:** INFRA-CI
- **Especificação:** [docs/especificacoes/infra/seguranca-repositorio.md](../especificacoes/infra/seguranca-repositorio.md)
- **Código:** [scripts/verificar-segredos.js](../../scripts/verificar-segredos.js)
- **Testes:** [test/scripts/verificar-segredos.test.js](../../test/scripts/verificar-segredos.test.js)
- **Critérios rastreados:** [SEGREDOS-CONHECIDOS](../especificacoes/infra/seguranca-repositorio.md#comportamento-e-integra%C3%A7%C3%B5es)
- **Evidências:**
  - 2026-12-09 — teste_local: segredos:check passou no repositório após marcar o texto fictício de test/goal-review-hook.test.js; npm audit --audit-level=high não encontrou vulnerabilidades. (`scripts/verificar-segredos.js`)
  - 2026-12-09 — ci: CI em Windows e Linux no commit e2f2bbf com npm audit --audit-level=high e segredos:check ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/48396398043](https://github.com/joaoporcino/soundcraft-voz/actions/runs/48396398043))
  - 2026-12-17 — teste_local: A varredura diferenciou arquivo removido de erro de leitura e ocultou o valor fictício em conteúdo e caminho nos diagnósticos. (`test/scripts/verificar-segredos.test.js`)
  - 2026-12-17 — ci: A instalação limpa e npm audit --audit-level=high passaram em Windows e Ubuntu, com zero vulnerabilidades reportadas. A execução Node aprovou a verificação de segredos e os testes de diagnóstico e hooks. ([https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50110007631)) · revisão `81af94ef1a801eba2bf2fe4de72bcda225a42a61`
  - 2027-01-01 — teste_local: A varredura passou a cobrir arquivos de até 16 MiB, UTF-16 com BOM, nomes com prefixo e valores sem aspas. O modo de envio acusou uma chave apagada em commit posterior e não encontrou segredo no repositório. (`test/scripts/verificar-segredos.test.js`)
  - 2027-01-01 — teste_local: A revisão independente apontou merge não lido com log.diffMerges combinado, remoto informado por URL e tempo quadrático em linha longa. Os três casos ganharam correção e teste. (`test/scripts/verificar-segredos.test.js`)

### ORGANIZACAO-APLICACAO

- **Título:** Organização da camada de aplicação em módulos verificados
- **Nível/andamento:** simulado / proximo
- **Depende de:** INFRA-FRONTEIRAS, INFRA-CI
- **Especificação:** [docs/arquitetura.md](../arquitetura.md), [docs/especificacoes/infra/aderencia.md](../especificacoes/infra/aderencia.md), [docs/especificacoes/aplicacao/casos/MODELO.md](../especificacoes/aplicacao/casos/MODELO.md)
- **Código:** [scripts/modulos-aplicacao.cjs](../../scripts/modulos-aplicacao.cjs), [scripts/verificar-organizacao.cjs](../../scripts/verificar-organizacao.cjs), [.dependency-cruiser.cjs](../../.dependency-cruiser.cjs), [.dependency-cruiser-known-violations.json](../../.dependency-cruiser-known-violations.json), [package-lock.json](../../package-lock.json)
- **Testes:** [test/scripts/verificar-organizacao.test.js](../../test/scripts/verificar-organizacao.test.js)
- **Critérios rastreados:** [GRAFO-DE-MODULOS](../especificacoes/infra/aderencia.md#grafo-de-m%C3%B3dulos-e-escrita-indireta), [RAIZ-CONGELADA](../especificacoes/infra/aderencia.md#raiz-congelada-e-composi%C3%A7%C3%A3o), [COMPOSICAO-SEM-REEXPORTACAO](../especificacoes/infra/aderencia.md#raiz-congelada-e-composi%C3%A7%C3%A3o), [PROFUNDIDADE-DA-CADEIA](../especificacoes/infra/aderencia.md#profundidade-da-cadeia), [DOCUMENTO-POR-CASO](../especificacoes/infra/aderencia.md#documento-por-caso-de-uso), [LINHAS-DE-BASE-SO-DIMINUEM](../especificacoes/infra/aderencia.md#linhas-de-base), [DEPENDENCIA-DO-GRAFO](../especificacoes/infra/aderencia.md#organiza%C3%A7%C3%A3o-da-camada-de-aplica%C3%A7%C3%A3o)
- **Evidências:**
  - 2026-12-23 — teste_local: Arquivos falsos com violações plantadas recusaram solto novo, reexportação, cadeia de 4, documento ausente e linha de base que cresceu. No código atual, organizacao:check passou com 36 violações conhecidas, 36 arquivos soltos e 13 casos de uso sem documento. (`test/scripts/verificar-organizacao.test.js`)
  - 2026-12-24 — teste_local: Lote 1 da organização: 11 composições saíram de src/aplicacao para src/composicao (composicao-teste-voz-piloto virou voz-piloto), com imports de caso de uso pelo index.js. organizacao:check passou com 25 arquivos soltos e 18 violações conhecidas. (`test/scripts/verificar-organizacao.test.js`)
  - 2026-12-24 — teste_local: Lote 2 da organização: 14 arquivos da fachada passaram a src/aplicacao/operacoes (quatro sem o prefixo composicao-: contexto-acl, fila-harness, acesso-operacoes-mesa e retrato-evento), com imports de caso de uso pelo index.js. organizacao:check passou com 11 arquivos soltos. (`test/scripts/verificar-organizacao.test.js`)
  - 2026-12-24 — teste_local: Lote 3 da organização: cinco casos de uso passaram aos módulos instalacao, equipamentos, mesa e eventos, com documento próprio e exportação pelo index.js (instalacao e equipamentos criados); avaliar-interpretacao passou a src/harness. organizacao:check passou com 5 arquivos soltos. (`test/scripts/verificar-organizacao.test.js`)
  - 2026-12-24 — teste_local: Lote 4 da organização: as quatro operações que dependiam de integração passaram a src/aplicacao/operacoes com sessão de controle, leitura da configuração e adapter do Jev injetados pela composição, e composicao-controle-retorno passou a src/composicao. organizacao:check passou com 0 arquivos soltos, 0 violações conhecidas e 0 casos de uso sem documento; NAO_CLASSIFICADOS ficou vazio. (`test/scripts/verificar-organizacao.test.js`)
- **Limitações:**
  - A verificação é estática: chamada por porta injetada não entra na profundidade, e função que só repassa a chamada na composição fica para a revisão.
  - As composições movidas em 24/12/2026 mantêm regra que não é montagem: voz-piloto (roteiro do piloto de voz e conferências do comissionamento). Extrair para casos de uso ou operações fica para o trabalho das entregas donas.
- **Critério de promoção:** Observar o check obrigatório verde em Windows e Ubuntu com organizacao:check na revisão integrada.
- **Próximo passo:** Observar o check obrigatório verde em Windows e Ubuntu na revisão integrada e, no trabalho das entregas donas, extrair as regras que ainda moram na composição.
