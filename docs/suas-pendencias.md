---
nome: "Suas pendências"
resumo: "Ações e decisões que dependem do usuário, geradas a partir de docs/estado/estado.json."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["estado/estado.json","plano-de-execucao.md"]
---

# Suas pendências

Arquivo gerado por `npm run estado` a partir de [estado.json](estado/estado.json); não editar à mão. Entregas em [plano-de-execucao.md](plano-de-execucao.md).

## Abertas

### Decisões

- [ ] **PU-04 — Configurar Jev para uso real.** Autenticação Bearer e jev-1.14.0 já foram observados em duas chamadas reais via jev-latest. O usuário confirmou a retenção zero em 09/12/2026 e definiu R$ 25 por mês. Falta estabelecer controle do gasto recorrente da organização e autorizar a bateria rotulada de frases fictícias com teto por execução. Evidência de 23/12/2026: 10 chamadas reais com frases fictícias no jev-1.14.0, custo medido de cerca de US$ 0,00003 por chamada (US$ 0,042 por milhão de tokens de entrada, saída grátis), sem API de uso, só o painel; o controle é por crédito pré-pago, sem recarga automática. Na mesma data o usuário confirmou que o Jev está liberado, que a chave fica nesta máquina e que o limite é de R$ 25 por mês. Falta o usuário confirmar a recarga automática desligada. _Bloqueia:_ HARNESS-AVALIACAO, JEV-CHOICE-ACOES, JEV-TRANSPORTE, LLM-PORTA, LLM-PROVEDOR-REAL, PILOTO-INTERPRETADOR, PILOTO-VOZ-CLI, RETORNO-TEXTO-ACL, VOZ-LOOP-HARNESS
- [ ] **PU-27 — T5 e prova de voz quando a mesa não ecoa ao emissor.** O ensaio offline mostrou que, sem eco da escrita ao próprio emissor, o comissionamento termina inconclusivo e deixa o envio em 0,01. Se a verificação de eco na visita confirmar essa ausência, decidir entre restaurar manualmente a cada prova ou revisar o contrato do comissionamento para aceitar a observação da segunda conexão como confirmação do ajuste e da restauração. _Bloqueia:_ PILOTO-ENSAIO-VISITA, SOUNDCRAFT-FADER-ENVIO, VOZ-LOOP-HARNESS
- [ ] **PU-28 — Passo dos pedidos sem quantidade.** Definir quanto vale "um pouco", "um pouco mais" e "bem mais": manter o passo único da configuração (provisório: 5 pontos) ou ter passos por intensidade ou por destino. _Bloqueia:_ VOZ-LOOP-HARNESS
- [ ] **PU-29 — Travas do operador e da master.** Definir passo máximo, teto e comandos por minuto para a master e para o operador de mesa ou dirigente ajustando auxiliares, e se o fader geral das saídas (master e AUX) entra nas operações. Quem mexe na master já está decidido: só o operador de mesa. _Bloqueia:_ VOZ-LOOP-HARNESS
- [ ] **PU-30 — Confiança, ações, prazo e custo do loop.** Definir o limiar de confiança das escolhas do Jev (ou nenhum), o máximo de ações por pedido (o ensaio de texto usa 2), o prazo total e o custo aceito por pedido, considerando 2N + 1 chamadas para N ações. _Bloqueia:_ VOZ-LOOP-HARNESS
- [ ] **PU-31 — Canais em uso e momento da troca da voz.** Definir o que torna um canal "em uso" fora do piloto (uso no evento, patch cadastrado ou lista própria) e confirmar a ordem proposta: visita com o catálogo atual, troca para o loop depois dela e antes de T8 e T12, e se a troca passa a ser critério de saída do M1. _Bloqueia:_ PILOTO-VOZ-CLI, VOZ-LOOP-HARNESS

### Testes físicos

