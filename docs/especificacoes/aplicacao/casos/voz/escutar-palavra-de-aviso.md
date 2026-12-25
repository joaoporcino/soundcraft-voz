---
nome: "Escutar os microfones até a palavra de aviso"
resumo: "Residente de voz que escuta as entradas vinculadas e entrega ao laço só o pedido dito depois da palavra de aviso, com a pessoa do vínculo como ator."
status: "em_construcao"
ultima_alteracao: "2026-12-24"
links_referencia: ["../../../dominio/voz/origem-voz.md", "resolver-entrada-da-pessoa.md", "executar-pedido-pelo-laco.md", "../../../integracoes/capturador-audio.md"]
---
## Situação atual

- Entregas: VOZ-PALAVRA-DE-AVISO

# Escutar os microfones até a palavra de aviso

Código: [escutar-palavra-de-aviso.js](../../../../../src/aplicacao/casos-de-uso/voz/escutar-palavra-de-aviso.js). Sem ID de catálogo: a CLI o alcança por `voz_residente_simular`.

## Objetivo

Escutar ao mesmo tempo as entradas com vínculo de pessoa ativa e tratar como pedido somente o que foi dito depois da [palavra de aviso](../../../dominio/voz/origem-voz.md#palavra-de-aviso). Nível: orquestrador.

## Entrada

`autorizarLocal` e `autorizarJev`, `maximoNaFila` (trechos), `esperaMaximaMs` e `origem` do histórico. Portas: `vinculos`, `descoberta`, `criarCapturador` (uma [captura](../../../integracoes/capturador-audio.md) por dispositivo), `criarDetector`, `declarado` (via e canal de outra fonte, ou `null` quando a pessoa está fora dela), `palavra`, `eventoAtual`, `transcrever`, `conferirConexao` (sem arquivo do piloto), `interpretar` e `executar` (o [laço](executar-pedido-pelo-laco.md), ou o [roteador por tipo](rotear-pedido-por-tipo.md)), `abrirHistorico`, `marcarPedido`, `novoId`, `agora` e `aoEvento`.

## Fluxo

1. Resolve a [entrada de cada pessoa](resolver-entrada-da-pessoa.md) ativa e abre uma captura por dispositivo, em 16 kHz, com as vias dos vínculos e dos microfones da mesa. A montagem exclui todas as identidades de uma via repetida e anuncia `via_repetida` para cada uma, inclusive o vínculo fixo. A conferência do piloto vale na abertura e a cada trecho do USB, mesmo após troca de usuário. Se a pessoa mudar durante a escuta e a nova origem divergir do piloto, o residente publica `via_recusada` com o motivo e conta o trecho como `invalidado`.
2. O detector separa os trechos de cada via pelo nível do sinal. No início da fala, anota o vínculo, o evento e a palavra vigentes.
3. Os trechos entram numa fila única e limitada. Um por vez é transcrito neste computador; o que esperou além do limite é descartado.
4. Antes e depois da transcrição, confere que vínculo, pessoa, evento e palavra são os do início do trecho.
5. Procura a palavra no início do texto. Sem ela, descarta áudio e texto.
6. Entrega o restante ao laço, com a pessoa do vínculo como ator, e confere de novo a origem entre a interpretação e a execução.
7. Grava um desfecho por pedido no histórico, sem o texto, e publica o evento do pedido. Se `executar` devolver `desfechoGravado`, como no cadastro, nenhuma outra linha é gravada.

Um pedido que muda a pessoa, o vínculo, o evento ou a palavra termina com o próprio desfecho. A mudança vale do trecho seguinte em diante: o que já estava na fila com a origem antiga é invalidado.

Encerrar cancela o que está em andamento, descarta a fila e fecha todas as capturas.

## Autorização

A palavra não concede permissão. A concessão da pessoa é conferida pelo laço na interpretação e, pelo executor, em cada efeito. Vínculo removido ou alterado, pessoa inativada, evento ou palavra trocados durante o trecho o invalidam.

## Resultado e falhas

`iniciar` devolve `escutando`, com a situação de cada via, ou `recusado` (`consentimento_local_obrigatorio`, `provedor_nao_autorizado`, `cadastros_indisponiveis`, `nenhuma_via_escutada`). A queda de uma entrada é publicada como `via_encerrada`, descarta os trechos pendentes dela e não derruba as outras; não há reabertura. `encerrar` devolve os contadores dos descartes (`sem_palavra`, `sem_fala`, `falha_transcricao`, `fila_cheia`, `espera_excedida`, `invalidado`, `trecho_longo`, `trecho_curto`, `falha`) e dos `pedidos`, sem conteúdo. Histórico indisponível recusa o pedido antes do intérprete (`registro_indisponivel`).

## Casos de uso usados

[Resolver a entrada do computador da pessoa](resolver-entrada-da-pessoa.md) e o registro do desfecho do piloto ([registrar-desfecho-piloto](registrar-desfecho-piloto.md)). O laço chega por porta.

## Simulação na CLI

`voz residente simular [--config PILOTO | --mesa ID] --audios pessoa=arquivo.wav,... --prazo-ms N --autorizar-local true --autorizar-jev true [--cadastro true] [--passo N] [--maximo-na-fila 8] [--espera-maxima-ms 10000]` roda o caso de uso sobre arquivos WAV (PCM de 16 bits, mono, 16 kHz), em tempo real, com cada arquivo em uma única via. Vale a do microfone da mesa que a pessoa usa no evento, ou a do vínculo fixo na ausência desse microfone. As demais ficam em silêncio. Nenhum dispositivo é aberto. Com `--config`, vale a mesa do piloto e a conferência das vias e dos canais declarados, inclusive para o USB. A composição preserva a via declarada e descarta antes da transcrição a pessoa fora do piloto (`pessoa_fora_do_piloto`) ou a entrada divergente (`entrada_computador_divergente_do_piloto`). Usar `--config` e `--mesa` juntos retorna `escolha_config_ou_mesa`. Sem o arquivo, vale a [mesa cadastrada](../../piloto-voz-retorno.md#origem-da-mesa-e-dos-alvos-na-voz), com `--mesa ID` para escolher entre várias. Sem o arquivo, antes de interpretar cada pedido e antes de cada escrita, o serviço verifica se a mesa segue ativa com a conexão inicial. Uma mudança resulta em `conexao_alterada` sem envio ao endereço antigo ou ao novo. A nova conexão vale ao reiniciar. A falta de conexão (`mesa_sem_conexao`), a ambiguidade (`mesa_ambigua`) e o endereço fora de `127.0.0.1:porta` (`mesa_fora_da_simulacao`) recusam antes da captura. A transcrição usa o Parakeet local (`SOUNDCRAFT_PYTHON`, `SOUNDCRAFT_PARAKEET_MODELO`) e o intérprete exige `TYPESAFE_API_KEY`, `SOUNDCRAFT_VOZ_MAXIMO_ACOES` e `SOUNDCRAFT_VOZ_CONFIANCA_MINIMA`, sem padrão. O comando publica uma linha por evento e conclui com `concluido` e os contadores; `cancelado` quando interrompido. O laço é o mesmo de `retorno testar-voz --laco true`: [níveis, mutes](executar-pedido-pelo-laco.md), [filtros](../../executor-operacoes.md#processamentos-de-canal) e [controles](../../../harness-interpretacao.md#controles-por-voz).

Com `--cadastro true`, desligado por padrão, o pedido também pode ser um [cadastro](../../../harness-interpretacao.md#cadastros-por-voz): o [tipo é escolhido antes](rotear-pedido-por-tipo.md) e o ator continua sendo a pessoa do vínculo, inclusive sem `--config`. **O cadastro é gravado de verdade no banco local; só a mesa é simulada.** Exige também os [limites do cadastro](../../../harness-interpretacao.md#execução-do-cadastro-por-voz) no ambiente e `SOUNDCRAFT_REGISTRO`. O evento do pedido de cadastro traz `concluido` e as ações, e o histórico recebe a linha `cadastro_voz`. Sem a opção, a pergunta do tipo não é feita e nenhum cadastro é atendido.

## Critérios de aceite

- `PALAVRA-RESIDENTE`: as vias são escutadas ao mesmo tempo sem se misturar, um pedido por vez, e a queda ou o encerramento não deixa captura aberta.
- `PALAVRA-DESCARTE`: sem a palavra nada chega ao intérprete, ao histórico, à saída nem aos eventos.
- `PALAVRA-INVALIDACAO`: origem mudada durante o trecho não é entregue nem produz efeito.
- `PALAVRA-FILA`: fila cheia e espera excedida descartam, com contagem.
- `PALAVRA-CADASTRO`: com `--cadastro true`, o cadastro dito grava com o ator da via e um só desfecho; sem concessão, com negação ou com perfil de etapa que não concede a pergunta do tipo não é feita e nada é gravado; a recusa do laço escolhido não tenta o outro; o que estava na fila com a origem antiga é invalidado.
- `PALAVRA-SIMULACAO`: na mesa simulada, o pedido altera só o retorno da pessoa daquela via; mesa fora do loopback é recusada. O WAV chega só ao microfone do evento quando coexistem as duas entradas. A divergência do piloto descarta a via antes da transcrição. Uma conexão alterada recusa o pedido antes da interpretação ou da escrita com `conexao_alterada`.
