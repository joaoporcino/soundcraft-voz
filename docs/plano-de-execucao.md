---
nome: "Plano de execução"
resumo: "Marcos, frentes em andamento, bloqueios e próximos passos da reconstrução, gerados a partir de docs/estado/estado.json."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["estado/estado.json","estado/README.md","estado/entregas.md","suas-pendencias.md","arquitetura.md","historico/README.md"]
---

# Plano de execução

Arquivo gerado por `npm run estado` a partir de [estado.json](estado/estado.json); não editar à mão. Formato em [estado/README.md](estado/README.md). Detalhes, evidências e limitações de cada entrega em [estado/entregas.md](estado/entregas.md); o que depende de você em [suas-pendencias.md](suas-pendencias.md).

## Indicadores por marco

| Marco | Entregas | Implementadas | Concluídas | Liberadas | Com rastreabilidade | Bloqueadas | Critérios aceitos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | 27 | 25 | 4 | 0 | 25 | 1 | 0/6 |
| M2 | 13 | 13 | 2 | 0 | 10 | 6 | 4/5 |
| M3 | 10 | 10 | 0 | 0 | 10 | 0 | 1/5 |
| M4 | 10 | 8 | 0 | 0 | 10 | 0 | 0/4 |
| M5 | 1 | 1 | 0 | 0 | 1 | 0 | 0/4 |
| M6 | 8 | 2 | 0 | 0 | 2 | 0 | 0/7 |
| M7 | 4 | 0 | 0 | 0 | 0 | 0 | 0/4 |

Implementada indica nível simulado ou superior. As colunas se sobrepõem. O aceite exige revisão das evidências de cada critério.

Entregas legadas sem marco e sem justificativa (47) — SOUNDCRAFT-CONEXAO, SOUNDCRAFT-PONTOS-ENVIO, SOUNDCRAFT-MUTE-ENVIO-ADAPTER, SOUNDCRAFT-PAN, SOUNDCRAFT-PROCESSAMENTOS, SOUNDCRAFT-FX-PATCH-MATRIZ, MESA-SIMULADA, MESA-FADER-ENVIO-SIMULADO, MESA-PREPOS-SIMULADO, ACL-CAMPOS, PERSIST-PESSOAS, PERSIST-EQUIPES, PERSIST-EQUIPAMENTOS, CADASTRO-PESSOAS-EQUIPES, CADASTRO-EQUIPAMENTOS, CADASTRO-EVENTOS, DOMINIO-PESSOAS, DOMINIO-EQUIPAMENTOS, DOMINIO-EVENTOS, INTERFACE-WEB, HARNESS-PROPOSTA-MUTE, JEV-RETORNO-EXPERIMENTAL, INSTALADOR, INFRA-GOVERNANCA, INFRA-GOVERNANCA-P0, INFRA-GOVERNANCA-P1-SKILLS, INFRA-GOVERNANCA-P1-VALIDACAO, INFRA-GOVERNANCA-P2, INFRA-GOVERNANCA-P3, INFRA-CI, INFRA-DOCS-CHECK, INFRA-HOOK-METAS, INFRA-ESTADO, INFRA-EAP-DOCS, INFRA-ADERENCIA, INFRA-FRONTEIRAS, INFRA-ANCORAS, INFRA-SEGURANCA, INFRA-LINT, PILOTO-DIAG-PEDAL, PILOTO-CAPTURA-PEDAL, PILOTO-MUTE-FALA, ORGANIZACAO-APLICACAO, SOUNDCRAFT-CONTROLES, SOUNDCRAFT-CONTROLES-MESA, API-LOCAL, HOLYRICS-MODULO.

**M1 em foco** · Pendências abertas vinculadas ao trabalho restante — PU-01, PU-04, PU-10, PU-12, PU-19, PU-20, PU-21, PU-27.

## Em andamento

Limite: 3 simultâneas (3 em andamento).

