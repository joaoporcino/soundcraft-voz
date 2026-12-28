---
nome: "Escutar os microfones até a palavra de aviso"
resumo: "Residente de voz que escuta as entradas vinculadas e entrega ao laço só o pedido dito depois da palavra de aviso, com a pessoa do vínculo como ator."
status: "em_construcao"
ultima_alteracao: "2026-12-28"
links_referencia: ["../../../dominio/voz/origem-voz.md", "resolver-entrada-da-pessoa.md", "executar-pedido-pelo-laco.md", "../../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-PALAVRA-DE-AVISO, VOZ-LOOP-HARNESS, PILOTO-VOZ-CLI, EXECUTOR-MUTE-ENVIO, SOUNDCRAFT-PORTA-OPERACOES

# Escutar os microfones até a palavra de aviso

Código: [escutar-palavra-de-aviso.js](../../../../../src/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.js). Sem ID de catálogo: a CLI o alcança por `voz_residente_simular`, `voz_escutar` e `voz_testar`.

## Objetivo

Escutar ao mesmo tempo as entradas com vínculo de pessoa ativa e tratar como pedido somente o que foi dito depois da [palavra de aviso](../../../dominio/voz/origem-voz.md#palavra-de-aviso). Nível: orquestrador.

## Entrada

`autorizarLocal` e `autorizarJev`, `maximoNaFila` (trechos), `esperaMaximaMs` e `origem` do histórico. Portas: `vinculos`, `descoberta`, `criarCapturador` (uma [captura](../../../integracoes/capturador-audio.md) por dispositivo), `criarDetector`, `declarado` (via e canal de outra fonte, ou `null` quando a pessoa está fora dela), `palavra`, `eventoAtual`, `transcrever`, `conferirConexao` (sem arquivo do piloto), `interpretar` e `executar` (o [laço](executar-pedido-pelo-laco.md), ou o [roteador por tipo](rotear-pedido-por-tipo.md)), `abrirHistorico`, `marcarPedido`, `novoId`, `agora`, `antesDeAbrir` (aviso com as vias disponíveis) `aoEvento` e, opcionais, `aoDescarte` e `aoPedido`.

## Fluxo

1. Resolve a [entrada de cada pessoa](resolver-entrada-da-pessoa.md) ativa e abre uma captura por dispositivo, com as vias dos vínculos e dos microfones da mesa. A taxa é a primeira que o dispositivo aceita entre 16000, 48000 e 44100 Hz, conforme a [descoberta](../../../integracoes/capturador-audio.md#backend-contínuo-sobre-sounddevice). Sem essa informação, vale 16000 Hz. O detector e a transcrição recebem o áudio na taxa aberta. Se o dispositivo recusar as três, cada via dele fica `recusada` com `taxa_nao_suportada`, sem abrir fluxo. A montagem exclui todas as identidades de uma via repetida e anuncia `via_repetida` para cada uma, inclusive o vínculo fixo. A conferência do piloto vale na abertura e a cada trecho do USB, mesmo após troca de usuário. Se a pessoa mudar durante a escuta e a nova origem divergir do piloto, o residente publica `via_recusada` com o motivo e conta o trecho como `invalidado`.
2. O detector separa os trechos de cada via pelo nível do sinal. No início da fala, anota o vínculo, o evento e a palavra vigentes.
3. Os trechos entram numa fila única e limitada. Um por vez é transcrito neste computador; o que esperou além do limite é descartado.
4. Antes e depois da transcrição, confere que vínculo, pessoa, evento e palavra são os do início do trecho.
5. Procura a palavra no início do texto. Sem ela, descarta áudio e texto.
6. Mantém o restante em montagem na via e acrescenta as [continuações](../../../dominio/voz/origem-voz.md#palavra-de-aviso). Fechado o pedido, entrega o texto completo ao laço uma única vez, com a pessoa do vínculo como ator, e confere de novo a origem entre a interpretação e a execução. `aoPedido` recebe pessoa, via e o texto do pedido fechado imediatamente antes de `interpretar`. Pedido que não vai ao intérprete (incompleto, longo, invalidado, conexão alterada ou histórico indisponível) não o chama.
7. Grava um desfecho por pedido no histórico, sem o texto, e publica o evento do pedido. Se `executar` devolver `desfechoGravado`, como no cadastro, nenhuma outra linha é gravada.

Um pedido que muda a pessoa, o vínculo, o evento ou a palavra termina com o próprio desfecho. Num pedido com várias ações, a origem conferida é renovada depois de cada escrita dele (`renovarOrigem`), e quem falou continua sendo o ator, sempre pela ACL do contexto novo. Mudança feita por outra interface durante o pedido recusa as ações seguintes. A mudança vale do trecho seguinte em diante: o que já estava na fila com a origem antiga é invalidado.

O trecho que só tem a palavra de aviso abre a [espera do pedido](../../../dominio/voz/origem-voz.md#palavra-de-aviso) daquela via, publica `palavra_ouvida` sem a transcrição e não conta como `sem_palavra`. A posição de cada fala vem do detector, no áudio da via. Sem pedido dentro do prazo, conta `palavra_sem_pedido`. A espera cancelada por troca de origem ou de conexão conta `invalidado`.

A montagem é de cada via e não ocupa a fila de transcrição: as outras vias seguem sendo transcritas. Os pedidos fechados vão ao intérprete um por vez, e a espera pela continuação não conta em `esperaMaximaMs`. O prazo usa a posição do áudio da via, sem relógio. A falha de uma parte pode ser conhecida antes de a anterior ser transcrita; ela fica anotada na via e descarta o pedido do mesmo modo. `ocioso` espera a fila e os pedidos fechados; a montagem só fecha com o avanço do áudio.

Cada trecho descartado é contado. Na primeira vez de cada motivo na execução, a porta `aoDescarte` recebe só o nome do motivo. Ela não recebe áudio, texto, duração, nível nem outra medida.

Encerrar cancela o que está em andamento, descarta a fila e fecha todas as capturas.

## Autorização

A palavra não concede permissão. A concessão da pessoa é conferida pelo laço na interpretação e, pelo executor, em cada efeito. Vínculo removido ou alterado, pessoa inativada, evento ou palavra trocados durante o trecho o invalidam.

## Resultado e falhas

`iniciar` devolve `escutando`, com a situação de cada via, ou `recusado` (`consentimento_local_obrigatorio`, `provedor_nao_autorizado`, `cadastros_indisponiveis`, `nenhuma_via_escutada`). A queda de uma entrada é publicada como `via_encerrada`, descarta os trechos pendentes dela e não derruba as outras; não há reabertura. `encerrar` devolve os contadores dos descartes (`sem_palavra`, `sem_fala`, `falha_transcricao`, `pedido_incompleto`, `fila_cheia`, `espera_excedida`, `invalidado`, `trecho_longo`, `trecho_curto`, `falha`) e dos `pedidos`, sem conteúdo. Histórico indisponível recusa o pedido antes do intérprete (`registro_indisponivel`).

## Casos de uso usados

[Resolver a entrada do computador da pessoa](resolver-entrada-da-pessoa.md) e o registro do desfecho do piloto ([registrar-desfecho-piloto](registrar-desfecho-piloto.md)). O laço chega por porta.

## Escuta na CLI

Em `voz escutar` e `voz testar`, `SOUNDCRAFT_VOZ_PERFIL_AUDIO` seleciona o [tratamento do trecho](../../../integracoes/adapters/parakeet.md#condicionamento-do-trecho-para-transcrição) antes do reconhecimento. Os valores são `original` (padrão), `ganho`, `ganho-compressao` e `adaptativo`. Um valor desconhecido recusa a abertura com `perfil_audio_invalido`. O nível mostrado em `voz testar` vem da captura antes do tratamento.

Para `voz escutar` e `voz testar`, a composição lê `SOUNDCRAFT_VOZ_LIMIAR_DBFS` no início da sessão. O valor é o nível mínimo em dBFS de cada bloco de 20 ms, em número decimal de −90 a 0, faixa que cobre o sinal PCM16 até uma unidade de amplitude. Sem a variável, vale −45 dBFS. Um valor vazio, inválido ou fora da faixa recusa a abertura com `limiar_dbfs_invalido`. O ajuste só vale para os microfones locais. A simulação por WAV conserva o padrão. O detector continua exigindo 200 ms de fala e 700 ms de silêncio para fechar o trecho.

Em `voz escutar`, a composição resolve a mesa ativa pelo ID e pela conexão `fork-fixado` cadastrada. O endereço, o adapter e a revisão ficam vinculados à sessão. A aplicação recusa loopback com `mesa_simulada_na_escuta`, sem abrir captura. A interpretação recebe os candidatos do cadastro e as permissões da pessoa da via. O endereço da mesa vem exclusivamente da composição.

Na mesa física, a composição disponibiliza a observação de nível, mute e topologia do alvo autorizado. A porta de leitura não recebe os mapeamentos de escrita. Sem declaração verificada de capacidade para o alvo, o executor recusa o ajuste com `capacidade_nao_confirmada`, sem emitir quadro. A falta de topologia, um vínculo estéreo ou um AUX em matriz conservam suas recusas próprias. A escuta não monta a porta de processamentos e controles da simulação. Uma conexão alterada exige reabrir a sessão.

O comando `voz escutar` autoriza o microfone e o intérprete nesta execução. A montagem em `src/composicao/voz-residente.js` usa a mesma transcrição, laço, roteamento e histórico da simulação, com origem `cli`. A fonte é o backend contínuo sounddevice com ASIO habilitado na descoberta e na captura, no Python da configuração efetiva ou, quando informado, em `SOUNDCRAFT_PYTHON_CAPTURA` (a [mesma origem da captura](../../../integracoes/capturador-audio.md)); a transcrição usa sempre o da configuração. A configuração vem do [serviço de voz](../../../dominio/voz/configuracao-servico-voz.md#composição-efetiva). A fila comporta 8 trechos, com espera de 10 s e prazo de 5 s por chamada ao intérprete.

Antes da captura, a composição verifica a configuração efetiva, a credencial, a exclusividade no computador e a mesa cadastrada. A sessão do calendário começa antes de resolver as vias. Uma linha anuncia dispositivo, via, microfone quando houver, pessoa atual ou ausência, palavra de aviso, endereço da mesa e o envio somente do texto após a palavra. A pessoa pode mudar com o evento. O laço revalida origem, conexão e ACL a cada pedido e mantém as verificações de escrita.

Com a captura aberta, a saída publica `escutando`, com a palavra cadastrada, e na forma legível diz “Escutando. Diga “<palavra>” e o pedido. Se fizer uma pausa, comece o pedido em até 5 segundos.”. As vias recusadas são publicadas antes dessa linha. Depois, o primeiro trecho descartado por motivo publica `descarte`, com uma frase curta sobre o motivo (sem a palavra de aviso, som curto demais, longo demais, transcrição que falhou, espera na fila e os demais contadores). Os descartes seguintes do mesmo motivo só entram na contagem final, salvo `pedido_incompleto` e `palavra_sem_pedido`, avisados todas as vezes porque quem disse a palavra espera resposta. Com `--json`, os dois eventos saem com `tipo` e, no descarte, `motivo`. A simulação não publica esses dois eventos. O pedido que termina em dúvida diz “Pedido de PESSOA: dúvida.” e uma frase sobre o [motivo](../../../harness-interpretacao.md#motivo-da-dúvida), com o que dizer; com `--json`, o evento ganha só o campo `motivo`. Ao ouvir só a palavra, a forma legível diz “Ouvi “<palavra>”. Diga o pedido.”.

A via recusada na abertura produz `via_recusada` com o motivo, e a queda de uma entrada produz `via_encerrada`; as duas preservam as demais. Cada pedido informa pessoa, estado e motivo quando houver. O histórico omite áudio e transcrição. A saída omite áudio e mostra da transcrição só o pedido: antes de ele ir ao intérprete, a forma legível diz “Pedido de PESSOA: “texto”.”, sem caracteres de controle e de formatação, e depois vem a linha do desfecho. Com `--json`, o evento `pedido_entendido` sai com `pessoa` e `via`, sem o texto. A simulação não publica esse evento. Ctrl+C cancela o trabalho em andamento e a fila, fecha capturas, transcrição e mesa, encerra a sessão do calendário e libera a exclusividade. O resultado `cancelado` traz os contadores. A limpeza também ocorre em falha após a abertura. A simulação não abre sessão do calendário, e a execução que não chegou a escutar conserva o evento escolhido à mão ([PU-44](../../../dominio/eventos/calendario.md#encerramento-do-serviço-pu-44)).

## Teste do microfone

Para reproduzir os ajustes locais em outro computador, configure o dispositivo e a via em Áudio e voz. Na Ui24R observada, a entrada física 20 chega à via 30 de Soundcraft USB Audio ASIO a 48 kHz. Confirme a origem antes de salvar o vínculo. No PowerShell, a partir da raiz do projeto, use o mesmo terminal para definir os ajustes e iniciar o teste.

```powershell
$env:SOUNDCRAFT_VOZ_LIMIAR_DBFS = '-60'
$env:SOUNDCRAFT_VOZ_PERFIL_AUDIO = 'ganho-compressao'
node src/interfaces/soundcraft.js voz testar
```

Fale a palavra de aviso e o pedido, aguarde o fechamento do trecho e confira a transcrição, o nível antes do ganho e o reconhecimento da palavra. Para comparar o microfone interno com a mesa, use a mesma frase e a mesma distância. O Windows pode oferecer efeitos de áudio específicos por dispositivo. O Silero VAD e o RNNoise são opções de pesquisa para detecção de fala e redução de ruído, respectivamente.

`voz testar` (`voz_testar`) usa o mesmo caso de uso com a porta `aoTrecho`, só na CLI e no terminal local. Com ela, o caso de uso não chama `interpretar`, `executar`, `abrirHistorico` nem `marcarPedido` e não exige `autorizarJev`. A porta recebe, de cada trecho transcrito, o texto, se a palavra foi reconhecida, o pedido que seguiria, a duração do trecho e o nível médio da fala em dBFS, e de cada trecho descartado, o motivo. Cada trecho que integra um pedido sai marcado como parte dele, com linha própria, e o fechamento produz uma linha `Pedido completo: “…”`. O contador `pedidos` conta pedidos completos. Vínculos, captura, detector, transcrição local, comparação da palavra, espera do pedido e exclusividade são os de `voz escutar`.

A montagem não exige chave do Jev, conexão da mesa nem limites, e não consulta cofre ou credencial. Exige Python, modelo e entrada vinculada, com as mesmas recusas orientadas. Não inicia sessão do calendário, não grava histórico nem arquivo. O registro do catálogo leva `semEscritaLocal`, e a fachada não o conta como último pedido do evento nem leva ao histórico uma troca de evento pendente.

A saída começa com “Teste do microfone. Nada é gravado nem enviado. Fale; Ctrl+C encerra.” e o dispositivo de cada via, traz uma linha por trecho e termina com os contadores. Caracteres de controle são removidos. O comando não tem `--json`, para não incentivar a gravação do texto, e não existe na TUI nem por voz.

## Simulação na CLI

`voz residente simular [--config PILOTO | --mesa ID] --audios pessoa=arquivo.wav,... --prazo-ms N --autorizar-local true --autorizar-jev true [--cadastro true] [--passo N] [--maximo-na-fila 8] [--espera-maxima-ms 10000]` roda o caso de uso sobre arquivos WAV (PCM de 16 bits, mono, 16 kHz), em tempo real, com cada arquivo em uma única via. Vale a do microfone da mesa que a pessoa usa no evento, ou a do vínculo fixo na ausência desse microfone. As demais ficam em silêncio. Nenhum dispositivo é aberto. Depois do fim do arquivo, a simulação emite 2 s de silêncio, para o último pedido fechar. Com `--config`, vale a mesa do piloto e a conferência das vias e dos canais declarados, inclusive para o USB. A composição preserva a via declarada e descarta antes da transcrição a pessoa fora do piloto (`pessoa_fora_do_piloto`) ou a entrada divergente (`entrada_computador_divergente_do_piloto`). Usar `--config` e `--mesa` juntos retorna `escolha_config_ou_mesa`. Sem o arquivo, vale a [mesa cadastrada](../../piloto-voz-retorno.md#origem-da-mesa-e-dos-alvos-na-voz), com `--mesa ID` para escolher entre várias. Sem o arquivo, antes de interpretar cada pedido e antes de cada escrita, o serviço verifica se a mesa segue ativa com a conexão inicial. Uma mudança resulta em `conexao_alterada` sem envio ao endereço antigo ou ao novo. A nova conexão vale ao reiniciar. A falta de conexão (`mesa_sem_conexao`), a ambiguidade (`mesa_ambigua`) e o endereço fora de `127.0.0.1:porta` (`mesa_fora_da_simulacao`) recusam antes da captura. A transcrição usa o Parakeet local (`SOUNDCRAFT_PYTHON`, `SOUNDCRAFT_PARAKEET_MODELO`) e o intérprete exige a [credencial do Jev](../instalacao/credencial-jev.md), `SOUNDCRAFT_VOZ_MAXIMO_ACOES` e `SOUNDCRAFT_VOZ_CONFIANCA_MINIMA`, sem padrão. O comando publica uma linha por evento e conclui com `concluido` e os contadores; `cancelado` quando interrompido. O laço é o mesmo de `retorno testar-voz --laco true`: [níveis, mutes](executar-pedido-pelo-laco.md), [filtros](../../executor-operacoes.md#processamentos-de-canal) e [controles](../../../harness-interpretacao.md#controles-por-voz).

Com `--cadastro true`, desligado por padrão, o pedido também pode ser um [cadastro](../../../harness-interpretacao.md#cadastros-por-voz): o [tipo é escolhido antes](rotear-pedido-por-tipo.md) e o ator continua sendo a pessoa do vínculo, inclusive sem `--config`. **O cadastro é gravado de verdade no banco local; só a mesa é simulada.** Exige também os [limites do cadastro](../../../harness-interpretacao.md#execução-do-cadastro-por-voz) no ambiente e `SOUNDCRAFT_REGISTRO`. O evento do pedido de cadastro traz `concluido` e as ações, e o histórico recebe a linha `cadastro_voz`. Sem a opção, a pergunta do tipo não é feita e nenhum cadastro é atendido.

## Critérios de aceite

- `VOZ-SENSIBILIDADE` verifica o mesmo sinal sintético de −50 dBFS nos dois comandos. Com o padrão, só a fala de controle mais forte chega ao transcritor. Com −60 dBFS, o trecho fraco chega à sessão com o perfil `ganho-compressao`. O teste local não chama o intérprete. Um limiar ou perfil inválido recusa antes da captura.

- `VOZ-ESCUTA-REAL` verifica a escuta pela CLI com backend, transcrição e intérprete simulados. A composição da escuta escolhe o endereço cadastrado, recusa loopback e observa o alvo sem emitir ajuste quando falta capacidade. A prova de ajuste só no AUX da pessoa injeta a composição de simulação no teste. Sem palavra, o intérprete fica sem chamada. Configuração, cofre, conexão e exclusividade são conferidos antes da captura. A queda preserva as demais vias e o cancelamento libera os recursos.
- `CAPTURA-TAXA`: a via abre na primeira taxa aceita, a transcrição recebe essa taxa e o dispositivo sem taxa aceita é recusado sem abrir.
- `PALAVRA-RESIDENTE`: as vias são escutadas ao mesmo tempo sem se misturar, um pedido por vez, e a queda ou o encerramento não deixa captura aberta.
- `PALAVRA-DESCARTE`: sem a palavra nada chega ao intérprete, ao histórico nem aos eventos, e a saída não traz o que foi dito.
- `PALAVRA-PAUSA`: a palavra sozinha faz a próxima fala da mesma via, iniciada em até 5 s, valer como pedido uma única vez, com destino e parâmetros conferidos. Fora do prazo, em outra via ou depois de troca de origem, nenhuma chamada ao intérprete acontece.
- `VOZ-TESTE-MICROFONE`: `voz testar` mostra o que entendeu sem rede, intérprete, mesa, cofre, credencial, histórico, sessão do calendário nem arquivo gravado, recusa `--json` e não abre junto com `voz escutar`.
- `VOZ-ESCUTA-RETORNO`: a escuta pela CLI anuncia quando está aberta, depois das vias recusadas, e informa cada motivo de descarte uma só vez, sem transcrição nem medida do trecho.
- `VOZ-ESCUTA-PEDIDO`: o texto do pedido aparece só na saída legível de `voz escutar`. Fica fora do `--json`, do histórico, do registro e de qualquer arquivo, e não aparece na fala sem a palavra nem no que foi descartado.
- `PALAVRA-CONTINUACAO`: o pedido dito com pausas de até 1,5 s vai ao intérprete uma vez, com o texto completo, mesmo com transcrição lenta e com duas vias ao mesmo tempo. Falha de uma parte, total acima de 15 s, troca de origem ou conexão, queda e encerramento não produzem chamada.
- `PALAVRA-INVALIDACAO`: origem mudada durante o trecho não é entregue nem produz efeito.
- `PALAVRA-FILA`: fila cheia e espera excedida descartam, com contagem.
- `PALAVRA-CADASTRO`: com `--cadastro true`, o cadastro dito grava com o ator da via e um só desfecho; sem concessão, com negação ou com perfil de etapa que não concede a pergunta do tipo não é feita e nada é gravado; a recusa do laço escolhido não tenta o outro; o que estava na fila com a origem antiga é invalidado.
- `PALAVRA-SIMULACAO`: na mesa simulada, o pedido altera só o retorno da pessoa daquela via; mesa fora do loopback é recusada. O WAV chega só ao microfone do evento quando coexistem as duas entradas. A divergência do piloto descarta a via antes da transcrição. Uma conexão alterada recusa o pedido antes da interpretação ou da escrita com `conexao_alterada`.
