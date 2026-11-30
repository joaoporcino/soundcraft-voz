---
nome: "PoC de interpretação com Jev"
resumo: "Medir se o Jev interpreta ações limitadas de mute, unmute e posição absoluta em pontos para canais de entrada, com frases em português e parâmetros extraídos por regras locais. O uso real do provedor"
status: "nao_avaliado"
ultima_alteracao: "2026-11-24"
links_referencia: ["../../../evidencias/jev-audio-sintetico-2026-11-20.jsonl"]
---
## Situação atual

- Estado: Avaliador isolado implementado; decisão de uso no MVP pendente.
- Integração: Avaliação isolada por texto e experimento opcional com worker de áudio, sem serviço ou mesa.
- Validação: Testes automatizados e uma execução exploratória real relatada pelo usuário; repetição, comparação e equipamento físico pendentes.

# PoC de interpretação com Jev

## Objetivo e escopo

Medir se o Jev interpreta ações limitadas de mute, unmute e posição absoluta em pontos para canais de entrada, com frases em português e parâmetros extraídos por regras locais. O uso real do provedor é uma avaliação de custo explícito, não uma integração de produto; não grava credenciais, não executa ações e não conecta à mesa. O experimento opcional acessa o microfone mediante ação explícita. O fluxo real seguirá exigindo autorização, confirmação e conexão. O Jev não interpreta nem transcreve áudio nesta PoC.

## Contrato

Na avaliação de texto, enviar somente uma frase fictícia ao endpoint System One da TypeSafe, com uma pergunta Choice de ação e opções de esclarecimento/fora de escopo. No experimento de áudio, enviar a transcrição apenas após revisão e consentimento por pedido. A ação retornada não determina canal ou valor: um parser restrito extrai apenas números explícitos e recusa entradas ausentes, ambíguas ou sem unidade para pontos. `validateToolProposal` confere limites e autorização simulada antes de classificar como proposta; nenhum resultado é executável pela ferramenta. A confiança mínima de 0,8 é provisória e não foi calibrada. Uma resposta malformada, ação desconhecida, falha HTTP ou timeout conta como erro, sem replay. Os exemplos e rótulos representam hipóteses, não desempenho observado.

## Critérios

- [x] Executar cenários locais com transporte simulado sem chave ou rede, incluindo resultados indevidos, negação e falhas.
- [x] Oferecer execução real somente mediante opções explícitas e chave TypeSafe no ambiente, com conjunto fixo de casos e sem registrar chave ou texto privado.
- [x] Apresentar por cenário resultado e expectativa, e sumarizar contagens e latência sem tratar falhas como acertos.
- [ ] Comparar Jev real em frases repetíveis, registrar condições, tempos, custos e erros antes de decidir adoção; uma execução exploratória foi relatada, mas faltam repetições, custo e comparação.

## Limitações

Nomes, múltiplos canais, dB, valores relativos e extração de números falados são fora do recorte. O modelo pode classificar incorretamente até um pedido proibido ou negado; a extração local verifica formato e limites, não o significado de toda frase. Uma indicação de confiança não é autorização nem garantia de correção. O usuário avaliará política de custo e privacidade do provedor e disponibilizará credencial TypeSafe pelo ambiente; chave Gemini não é compatível. A execução das 20 frases fixas mede apenas esse conjunto; repetições são execuções separadas e não demonstram qualidade estatística abrangente.

## Execução

