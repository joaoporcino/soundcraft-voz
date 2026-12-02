---
nome: "Plano proposto para integração integral do Jev"
resumo: "**Estado:** rodada de 20/11/2026 parcialmente implementada; as etapas não marcadas seguem pendentes e não há aprovação de operação física. A PoC existente, a matriz provisória e o plano de execução re"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["../sistema-anterior/especificacoes/poc-jev.md", "./matriz.md", "../../plano-de-execucao.md"]
---
# Plano proposto para integração integral do Jev

**Estado:** rodada de 20/11/2026 parcialmente implementada; as etapas não marcadas seguem pendentes e não há aprovação de operação física. A [PoC existente](../sistema-anterior/especificacoes/poc-jev.md), a [matriz provisória](./matriz.md) e o [plano de execução](../../plano-de-execucao.md) registram o estado e as evidências atuais. A adoção do Jev no produto ainda depende dos resultados e das decisões indicadas aqui.

## Objetivo e limites

Usar o Jev como interpretador de decisões estruturadas para pedidos por texto e voz do Soundcraft, com respostas curtas por texto e voz, conservando validação determinística, autorização e confirmação locais. Entregar primeiro mute, unmute e posição absoluta em pontos de um canal de entrada. Ampliar para outros recursos apenas após demonstrar a fatia inicial.

