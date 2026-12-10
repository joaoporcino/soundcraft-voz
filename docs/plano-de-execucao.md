---
nome: "Plano de execução"
resumo: "Marcos, frentes em andamento, bloqueios e próximos passos da reconstrução, gerados a partir de docs/estado/estado.json."
status: "em_construcao"
ultima_alteracao: "2026-12-10"
links_referencia: ["estado/estado.json","estado/README.md","estado/entregas.md","suas-pendencias.md","arquitetura.md","historico/README.md"]
---

# Plano de execução

Arquivo gerado por `npm run estado` a partir de [estado.json](estado/estado.json); não editar à mão. Formato em [estado/README.md](estado/README.md). Detalhes, evidências e limitações de cada entrega em [estado/entregas.md](estado/entregas.md); o que depende de você em [suas-pendencias.md](suas-pendencias.md).

## Indicadores por marco

| Marco | Entregas | Implementadas | Concluídas | Liberadas | Com rastreabilidade | Bloqueadas | Critérios aceitos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | 25 | 17 | 0 | 0 | 6 | 1 | 0/6 |
| M2 | 11 | 11 | 1 | 0 | 3 | 6 | 0/5 |
| M3 | 11 | 10 | 0 | 0 | 1 | 0 | 0/5 |
| M4 | 2 | 0 | 0 | 0 | 0 | 0 | 0/4 |

Implementada indica nível simulado ou superior. As colunas se sobrepõem. O aceite exige revisão das evidências de cada critério.

**M1 em foco** · Pendências abertas vinculadas ao trabalho restante — PU-01, PU-02, PU-04, PU-07, PU-10, PU-12, PU-17, PU-18, PU-19, PU-20, PU-21.

Entregas com código ainda sem critérios rastreados em M1 — MESA-UI-WS-SIMULADA, SOUNDCRAFT-FORK-EMPACOTAMENTO, SOUNDCRAFT-OBSERVACOES, SOUNDCRAFT-DIAGNOSTICO-LEITURA, PILOTO-CONFIG, SOUNDCRAFT-ESCOPO-ENVIO, SOUNDCRAFT-TOPOLOGIA, TRANSCRICAO-PORTA, TRANSCRICAO-MOTOR-REAL, JEV-TRANSPORTE, SOUNDCRAFT-MUTE-CANAL.

## Em andamento

Limite: 3 simultâneas (2 em andamento).