- [ ] **PU-01 — Disponibilizar mesa e computador para testes físicos.** Disponibilizar a Ui24R e o computador em rede, fora de apresentação, em canal apropriado, e acompanhar cada teste: modelo e firmware, alvo e valor combinados previamente, leitura inicial e restauração observada por outra conexão. _Bloqueia:_ APP-COMPOSICAO, BANCO-LOCAL-ARQUIVO, DOMINIO-ENVIO, EXECUTOR-MUTE-ENVIO, INTERFACE-CLI, INTERFACE-DISPATCH, MESA-CAPACIDADE, MESA-CONEXAO-CADASTRO, MESA-MUTE-CONTRIBUICOES, MESA-PATCH-CADASTRO, MESA-UI-WS-SIMULADA, PILOTO-ENSAIO-VISITA, PILOTO-INTERPRETADOR, PILOTO-VOZ-CLI, SOUNDCRAFT-DIAGNOSTICO-LEITURA, SOUNDCRAFT-FADER-CANAL, SOUNDCRAFT-FADER-ENVIO, SOUNDCRAFT-MUTE-CANAL, SOUNDCRAFT-OBSERVACOES, SOUNDCRAFT-PONTOS-ENVIO
- [ ] **PU-09 — Pan de envio em AUX estéreo.** Com a mesa e o operador, escolher canal e saídas sem uso, comparar o pan do AUX com o da master, observar os dois lados e restaurar os estados. _Bloqueia:_ SOUNDCRAFT-PAN
- [ ] **PU-10 — Vínculos estéreo de entrada e saída.** Em momento controlado, verificar quais parâmetros dos vínculos são compartilhados e o que ocorre ao desvincular, registrando configuração inicial e final. _Bloqueia:_ INTERFACE-DISPATCH, SOUNDCRAFT-ESCOPO-ENVIO, SOUNDCRAFT-TOPOLOGIA
- [ ] **PU-11 — Presets, recall, patch e matriz.** Antes de qualquer ensaio, escolher operação, alvo e valores com o operador e preparar recuperação proporcional ao efeito. _Bloqueia:_ CADASTRO-EVENTOS, SOUNDCRAFT-FX-PATCH-MATRIZ
- [ ] **PU-12 — Escala do fader.** Conferir com o técnico a conversão provisória de 0 a 100, o limite de -60 a 0 dB e os ajustes absolutos e relativos em canal apropriado. _Bloqueia:_ INTERFACE-DISPATCH, PILOTO-INTERPRETADOR, PILOTO-TRAVAS, SOUNDCRAFT-FADER-CANAL, SOUNDCRAFT-FADER-ENVIO, VOZ-LOOP-HARNESS
- [ ] **PU-17 — Viabilidade da captura e da supressão de fala.** T1 e T3 foram confirmados pelo operador e T2 mediu entrada 19 → USB 29 e entrada 20 → USB 30. Confirmar se essas são as entradas de microfone do piloto (PU-21) e mapear por ASIO as demais vias que o piloto usar, se houver. _Bloqueia:_ PILOTO-CAPTURA-PEDAL, PILOTO-DIAG-USB, PILOTO-MUTE-FALA, TRANSCRICAO-MOTOR-REAL, TRANSCRICAO-PORTA
- [ ] **PU-19 — Teste de controle pela CLI.** Com a fatia de controle pronta, combinar T5, T6 e T10, incluindo alvos e valores e restauração observada. _Bloqueia:_ APP-COMPOSICAO, INTERFACE-CLI, INTERFACE-DISPATCH, MESA-CAPACIDADE, MESA-UI-WS-SIMULADA, PILOTO-ENSAIO-VISITA, PILOTO-TRAVAS, PILOTO-VOZ-CLI, SOUNDCRAFT-FADER-ENVIO, VOZ-LOOP-HARNESS
- [ ] **PU-20 — Avaliação de voz no ensaio.** Alinhar protocolo e critérios de T8 e combinar T8 e T12 com o fluxo de voz pronto. Se a solução com mute e watchdog for adotada, revisar e combinar também T4 e T11. _Bloqueia:_ PILOTO-AVALIACAO-ENSAIO, PILOTO-MUTE-FALA, SOUNDCRAFT-MUTE-CANAL, SOUNDCRAFT-MUTE-ENVIO-ADAPTER

### Acesso

- [ ] **PU-18 — Pedais para o piloto, se adotados.** Caso seja escolhido acionamento por pedal, providenciar os dispositivos necessários para avaliar identificação e confiabilidade no teste T7. _Bloqueia:_ PILOTO-CAPTURA-PEDAL, PILOTO-DIAG-PEDAL, PILOTO-MUTE-FALA

### Informações