O Jev recebe texto ou estado estruturado e responde perguntas com tipos predefinidos; conforme o [guia oficial](https://docs.typesafe.ai/introduction/quickstart.md), uma chamada pode conter várias perguntas, inclusive `Choice`, `Score` e `Noul`. Uma saída tipada ou confiança alta não provam que a decisão corresponde ao pedido. O Jev não substitui captura, transcrição, geração de áudio, autorização ou leitura do estado da mesa. A PoC usa uma pergunta `Choice`; os outros tipos são possibilidades a avaliar, não dependências obrigatórias.

Fluxo proposto: microfone → Whisper → transcrição → Jev → candidato estruturado → resolução local de referências → validação e autorização → apresentação e confirmação → revalidação → adaptador da mesa → resultado conhecido → resposta textual ou TTS. O caminho por texto começa na transcrição. Uma resposta de envio não comprova o estado físico, a menos que exista evidência independente adequada.

## Evidências e lacunas de partida

- PoC textual real relatada: 14/15 cenários coincidiram com o esperado e nenhum resultado foi proposta incorreta; é uma amostra pequena, sem custo registrado. Uma captura de voz posterior produziu proposta correta de mute para o canal 8, sem operar a mesa.
- Whisper já errou transcrições, inclusive em amostras com negação. A confiança provisória do Jev de 0,8 não foi calibrada. Essas evidências não permitem declarar segurança operacional.
- Na partida desta rodada, a integração era experimental e isolada do serviço. O adaptador agora está integrado como opção explícita, com evidências simuladas; conexão real, limites financeiros, latência de ponta a ponta e operação de voz em ambiente de culto ainda precisam de validação própria. Holyrics é projeto independente e está fora deste plano.

## Etapa 0 — decisão e contrato

- [ ] Confirmar recorte inicial, operador, modo de confirmação, orçamento de testes e tratamento das transcrições. Registrar condições e retenção com base nas regras do projeto e do provedor.
- [ ] Inventariar serviços, ferramentas, permissões, contratos de propostas e execução já existentes; mapear pontos de integração e divergências antes de alterá-los. Atualizar arquitetura e especificação correspondente antes da implementação.
- [ ] Definir quais ações são permitidas por voz, formato da proposta, estados de dúvida e cancelamento, expiração, controle de concorrência e feedback. Planejar modo desativado e retorno ao fluxo anterior.
- [ ] Estabelecer limites mensais e por sessão de chamadas e custo; confirmar preços, limites e versão/modelo efetivos no provedor antes da execução paga. Não presumir que o alias `latest` seja imutável.

**Saída:** contrato revisável, plano de privacidade/custo e critérios de segurança; sem mudança no comportamento do produto. Se privacidade, orçamento ou modo de confirmação não forem decididos, essas decisões bloqueiam chamadas reais ou operação dependentes delas, não o trabalho simulado independente.

## Rodada solicitada — todos os comandos existentes

**Revisão arquitetural posterior:** adotar o [harness comum](../../especificacoes/harness-interpretacao.md), com catálogo e contratos por comando independentes de provedor, adaptadores por capacidade e preferência por uma chamada quando demonstrada. Antes de ampliar a integração, confrontar o código existente com esse desenho e registrar reaproveitamento, migração, lacunas e critérios; não presumir que o fluxo atual já o implementa. A possibilidade de Jev associar múltiplas ações e parâmetros em uma chamada permanece a avaliar.

Em 20/11/2026 o usuário solicitou uma rodada para disponibilizar ao Jev todos os comandos atuais. Isso amplia o recorte inicial de operações da mesa: o catálogo completo será definido pelo inventário do código na revisão da rodada, não por uma lista presumida. Trata-se de escopo planejado, não de operações já integradas ou de permissão para ignorar confirmação e autorização.

**Andamento:** há adaptador selecionável, cinco ações limitadas de canal, consultas locais inclusive filtro de cor, criações simples e de equipamento com atributos explícitos, dez alterações de relações de equipe, proposta revisada de ligação, ações de revisão e correção de passagem, oito tipos restritos de ponto, vínculos/retornos, associação de entradas e consulta sanitizada de saúde. Lote misto restrito de canal e criação foi conectado ao serviço, sujeito aos contratos e testes descritos na matriz. O contrato é genérico entre provedores; o Jev é um adaptador. O [inventário detalhado](./inventario.md) e as demais operações ainda estão pendentes, de modo que a rodada não está concluída. Todas as evidências dessa integração são simuladas.

**Inventário preliminar, sujeito à conferência exaustiva:**

| Família | Exemplos identificados | Situação da integração com Jev |
| --- | --- | --- |
| Mesa e serviço | mute, unmute, nível em dB, pontos absolutos e relativos, modo, sessão, entradas, voz e status | Ações explícitas de canal e lote restrito de canais integrados; administração do serviço permanece bloqueada. |
| Pessoas e sessão | listar e criar pessoas, equipamentos e sessões; configurar AUX e retornos; propor e revisar vínculos de entrada | Consultas, criações simples e revisão de vínculos possuem contratos; demais variantes seguem na matriz. |
| Equipes e formação | criar/listar grupos e papéis; associar/remover integrantes, funções, grupos e papéis de sessão; consultar formação | Consultas e dez alterações de relação usam contratos e revisão locais; detalhes na matriz. |
| Passagem e caminhos físicos | dispositivos e pontos, propostas de ligação e voz, consulta de caminho, correção, confirmação, rejeição, substituição e revogação revisadas | Operações exigem referências e, em vários casos, revisões; não inferir revisão a partir da fala. |
| Administração e configuração | inicialização, interrupção e diagnóstico do serviço, seleção de provedor, configurações de voz, backup e recuperação quando efetivamente implementados | Requer inventário e contrato próprios antes de disponibilizar. Algumas operações mudam o próprio sistema ou suas credenciais. |

**Trabalho da rodada:**

- [ ] Extrair de CLIs, interfaces, serviço e funções de domínio um catálogo versionado e exaustivo dos comandos implementados na data da rodada. Para cada um, registrar identificador, aliases, parâmetros e tipos, modo de acesso, leitura/escrita, efeito, permissões, revisão/confirmacão existentes e teste. Diferenciar variantes internas revisadas do comando apresentado ao usuário; incluir cada variante com tratamento correspondente e justificar eventual ausência. Confrontar com os arquivos de ajuda e especificações, sem atribuir ao catálogo de apresentação poder de autorizar operações.
- [ ] Definir contrato comum de solicitações estruturadas para todas as famílias, incluindo consulta e mutação; descrever resposta, erro, ambiguidade e requisitos de contexto. O Jev seleciona entre opções disponibilizadas; valores livres, nomes e referências precisam de extração e resolução local verificáveis ou de entrada explícita do usuário. Não fabricar IDs, revisões, valores ou resultados e não transformar fala em comandos de shell. Se o contrato seguro de um comando ainda não existir, identificá-lo como bloqueado, com motivo e tarefa concreta; não marcá-lo como liberado.
- [ ] Integrar Jev ao seletor e configuração persistente, respeitando consentimento por pedido, cota e comportamento de falha atuais. Chaves ficam no processo do serviço; validar modelo, timeout e resposta do provedor. Não selecionar Jev automaticamente. Analisar compatibilidade de configurações e backups antes de mudanças.
- [ ] Implementar despachantes tipados ligados às operações existentes, um por família e com lista explícita de ações permitidas. Consultar apenas dados necessários; resolver nomes de forma única e submetê-los às regras locais. Exigir revisão do contexto e confirmação explícita para mutações, preservando revisões transacionais já previstas; rever imediatamente antes da execução. Não encaminhar ao Jev credenciais, tokens, conteúdo de backup ou dados desnecessários.
- [ ] Para comandos de administração, backup, restauração e configuração de segurança, definir separadamente o acesso, o efeito e a confirmação; não reinterpretar como simples operação de áudio. Na falta de contrato e proteção adequados, bloquear e registrar a lacuna. Respeitar o escopo dos recursos já existentes e não prometer novos controles físicos ou funcionalidades de Holyrics.
- [ ] Para cada comando do inventário, cobrir ao menos contrato válido, parâmetros ausentes/inválidos, autorização negada, cancelamento ou confirmação quando aplicável e efeito esperado em ambiente simulado ou banco temporário; cobrir também ambiguidades, negação, respostas malformadas, concorrência e falhas por família. Comparar com o fluxo original e preservar compatibilidade de operações existentes.
- [ ] Verificar lint, documentação e suítes aplicáveis; registrar matriz comando → suporte → evidência → limitações, distinguindo transportes simulados, Jev real e mesa física. Chamadas pagas e ações físicas requerem acionamento explícito e não fazem parte do CI.

**Critério de conclusão:** o inventário completo tem destinação verificável para cada comando e os comandos declarados liberados têm implementação e testes que comprovem seu contrato e proteções. Qualquer comando ainda bloqueado ou não validado permanece explicitamente pendente; não declarar a rodada integralmente concluída até resolver a lacuna ou o usuário alterar o escopo. A execução real depende das condições próprias de credencial, serviço, equipamento, privacidade e custo. Aplicam-se também os critérios de parada ao fim deste documento.

## Etapa 1 — adaptador do provedor

- [ ] Integrar Jev como opção selecionável no mecanismo de provedores existente, com cliente HTTP ou SDK escolhido após comparar compatibilidade, manutenção e dependências. Não substituir provedores atuais automaticamente.
- [ ] Chave apenas em fonte segura compatível com o processo de execução; confirmar como o serviço Windows acessará sua credencial. Não expor chave em argumentos, logs, relatórios ou processo de áudio. Configurar endpoint, modelo, timeout e limites, com valores seguros e sem chamadas ao inicializar.
- [ ] Validar o formato recebido e mapear falha HTTP, resposta inválida, timeout, quota e cancelamento para resultados explícitos. Falha fecha a operação; não executar nem repetir automaticamente ações. Qualquer nova chamada de interpretação deve respeitar orçamento e não implicar execução.
- [ ] Registrar apenas métricas mínimas: versão efetiva quando disponível, resultado categorizado, duração, utilização e custo quando disponibilizados; não registrar texto/áudio por padrão. Verificar a política do provedor, pois não registrar localmente não impede retenção externa.
- [ ] Cobrir contratos e falhas com transporte simulado em CI; testar provedor real separadamente com acionamento explícito e conjunto fictício.

**Saída:** provedor selecionável e observável em testes, sem conexão com execução física.

## Etapa 2 — interpretação e proteção

- [ ] Formular perguntas estruturadas limitadas para intenção, ambiguidade e possíveis alvos; incluir opção fora do escopo e esclarecer se negação ou múltiplas ações exigem recusa. Avaliar se perguntas adicionais melhoram os resultados; não tratar outra pergunta probabilística como validação independente suficiente.
- [ ] Resolver canal e pontos por regras locais e dados atuais da sessão, com faixas e unidade explícitas. Nomes só entram quando a associação for única, confirmada e autorizada; homônimos ou vínculos ausentes exigem esclarecimento. Não adivinhar palavras ausentes ou converter perda de negação em permissão.
- [ ] Converter a resposta em candidato, validar esquema, operação, alvo, limites, estado e permissão com o validador existente. Recusar transcrição incerta ou inconsistente, negação não resolvida, vários alvos/ações não suportados e qualquer resultado desconhecido. Manter o limiar atual provisório até haver calibração com dados próprios; confiança não substitui validação.
- [ ] Apresentar ação, alvo, valor e estado conhecido para confirmação explícita. Vincular confirmação ao candidato e contexto, limitar validade e revalidar autorização, conexão e estado ao executar. Cancelamento, desconexão, mudança de contexto ou resposta tardia invalidam a proposta; não repetir ações após reconexão.
- [ ] Testar propostas incorretas e bloqueios, omissões, negação, alvos trocados, valores inválidos, instruções maliciosas, mudança de estado e autorização revogada. Comparar com rótulos definidos antes da avaliação; não usar LLM como única referência.

**Saída:** fluxo completo por texto, com mesa simulada, e testes que comprovem bloqueio e confirmação nos cenários previstos. Nenhuma conclusão sobre a taxa real de erro apenas a partir dos testes simulados.

## Etapa 3 — voz e resposta no fone

- [ ] Reutilizar worker de áudio; avaliar dispositivo, idioma, VAD, duração de captura e Whisper com frases completas e pessoas reais. Medir captura, transcrição, Jev, validação e resposta separadamente, inclusive do fim da fala até o retorno.
- [ ] Adicionar confirmação acessível por voz ou terminal conforme o contrato aprovado; informar ao usuário o que foi entendido antes de permitir uma ação. Erro de transcrição, silêncio e interrupção pedem repetição ou cancelam, sem inferir intenção.
- [ ] Usar mensagens determinísticas curtas e TTS existente ou do Windows para comunicar confirmação, sucesso conhecido, erro ou dúvida. O roteamento até o fone e sua seleção dependem de dispositivo/instalação; validar fisicamente e evitar afirmar que a mesa mudou apenas porque houve envio.
- [ ] Testar ruído, música, distâncias, variantes de fala, números, negações e múltiplas vozes. Áudios sintéticos ou montados são complemento e não representam ambiente real. Obter autorização dos participantes e separar dados pessoais de evidências compartilhadas.

**Saída:** voz de entrada e feedback testados em simulação e com dispositivo real, distinguindo as duas evidências; nenhuma operação de mesa presumida.

## Etapa 4 — avaliação e decisão para piloto

- [ ] Criar conjunto rotulado previamente por pessoas, com comandos aceitos e recusados, variações, transcrições ruins, negações, permissões e tentativas de instrução indevida. Separar exemplos usados na configuração de avaliação reservada; registrar tamanho e distribuição, inclusive por locutor e condição.
- [ ] Comparar fluxo atual e Jev nas mesmas entradas: propostas corretas, propostas incorretas por tipo, bloqueios indevidos, falhas, latência total p50/p95 e custo observado por chamada/sessão. Identificar especialmente erros de ação, canal, valor e negação; registrar denominadores e condições.
- [ ] Critérios iniciais propostos para prosseguir: zero propostas incorretas nos casos críticos reservados executados; todos os cenários automatizados de autorização, confirmação e falha passando; orçamento e privacidade aprovados; latência medida considerada aceitável pelo operador. Zero em amostra finita não prova risco zero: reportar tamanho da amostra e manter confirmação.
- [ ] Em operação controlada, começar em modo sombra sem executar, com operador comparando intenção e proposta; depois testar mesa física apenas em janela combinada, com operador presente e possibilidade de cancelar. Registrar dispositivo, rede, versão e evidência observável da mesa; usar ambiente e comandos autorizados.
- [ ] Decidir adoção, manutenção como experimento ou abandono com base em evidências, custo, privacidade e utilidade. Resultados insuficientes ou falhas críticas impedem avanço; desativar a integração se surgir comportamento inseguro.

**Saída:** decisão explícita e evidências vinculadas ao plano; o MVP ou uso em culto não são considerados aprovados apenas pela conclusão de uma PoC.

## Expansão posterior

Após o piloto, priorizar em lotes pequenos consultas ao estado conhecido, nomes de pessoas e instrumentos, retornos e operações adicionais. Cada lote exige contrato e autorização específicos, revisão do mapeamento físico, cenários de risco, limites de atuação, confirmação e testes simulados e reais proporcionais. Conversa livre requer outro componente de geração de linguagem se mensagens prontas forem insuficientes; não presumir que Jev a produza. A presença de um nome em cadastro não prova quem está falando.

## Critérios de parada para execução por agente

- Concluir cada etapa quando suas tarefas aplicáveis e critérios de saída forem demonstrados e documentados; registrar o que estiver pendente de serviço ou equipamento real.
- Não repetir testes pagos ou em equipamento automaticamente: uma rodada previamente definida por fase; nova rodada somente com objetivo novo, correção identificada e dentro do orçamento autorizado.
- Ao encontrar falha, investigar e tentar no máximo duas correções distintas por causa; se persistir, registrar evidências, impacto e próximo passo, e interromper a parte bloqueada. Continuar apenas tarefas independentes.
- Se a decisão depender de orçamento, consentimento, credencial inacessível ou mesa, preparar tudo que for independente e solicitar apenas a informação ou ação faltante; tempo decorrido não é consentimento.
- Não declarar concluído um teste não executado. Atualizar plano, arquitetura e especificações ao implementar ou decidir mudanças; manter histórico de evidências.