| ID | Título | Nível | Próximo passo |
| --- | --- | --- | --- |
| [APP-COMPOSICAO](estado/entregas.md#app-composicao) | Composição da aplicação | fisico | Executar o primeiro T5 em comissionamento autorizado. Integrar a fonte operacional de capacidade depois da revisão das evidências (PU-01, PU-19). |
| [INTERFACE-CLI](estado/entregas.md#interface-cli) | CLI da reconstrução | fisico | Revisar a recuperação da leitura (PU-01) e rodar o primeiro ajuste em comissionamento autorizado. Retomar T5/T6/T10 pelo controle regular após evidência de capacidade (PU-19). |
| [PILOTO-ENSAIO-VISITA](estado/entregas.md#piloto-ensaio-visita) | Ensaio offline da visita de leitura e comissionamento | simulado | Na visita autorizada, seguir o roteiro de campo: leitura em três fases, verificação de eco ao emissor e T5. Sem eco, não executar o T5 nem a prova de voz até a decisão da PU-27 (PU-01, PU-19, PU-27). |

## Bloqueados

| ID | Título | Bloqueio | Pendências do usuário |
| --- | --- | --- | --- |
| [BANCO-LOCAL-ARQUIVO](estado/entregas.md#banco-local-arquivo) | Banco local SQLite em arquivo | A composição/validação integrada com mesa real depende de acesso autorizado para teste físico (PU-01); operador e administrador inicial seguem o contrato já decidido. | PU-01 |
| [CADASTRO-INSTALACAO-JSON](estado/entregas.md#cadastro-instalacao-json) | Cadastro, consulta e edição da instalação em JSON | Os dois músicos foram informados como cadastrados em JSON. Falta identificar ou completar os vínculos de canal, AUX, fontes e teto no arquivo que alimentará o piloto (PU-21). | PU-21 |
| [DOMINIO-ENVIO](estado/entregas.md#dominio-envio) | Intenções puras de nível e mute de envio | O domínio e a generalização para canal e envio estão prontos e testados; consumir a capacidade real da Ui24R depende da mesa para teste físico e da fonte das declarações de capacidade (PU-01). | PU-01 |
| [ESCOLHA-RETORNO-LOCAL](estado/entregas.md#escolha-retorno-local) | Cadastro de músicos e escolha local de retorno | Os dois músicos foram informados como cadastrados em JSON. Falta identificar ou completar os vínculos de canal, AUX, fontes e teto no arquivo que alimentará o piloto (PU-21). | PU-21 |
| [EXECUTOR-MUTE-ENVIO](estado/entregas.md#executor-mute-envio) | Executor isolado de mute de envio | Executor e porta sobre a mesa simulada prontos; a mesa física exige autorização para teste (PU-01). | PU-01 |
| [MESA-CAPACIDADE](estado/entregas.md#mesa-capacidade) | Avaliação de capacidade declarada da mesa | A Ui24R e o firmware foram identificados. Falta executar o primeiro ajuste supervisionado e observar a restauração para revisar uma fonte de capacidade (PU-01, PU-19). | PU-01, PU-19 |
| [SOUNDCRAFT-FADER-CANAL](estado/entregas.md#soundcraft-fader-canal) | Fader principal de canal pelo adapter | O que resta (vínculos do canal, capacidade e escala do fader com a mesa real) depende de mesa disponível para teste físico (PU-01) e da decisão sobre a escala do fader (PU-12); a parte independente foi composta com ACL na CLI sobre porta simulada (EXECUTOR-MUTE-ENVIO, INTERFACE-DISPATCH). | PU-01, PU-12 |

## Marcos

### M1 — Piloto de voz no retorno (em_andamento)

Validar progressivamente leitura e ajuste de um envio pela CLI, captura e transcrição, e depois o controle por voz de um músico no ensaio, com cada frase interpretada pelo Jev; avaliar o acionamento e a supressão da fala com evidências.

**Critérios de saída:**

- [ ] **M1-LEITURA** — Fatia 1. Validar a leitura de canal e envio, distinguir estado indisponível e comprovar recuperação e encerramento conforme o contrato da CLI. (Evidência exigida — ci, fisico)
- [ ] **M1-CONTROLE** — Fatia 2. Verificar capacidade, escala, escopo, revisão, travas e restauração. Registrar T5, T6 e T10 com autorização específica. (Evidência exigida — ci, fisico)
- [ ] **M1-CAPTURA** — Fatia 3. Verificar isolamento e origem por via em simulação. Comprovar T2 nas entradas selecionadas, ligar a captura validada à transcrição e medir a latência sem emitir comandos na mesa física. (Evidência exigida — fisico)
- [ ] **M1-VOZ** — Fatia 4. Demonstrar áudio, escolha Jev, ajuste tipado observado e registro do efeito e da restauração. Cobrir no simulador as recusas sem escrita e validar o provedor com autorização. Executar T7 se houver pedal. (Evidência exigida — teste_local, fisico)
- [ ] **M1-ENSAIO** — Fatia 5. Aprovar o protocolo de T8 antes do ensaio. Registrar acerto, acionamentos indevidos e latência. Em T12, obter zero comandos indevidos e registrar separadamente a comparação do músico com o celular. Executar T1, T3, T4 e T11 quando aplicáveis. (Evidência exigida — fisico)
- [ ] **M1-DECISAO** — Registrar na arquitetura a decisão de seguir, ajustar ou abandonar a interação por voz com base na avaliação. (Evidência exigida — documental)

| ID | Título | Nível | Andamento | Próximo passo | Pendências abertas |
| --- | --- | --- | --- | --- | --- |
| [MESA-UI-WS-SIMULADA](estado/entregas.md#mesa-ui-ws-simulada) | Mesa Ui simulada por WebSocket com estado e persistência | ci | pausado | Confirmar o eco ao emissor em sessão física separada e autorizada, com alvo e valores combinados e restauração observada (PU-01, PU-19). | PU-01, PU-19 |
| [SOUNDCRAFT-FORK-EMPACOTAMENTO](estado/entregas.md#soundcraft-fork-empacotamento) | Fork fixado da biblioteca Soundcraft | simulado | pausado | Conferir proveniência, licença e integridade do pacote b644662 e registrar o CI do fork para a origem |  |
| [SOUNDCRAFT-OBSERVACOES](estado/entregas.md#soundcraft-observacoes) | Observação de mute e fader recebidos com geração de conexão | fisico | proximo | Conferir a leitura existente pela composição atual em sessão autorizada e registrar firmware, versão, canal e envio (PU-01). | PU-01 |
| [SOUNDCRAFT-DIAGNOSTICO-LEITURA](estado/entregas.md#soundcraft-diagnostico-leitura) | Diagnóstico de leitura da mesa por script | fisico | pausado | Decidir sobre manter o diagnóstico separado após comparar, na próxima sessão autorizada, sua leitura com a CLI (PU-01). | PU-01 |
| [APP-COMPOSICAO](estado/entregas.md#app-composicao) | Composição da aplicação | fisico | em_andamento | Executar o primeiro T5 em comissionamento autorizado. Integrar a fonte operacional de capacidade depois da revisão das evidências (PU-01, PU-19). | PU-01, PU-19 |
| [INTERFACE-CLI](estado/entregas.md#interface-cli) | CLI da reconstrução | fisico | em_andamento | Revisar a recuperação da leitura (PU-01) e rodar o primeiro ajuste em comissionamento autorizado. Retomar T5/T6/T10 pelo controle regular após evidência de capacidade (PU-19). | PU-01, PU-19 |
| [PILOTO-ENSAIO-VISITA](estado/entregas.md#piloto-ensaio-visita) | Ensaio offline da visita de leitura e comissionamento | simulado | em_andamento | Na visita autorizada, seguir o roteiro de campo: leitura em três fases, verificação de eco ao emissor e T5. Sem eco, não executar o T5 nem a prova de voz até a decisão da PU-27 (PU-01, PU-19, PU-27). | PU-01, PU-19, PU-27 |
| [PILOTO-CONFIG](estado/entregas.md#piloto-config) | Configuração do piloto em arquivo | ci | proximo | Obter o caminho do JSON com os dois músicos cadastrados, projetar os campos do piloto e validar offline canal, AUX, fontes autorizadas e teto (PU-21). | PU-21 |
| [MESA-CONEXAO-CADASTRO](estado/entregas.md#mesa-conexao-cadastro) | Cadastro local da conexão de rede da mesa | ci | proximo | Usar o cadastro pelo ID em sessão autorizada e associar as evidências ao M1-LEITURA (PU-01). | PU-01 |
| [MESA-CAPACIDADE](estado/entregas.md#mesa-capacidade) | Avaliação de capacidade declarada da mesa | ci | bloqueado | Em sessão autorizada, coletar o primeiro ajuste e restauração por duas conexões. Revisar a evidência antes de declarar capacidade da Ui24R para o envio (PU-01, PU-19). | PU-01, PU-19 |
| [SOUNDCRAFT-ESCOPO-ENVIO](estado/entregas.md#soundcraft-escopo-envio) | Resolução do conjunto de envios afetados por vínculos | ci | proximo | Conferir vínculo de canal, vínculo de AUX e modo do AUX no alvo autorizado de T5 (PU-10). | PU-10 |
| [SOUNDCRAFT-TOPOLOGIA](estado/entregas.md#soundcraft-topologia) | Fonte de topologia por vínculos e modo matriz | ci | pausado | Conferir a propagação dos vínculos e modo do AUX na mesa real (PU-10). | PU-10 |
| [MESA-SESSAO-CONTINUA](estado/entregas.md#mesa-sessao-continua) | Sessão contínua de observação Soundcraft | ci | concluido | Usar a sessão contínua como observação complementar no ensaio. A coleta de M1-LEITURA segue em INTERFACE-CLI. |  |
| [SOUNDCRAFT-FADER-ENVIO](estado/entregas.md#soundcraft-fader-envio) | Fader absoluto de envio AUX pelo adapter | ci | proximo | Coletar a primeira evidência pelo comissionamento (PU-01, PU-19), confirmar escala e precisão (PU-12) e revisar a declaração antes de retomar o controle regular. | PU-01, PU-12, PU-19, PU-27 |
| [PILOTO-TRAVAS](estado/entregas.md#piloto-travas) | Travas de passo, teto, frequência e desfazer | ci | proximo | No T10 autorizado, confirmar frequência, alvo, escala, escopo e restauração pelo operador observada por outra conexão (PU-12, PU-19). | PU-12, PU-19 |
| [PILOTO-DIAG-USB](estado/entregas.md#piloto-diag-usb) | Diagnóstico da captura USB multicanal | ci | proximo | Listar entradas ASIO e executar o diagnóstico T2 para os pares de entrada e via dos músicos. Validar origem e latência na captura autorizada (PU-21). | PU-21 |
| [TRANSCRICAO-PORTA](estado/entregas.md#transcricao-porta) | Porta de transcrição com motor fictício | ci | proximo | Validar em T2 a origem da captura e a latência do trecho na rota exercitada com duas vias simuladas, com consentimento registrado (PU-21). | PU-21 |
| [TRANSCRICAO-MOTOR-REAL](estado/entregas.md#transcricao-motor-real) | Motor real de transcrição | ci | proximo | Usar a base de latência do Parakeet pré-carregado para preparar a rodada T2 autorizada. Confirmar canal USB, trechos e latência da captura à transcrição (PU-21). | PU-21 |
| [JEV-TRANSPORTE](estado/entregas.md#jev-transporte) | Transporte Jev com validação estrutural de Choice | ci | proximo | Com autorização e teto por execução, usar o corpus rotulado já validado com transporte simulado. Fixar a versão e medir acertos, tokens, custo e latência, conciliando o uso com o painel (PU-04). | PU-04 |
| [PILOTO-INTERPRETADOR](estado/entregas.md#piloto-interpretador) | Catálogo de comandos da pessoa e escolha pelo Jev | ci | pausado | Executar a bateria rotulada já validada com transporte simulado quando houver autorização para o Jev real (PU-04). Para a sessão supervisionada, confirmar capacidade e escala da mesa (PU-01, PU-12). Manter o catálogo atual até a virada (E7 de VOZ-LOOP-HARNESS), sem novas opções por intenção e fonte. | PU-04, PU-01, PU-12 |
| [PILOTO-REGISTRO](estado/entregas.md#piloto-registro) | Registro local dos acionamentos do piloto | ci | proximo | Conferir na execução autorizada a correlação entre acionamento, voz, desfecho e histórico, consultando o pedido pelo operador do evento. |  |
| [PILOTO-PARAKEET-SIMULADO](estado/entregas.md#piloto-parakeet-simulado) | Fluxo de voz com Parakeet em mesa WebSocket simulada | ci | concluido | Rodar o comparativo dos quatro perfis com WAVs reais da visita, para confirmar os valores do perfil adaptativo. Usar a medição sintética como referência para aprovação do protocolo e medição voz até efeito em T8, na entrega PILOTO-AVALIACAO-ENSAIO. |  |
| [PILOTO-VOZ-CLI](estado/entregas.md#piloto-voz-cli) | Teste supervisionado de voz pela CLI com retorno simulado | ci | concluido | Executar uma prova de voz em bancada com o par, firmware e valores autorizados, correlacionando escolha Jev, efeito e restauração (PU-01, PU-04, PU-19, PU-21). Manter comissionar-voz para a visita; o loop entra ao lado por seleção explícita (E5 de VOZ-LOOP-HARNESS, PU-31). | PU-01, PU-04, PU-19, PU-21, PU-31 |
| [PILOTO-CAPTURA-MULTICANAL-SIMULADA](estado/entregas.md#piloto-captura-multicanal-simulada) | Captura multicanal simulada e origem do pedido de voz | ci | concluido | Confirmar o mapeamento real de microfone, via e pessoa em PILOTO-DIAG-USB e PILOTO-CONFIG antes de T2. |  |
| [LLM-PROVEDOR-REAL](estado/entregas.md#llm-provedor-real) | Configuração da conta Jev para uso real | proposto | proximo | Fechar o controle de gasto recorrente e autorizar a bateria Jev com corpus fictício, versão identificada e teto da execução (PU-04). | PU-04 |
| [SOUNDCRAFT-MUTE-CANAL](estado/entregas.md#soundcraft-mute-canal) | Mute de canal pelo adapter | ci | pausado | Se a solução exigir mute de canal, validar capacidade e observar alvo, efeito e restauração em sessão autorizada (PU-01, PU-20). | PU-01, PU-20 |
| [PILOTO-AVALIACAO-ENSAIO](estado/entregas.md#piloto-avaliacao-ensaio) | Avaliação de voz no ensaio | proposto | proximo | Usar a medição local como referência para aprovar a amostra, os limites e a medição por segunda conexão de T8/T12 (PU-20). Com a rota real integrada, executar o ensaio e recolher a comparação do músico com o celular. | PU-20 |

### M2 — Mute e fader por comando estruturado com ACL persistida (proximo)

A aplicação registra operações tipadas de mute e fader de canal e envio. A CLI projeta o catálogo comum, o executor verifica a ACL persistida e o adapter traduz os comandos autorizados para a mesa. A aplicação acompanha o resultado observado.

**Critérios de saída:**

- [x] **CATALOGO-MESA** — Operações tipadas de mute e fader de canal e envio executáveis pela CLI a partir do catálogo da aplicação (Aceite em M2-CATALOGO-E-CI-MESA)
- [x] **ACL-PERSISTIDA** — ACL persistida em banco de arquivo aplicada antes de cada efeito (Aceite em M2-ACL-PERSISTIDA-CI)
- [x] **TOPOLOGIA-OBSERVADA** — Escopo de vínculos resolvido a partir de topologia observada (Aceite em M2-TOPOLOGIA-OBSERVADA-CI)
- [x] **CI-MESA** — Testes automatizados com transporte simulado e CI verde (Aceite em M2-CATALOGO-E-CI-MESA)
- [ ] **ESCRITA-RESTAURADA** — Escrita física autorizada registrada com restauração observada (Evidência exigida — fisico)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CADASTRO-INSTALACAO-JSON](estado/entregas.md#cadastro-instalacao-json) | Cadastro, consulta e edição da instalação em JSON | simulado | bloqueado |
| [ESCOLHA-RETORNO-LOCAL](estado/entregas.md#escolha-retorno-local) | Cadastro de músicos e escolha local de retorno | simulado | bloqueado |
| [BANCO-LOCAL-ARQUIVO](estado/entregas.md#banco-local-arquivo) | Banco local SQLite em arquivo | ci | bloqueado |
| [PERSIST-ACESSO](estado/entregas.md#persist-acesso) | Persistência de concessões em SQLite | ci | concluido |
| [ACL-CONCESSOES](estado/entregas.md#acl-concessoes) | Concessões de acesso e administração | ci | pausado |
| [DOMINIO-ENVIO](estado/entregas.md#dominio-envio) | Intenções puras de nível e mute de envio | ci | bloqueado |
| [SOUNDCRAFT-FADER-CANAL](estado/entregas.md#soundcraft-fader-canal) | Fader principal de canal pelo adapter | ci | bloqueado |
| [EXECUTOR-MUTE-ENVIO](estado/entregas.md#executor-mute-envio) | Executor isolado de mute de envio | ci | bloqueado |
| [INTERFACE-DISPATCH](estado/entregas.md#interface-dispatch) | Despachante de operações das interfaces | ci | pausado |
| [MESA-MUTE-CONTRIBUICOES](estado/entregas.md#mesa-mute-contribuicoes) | Mute de um canal nas mixagens selecionadas | ci | proximo |
| [GESTAO-CADASTROS-CLI](estado/entregas.md#gestao-cadastros-cli) | Gestão de papéis, pessoas, equipes, equipamentos e eventos pela CLI | simulado | concluido |
| [MESA-PATCH-CADASTRO](estado/entregas.md#mesa-patch-cadastro) | Cadastro confirmado do patch observado | ci | proximo |
| [SOUNDCRAFT-PORTA-OPERACOES](estado/entregas.md#soundcraft-porta-operacoes) | Porta de nível e mute sobre a mesa simulada, na CLI e no terminal | simulado | proximo |

### M3 — Comando por texto interpretado por LLM (proximo)

Texto livre é interpretado por um provedor LLM real configurado no harness e executado pelo fluxo de M2, com avaliação repetível.

**Critérios de saída:**

- [ ] **PROVEDOR-COMPOSTO** — Provedor real composto pela porta comum do harness com política de contexto e de custo decididas (Evidência exigida — fisico)
- [x] **DESPACHO-COMUM** — Mesmo ID e contrato de operação usados pela CLI e pelo harness no despachante autorizado de M2 (Aceite em M3-DESPACHO-COMUM-CI)
- [ ] **AVALIACAO-REPETIVEL** — Cenários repetíveis de ambiguidade, permissão e falha aprovados
- [ ] **PARAMETROS-VERIFICADOS** — Ferramenta, alvo e parâmetros verificados de forma determinística
- [ ] **VALIDACOES-ANTES-DO-EFEITO** — Nenhuma ação executada sem preflight, semântica e ACL

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [PERSIST-EVENTOS](estado/entregas.md#persist-eventos) | Persistência de eventos e último evento selecionado | simulado | proximo |
| [EVENTO-REVISAO-DURAVEL](estado/entregas.md#evento-revisao-duravel) | Revisão durável do agregado de evento | ci | pausado |
| [HARNESS-RETRATO](estado/entregas.md#harness-retrato) | Retrato parcial autorizado do evento | ci | proximo |
| [LLM-PORTA](estado/entregas.md#llm-porta) | Porta comum de interpretação com provedores | simulado | proximo |
| [HARNESS-PREFLIGHT](estado/entregas.md#harness-preflight) | Preflight e resolução de referências de lote | simulado | proximo |
| [HARNESS-SEMANTICA](estado/entregas.md#harness-semantica) | Validação semântica de lote e envelope | simulado | proximo |
| [HARNESS-FILA](estado/entregas.md#harness-fila) | Fila sequencial de ações | ci | proximo |
| [HARNESS-AVALIACAO](estado/entregas.md#harness-avaliacao) | Avaliação repetível de interpretação | simulado | pausado |
| [RETORNO-TEXTO-ACL](estado/entregas.md#retorno-texto-acl) | Ajuste de retorno por texto com concessões | ci | proximo |
| [JEV-CHOICE-ACOES](estado/entregas.md#jev-choice-acoes) | Loop de interpretação com Jev Choice | ci | proximo |

### M4 — Voz para toda a equipe (proximo)

Estender o piloto aos músicos do evento com captura pela porta comum, origem de voz modelada, escuta contínua dos microfones e palavra de aviso. A solicitação transcrita usa o fluxo autorizado de M3, dentro do que a etapa do evento permite.

**Critérios de saída:**

- [ ] **ORIGEM-RESOLVIDA** — Origem de voz resolvida pelo uso do microfone no evento
- [ ] **PALAVRA-DE-COMANDO** — O comando só começa depois da palavra de aviso configurada, sem disparos falsos em 15 min com música e 15 min de conversa (T9), conforme o roteiro de VOZ-PALAVRA-DE-AVISO (Evidência exigida — fisico)
- [ ] **CAPTURA-MULTICANAL** — Captura pela porta comum para vários canais com detector de voz (Evidência exigida — fisico)
- [ ] **LATENCIA-MEDIDA** — Medição de latência registrada (Evidência exigida — fisico)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CAPTURA-AUDIO](estado/entregas.md#captura-audio) | Captura de áudio | simulado | proximo |
| [VOZ-VINCULO-ENTRADA-COMPUTADOR](estado/entregas.md#voz-vinculo-entrada-computador) | Vínculo da pessoa com a entrada de áudio do computador | simulado | proximo |
| [VOZ-LOOP-HARNESS](estado/entregas.md#voz-loop-harness) | Voz no mesmo loop do texto, com operações genéricas e contexto pela ACL | contrato | proximo |
| [VOZ-EVENTO-PADRAO](estado/entregas.md#voz-evento-padrao) | Evento padrão sem evento definido: todos os canais como operador de mesa | contrato | proximo |
| [VOZ-CADASTROS](estado/entregas.md#voz-cadastros) | Cadastros, vínculos e eventos por voz no loop do Jev | simulado | proximo |
| [EVENTO-ETAPA-ATUAL](estado/entregas.md#evento-etapa-atual) | Etapa atual do evento, com início em passagem de som e acesso por etapa | simulado | proximo |
| [ACL-UNICA](estado/entregas.md#acl-unica) | ACL como única regra de acesso, com alcance resolvido pelos cadastros | simulado | proximo |
| [VOZ-PALAVRA-DE-AVISO](estado/entregas.md#voz-palavra-de-aviso) | Escuta contínua dos microfones com palavra de aviso configurável | simulado | proximo |
| [VOZ-ORIGEM](estado/entregas.md#voz-origem) | Voz pelo USB da mesa segue quem usa o microfone no evento | simulado | proximo |
| [MESA-PATCH-CONFERENCIA-ABERTURA](estado/entregas.md#mesa-patch-conferencia-abertura) | Conferência do patch salvo com a mesa na abertura | simulado | proximo |

### M5 — Terminal administrativo em Ink (proximo)

Operar os cadastros administrativos pelas telas TUI-01 a TUI-05 (início, pessoas, equipamentos e conexões, equipes e eventos, perfis e acessos), pela fronteira comum e pelo catálogo da CLI. TUI-06 (mesa), TUI-07 (áudio e voz) e TUI-08 (configuração e recuperação) ficam fora porque dependem da mesa física, da voz e de identidade e recuperação.

**Critérios de saída:**

- [ ] **TELAS-ESPECIFICADAS** — TUI-01 a TUI-05 especificadas em docs/especificacoes/interfaces/tui/especificacao.md
- [ ] **TELAS-IMPLEMENTADAS** — TUI-01 a TUI-05 implementadas pela fronteira comum e pelo catálogo da CLI
- [ ] **PROVAS-DAS-TELAS** — Cada tela com testes de navegação, recusa, vazio distinto de falha e encerramento sobre fronteira simulada
- [ ] **CI-TERMINAL** — CI verde em Windows e Linux com os testes das telas (Evidência exigida — ci)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [INTERFACE-TUI](estado/entregas.md#interface-tui) | Terminal administrativo em Ink: início, pessoas e demais cadastros | simulado | proximo |

### M6 — EQ assistida com AFS2 e RTA (proximo)

Ajudar o operador a equalizar os canais em modo sugestão, com aprovação e desfazer, comandar o AFS2 pelo catálogo e pelo Jev e saber se o RTA da mesa serve para conferir a EQ aplicada. Não altera o sinal usado pela transcrição. Fora da ordem dos marcos por pedido explícito do usuário em 23/12/2026.

**Critérios de saída:**

- [ ] **EQ-DADOS** — Gravações por canal, EQs aprovadas por fonte e resposta medida dos filtros da Ui24R registradas (Evidência exigida — fisico)
- [ ] **EQ-RTA** — Transporte, resolução, taxa e ponto de medição do RTA registrados a partir de captura, com decisão de uso (Evidência exigida — fisico)
- [ ] **EQ-AFS2** — Operações de AFS2 no catálogo e no Jev, com recusa sem permissão e sem escrita, e codificação conferida na mesa (Evidência exigida — ci, fisico)
- [ ] **EQ-SUGESTAO** — Conferência da fonte e sugestão por curva-alvo medidas nas gravações da igreja, sem escrita na mesa (Evidência exigida — ci)
- [ ] **EQ-APLICACAO** — Aplicar e desfazer na passagem de som com aprovação, limites, confirmação por leitura e restauração observada (Evidência exigida — ci, fisico)
- [ ] **EQ-MICROFONIA** — Aviso de microfonia com falsos alarmes por hora medidos, sem escrita e com o AFS2 ativo (Evidência exigida — ci)
- [ ] **EQ-REDE** — Rede para EQ promovida por superar o algoritmo em teste cego, ou descartada (Evidência exigida — documental)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [EQ-COLETA-MEDICAO](estado/entregas.md#eq-coleta-medicao) | Coleta e medição para a EQ assistida (etapa 0) | proposto | proximo |
| [EQ-RTA-MESA](estado/entregas.md#eq-rta-mesa) | Investigação do RTA da Ui24R | proposto | proximo |
| [EQ-AFS2-CATALOGO](estado/entregas.md#eq-afs2-catalogo) | AFS2 no fork, no catálogo e no Jev | proposto | proximo |
| [EQ-CONFERENCIA-FONTE](estado/entregas.md#eq-conferencia-fonte) | Conferência da fonte por classificador (etapa 1) | proposto | proximo |
| [EQ-SUGESTAO-CURVA-ALVO](estado/entregas.md#eq-sugestao-curva-alvo) | Sugestão de EQ por curva-alvo, sem aplicar (etapa 2) | simulado | proximo |
| [EQ-APLICACAO-ASSISTIDA](estado/entregas.md#eq-aplicacao-assistida) | Aplicação assistida com aprovação e desfazer (etapa 3) | proposto | proximo |
| [EQ-AVISO-MICROFONIA](estado/entregas.md#eq-aviso-microfonia) | Aviso de microfonia por detector clássico (etapa 4) | simulado | proximo |
| [EQ-EXPERIMENTO-REDE](estado/entregas.md#eq-experimento-rede) | Experimento com rede para ajuste de EQ (etapa 5) | proposto | proximo |

### M7 — Preparação do evento por voz e presets por pessoa (proximo)

Preparar um evento com um único comando de voz, com pessoas, microfones, retornos e instrumentos resolvidos sem ambiguidade pelo cadastro, e guardar e reaplicar o som de cada pessoa por microfone. Registrado por pedido explícito do usuário em 30/12/2026; não muda a prioridade do marco atual.

**Critérios de saída:**

- [ ] **CADASTRO-SEM-AMBIGUIDADE** — Pessoa e equipamento resolvidos por nome completo, apelido, atributo e conjunto, com aviso ao salvar nome ambíguo e dúvida sem escrita quando restar mais de um alvo (Evidência exigida — ci)
- [ ] **COMANDO-LONGO** — A frase de referência e suas variações, com nome ausente, homônimo, ordem trocada e erro de transcrição, geram o plano correto ou pendências explícitas, sem gravar alvo errado (Evidência exigida — ci)
- [ ] **PRESET-PESSOA** — Preset capturado, vinculado a pessoa e microfone, aplicado com resumo e desfeito, com falha parcial informada; conferido na Ui24R com restauração observada (Evidência exigida — ci, fisico)
- [ ] **PRESET-NATIVO-DECISAO** — Protocolo dos presets nativos documentado com captura e decisão de expandir o fork ou descartar (Evidência exigida — documental)

| ID | Título | Nível | Andamento |
| --- | --- | --- | --- |
| [CADASTRO-APELIDOS-CONJUNTOS](estado/entregas.md#cadastro-apelidos-conjuntos) | Apelidos e conjuntos de equipamentos no cadastro | contrato | proximo |
| [VOZ-COMANDO-LONGO](estado/entregas.md#voz-comando-longo) | Preparação do evento em um único comando de voz | proposto | proximo |
| [PRESET-PESSOA-MICROFONE](estado/entregas.md#preset-pessoa-microfone) | Preset do sistema por pessoa e microfone | proposto | proximo |
| [SOUNDCRAFT-PRESETS-NATIVOS](estado/entregas.md#soundcraft-presets-nativos) | Pesquisa dos presets nativos da Ui24R para o fork | proposto | proximo |

## Próximos fora de marcos

| ID | Título | Nível | Depende de |
| --- | --- | --- | --- |
| [API-LOCAL](estado/entregas.md#api-local) | API local para programas externos pedirem operações do catálogo | proposto | ACL-UNICA, INTERFACE-DISPATCH, EVENTO-ETAPA-ATUAL |
| [CADASTRO-EVENTOS](estado/entregas.md#cadastro-eventos) | Cadastro local de eventos e participantes | ci | DOMINIO-EVENTOS |
| [CADASTRO-VINCULOS](estado/entregas.md#cadastro-vinculos) | Vínculos entre cadastros nos dois sentidos e consultas de ficha | simulado | GESTAO-CADASTROS-CLI, INSTALACAO-CONEXAO-PORTAS |
| [DOMINIO-CALENDARIO](estado/entregas.md#dominio-calendario) | Domínio de calendário dos eventos: ocorrências com início e fim | simulado | DOMINIO-EVENTOS, CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, INTERFACE-TUI, VOZ-EVENTO-PADRAO |
| [HOLYRICS-MODULO](estado/entregas.md#holyrics-modulo) | Módulo do Holyrics para trocar etapa e mutar pela API local | proposto | API-LOCAL |
| [INFRA-ADERENCIA](estado/entregas.md#infra-aderencia) | Verificação de aderência entre contrato, código e testes | ci | INFRA-ESTADO, JEV-TRANSPORTE |
| [INFRA-CI](estado/entregas.md#infra-ci) | Integração contínua em Windows e Linux | ci |  |
| [INFRA-EAP-DOCS](estado/entregas.md#infra-eap-docs) | EAP de implementação por documento | ci | INFRA-ESTADO |
| [INFRA-ESTADO](estado/entregas.md#infra-estado) | Verificador de estado e vistas geradas | simulado |  |
| [INFRA-GOVERNANCA](estado/entregas.md#infra-governanca) | Governança dos quatro pilares no CI e no desenvolvimento com agentes | proposto | INFRA-CI, INFRA-ADERENCIA, INFRA-FRONTEIRAS |
| [INSTALACAO-CONEXAO-PORTAS](estado/entregas.md#instalacao-conexao-portas) | Conexão entre portas de equipamentos na CLI e no terminal | simulado | CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, INTERFACE-TUI |
| [INSTALACAO-VINCULO-ENTRADA](estado/entregas.md#instalacao-vinculo-entrada) | Vínculo de equipamento com a entrada da mesa na CLI e no terminal | ci | CADASTRO-INSTALACAO-JSON, GESTAO-CADASTROS-CLI, MESA-PATCH-CADASTRO, INTERFACE-TUI |
| [ORGANIZACAO-APLICACAO](estado/entregas.md#organizacao-aplicacao) | Organização da camada de aplicação em módulos verificados | simulado | INFRA-FRONTEIRAS, INFRA-CI |
| [SOUNDCRAFT-CONEXAO](estado/entregas.md#soundcraft-conexao) | Cancelamento e encerramento da conexão no fork | contrato | SOUNDCRAFT-FORK-EMPACOTAMENTO |