- [ ] **PU-02 — Microfone master, dirigente e caminho de voz.** Informar as entradas do microfone master e do dirigente, quem pode mudar entre passagem e culto, e acompanhar a conferência microfone, mesa, driver e canal. _Bloqueia:_ CAPTURA-AUDIO, TRANSCRICAO-MOTOR-REAL, TRANSCRICAO-PORTA, VOZ-ORIGEM
- [ ] **PU-06 — Credenciais e dados iniciais do instalador.** Definir entradas e tratamento seguro de credenciais do instalador e dados iniciais comprovados por modelo; banco novo vazio, sem migração automática. _Bloqueia:_ ACL-CONCESSOES, INSTALADOR
- [ ] **PU-21 — Músicos, retornos e fontes do piloto.** O usuário informou que dois músicos já estão cadastrados em JSON. Identificar a fonte exata da configuração do piloto e conferir os vínculos pessoa–microfone–AUX, fontes permitidas e teto de nível. O cadastro local de instalação encontrado ainda não tem a estrutura validada da configuração do piloto. _Bloqueia:_ ACL-CONCESSOES, CADASTRO-INSTALACAO-JSON, ESCOLHA-RETORNO-LOCAL, PILOTO-CONFIG, PILOTO-DIAG-USB, PILOTO-VOZ-CLI, TRANSCRICAO-MOTOR-REAL, TRANSCRICAO-PORTA, VOZ-LOOP-HARNESS

## Resolvidas

- [x] **PU-03 — Política do contexto enviado à LLM.** Em 09/12/2026, você decidiu autorizar o envio por comando, permitir nomes pertinentes e o IP da mesa e usar retenção zero no Jev. A configuração da conta é acompanhada na PU-04.
- [x] **PU-05 — Perfis e concessões iniciais.** Em 09/12/2026, o usuário definiu administrador (operador de som), dirigente (eventos, pessoas, equipamentos, volume e mute dos auxiliares) e músico (volume e mute do próprio auxiliar), com herança. O primeiro administrador é criado pelo instalador e os alvos dos músicos dependem da PU-21. Em 11/12/2026, o usuário confirmou a CLI inicial reservada ao operador administrador.
- [x] **PU-07 — Diagnóstico persistente.** O usuário confirmou em 11/12/2026 o expurgo automático na inicialização dos registros com mais de 30 dias. A CLI do piloto consulta o histórico pelo operador administrador com concessão da ACL comum. Gravação JSONL, recusa, revalidação da ACL, retenção e reinício foram validados offline.
- [x] **PU-08 — Falhas na troca de etapa.** Em 12/12/2026, o usuário aprovou posição explícita por configuração, tentativa das restantes após falha, preservação das configurações já aplicadas e manutenção da última etapa confirmada.
- [x] **PU-13 — Modo após reinício.** Decidido pelo usuário em 2026-11-27; a implementação depende de PERSIST-EVENTOS e APP-COMPOSICAO.
- [x] **PU-14 — Exclusão de vínculos.** Decidido pelo usuário até 2026-11-28 (marcada como concluída em suas-pendencias.md); forma do vazio e transação seguem nos contratos.
- [x] **PU-15 — Listas de papéis e equipamentos da pessoa.** Decidido pelo usuário até 2026-11-28 (marcada como concluída em suas-pendencias.md).
- [x] **PU-16 — Recuperação por interface administrativa.** O usuário definiu o CMD como interface inicial de recuperação e correção administrativa, com interface gráfica futura. Em 11/12/2026, confirmou o operador de som com perfil administrador como usuário da CLI inicial. Autenticação e procedimento de recuperação em falha seguem sem contrato.
- [x] **PU-22 — Confirmar exclusão de pessoa e equipamento referenciados por evento.** Decidido pelo usuário em 2026-12-09: pessoa e equipamento não são excluídos, são inativados (deixam de ser oferecidos em novos eventos e cadastros); remover alguém de um evento não a exclui.
- [x] **PU-23 — Quem administra as concessões e como recuperar o acesso.** Em 12/12/2026, o usuário confirmou operador administrador do evento atual, proteção das permissões administrativas e recuperação reservada ao instalador.
- [x] **PU-24 — Identidade e remoção no cadastro inicial de etapas.** O usuário aprovou o cadastro inicial em 12/12/2026. Em 13/12/2026, confirmou que o cadastro de etapas usa a autoridade administrativa local da CLI, inclusive com a escala do evento vazia. A ativação segue a PU-08.
- [x] **PU-25 — Adapter único de cadastro da CLI.** Em 13/12/2026, o usuário escolheu um único adapter sobre o JSON atual da instalação para todos os cadastros da CLI e a ACL. Nota: Decisão do usuário de 23/12/2026: migrar para SQLite só quando todos os domínios estiverem implementados e a estrutura de dados estiver completa.
- [x] **PU-26 — Fonte de capacidade de escrita para o T5.** Em 20/12/2026, o usuário aprovou preparar o comissionamento pela CLI. A prova física do ajuste, da restauração e da capacidade continua em PU-19 e PU-01.