`node scripts/jev-poc.js --simulado` usa rótulos fictícios como resposta e não chama rede: não mede precisão ou desempenho do modelo. Para teste real, configurar `TYPESAFE_API_KEY` no ambiente sem colocá-la no código ou histórico e executar explicitamente `node scripts/jev-poc.js --real --aceito-custos`. São até 20 requisições cobradas, sem repetição automática; saída por caso compara expectativa e resultado e o resumo traz contagem de propostas incorretas, falhas e p50/p95 dos tempos. O temporizador inclui a rede e mede a PoC, não o tempo de fala nem latência exclusiva do modelo. A implementação HTTP segue a [API System One](https://docs.typesafe.ai/introduction/quickstart.md).

### Bateria de áudio sintético — Jev real pendente

A bateria gera arquivos de fala sintética a partir de nove frases fictícias e da voz Windows `Microsoft Maria Desktop` em duas velocidades, com e sem ruído branco reprodutível (15 dB de razão sinal/ruído), totalizando 36 amostras. Não usa microfone; transcreve arquivos com Whisper carregado uma vez, e um avaliador confronta transcrição e resultado final com rótulos esperados. A igualdade textual normalizada é estrita e não é compreensão semântica. A saída separa transcrição, classificação, bloqueio incorreto, proposta incorreta e erro do provedor. Jev real é chamado apenas por comando explícito com aceite de custo e credencial própria. A latência de arquivos não inclui gravação; uma voz sintética e ruído artificial não representam pessoas, sala, música ou microfones reais e não autorizam comandos de mesa.

O usuário também pode fornecer até 36 WAVs externos com rótulos explícitos a partir dos casos fixos, para comparar amostras de outras fontes. Um manifesto aponta para arquivos PCM de até 15 segundos, 16 kHz, 16 bits e um canal; a ferramenta lê esses arquivos, não os modifica e não envia áudio ao Jev. Transcrições só são enviadas em modo real explicitamente escolhido. Se as vozes forem geradas pela API Google Cloud TTS, isso não comprova que a voz seja idêntica à do Google Tradutor; não há acesso automático ao site nem geração de voz pelo Google nesta etapa.

Somente transcrição local: `node scripts/jev-audio.js --transcrever --python .venv\voice312\Scripts\python.exe --modelo base`. Para incluir Jev real: `node scripts/jev-audio.js --real --aceito-custos --python .venv\voice312\Scripts\python.exe --modelo base --relatorio docs\evidencias\jev-audio-real.json`; são até 36 chamadas pagas e uma chave `TYPESAFE_API_KEY` na sessão. O relatório é JSON, contém as frases fictícias e transcrições, e não sobrescreve arquivo existente; não inclua amostras ou dados privados. O Whisper deve estar instalado e o modelo em cache; não há download automático nesta bateria.

Para amostras externas, criar um manifesto JSON, por exemplo `{"samples":[{"id":"desligar_8","path":"canal8.wav","voice":"Voz externa"}]}` e acrescentar `--manifesto caminho\manifesto.json`. Caminhos relativos são resolvidos a partir do manifesto; os rótulos disponíveis estão em `fixtures/jev-audio.js` e a frase do áudio precisa corresponder ao rótulo escolhido. A ferramenta lê os arquivos sem modificá-los. Transcrição em texto é exibida e, no modo real, enviada à TypeSafe; não use dados sensíveis sem autorização. A API de TTS do Google não está integrada nesta bateria.

### Experimento de áudio — pronto para teste com usuário

O experimento isolado inicia o worker existente após ação explícita, grava cinco segundos apenas após Enter, apresenta a transcrição e exige `SIM` antes de enviar o texto ao Jev. Uma chamada paga por confirmação; recusa, EOF ou áudio vazio não envia. Informa tempos separados de inicialização, gravação/transcrição e chamada. O texto falado pode conter dados pessoais: apresente e envie somente conteúdo consentido. A gravação é processada pelo worker, sem arquivar áudio ou transcrição na PoC. Não usa o serviço nem mesa; autorização é simulada para produzir a proposta, não concede permissão real. O modelo Whisper pode exigir download na primeira inicialização. A extração continua limitada a números em algarismos, canal explícito e pontos inteiros explícitos.

Exibir a escolha e a confiança retornadas pelo Jev quando estiverem no formato esperado, para distinguir escolha `other` de confiança abaixo do limiar; resposta inválida não deve ser reproduzida como diagnóstico confiável. Esses dados não modificam o limiar ou a validação da proposta e não comprovam que a ação está correta.

Para avaliar linguagem habitual, os critérios devem mencionar explicitamente que desligar um canal significa propor mute e ligar um canal significa propor unmute; negação, múltiplas ações ou ambiguidade continuam fora do escopo. As frases são exemplos ao classificador, não comandos executados nem garantia de acerto; dados e validações continuam separados.

Com a chave TypeSafe disponível na sessão do terminal: `node scripts/jev-voz.js --aceito-custos --python .venv\voice312\Scripts\python.exe --modelo tiny`. Depois do carregamento, Enter inicia a gravação; a transcrição exibida só é enviada se o operador digitar `SIM`. Para dispositivo ou canal específicos, acrescentar `--dispositivo ID --canal N`. O processo de transcrição não recebe a variável da chave. Por ser uma captura por execução, reiniciar o comando para testar outra frase. O modelo `tiny` é uma opção inicial para teste, não uma escolha validada de precisão.

## Evidências

Em 20/11/2026, quatro testes direcionados, 15 cenários em simulação e a suíte Node 404/404 passaram; respostas simuladas repetem os rótulos esperados e não validam o Jev real. Verificação documental e lint passaram.

Em 20/11, a bateria gerou e transcreveu 36 arquivos sintéticos com Whisper `base`, sem Jev; sete transcrições coincidiram com o texto esperado após normalização limitada, p50 1.054 ms e p95 1.226 ms de transcrição de arquivo. O resultado não mede inteligência do Jev, microfone, captura ou desempenho geral de fala humana. Em uma amostra externa de teste, o WAV foi transcrito sem chamar o provedor. O processamento de WAV usa o módulo `wave` e matrizes NumPy, evitando uma incompatibilidade `av.open` observada no ambiente; não altera o fluxo do microfone. A suíte Node passou 412/412, pytest 25/25, ESLint, Ruff e verificação documental passaram; Jev só foi simulado para testes da nova bateria. Detalhes em [evidência](../../../evidencias/jev-audio-sintetico-2026-11-20.jsonl).

Na mesma data, o usuário executou a PoC com Jev real e compartilhou a saída: 14/15 resultados coincidiram com o esperado, nenhum erro de transporte e nenhuma proposta incorreta entre os cenários. A frase “Ative o canal 7” foi bloqueada como incerta ou não suportada, embora se esperasse proposta de reativação; a saída não distingue baixa confiança de classificação `other`. Os 11 casos esperados bloqueados foram bloqueados. O p50 foi 205 ms e o p95 442 ms nessa amostra de 15 chamadas; os tempos incluem rede e processamento da PoC. O custo e as condições de rede/modelo efetivo não foram registrados. Uma execução não estabelece confiabilidade, precisão geral, velocidade contínua nem segurança; não houve mesa, microfone ou integração do serviço nessa execução.

O experimento de áudio foi preparado em 20/11: 7 testes direcionados e a suíte Node 407/407 passaram com worker e Jev simulados; ESLint e verificação documental passaram. O diagnóstico de importações passou, o modelo `tiny` foi baixado e o worker iniciou com o microfone Realtek identificado; nenhuma gravação ou transcrição real foi executada nessa preparação.

Posteriormente, o usuário relatou ter dito “desligar canal 8” e compartilhou a primeira execução com áudio e Jev reais: a transcrição divergiu do pedido, inicialização 8.217 ms, gravação fixa e transcrição 10.524 ms, interpretação Jev 522 ms e resultado bloqueado como incerto ou não suportado. Em outra execução exibida pelo usuário, a transcrição também não continha um canal identificável; inicialização 8.322 ms e gravação/transcrição 7.323 ms. A captura mostrava o programa aguardando decisão sobre envio; o envio dessa segunda frase e a frase pretendida não foram confirmados. A causa dos erros de reconhecimento ainda não está estabelecida; os tempos incluem gravação fixa e não medem latência após fim da fala. Nenhuma mesa foi controlada.

Em nova captura compartilhada após instrução para experimentar `base`, a transcrição não continha um canal identificável; gravação/transcrição durou 7.281 ms e Jev bloqueou em 534 ms. A imagem não mostra os argumentos de inicialização nem confirma a frase falada; modelo e frase não devem ser inferidos como evidência. O worker usa português explícito; o dispositivo listado como padrão na preparação foi Realtek. Ainda é preciso comparar níveis de entrada e transcrições com dispositivo e frases confirmados.

Em diagnóstico posterior relatado pelo usuário, executado em modo simulado com dispositivo 1, canal de áudio 1 e modelo `base` conforme comando orientado, a transcrição exibida foi “Desligar o canal 8”, correspondente à frase solicitada. Inicialização 8,39 s; gravação fixa e transcrição 7,97 s; RMS 0,0106. O parser local então recusou a frase, pois não inclui o verbo “desligar”; este diagnóstico não chamou Jev nem controlou mesa. Uma captura isolada com sinal não comprova precisão geral ou a causa das transcrições anteriores.

Em nova execução da PoC, o usuário mostrou comando com modelo `base`, dispositivo 1 e canal 1: transcrição “Desligar o canal 8”, inicialização 7.757 ms, gravação/transcrição 7.306 ms e Jev 501 ms. A proposta foi bloqueada como incerta ou não suportada; a saída anterior não revela escolha ou confiança. Não houve comando na mesa.

Após essa execução, a PoC passou a exibir escolha e confiança válidas; oito testes direcionados, suíte Node 408/408, ESLint e verificação documental passaram. Respostas foram simuladas, sem nova chamada ao Jev ou gravação para esse ajuste.

Em execução posterior compartilhada pelo usuário, com `base`, dispositivo 1 e canal 1, o Whisper transcreveu “Desliguei agora o oito”; inicialização 6.045 ms e gravação/transcrição 9.229 ms. O texto foi enviado ao Jev, que escolheu `other` com confiança 0,35 em 318 ms; a PoC bloqueou. Como a transcrição não continha canal explícito nem algarismo, o parser limitado também não produziria proposta caso a ação fosse classificada como mute. A frase realmente dita não foi confirmada nessa execução. Não houve comando à mesa.

Em outra execução relatada, `base` transcreveu “Desligar a canal 8”; gravação/transcrição em 7.197 ms. O Jev escolheu `other` com confiança 0,32 em 315 ms, e a PoC bloqueou. A causa exata da classificação não é conhecida; os critérios foram ampliados para avaliar ligar/desligar sem mudar o limiar. Após o ajuste, 8 testes direcionados, 20 cenários simulados, suíte Node 408/408, ESLint e verificação documental passaram. Os cenários simulados usam rótulos fixos; naquela etapa a mudança ainda não tinha sido medida com Jev real.

Após a mudança dos critérios, o usuário compartilhou uma execução real de áudio: transcrição “Desligar a canal 8”, escolha Jev `mute` com confiança 0,99, e proposta de mute para canal 8, exigindo confirmação. Inicialização 5.308 ms, gravação fixa/transcrição 7.148 ms, interpretação Jev 336 ms. O comando de inicialização não aparece integralmente na imagem; a execução seguia orientação de `base`, dispositivo 1, canal 1. A mesa não foi controlada. A observação é um único acerto e não demonstra confiabilidade geral nem comprova que a mudança causou o resultado.