| ID | Título | Nível | Próximo passo |
| --- | --- | --- | --- |
| [APP-COMPOSICAO](estado/entregas.md#app-composicao) | Composição da aplicação | fisico | Fechar a leitura com revisão de gerações e encerramento. Na fatia 2, testar com dados fictícios a composição da capacidade declarada e a recusa antes de escrever quando ausente, desconhecida ou incompatível. Registrar T5 e T6 com capacidade e escopo conferidos e verificação da restauração por outra conexão (PU-01, PU-19). |
| [INTERFACE-CLI](estado/entregas.md#interface-cli) | CLI da reconstrução | fisico | Investigar a falha intermitente prazo_supervisao em cli-leitura-e2e. Medir separadamente início do worker e espera do protocolo, conferir diagnóstico e encerramento e comprovar estabilidade no CI. Preparar T5, T6 e T10 após fechar a capacidade e o escopo da fatia 2 (PU-01, PU-19). |

## Bloqueados

| ID | Título | Bloqueio | Pendências do usuário |
| --- | --- | --- | --- |
| [BANCO-LOCAL-ARQUIVO](estado/entregas.md#banco-local-arquivo) | Banco local SQLite em arquivo | A composição/validação integrada com mesa real depende de acesso autorizado para teste físico (PU-01); operador e administrador inicial seguem o contrato já decidido. | PU-01 |
| [CADASTRO-INSTALACAO-JSON](estado/entregas.md#cadastro-instalacao-json) | Cadastro e consulta da instalação em JSON | O próximo passo exige os dados do piloto: músicos, canais, AUX de retorno, fontes e teto de nível (PU-21). | PU-21 |
| [DOMINIO-ENVIO](estado/entregas.md#dominio-envio) | Intenções puras de nível e mute de envio | O domínio e a generalização para canal e envio estão prontos e testados; consumir a capacidade real da Ui24R depende da mesa para teste físico e da fonte das declarações de capacidade (PU-01). | PU-01 |
| [ESCOLHA-RETORNO-LOCAL](estado/entregas.md#escolha-retorno-local) | Cadastro de músicos e escolha local de retorno | O próximo passo exige os dados do piloto: músicos, canais, AUX de retorno, fontes e teto de nível (PU-21). | PU-21 |
| [EXECUTOR-MUTE-ENVIO](estado/entregas.md#executor-mute-envio) | Executor isolado de mute de envio | Executor pronto e verde no CI; compor a porta real do adapter exige mesa autorizada para teste físico (PU-01). | PU-01 |
| [MESA-CAPACIDADE](estado/entregas.md#mesa-capacidade) | Avaliação de capacidade declarada da mesa | A validação das declarações de capacidade da Ui24R depende de acesso à mesa e firmware identificados (PU-01); enquanto isso, a composição deve recusar capacidade não declarada. | PU-01 |
| [SOUNDCRAFT-CONEXAO](estado/entregas.md#soundcraft-conexao) | Cancelamento e encerramento da conexão no fork | Cancelar connect() durante OPENING deixa a promessa pendente (caminho normal) ou a resolve sem conexão (reentrante); duas abordagens distintas já foram tentadas e a regra de duas correções para a mesma causa impede nova tentativa sem revisar o contrato de cancelamento. |  |
| [SOUNDCRAFT-FADER-CANAL](estado/entregas.md#soundcraft-fader-canal) | Fader principal de canal pelo adapter | O que resta (vínculos do canal, capacidade e escala do fader com a mesa real) depende de mesa disponível para teste físico (PU-01) e da decisão sobre a escala do fader (PU-12); a parte independente foi composta com ACL na CLI sobre porta simulada (EXECUTOR-MUTE-ENVIO, INTERFACE-DISPATCH). | PU-01, PU-12 |

## Marcos

### M1 — Piloto de voz no retorno (em_andamento)

Validar progressivamente leitura e ajuste de um envio pela CLI, captura e transcrição, e depois o controle por voz de um músico no ensaio, com cada frase interpretada pelo Jev; avaliar o acionamento e a supressão da fala com evidências.

**Critérios de saída:**

- [ ] **M1-LEITURA** — Fatia 1. Validar a leitura de canal e envio, distinguir estado indisponível e comprovar recuperação e encerramento conforme o contrato da CLI. (Evidência exigida — ci, fisico)
- [ ] **M1-CONTROLE** — Fatia 2. Verificar capacidade, escala, escopo, revisão, travas e restauração. Registrar T5, T6 e T10 com autorização específica. (Evidência exigida — ci, fisico)
- [ ] **M1-CAPTURA** — Fatia 3. Comprovar T2 nas entradas selecionadas para o piloto, integrar captura e transcrição pela mesma porta e medir a latência sem emitir comandos. (Evidência exigida — fisico)
- [ ] **M1-VOZ** — Fatia 4. Demonstrar a escolha do Jev integrada ao controle tipado e ao registro. Cobrir falhas e recusas por simulação e validar o provedor com autorização. Executar T7 se houver pedal. (Evidência exigida — teste_local, fisico)
- [ ] **M1-ENSAIO** — Fatia 5. Aprovar o protocolo de T8 antes do ensaio. Registrar acerto, acionamentos indevidos e latência. Em T12, obter zero comandos indevidos e registrar separadamente a comparação do músico com o celular. Executar T1, T3, T4 e T11 quando aplicáveis. (Evidência exigida — fisico)
- [ ] **M1-DECISAO** — Registrar na arquitetura a decisão de seguir, ajustar ou abandonar a interação por voz com base na avaliação. (Evidência exigida — documental)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [MESA-UI-WS-SIMULADA](estado/entregas.md#mesa-ui-ws-simulada) | Mesa Ui simulada por WebSocket com estado e persistência | simulado | pausado |
| [SOUNDCRAFT-FORK-EMPACOTAMENTO](estado/entregas.md#soundcraft-fork-empacotamento) | Fork fixado da biblioteca Soundcraft | ci | proximo |
| [SOUNDCRAFT-OBSERVACOES](estado/entregas.md#soundcraft-observacoes) | Observação de mute e fader recebidos com geração de conexão | fisico | proximo |
| [SOUNDCRAFT-DIAGNOSTICO-LEITURA](estado/entregas.md#soundcraft-diagnostico-leitura) | Diagnóstico de leitura da mesa por script | fisico | pausado |
| [APP-COMPOSICAO](estado/entregas.md#app-composicao) | Composição da aplicação | fisico | em_andamento |
| [INTERFACE-CLI](estado/entregas.md#interface-cli) | CLI da reconstrução | fisico | em_andamento |
| [PILOTO-CONFIG](estado/entregas.md#piloto-config) | Configuração do piloto em arquivo | simulado | proximo |
| [MESA-CAPACIDADE](estado/entregas.md#mesa-capacidade) | Avaliação de capacidade declarada da mesa | ci | bloqueado |
| [SOUNDCRAFT-ESCOPO-ENVIO](estado/entregas.md#soundcraft-escopo-envio) | Resolução do conjunto de envios afetados por vínculos | ci | proximo |
| [SOUNDCRAFT-TOPOLOGIA](estado/entregas.md#soundcraft-topologia) | Fonte de topologia por vínculos e modo matriz | ci | pausado |
| [SOUNDCRAFT-FADER-ENVIO](estado/entregas.md#soundcraft-fader-envio) | Fader absoluto de envio AUX pelo adapter | ci | proximo |
| [PILOTO-TRAVAS](estado/entregas.md#piloto-travas) | Travas de passo, teto, frequência e desfazer | simulado | proximo |
| [PILOTO-DIAG-USB](estado/entregas.md#piloto-diag-usb) | Diagnóstico da captura USB multicanal | contrato | proximo |
| [TRANSCRICAO-PORTA](estado/entregas.md#transcricao-porta) | Porta de transcrição com motor fictício | ci | proximo |
| [TRANSCRICAO-MOTOR-REAL](estado/entregas.md#transcricao-motor-real) | Motor real de transcrição | simulado | proximo |
| [JEV-TRANSPORTE](estado/entregas.md#jev-transporte) | Transporte Jev com validação estrutural de Choice | ci | proximo |
| [PILOTO-INTERPRETADOR](estado/entregas.md#piloto-interpretador) | Catálogo de comandos da pessoa e escolha pelo Jev | ci | pausado |
| [PILOTO-DIAG-PEDAL](estado/entregas.md#piloto-diag-pedal) | Diagnóstico de identificação dos pedais | contrato | pausado |
| [PILOTO-CAPTURA-PEDAL](estado/entregas.md#piloto-captura-pedal) | Captura por pedal e transcrição local | contrato | pausado |
| [PILOTO-REGISTRO](estado/entregas.md#piloto-registro) | Registro local dos acionamentos do piloto | contrato | proximo |
| [LLM-PROVEDOR-REAL](estado/entregas.md#llm-provedor-real) | Configuração da conta Jev para uso real | proposto | proximo |
| [SOUNDCRAFT-MUTE-ENVIO-ADAPTER](estado/entregas.md#soundcraft-mute-envio-adapter) | Adapter de mute de envio AUX | proposto | pausado |
| [SOUNDCRAFT-MUTE-CANAL](estado/entregas.md#soundcraft-mute-canal) | Mute de canal pelo adapter | ci | pausado |
| [PILOTO-MUTE-FALA](estado/entregas.md#piloto-mute-fala) | Mute enquanto fala, com watchdog | proposto | pausado |
| [PILOTO-AVALIACAO-ENSAIO](estado/entregas.md#piloto-avaliacao-ensaio) | Avaliação de voz no ensaio | proposto | proximo |

### M2 — Mute e fader por comando estruturado com ACL persistida (proximo)

A aplicação registra operações tipadas de mute e fader de canal e envio. A CLI projeta o catálogo comum, o executor verifica a ACL persistida e o adapter traduz os comandos autorizados para a mesa. A aplicação acompanha o resultado observado.

**Critérios de saída:**

- [ ] **CATALOGO-MESA** — Operações tipadas de mute e fader de canal e envio executáveis pela CLI a partir do catálogo da aplicação
- [ ] **ACL-PERSISTIDA** — ACL persistida em banco de arquivo aplicada antes de cada efeito
- [ ] **TOPOLOGIA-OBSERVADA** — Escopo de vínculos resolvido a partir de topologia observada
- [ ] **CI-MESA** — Testes automatizados com transporte simulado e CI verde (Evidência exigida — ci)
- [ ] **ESCRITA-RESTAURADA** — Escrita física autorizada registrada com restauração observada (Evidência exigida — fisico)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CADASTRO-INSTALACAO-JSON](estado/entregas.md#cadastro-instalacao-json) | Cadastro e consulta da instalação em JSON | simulado | bloqueado |
| [ESCOLHA-RETORNO-LOCAL](estado/entregas.md#escolha-retorno-local) | Cadastro de músicos e escolha local de retorno | simulado | bloqueado |
| [BANCO-LOCAL-ARQUIVO](estado/entregas.md#banco-local-arquivo) | Banco local SQLite em arquivo | ci | bloqueado |
| [PERSIST-ACESSO](estado/entregas.md#persist-acesso) | Persistência de concessões em SQLite | ci | concluido |
| [ACL-CONCESSOES](estado/entregas.md#acl-concessoes) | Concessões de acesso e administração | ci | pausado |
| [DOMINIO-ENVIO](estado/entregas.md#dominio-envio) | Intenções puras de nível e mute de envio | ci | bloqueado |
| [SOUNDCRAFT-FADER-CANAL](estado/entregas.md#soundcraft-fader-canal) | Fader principal de canal pelo adapter | ci | bloqueado |
| [EXECUTOR-MUTE-ENVIO](estado/entregas.md#executor-mute-envio) | Executor isolado de mute de envio | ci | bloqueado |
| [INTERFACE-DISPATCH](estado/entregas.md#interface-dispatch) | Despachante de operações das interfaces | ci | pausado |
| [MESA-MUTE-CONTRIBUICOES](estado/entregas.md#mesa-mute-contribuicoes) | Mute de um canal nas mixagens selecionadas | simulado | proximo |
| [GESTAO-CADASTROS-CLI](estado/entregas.md#gestao-cadastros-cli) | Gestão de papéis, pessoas, equipes, equipamentos e eventos pela CLI | ci | pausado |

### M3 — Comando por texto interpretado por LLM (proximo)

Texto livre é interpretado por um provedor LLM real configurado no harness e executado pelo fluxo de M2, com avaliação repetível.

**Critérios de saída:**

- [ ] **PROVEDOR-COMPOSTO** — Provedor real composto pela porta comum do harness com política de contexto e de custo decididas (Evidência exigida — fisico)
- [ ] **DESPACHO-COMUM** — Mesmo ID e contrato de operação usados pela CLI e pelo harness no despachante autorizado de M2
- [ ] **AVALIACAO-REPETIVEL** — Cenários repetíveis de ambiguidade, permissão e falha aprovados
- [ ] **PARAMETROS-VERIFICADOS** — Ferramenta, alvo e parâmetros verificados de forma determinística
- [ ] **VALIDACOES-ANTES-DO-EFEITO** — Nenhuma ação executada sem preflight, semântica e ACL

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [PERSIST-EVENTOS](estado/entregas.md#persist-eventos) | Persistência de eventos e último evento selecionado | ci | proximo |
| [EVENTO-REVISAO-DURAVEL](estado/entregas.md#evento-revisao-duravel) | Revisão durável do agregado de evento | contrato | pausado |
| [HARNESS-RETRATO](estado/entregas.md#harness-retrato) | Retrato parcial autorizado do evento | ci | proximo |
| [LLM-PORTA](estado/entregas.md#llm-porta) | Porta comum de interpretação com provedores | ci | proximo |
| [HARNESS-PREFLIGHT](estado/entregas.md#harness-preflight) | Preflight e resolução de referências de lote | ci | proximo |
| [HARNESS-SEMANTICA](estado/entregas.md#harness-semantica) | Validação semântica de lote e envelope | ci | proximo |
| [HARNESS-FILA](estado/entregas.md#harness-fila) | Fila sequencial de ações | ci | proximo |
| [HARNESS-AVALIACAO](estado/entregas.md#harness-avaliacao) | Avaliação repetível de interpretação | simulado | pausado |
| [RETORNO-TEXTO-ACL](estado/entregas.md#retorno-texto-acl) | Ajuste de retorno por texto com concessões | simulado | proximo |
| [JEV-CHOICE-ACOES](estado/entregas.md#jev-choice-acoes) | Loop de interpretação com Jev Choice | simulado | proximo |
| [JEV-RETORNO-EXPERIMENTAL](estado/entregas.md#jev-retorno-experimental) | Ensaio de texto com Jev e retorno simulado | simulado | proximo |

### M4 — Voz para toda a equipe (proximo)

Estender o piloto aos músicos do evento com captura pela porta comum, origem de voz modelada e palavra de comando na passagem de som. A solicitação transcrita usa o fluxo autorizado de M3.

**Critérios de saída:**

- [ ] **ORIGEM-RESOLVIDA** — Origem de voz resolvida pelo uso do microfone no evento
- [ ] **PALAVRA-DE-COMANDO** — Palavra de comando ativa apenas na passagem, sem disparos falsos em 15 min com música (T9), conforme o roteiro de VOZ-ORIGEM (Evidência exigida — fisico)
- [ ] **CAPTURA-MULTICANAL** — Captura pela porta comum para vários canais com detector de voz (Evidência exigida — fisico)
- [ ] **LATENCIA-MEDIDA** — Medição de latência registrada (Evidência exigida — fisico)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CAPTURA-AUDIO](estado/entregas.md#captura-audio) | Captura de áudio | proposto | proximo |
| [VOZ-ORIGEM](estado/entregas.md#voz-origem) | Origem de voz por microfone da mesa | proposto | proximo |

## Próximos fora de marcos

| ID | Título | Nível | Depende de |
| --- | --- | --- | --- |
| [INFRA-ADERENCIA](estado/entregas.md#infra-aderencia) | Verificação de aderência entre contrato, código e testes | simulado | INFRA-ESTADO, JEV-TRANSPORTE |
| [INFRA-CI](estado/entregas.md#infra-ci) | Integração contínua em Windows e Linux | contrato |  |
| [INFRA-EAP-DOCS](estado/entregas.md#infra-eap-docs) | EAP de implementação por documento | simulado | INFRA-ESTADO |
| [INFRA-ESTADO](estado/entregas.md#infra-estado) | Verificador de estado e vistas geradas | ci |  |
