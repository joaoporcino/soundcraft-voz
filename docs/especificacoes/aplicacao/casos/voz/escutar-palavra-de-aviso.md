---
nome: "Escutar os microfones até a palavra de aviso"
resumo: "Residente de voz que escuta as entradas vinculadas e entrega ao laço só o pedido dito depois da palavra de aviso, com a pessoa do vínculo como ator."
status: "em_construcao"
ultima_alteracao: "2026-12-30"
links_referencia: ["../../../dominio/voz/origem-voz.md", "resolver-entrada-da-pessoa.md", "executar-pedido-pelo-laco.md", "../../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-PALAVRA-DE-AVISO, VOZ-DETECTOR-SILERO

# Escutar os microfones até a palavra de aviso

Código: [escutar-palavra-de-aviso.js](../../../../../src/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.js). Sem ID de catálogo: a CLI o alcança por `voz_residente_simular`, `voz_escutar` e `voz_testar`.

## Objetivo

Escutar ao mesmo tempo as entradas com vínculo de pessoa ativa e tratar como pedido somente o que foi dito depois da [palavra de aviso](../../../dominio/voz/origem-voz.md#palavra-de-aviso). Nível: orquestrador.

## Entrada

`autorizarLocal` e `autorizarJev`, `maximoNaFila` (trechos), `esperaMaximaMs` e `origem` do histórico. Portas: `vinculos`, `descoberta`, `criarCapturador` (uma [captura](../../../integracoes/capturador-audio.md) por dispositivo), `criarDetector`, `declarado` (via e canal de outra fonte, ou `null` quando a pessoa está fora dela), `palavra`, `eventoAtual`, `transcrever`, `conferirConexao` (sem arquivo do piloto), `interpretar` e `executar` (o [laço](executar-pedido-pelo-laco.md), ou o [roteador por tipo](rotear-pedido-por-tipo.md)), `abrirHistorico`, `marcarPedido`, `novoId`, `agora`, `antesDeAbrir` (aviso com as vias disponíveis) `aoEvento` e, opcionais, `aoDescarte`, `aoPedido` e `perguntarAlvo` ([pergunta do canal](#pergunta-do-canal)).

## Fluxo

Para apresentar um desafio administrativo, a composição pode fornecer `apresentarConfirmacao(evento, { sinal })`, porta assíncrona que só devolve `true` após a apresentação integral ao operador. Até a resposta da porta, trechos anteriores à apresentação não valem como confirmação. Depois da apresentação, origem, vínculo e conexão são revalidados antes de começar a escutar a resposta na mesma via; recusa, exceção, cancelamento ou mudança do contexto negam a ação sem efeito. Na ausência da porta, permanece a apresentação síncrona existente por `aoEvento` para a CLI. A TUI precisa demonstrar que seu quadro com operação, alvo, parâmetros e via foi efetivamente emitido antes de responder `true`; apenas agendar uma renderização não basta.

O desafio vale por 20 s de áudio da via, contados da apresentação ou, enquanto ela não termina, do pedido de apresentação. Sem resposta começada nesse prazo, a ação é negada sem efeito e a escuta segue com os outros pedidos. Uma resposta começada dentro do prazo ainda vale, mesmo que a transcrição termine depois. Som que já vinha de antes do desafio, ou que passa de 10 s contínuos, não segura o prazo.

Quando um desafio vence, os pedidos que a mesma via já tinha feito até ali também têm a confirmação negada. Sem isso, um “confirmo” atrasado aprovaria a ação de outro pedido. A pessoa repete o pedido para receber um desafio novo.

Uma via administrativa escolhida explicitamente pode produzir ator tipado de entrada em qualquer evento, sem inventar pessoa. A via deve manter dispositivo, API e número conferidos; origem ambígua, repetida ou divergente continua recusada. A política e a vigência são conferidas novamente antes do envio, da confirmação e do efeito. Sem política habilitada, a escuta mantém o comportamento anterior para entradas vinculadas e recusa as sem pessoa. Iniciar o residente não cria nem reativa política de acesso; sua configuração é uma ação explícita do terminal.

O perfil configurado vale somente para entradas administrativas escolhidas expressamente, inclusive entrada do próprio computador sem pessoa vinculada, no evento padrão ou em evento ativo. Dados anteriores sem seleção não concedem acesso amplo. O perfil e a seleção podem ser alterados pelo terminal autorizado; cada efeito continua sujeito à ACL e à revalidação da origem.

O modo `automatico` é o padrão. O modo `explicito` aguarda a palavra de fim configurada, inclusive após pausas menores que o silêncio máximo. A mudança de qualquer das duas palavras invalida uma montagem em curso. O aviso da escuta informa a expressão que fecha o pedido. Os tempos abaixo valem também para ele. A simulação aceita a opção de teste `--espera-maxima-ms` quando informada.

1. Resolve a [entrada de cada pessoa](resolver-entrada-da-pessoa.md) ativa e abre uma captura por dispositivo, com as vias dos vínculos e dos microfones da mesa. A taxa é a primeira que o dispositivo aceita entre 16000, 48000 e 44100 Hz, conforme a [descoberta](../../../integracoes/capturador-audio.md#backend-contínuo-sobre-sounddevice). Sem essa informação, vale 16000 Hz. O detector e a transcrição recebem o áudio na taxa aberta. Se o dispositivo recusar as três, cada via dele fica `recusada` com `taxa_nao_suportada`, sem abrir fluxo. A montagem exclui todas as identidades de uma via repetida e anuncia `via_repetida` para cada uma, inclusive o vínculo fixo. A conferência do piloto vale na abertura e a cada trecho do USB, mesmo após troca de usuário. Se a pessoa mudar durante a escuta e a nova origem divergir do piloto, o residente publica `via_recusada` com o motivo e conta o trecho como `invalidado`.
2. O detector separa os trechos de cada via pelo nível do sinal. Uma fala contínua longa é transcrita em blocos locais de até 15 s e reunida antes de reconhecer a palavra. No início da fala, anota o vínculo, o evento e a palavra vigentes.
3. Os trechos entram numa fila única e limitada. Um por vez é transcrito neste computador; o que esperou além do limite é descartado.
4. Antes e depois da transcrição, confere que vínculo, pessoa, evento e palavra são os do início do trecho.
5. Procura a palavra no início do texto. Sem ela, descarta áudio e texto.
6. Mantém o restante em montagem na via e acrescenta as [continuações](../../../dominio/voz/origem-voz.md#palavra-de-aviso). Fechado o pedido, entrega o texto completo ao laço uma única vez, com a pessoa do vínculo como ator, e confere de novo a origem entre a interpretação e a execução. `aoPedido` recebe pessoa, via e o texto do pedido fechado imediatamente antes de `interpretar`. Pedido que não vai ao intérprete (incompleto, invalidado, conexão alterada ou histórico indisponível) não o chama.
7. Grava um desfecho por pedido no histórico, sem o texto, e publica o evento do pedido. Se `executar` devolver `desfechoGravado`, como no cadastro, nenhum outro desfecho é gravado. Em seguida grava a linha do [registro de comandos](../../avaliacao-comandos-voz.md#registro-de-comandos), e o encerramento grava a da escuta; falha nelas não muda o resultado.

Um pedido que muda a pessoa, o vínculo, o evento ou a palavra termina com o próprio desfecho. Num pedido com várias ações, a origem conferida é renovada depois de cada escrita dele (`renovarOrigem`), e quem falou continua sendo o ator, sempre pela ACL do contexto novo. Mudança feita por outra interface durante o pedido recusa as ações seguintes. A mudança vale do trecho seguinte em diante: o que já estava na fila com a origem antiga é invalidado.

No modo automático, o trecho que só tem a palavra de aviso abre a [espera do pedido](../../../dominio/voz/origem-voz.md#palavra-de-aviso) daquela via, publica `palavra_ouvida` sem a transcrição e não conta como `sem_palavra`. A posição de cada fala vem do detector, no áudio da via. Sem pedido dentro do prazo, conta `palavra_sem_pedido`. A espera cancelada por troca de origem ou de conexão conta `invalidado`.

A montagem é de cada via e não ocupa a fila de transcrição: as outras vias seguem sendo transcritas. Os pedidos fechados vão ao intérprete um por vez, e a espera pela continuação não conta em `esperaMaximaMs`. O prazo usa a posição do áudio da via, sem relógio. A falha de uma parte pode ser conhecida antes de a anterior ser transcrita; ela fica anotada na via e descarta o pedido do mesmo modo. `ocioso` espera a fila e os pedidos fechados; a montagem só fecha com o avanço do áudio.

### Tempos do pedido

Os três tempos vêm dos [limites da instalação](../../../dominio/voz/configuracao-servico-voz.md#limites-dos-pedidos).

- **Atraso:** conta do fim da última fala do pedido. Passado o limite antes do intérprete, qualquer pedido é recusado com `pedido_atrasado`. Depois da interpretação, a recusa vale só para o pedido de som, porque o som já mudou; o de cadastro e a pergunta seguem. O tempo de responder à confirmação do próprio pedido não conta, e a resposta à pergunta do canal recomeça a contagem. O pedido com muitas ações leva mais tempo na interpretação e pode exigir um limite maior.
- **Silêncio:** no modo explícito, a palavra de fim que não vem descarta o pedido com `pedido_sem_fim`. Ele nunca é enviado sem ela.
- **Duração:** no modo explícito, conta da palavra de aviso, no áudio da via. O excesso descarta com `pedido_longo`. A fala começada dentro do limite tem mais 10 s para terminar.

Os dois descartes são avisados todas as vezes.

### Pergunta do canal

Quando a única dúvida do pedido é o canal, a escuta pergunta e aceita só a resposta, pelo teclado. As opções vêm do laço, na [pergunta do canal](../../../harness-interpretacao.md#pergunta-do-canal): de dois a quatro canais já concedidos à pessoa.

1. A composição fornece `perguntarAlvo(evento, { sinal })`. O evento `canal_perguntado` traz pessoa, via, `pedido_id`, `dito` (a parte do nome que serve a vários canais) e `opcoes` (`numero` e `rotulo`). A porta devolve o número escolhido. `sinal` avisa que a pergunta acabou. Sem a porta, o pedido termina em dúvida, como antes.
2. O pedido fica guardado, ainda sem desfecho, e a escuta continua: captura, fila, transcrição e pedidos das outras vias não esperam a resposta.
3. Com um número válido, o pedido inteiro volta à fila dos pedidos fechados. São conferidos de novo o vínculo, a pessoa, o evento, a palavra, a conexão, a concessão, a frase contra o plano e, no executor, cada efeito. Origem alterada recusa com `origem_alterada`; conexão, com `conexao_alterada`; canal que deixou de ser concedido, com `nada_concedido`.
4. A pergunta termina sem efeito, com a dúvida original como desfecho, em resposta inválida, falha da porta, 20 s de áudio da via sem resposta, origem ou conexão alterada, queda da entrada, encerramento da escuta, desafio de confirmação ou novo pedido de qualquer via, a partir da palavra de aviso.

Há uma pergunta por vez, e cada pedido pergunta no máximo uma vez. Ela não é feita se outro pedido já espera a vez ou começou na mesma via. A resposta vale uma vez e só leva à primeira emissão: nada é repetido depois de execução ou de perda de confirmação.

O pedido grava um só desfecho, depois da resposta ou do fim da pergunta. As opções e o que foi dito não vão ao histórico, ao registro de comandos nem ao evento do pedido. O ciclo `interpretacao` aparece duas vezes quando houve resposta, e o tempo de espera não entra em `tempos_ms`.

A resposta falada fica fora. A [confirmação](#fluxo) reconhece só “confirmo”; reconhecer um número ou nome transcrito como escolha exigiria outro contrato.

Cada trecho descartado é contado. Na primeira vez de cada motivo na execução, a porta `aoDescarte` recebe só o nome do motivo. Ela não recebe áudio, texto, duração, nível nem outra medida.

Encerrar cancela o que está em andamento, descarta a fila e fecha todas as capturas.

## Autorização

A palavra não concede permissão. A concessão da pessoa é conferida pelo laço na interpretação e, pelo executor, em cada efeito. Vínculo removido ou alterado, pessoa inativada, evento ou palavra trocados durante o trecho o invalidam.

## Resultado e falhas

`iniciar` devolve `escutando`, com a situação de cada via, ou `recusado` (`consentimento_local_obrigatorio`, `provedor_nao_autorizado`, `cadastros_indisponiveis`, `nenhuma_via_escutada`). A queda de uma entrada é publicada como `via_encerrada`, descarta os trechos pendentes dela e não derruba as outras; não há reabertura. `encerrar` devolve os contadores dos descartes (`sem_palavra`, `sem_fala`, `falha_transcricao`, `pedido_incompleto`, `fila_cheia`, `espera_excedida`, `invalidado`, `trecho_longo`, `trecho_curto`, `falha`) e dos `pedidos`, sem conteúdo. Histórico indisponível recusa o pedido antes do intérprete (`registro_indisponivel`).

## Casos de uso usados

[Resolver a entrada do computador da pessoa](resolver-entrada-da-pessoa.md) e o registro do desfecho do piloto ([registrar-desfecho-piloto](registrar-desfecho-piloto.md)). O laço chega por porta.

## Escuta na CLI

Em `voz escutar` e `voz testar`, `SOUNDCRAFT_VOZ_PERFIL_AUDIO` seleciona o tratamento do trecho: `original` (padrão), `ganho`, `ganho-compressao` ou `adaptativo`; valor desconhecido recusa com `perfil_audio_invalido`. O nível exibido vem da captura antes do tratamento. `SOUNDCRAFT_VOZ_LIMIAR_DBFS` configura o detector entre −90 e 0 dBFS, com −45 como padrão; valor inválido recusa com `limiar_dbfs_invalido`. O tratamento ocorre após a detecção e não modifica o ganho do dispositivo nem da mesa. A simulação WAV conserva os padrões.

### Ajuste por sessão

`voz escutar` e `voz testar` aceitam `--limiar-dbfs` entre −90 e 0 e `--perfil-audio` entre os quatro perfis. Cada opção explícita prevalece sobre a variável correspondente apenas naquela execução; opção omitida conserva o ambiente e os padrões anteriores. Valores inválidos são recusados antes de abrir captura. Na TUI, o painel permite escolher o limiar entre ambiente/padrão e −45, −50, −55, −60, −65 ou −70 dBFS e o perfil entre ambiente/padrão e os quatro valores; a escolha vale na próxima escuta, sem persistência ou mudança da mesa. Um limiar menor aumenta a sensibilidade também ao ruído; não constitui calibração automática. Os perfis continuam tratando somente trechos que o detector aceitou.

**Limiar automático.** `--limiar-automatico true`, a opção “automático” do painel ou `SOUNDCRAFT_VOZ_LIMIAR_DBFS=automatico` fazem o limiar acompanhar o ruído de cada via. É opcional; sem escolha, continua −45 dBFS. Informar também `--limiar-dbfs` recusa com `limiar_conflitante` antes da captura.

- O ruído é o nível superado por 95% dos quadros de 20 ms dos últimos 4 s. O limiar fica 8 dB acima dele, entre −65 e −30 dBFS.
- Nos primeiros 500 ms da via, enquanto mede, vale −30 dBFS: só fala forte abre um trecho.
- Com um trecho aberto, o limiar fica parado, para a fala não o elevar. Volta a acompanhar após 3 s se o som for constante, com menos de 6 dB entre os níveis fracos e fortes, ou após 30 s nos demais casos. Assim, um ruído contínuo que comece durante a escuta não segura o trecho, e uma fala longa não é cortada. Música com variação pode segurá-lo por esse tempo, em blocos de até 15 s.
- `--limiar-automatico false` volta a −45 dBFS mesmo com o automático no ambiente.
- Voz e música no mesmo nível continuam indistintas: não é reconhecimento de voz.

Com o filtro do detector, ruído e limiar são medidos depois dele. Na [medição sintética](../../../integracoes/adapters/parakeet.md#medição-sintética-de-nível-e-ruído), foi a única opção que separou as frases em todas as condições. Falta medir na mesa.

### Opção registrada: detector Silero

Proposta de 30/12/2026, sem código. O usuário vai testar antes na mesa o detector atual com limiar automático e o perfil `adaptativo`; só depois se decide implementar.

O detector atual mede volume e não distingue fala de outro som. O [Silero VAD](https://github.com/snakers4/silero-vad) é uma rede neural local, em CPU, que estima a probabilidade de fala por bloco, e o `onnx-asr` já usado [o aceita](https://istupakov.github.io/onnx-asr/usage/). Entraria como opção de detector, com o atual mantido.

- Em um [estudo com 1,1 hora de áudio](https://arxiv.org/html/2601.17270v1), o coeficiente MCC foi 0,11 por energia, 0,41 com WebRTC e 0,72 com Silero. O detector por energia do estudo é mais simples que o limiar automático.
- Canto é [confundido com fala](https://arxiv.org/pdf/2512.09713) por detectores em geral. A palavra de aviso continua necessária.
- A redução de ruído antes da transcrição continua fora: [piorou o resultado nas 40 combinações medidas](https://arxiv.org/abs/2512.17562), Parakeet incluído, com um único filtro e áudio médico.

A comparação usa as mesmas [gravações autorizadas](../../avaliacao-comandos-voz.md#uso-nas-melhorias), com fala, música e canto, e mede frases perdidas, trechos abertos sem fala, frases cortadas, tempo de resposta e uso de CPU com vários microfones. Na mesma rodada, comparar o Parakeet INT8 com o modelo completo em acerto e latência. O Silero só vira padrão se perder menos frases sem abrir mais trechos sem fala.

O filtro de detector é opcional: `--filtro-detector` ou `SOUNDCRAFT_VOZ_FILTRO_DETECTOR` aceita `nenhum` (padrão) ou `passa-altas`. A opção explícita prevalece somente na sessão; valor inválido recusa antes da captura. O passa-altas experimental de primeira ordem, com corte de 80 Hz, afeta apenas a energia usada para decidir fala; cada detector mantém seu próprio estado entre quadros e entrega o PCM original à transcrição. O nível exibido continua medido no PCM original. O filtro pode reduzir componentes graves e também atenuar fala; não é supressão geral de ruído, nem altera o driver ou a mesa. Testes sintéticos comparam silêncio, tom grave e fala simulada; a eficácia presencial permanece não comprovada.

Na escuta real, a conexão cadastrada fica vinculada à sessão e permite observar nível, mute e topologia e responder às [perguntas sobre a mesa](../../leitura-mesa-voz.md#mesa-física). A porta física é somente leitura: sem capacidade de escrita verificada, o ajuste é recusado com `capacidade_nao_confirmada`, sem emitir quadro. A escuta real recusa loopback, que só o [modo de ensaio](#modo-de-ensaio) aceita. Alteração da conexão exige abrir nova sessão. Esta proteção não substitui a revalidação da ACL e da origem de voz.

O comando `voz escutar` autoriza o microfone e o intérprete nesta execução. A montagem em `src/composicao/voz-residente.js` usa a mesma transcrição, laço, roteamento e histórico da simulação, com origem `cli`. A fonte é o backend contínuo sounddevice com ASIO habilitado na descoberta e na captura, no Python da configuração efetiva ou, quando informado, em `SOUNDCRAFT_PYTHON_CAPTURA` (a [mesma origem da captura](../../../integracoes/capturador-audio.md)); a transcrição usa sempre o da configuração. A configuração vem do [serviço de voz](../../../dominio/voz/configuracao-servico-voz.md#composição-efetiva). A fila comporta 8 trechos e o prazo de 5 s por chamada ao intérprete.

Antes da captura, a composição verifica a configuração efetiva, a credencial, a exclusividade no computador e a mesa cadastrada. A sessão do calendário começa antes de resolver as vias. Uma linha anuncia dispositivo, via, microfone quando houver, pessoa atual ou ausência, palavra de aviso, endereço da mesa e o envio somente do texto após a palavra. A pessoa pode mudar com o evento. O laço revalida origem, conexão e ACL a cada pedido e mantém as verificações de escrita.

Com a captura aberta, a saída publica `escutando`, com a palavra cadastrada, e na forma legível diz “Escutando. Diga “<palavra>” e o pedido. Se fizer uma pausa, comece o pedido em até 5 segundos.”. As vias recusadas são publicadas antes dessa linha. Depois, o primeiro trecho descartado por motivo publica `descarte`, com uma frase curta sobre o motivo (sem a palavra de aviso, som curto demais, longo demais, transcrição que falhou, espera na fila e os demais contadores). Os descartes seguintes do mesmo motivo só entram na contagem final, salvo `pedido_incompleto` e `palavra_sem_pedido`, avisados todas as vezes porque quem disse a palavra espera resposta. Com `--json`, os dois eventos saem com `tipo` e, no descarte, `motivo`. A simulação não publica esses dois eventos. O modo `--encerramento explicito` aceita pausas livres e encerra com a palavra de fim cadastrada. O automático é o padrão. O pedido que termina em dúvida diz “Pedido de PESSOA: dúvida.” e uma frase sobre o [motivo](../../../harness-interpretacao.md#motivo-da-dúvida), com o que dizer; com `--json`, o evento ganha só o campo `motivo`. Ao ouvir só a palavra, a forma legível diz “Ouvi “<palavra>”. Diga o pedido.”.

A via recusada na abertura produz `via_recusada` com o motivo, e a queda de uma entrada produz `via_encerrada`; as duas preservam as demais. Cada pedido informa pessoa, estado e motivo quando houver. O histórico omite áudio e transcrição. A saída omite áudio e mostra da transcrição só o pedido: antes de ele ir ao intérprete, a forma legível diz “Pedido de PESSOA: “texto”.”, sem caracteres de controle e de formatação, e depois vem a linha do desfecho. Com `--json`, o evento `pedido_entendido` sai com `pessoa` e `via`, sem o texto. A simulação não publica esse evento. Ctrl+C cancela o trabalho em andamento e a fila, fecha capturas, transcrição e mesa, encerra a sessão do calendário e libera a exclusividade. O resultado `cancelado` traz os contadores. A limpeza também ocorre em falha após a abertura. A simulação não abre sessão do calendário, e a execução que não chegou a escutar conserva o evento escolhido à mão ([PU-44](../../../dominio/eventos/calendario.md#encerramento-do-serviço-pu-44)).

## Modo de ensaio

`voz escutar --ensaio true` escuta os microfones de verdade e aplica os pedidos na [mesa simulada](../../../integracoes/adapters/soundcraft-ui-ferramentas.md#simulador-websocket), para treinar os comandos sem a mesa física. Pedido pelo usuário em 31/12/2026.

- **Escolha explícita:** sem a opção, o endereço deste computador continua recusado com `mesa_simulada_na_escuta`. Com ela, só vale `127.0.0.1` com porta; qualquer outro endereço é recusado com `mesa_fora_da_simulacao`, sem abrir conexão nem microfone. O ensaio nunca escreve em mesa física.
- **Simulador desligado:** antes de carregar a transcrição, a composição confere se a porta aceita conexão. Se não aceitar em 1 s, recusa com `simulador_desligado`. O programa não liga o simulador.
- **Só pedidos de som:** com `--cadastro true`, recusa com `cadastro_no_ensaio`, porque o cadastro seria gravado de verdade.
- **O que continua real:** o microfone, o envio do pedido ao intérprete, com custo, a ACL, a conferência da origem e as escolhas de registro e gravação.
- **O que não muda:** o histórico marca o pedido com origem `simulacao`, e a medição leva `ensaio: true`, no `sinal` do pedido e em `escuta` no encerramento, para separar o ensaio do uso real. O pedido do ensaio não adia o vencimento do evento escolhido à mão. O ensaio não abre nem encerra a sessão do calendário, como a simulação por arquivos, e não avisa sobre o patch salvo, porque a conferência compararia o cadastro com o simulador.
- **Aviso:** o evento `aviso` leva `ensaio: true`, e a forma legível começa com “ENSAIO na mesa simulada: nenhum som real muda.”.

## Etapas e gravação

Duas portas opcionais acompanham o pedido sem poder mudá-lo; falha nelas não chega à escuta:

- `aoEtapa` recebe `{tipo: "etapa", pedido_id, etapa, ...}` na ordem da [tabela de etapas](../../avaliacao-comandos-voz.md#do-reconhecimento-ao-desfecho), só com os dados do resultado. O painel da TUI a mostra; a CLI não.
- `gravador` recebe os blocos das vias, as partes do pedido e o desfecho. As regras estão em [gravar a escuta](gravar-escuta.md).

A escuta também informa o maior uso de memória observado na linha de encerramento.

## Teste do microfone

`voz testar` (`voz_testar`) usa o mesmo caso de uso com a porta `aoTrecho`, só na CLI e no terminal local. Com ela, o caso de uso não chama `interpretar`, `executar`, `abrirHistorico` nem `marcarPedido` e não exige `autorizarJev`. A porta recebe, de cada trecho transcrito, o texto, se a palavra foi reconhecida, o pedido que seguiria, a duração do trecho e o nível médio da fala em dBFS, e de cada trecho descartado, o motivo. A linha mostra também o ruído da via antes da fala, omitido nos primeiros 500 ms da escuta, e, quando couber, uma orientação: sinal saturado (três ou mais amostras no limite do conversor) ou voz a menos de 15 dB do ruído. São medidas do sinal capturado, sem gravar áudio. Cada trecho que integra um pedido sai marcado como parte dele, com linha própria, e o fechamento produz uma linha `Pedido completo: “…”`. O contador `pedidos` conta pedidos completos. Vínculos, captura, detector, transcrição local, comparação da palavra, espera do pedido e exclusividade são os de `voz escutar`.

A montagem não exige chave do Jev, conexão da mesa nem limites, e não consulta cofre ou credencial. Exige Python, modelo e entrada vinculada, com as mesmas recusas orientadas. Não inicia sessão do calendário, não grava histórico nem arquivo. O registro do catálogo leva `semEscritaLocal`, e a fachada não o conta como último pedido do evento nem leva ao histórico uma troca de evento pendente.

Com `--gravar pedidos` ou `--gravar sessao --gravar-minutos N`, o teste passa a [gravar](../../avaliacao-comandos-voz.md#conteúdo-gravado) as vias de quem concordou, e o aviso muda. Nada vai ao intérprete, e o histórico continua sem linha.

A saída começa com “Teste do microfone. Nada é gravado nem enviado. Fale; Ctrl+C encerra.” e o dispositivo de cada via, traz uma linha por trecho e termina com os contadores. Caracteres de controle são removidos. O comando não tem `--json`, para não incentivar a gravação do texto, e não existe na TUI nem por voz.

## Simulação na CLI

`voz residente simular [--encerramento automatico|explicito] [--config PILOTO | --mesa ID] --audios pessoa=arquivo.wav,... --prazo-ms N --autorizar-local true --autorizar-jev true [--cadastro true] [--passo N] [--maximo-na-fila 8] [--espera-maxima-ms N]` roda o caso de uso sobre arquivos WAV (PCM de 16 bits, mono, 16 kHz), em tempo real, com cada arquivo em uma única via. Vale a do microfone da mesa que a pessoa usa no evento, ou a do vínculo fixo na ausência desse microfone. As demais ficam em silêncio. Nenhum dispositivo é aberto. Depois do fim do arquivo, a simulação emite 2 s de silêncio, para o último pedido fechar. Com `--config`, vale a mesa do piloto e a conferência das vias e dos canais declarados, inclusive para o USB. A composição preserva a via declarada e descarta antes da transcrição a pessoa fora do piloto (`pessoa_fora_do_piloto`) ou a entrada divergente (`entrada_computador_divergente_do_piloto`). Usar `--config` e `--mesa` juntos retorna `escolha_config_ou_mesa`. Sem o arquivo, vale a [mesa cadastrada](../../piloto-voz-retorno.md#origem-da-mesa-e-dos-alvos-na-voz), com `--mesa ID` para escolher entre várias. Sem o arquivo, antes de interpretar cada pedido e antes de cada escrita, o serviço verifica se a mesa segue ativa com a conexão inicial. Uma mudança resulta em `conexao_alterada` sem envio ao endereço antigo ou ao novo. A nova conexão vale ao reiniciar. A falta de conexão (`mesa_sem_conexao`), a ambiguidade (`mesa_ambigua`) e o endereço fora de `127.0.0.1:porta` (`mesa_fora_da_simulacao`) recusam antes da captura. A transcrição usa o Parakeet local (`SOUNDCRAFT_PYTHON`, `SOUNDCRAFT_PARAKEET_MODELO`) e o intérprete exige a [credencial do Jev](../instalacao/credencial-jev.md), `SOUNDCRAFT_VOZ_CONFIANCA_MINIMA`, sem padrão. O comando publica uma linha por evento e conclui com `concluido` e os contadores; `cancelado` quando interrompido. O laço é o mesmo de `retorno testar-voz --laco true`: [níveis, mutes](executar-pedido-pelo-laco.md), [filtros](../../executor-operacoes.md#processamentos-de-canal) e [controles](../../../harness-interpretacao.md#controles-por-voz).

Com `--cadastro true`, desligado por padrão, o pedido também pode ser um [cadastro](../../../harness-interpretacao.md#cadastros-por-voz): o [tipo é escolhido antes](rotear-pedido-por-tipo.md) e o ator continua sendo a pessoa do vínculo, inclusive sem `--config`. **O cadastro é gravado de verdade no banco local; só a mesa é simulada.** Exige também os [limites do cadastro](../../../harness-interpretacao.md#execução-do-cadastro-por-voz) no ambiente e `SOUNDCRAFT_REGISTRO`. O evento do pedido de cadastro traz `concluido` e as ações, e o histórico recebe a linha `cadastro_voz`. Sem a opção, a pergunta do tipo não é feita e nenhum cadastro é atendido.

## Critérios de aceite

- `VOZ-RESPONDE-DUVIDA`: o pedido em que só o canal é ambíguo é perguntado, e a resposta pelo teclado ajusta só o canal escolhido, uma vez, com um desfecho. Resposta inválida, ausente ou tardia, falha da porta, novo pedido, troca de pessoa ou conexão, concessão revogada, queda e encerramento não têm efeito. A pergunta aberta não segura a transcrição.
- `VOZ-LIMIAR-AUTOMATICO` separa a mesma fala com ruídos diferentes, recupera a via após um som contínuo, vale nos dois comandos e no painel e recusa o conflito com o valor fixo sem abrir captura.
- `VOZ-TESTE-SINAL` mostra o ruído e a orientação de saturação sem gravar áudio.
- `VOZ-ESCUTA-REAL` verifica a escuta pela CLI com backend, transcrição e intérprete simulados. O pedido após a palavra ajusta só o AUX da pessoa. Sem palavra, o intérprete fica sem chamada. Configuração, cofre, conexão e exclusividade são conferidos antes da captura. A queda preserva as demais vias e o cancelamento libera os recursos.
- `VOZ-ENSAIO`: com `--ensaio true`, o pedido falado altera só o retorno da pessoa na mesa simulada, com origem `simulacao` no histórico e sem sessão do calendário. Endereço fora de `127.0.0.1` com porta, simulador desligado e cadastro são recusados antes de abrir o microfone. Sem a opção, a mesa simulada continua recusada.
- `CAPTURA-TAXA`: a via abre na primeira taxa aceita, a transcrição recebe essa taxa e o dispositivo sem taxa aceita é recusado sem abrir.
- `PALAVRA-RESIDENTE`: as vias são escutadas ao mesmo tempo sem se misturar, um pedido por vez, e a queda ou o encerramento não deixa captura aberta.
- `PALAVRA-DESCARTE`: sem a palavra nada chega ao intérprete, ao histórico nem aos eventos, e a saída não traz o que foi dito.
- `PALAVRA-PAUSA`: a palavra sozinha faz a próxima fala da mesma via, iniciada em até 5 s, valer como pedido uma única vez, com destino e parâmetros conferidos. Fora do prazo, em outra via ou depois de troca de origem, nenhuma chamada ao intérprete acontece.
- `VOZ-TESTE-MICROFONE`: `voz testar` mostra o que entendeu sem rede, intérprete, mesa, cofre, credencial, histórico, sessão do calendário nem arquivo gravado, recusa `--json` e não abre junto com `voz escutar`.
- `VOZ-ESCUTA-RETORNO`: a escuta pela CLI anuncia quando está aberta, depois das vias recusadas, e informa cada motivo de descarte uma só vez, sem transcrição nem medida do trecho.
- `VOZ-ESCUTA-PEDIDO`: o texto do pedido aparece só na saída legível de `voz escutar`. Fica fora do `--json`, do histórico, do registro e de qualquer arquivo, e não aparece na fala sem a palavra nem no que foi descartado.
- `PALAVRA-CONTINUACAO`: o pedido dito com pausas de até 1,5 s vai ao intérprete uma vez, com o texto completo, mesmo com transcrição lenta e com duas vias ao mesmo tempo. Falha de uma parte, troca de origem ou conexão, queda e encerramento não produzem chamada.
- `PALAVRA-INVALIDACAO`: origem mudada durante o trecho não é entregue nem produz efeito.
- `PALAVRA-FILA`: fila cheia e espera excedida descartam, com contagem.
- `PALAVRA-CADASTRO`: com `--cadastro true`, o cadastro dito grava com o ator da via e um só desfecho; sem concessão, com negação ou com perfil de etapa que não concede a pergunta do tipo não é feita e nada é gravado; a recusa do laço escolhido não tenta o outro; o que estava na fila com a origem antiga é invalidado.
- `PALAVRA-SIMULACAO`: na mesa simulada, o pedido altera só o retorno da pessoa daquela via; mesa fora do loopback é recusada. O WAV chega só ao microfone do evento quando coexistem as duas entradas. A divergência do piloto descarta a via antes da transcrição. Uma conexão alterada recusa o pedido antes da interpretação ou da escrita com `conexao_alterada`.
