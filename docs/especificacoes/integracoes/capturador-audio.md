---
nome: "Interface de captura de áudio"
resumo: "Contrato proposto de captura local multicanal e roteiro de validação USB."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../dominio/voz/entrada-audio.md", "../dominio/voz/canal-captura.md", "../dominio/voz/origem-voz.md", "../../referencias/Manual.pdf", "https://help.harmanpro.com/en_US/ui24r-multitrack-recording-with-a-daw", "https://help.harmanpro.com/ui-video-manual-series/how-to-set-up-the-ui24r-for-first-recording-with-a-daw-reaper-edition", "https://learn.microsoft.com/en-us/windows/win32/coreaudio/recovering-from-an-invalid-device-error"]
---
## Situação atual

- Entregas: CAPTURA-AUDIO, PILOTO-DIAG-USB, PILOTO-CAPTURA-MULTICANAL-SIMULADA, EQ-COLETA-MEDICAO

# Interface de captura de áudio

O capturador entrega áudio ao processamento de voz; não identifica o falante, não concede ACL e não envia comandos à mesa. Uma entrada pode expor múltiplos canais independentes. A origem do evento referencia a via e o uso do equipamento; a atribuição persistida determina o participante, sem autenticar quem fala. Se o caminho não for verificável, não processar comandos dessa origem.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.interface_captura_audio",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/capturador-audio.md",
  "campos": [
    {"nome": "capacidades", "tipo": "objeto", "restricoes": "observacao transitoria; inclui disponibilidade de descoberta, canais e formatos conhecidos; desconhecido nao significa indisponivel"},
    {"nome": "entrada", "tipo": "referencia a modelo.entrada_audio_sistema", "restricoes": "obrigatoria para iniciar; resolvida na descoberta atual, sem pressupor identidade permanente"},
    {"nome": "canais", "tipo": "lista de referencias a modelo.canal_captura", "restricoes": "nao vazia para iniciar; cada via deve pertencer a entrada e ser identificavel no fluxo; para comandos o vinculo ao microfone deve estar verificado"},
    {"nome": "formato", "tipo": "objeto", "restricoes": "formato efetivamente negociado: taxa em Hz, numero de canais, representacao de amostra e organizacao dos quadros; obrigatorio antes de entregar dados; tamanhos e valores dependem do backend"},
    {"nome": "estado", "tipo": "enum", "restricoes": "inativa, iniciando, capturando, interrompida, encerrada ou falhou; estado operacional em memoria, nao persistir como estado atual apos reinicio"}
  ],
  "referencias_entidades": ["modelo.entrada_audio_sistema", "modelo.canal_captura", "modelo.origem_captura_voz"],
  "operacoes": [
    {"nome": "listarEntradas", "descricao": "retorna entradas observadas com capacidades conhecidas ou falha de descoberta; nao seleciona dispositivo substituto"},
    {"nome": "iniciarCaptura", "descricao": "recebe entrada, canais, formato, consumidor e sinal de cancelamento; valida antes de abrir e retorna capturando com execucao e formato, recusado, falha ou cancelado; nao inicia parcialmente"},
    {"nome": "encerrarCaptura", "descricao": "libera o fluxo da execucao; repetir o encerramento da mesma execucao e seguro; dados posteriores sao descartados"}
  ],
  "limitacoes": "A porta comum e o backend continuo sobre sounddevice estao exercitados somente com fontes simuladas, sem dispositivo real. Identidade persistente, politica de buffer, relogio, prazos e capacidades reais nao definidos. Celular e transporte remoto fora desta rodada."
}
```

## Descoberta e formato

1. Enumerar backends e entradas de captura disponíveis, quando suportado, e expor identificador fornecido, nome, disponibilidade e canais/formatos conhecidos. Identificadores e índices observados pertencem àquela descoberta; nome igual, índice igual ou dispositivo padrão não comprovam identidade física. Distinguir lista vazia, desconhecido, backend indisponível e erro. Não escolher outro dispositivo automaticamente.
2. Para iniciar, resolver explicitamente entrada e vias configuradas contra a descoberta atual e conferir capacidades. Se não houver informação suficiente ou a via não existir, retornar erro e não executar comandos; não substituir por canal vizinho. A descoberta por si só não prova a associação com o microfone.
3. Negociar formato suportado e informar taxa em Hz, quantidade e ordem de canais, representação das amostras e organização intercalada ou planar. Não assumir 16 bits, mono ou taxa fixa. Formatos para transcrição e eventual conversão são responsabilidades separadas; conversão deve preservar a associação da via. Capacidade não informada não é capacidade confirmada.
4. Entregar blocos com identificador da execução, sequência crescente, canal de captura de origem e dados no formato negociado. Informar descontinuidade ou perda detectada; relógio, tamanho dos blocos, política de buffer, limites e métricas exatas permanecem a especificar conforme backend. Cada via deve chegar separada ao processamento de voz; nunca misturar canais ou reutilizar a identidade de um canal para outro.

Uma entrada multicanal pode exigir abertura única com separação das vias, ou mecanismo diferente conforme driver. A interface não determina biblioteca, número de streams nem paralelismo. O resultado deve preservar a ordem e a origem, inclusive com duas fontes simultâneas. Não interpretar silêncio como falha nem ausência de dispositivo como silêncio.

## Interrupção, cancelamento e recuperação

Falha de abertura, formato não suportado, dispositivo ausente, permissão negada, sobrecarga detectada e desconexão produzem estado/erro observável, com causa quando conhecida. Interrupção invalida o fluxo e seu áudio parcial; resultados tardios da execução interrompida não podem originar comandos. Encerrar libera recursos e é idempotente; cancelamento não despacha áudio ou transcrição parciais. Não repetir comando de mesa ou transcrição anterior ao reconectar.

Após interrupção ou reinício, redescobrir entrada, formato e vias; a configuração armazenada não prova que o dispositivo continua sendo o mesmo. Revalidar o caminho e a atribuição antes de aceitar comandos. Se identidade ou mapeamento não puderem ser comprovados, manter a origem indisponível e exigir correção no painel; não trocar para o dispositivo padrão. A retomada automática só é possível depois dessa revalidação; mecanismo e critérios concretos de identidade e atualidade permanecem pendentes. No Windows, WASAPI pode informar invalidação por remoção, reconfiguração ou indisponibilidade; isso não estabelece comportamento do driver ASIO. [Microsoft: recuperação de dispositivo](https://learn.microsoft.com/en-us/windows/win32/coreaudio/recovering-from-an-invalid-device-error).

## Porta comum de captura

`src/integracoes/captura-porta.js` cria um capturador sobre um backend injetado. A porta valida o pedido, separa as vias e controla o ciclo de vida. Ela não escolhe dispositivo, não converte nem reamostra, não grava áudio, não detecta fala e não associa via a pessoa. Cada instância mantém uma execução por vez; um segundo início enquanto a anterior abre, captura ou libera o fluxo é recusado. Várias entradas simultâneas usam instâncias distintas.

### Pedido e validação

| Campo | Regra |
| --- | --- |
| `entrada` | identificador textual não vazio obtido na descoberta |
| `canais` | lista não vazia de vias inteiras de 1 a 64, sem repetição; a ordem é preservada |
| `formato.taxa` | inteiro de 8000 a 192000 Hz |
| `formato.representacao` | `int16` ou `float32`, little-endian, como entregues pelo backend |
| `formato.quadrosPorBloco` | inteiro de 1 até um segundo de quadros na taxa pedida |

`listarEntradas` responde `ok` com `identificador`, `nome`, `api`, `canais` (quantidade) e `taxas`, além de `padrao` quando verdadeiro. `nome`, `api`, `canais` e `taxas` são `null` quando desconhecidos. Lista vazia é resposta válida. Falhas: `descoberta_nao_suportada`, `descoberta_invalida`, `falha_descoberta` ou o motivo declarado pelo backend. Cada início refaz a descoberta.

`iniciarCaptura` responde um destes estados:

| Estado | Motivos |
| --- | --- |
| `recusado`, sem abrir fluxo | `consumidor_invalido`, `entrada_invalida`, `canais_invalidos`, `formato_invalido`, `captura_em_andamento`, `entrada_nao_encontrada`, `entrada_ambigua`, `canais_desconhecidos`, `canal_fora_da_faixa`, `formato_nao_suportado` |
| `falha` | falha de descoberta, `formato_negociado_divergente`, `falha_abertura` ou motivo do backend |
| `cancelado` | sinal abortado antes ou durante o início |
| `capturando` | `execucao` e `formato` com taxa, representação, quadros, vias e `organizacao: separada` |

Os quatro primeiros motivos da recusa e `captura_em_andamento` saem antes de consultar o backend. Quando a descoberta não informa as taxas, a abertura negocia. O formato negociado precisa repetir taxa, representação, quadros por bloco e quantidade de vias; divergência fecha o fluxo antes do primeiro dado.

Os motivos aceitos do backend são `backend_indisponivel`, `dispositivo_ausente`, `permissao_negada`, `sobrecarga_de_captura`, `desconexao`, `captura_interrompida`, `audio_acima_do_tempo_real` e `falha_dispositivo_audio`. Texto bruto do driver não sai pela porta.

### Entrega, interrupção e encerramento

O backend implementa `listar` (opcional) e `abrir(pedido, {aoQuadros, aoFalha, sinal})`, que devolve `{formato, iniciar, fechar}` sem emitir dados antes de `iniciar`. `aoQuadros` recebe `sequencia`, `perda` e o PCM intercalado das vias pedidas, na ordem pedida. O consumidor `aoBloco` é síncrono e recebe, por via, `{execucao, sequencia, canal, dados}`, em cópia própria.

A sequência começa em 1 e é contígua. Perda sinalizada, salto ou repetição (`descontinuidade_de_captura`), tamanho diferente do negociado (`bloco_de_captura_incompleto`), falha do backend ou do consumidor (`falha_consumidor`) deixam a execução `interrompida`, descartam o restante e fecham o fluxo uma vez. `aoEncerrar` avisa uma vez, com `execucao`, `estado` e `motivo`, somente para execução que chegou a capturar. Não há reconexão automática nem reenvio.

`encerrarCaptura(execucao)` é seguro em repetição e não alcança execução posterior. Responde `encerrada`, `recusado` com `execucao_desconhecida` ou `falha` com `falha_ao_liberar`, que também deixa o capturador em `falhou`. Abortar o sinal encerra com motivo `cancelada`. Um cancelamento durante a abertura responde sem esperar o driver e fecha o fluxo que chegar depois. O ouvinte do sinal é removido em recusa, falha e encerramento. Não há prazo próprio para abrir ou fechar: quem chama limita o início pelo sinal.

### Backend contínuo sobre sounddevice

`src/integracoes/adapters/captura-continua-sounddevice.js` implementa o backend da porta com um processo de `scripts/captura-continua.py` por descoberta e por fluxo. O caminho do Python é injetado por quem compõe, com a mesma origem do trecho delimitado (`SOUNDCRAFT_PYTHON_CAPTURA` ou `SOUNDCRAFT_PYTHON`); o adapter não lê o ambiente para escolhê-lo. A opção `asio` habilita a biblioteca ASIO e vale para a descoberta e para a abertura, porque ela altera os índices enumerados.

O identificador de entrada reúne índice, API e nome observados na descoberta. A abertura confere os três e responde `dispositivo_ausente` se algum mudou, sem escolher substituto. No ASIO, somente as vias pedidas vão ao driver. Nas outras APIs, o processo abre todos os canais da entrada e extrai as posições pedidas.

Na descoberta, o processo pergunta ao driver, com `check_input_settings` e sem abrir fluxo, quais de 16000, 48000 e 44100 Hz cada entrada aceita em PCM16, e informa a lista em `taxas`. Lista vazia quer dizer que o driver recusou as três. A consulta tem prazo de 1 s por entrada e 8 s no total. Sem resposta, `taxas` fica `null` e a abertura negocia, de modo que um driver preso não trava a listagem. A entrada que o driver aponta como padrão nas APIs Windows WASAPI, Windows DirectSound e MME leva `padrao: true`, que a porta repassa. A abertura não refaz essas consultas.

No Windows, a thread que consulta uma entrada ASIO inicializa o [COM](https://learn.microsoft.com/en-us/windows/win32/learnwin32/initializing-the-com-library) antes de testar os formatos e libera a inicialização na mesma thread. Uma falha de inicialização deixa as taxas desconhecidas. A consulta mantém os prazos por entrada e por listagem.

Quem consome a descoberta escolhe a taxa. A [escuta](../aplicacao/casos/voz/escutar-palavra-de-aviso.md) usa a primeira aceita entre 16000, 48000 e 44100 Hz, e o áudio segue nessa taxa até o detector e o [Parakeet](adapters/parakeet.md), que reamostra para 16 kHz. A captura não reamostra.

O processo recebe `--listar` ou `--abrir` com o pedido em JSON. A saída padrão transporta somente quadros binários: 1 byte de tipo, comprimento do conteúdo em 4 bytes (uint32 little-endian) e o conteúdo.

| Tipo | Conteúdo |
| --- | --- |
| `J` | JSON UTF-8 de controle, com até 64 KiB: `{"tipo":"entradas","entradas":[...]}`, `{"tipo":"aberta","formato":{...}}` ou `{"tipo":"falha","motivo":"..."}` |
| `B` | sequência (uint32 little-endian, a partir de 1), perda (1 byte, 0 ou 1) e o PCM little-endian intercalado das vias pedidas |

A leitura é por `callback`, nunca pela leitura bloqueante do PortAudio. Em 25/12/2026, numa escuta real por DirectSound, a leitura bloqueante devolveu sucesso na hora, sem áudio: 27,7 MB/s de blocos onde o esperado eram 32 KB/s, o Node em 100% de CPU, nenhum trecho detectado e o Ctrl+C sem resposta até o processo de captura ser encerrado. No PortAudio, `ReadStream` do DirectSound é um corpo vazio que devolve sucesso, e o do WDM-KS também não está implementado. O `callback` existe em todas as APIs.

O `callback` só copia os bytes e o indicador de perda para uma fila de 50 blocos, sem escrever na saída nem esperar. Fila cheia ou estouro de entrada marcam `perda` no próximo bloco entregue. Se o fluxo termina sem pedido de encerramento, o processo entrega o que já está na fila e informa `falha_dispositivo_audio`.

Como defesa, o adapter compara o áudio recebido com o tempo decorrido desde o início. Quando o áudio passa de uma vez e meia o tempo decorrido mais 10 s, a via encerra com `audio_acima_do_tempo_real` e o processo é morto. A margem cobre a rajada da fila e do pipe.

Na abertura, o processo abre o dispositivo sem iniciá-lo, responde `aberta` e só inicia o fluxo ao ler a linha `iniciar` na entrada padrão. O fim da entrada padrão é o pedido de encerramento: o processo fecha o fluxo e termina. Se não terminar no prazo de encerramento (padrão de 2 s), o adapter o mata.

O processo recusa pedido fora dos limites da porta com `formato_invalido` antes de abrir o dispositivo. Um bloco lido incompleto segue apenas com os quadros inteiros, e a porta o interrompe por `bloco_de_captura_incompleto`. Saída inesperada do processo, quadro truncado, tipo desconhecido, comprimento acima do negociado ou bloco antes do início resultam em `captura_interrompida`. Falha ao executar o Python resulta em `backend_indisponivel`. A saída de erro do processo é descartada. Cancelar o sinal durante a descoberta ou a abertura mata o processo.

A composição comum da CLI e do terminal usa a descoberta, sem abrir fluxo, para o [vínculo da pessoa com a entrada do computador](../dominio/voz/vinculo-entrada-computador.md). As dependências Python estão em [requirements-captura.txt](../../../requirements-captura.txt).

## Captura multicanal simulada no M1

Uma fonte injetável da aplicação representa uma entrada fictícia com vias independentes. Cada início ou troca de mapeamento estabelece uma geração. A composição carrega o identificador do evento e os vínculos explícitos de via para pessoa, registrados no contexto do cenário. Uma via sem vínculo inequívoco não gera comando. O trecho e o vínculo ficam associados na fonte por um identificador opaco de uso único. O pedido de voz não informa pessoa, evento nem geração.

A fonte entrega um WAV mono completo por via, com sequência contígua iniciada em 1. O áudio permanece separado e é copiado antes de sair do contexto do emissor. O recorte não reúne blocos de dispositivos. Repetição ou salto da sequência indica descontinuidade. Perda, desconexão, fim da captura ou troca do vínculo invalidam a geração e cancelam resultados em andamento. Reconectar exige restabelecer explicitamente os vínculos. Um trecho conhecido de outra geração, já consumido ou sem origem verificável é recusado antes de transcrever.

A geração seguinte passa a valer antes de a fonte notificar o cancelamento da anterior. Se essa notificação provocar outra troca de vínculos, somente a troca mais recente pode publicar e entregar trechos.

O piloto usa a pessoa resolvida pela fonte e o sinal de validade da geração durante transcrição, interpretação e escrita. Sempre reavalia a ACL do alvo no executor. Um desfecho de recusa ou cancelamento entra no histórico do pedido, sem conteúdo de áudio ou texto. Um cancelamento após o envio de um quadro segue a regra de incerteza do controle da mesa. O fluxo simulado usa Jev injetado e mesa em loopback e prepara a validação da captura para T2.

## Referências para Ui24R

**Informado pelo usuário em 23/12/2026:** o envio da mesa ao USB DAW leva o sinal de cada entrada pós-ganho do pré e antes do processamento. Gate, compressor, EQ e outros filtros não chegam ao computador, e o sinal é praticamente o cru do microfone. Para a transcrição, a mesa permanece inalterada e o [condicionamento do trecho](adapters/parakeet.md#condicionamento-do-trecho-para-transcrição) ocorre em software, depois da captura.

**Pesquisa de 29/12/2026:** a [Harman confirma o ponto do sinal USB](https://help.harmanpro.com/ui-video-manual-series/how-to-set-up-the-ui24r-for-first-recording-with-a-daw-reaper-edition) e [recomenda o driver USB multicanal no Windows](https://help.harmanpro.com/en_US/ui24r-core-audio-compliance). A escolha de ASIO ou WASAPI define a via de acesso ao dispositivo; não garante aumento de nível. A [Microsoft documenta](https://learn.microsoft.com/windows-hardware/drivers/audio/audio-signal-processing-modes) modos e efeitos opcionais, dependentes do dispositivo e do driver; não há evidência de que os efeitos do Windows atuem sobre a captura ASIO multicanal desta mesa. Não alterar configurações do Windows ou da mesa automaticamente para tentar elevar o sinal.

O [manual local](../../referencias/Manual.pdf), seções 2.2 e 9.0.2, descreve a porta USB B DAW e interface 32×32. A [Harman informa](https://help.harmanpro.com/en_US/ui24r-multitrack-recording-with-a-daw) que, no envio ao computador, as vias 1–2 levam master L/R, 3–10 levam AUX 1–8 e as entradas começam na via 11, sem exigir patch de envio. O projeto mapeia as entradas físicas 19 e 20 para as vias 29 e 30, respectivamente, observadas no T2; as demais não foram medidas nesta instalação. A seleção USB DAW em Patching → Channels trata do retorno do computador para a mesa. O patch de canal lógico e a numeração apresentada pelo driver devem ser diferenciados da ordem de envio e conferidos quando necessários para estabelecer a origem.

A [Harman orienta usar o driver multicanal com ASIO no Windows](https://help.harmanpro.com/en_US/ui24r-multitrack-recording-with-a-daw), com seleção mono na DAW. Se o backend WASAPI expuser as duas vias em uma entrada de dois canais, o capturador precisa selecionar a posição dentro do par. O nome e o índice do dispositivo não comprovam o mapeamento observado. Com sinal isolado nas entradas físicas 19 e 20, confirmar a reação em cada via separadamente no T2.

No Windows, o diagnóstico `scripts/diagnostico-usb.js` solicita a biblioteca PortAudio com ASIO do `sounddevice` quando a medição usa `--api ASIO`. `--canais 29,30` seleciona as duas vias por número, a partir de 1, na ordem informada. O backend manda ao ASIO apenas essas vias. Nas outras APIs, o backend abre a entrada e seleciona as posições dentro do fluxo. `--canais` e `--canal` são mutuamente exclusivos. O diagnóstico usa a leitura bloqueante do PortAudio e por isso recusa medir ou capturar por Windows DirectSound e Windows WDM-KS, com o motivo `api_sem_leitura_bloqueante`. `--ao-vivo` mostra RMS por via no terminal, e `--salvar` guarda as métricas, sem áudio. [Instalação do sounddevice](https://python-sounddevice.readthedocs.io/en/latest/installation.html#asio-support) · [Seleção de canais ASIO](https://python-sounddevice.readthedocs.io/en/0.5.1/api/platform-specific-settings.html#sounddevice.AsioSettings).

A medição aceita `--mesa-ip` com IPv4 e `--mesa-canais` com a lista explícita dos canais de entrada da mesa (1 a 24), em conjunto. A seleção da mesa é independente da numeração USB. A biblioteca Soundcraft lê o mute de entrada na master e o fader linear de cada canal em duas conexões limitadas a 3 s de observação cada, uma antes e outra depois da medição. O JSON inclui `estado_mesa` com `formato` (`soundcraft.estado_canais_diagnostico.v1`), `antes` e `depois`. Cada leitura informa o resultado do transporte e do encerramento, além de `observacoes` com `canal`, `campo`, `situacao` e a última observação recebida, quando houver. Valores ausentes ficam desconhecidos; a leitura é histórica, com horário de recebimento por campo. Uma falha na mesa fica no relatório e não impede a medição USB. Nenhum endereço, áudio ou comando de controle fica no resultado.

O formato de gravação em mídia USB citado pelo manual não determina, por si só, o formato do fluxo USB DAW. O ponto do sinal em relação a ganho e processamento segue a informação acima; influência de mute e fader e existência de canais adicionais dependem de documentação específica e teste; não presumir que todos os sinais sejam secos ou pós-fader.

## Diagnóstico T2 até a transcrição

Use `scripts/diagnostico-t2.js` com autorização local explícita, dispositivo, backend, uma via USB iniciada em 1, duração de até 30 s e caminho do modelo Parakeet. O diagnóstico abre apenas a entrada de áudio, solicita uma via ao ASIO ou seleciona a posição no fluxo não ASIO e gera em memória um WAV mono PCM16 a 16 ou 48 kHz. Exige comprimento completo e descarta o trecho se houver perda, via indisponível, formato incorreto ou timeout.

Um processo filho executa o capturador. O WAV trafega somente por pipe limitado para a composição, que valida o vínculo dos metadados com o pedido e o entrega pela porta de transcrição ao modelo local. O JSON de diagnóstico identifica dispositivo, backend, via, formato e quadros e registra carga, captura e transcrição em intervalos distintos. O relatório conserva o estado do reconhecimento sem publicar áudio, texto ou diagnóstico bruto do processo. Silêncio é distinto de falha. A via USB informada permanece distinta da entrada física da mesa a que a sessão T2 a associar. A execução não usa Jev nem abre uma conexão de mesa.

## Roteiro de verificação física — não executado

Realizar fora de apresentação, com a pessoa responsável e alterações de mesa combinadas previamente. Não transmitir comandos de voz nem controlar a mesa durante a verificação de captura.

1. Registrar modelo e firmware, Windows, driver e versão, backend/biblioteca, dispositivo, taxa/formato negociados, porta USB usada, patch e estado relevante. Registrar a numeração de cada API e sua base, sem dados pessoais ou gravações desnecessárias.
2. Ligar um microfone a uma entrada física identificada; conferir seu canal de mesa e o caminho físico. Produzir sinal identificável apenas nessa fonte e observar as vias USB, inclusive as inesperadas. Registrar a via correspondente, possíveis duplicações e evidência. Não deduzir a identidade pelo nome.
3. Repetir com uma segunda fonte conhecida, primeiro isoladamente e depois simultaneamente. Conferir que as duas vias permanecem distinguíveis e não trocadas; registrar vazamento ou duplicação. Repetir com mute e com mudanças de fader/roteamento apenas quando cada alteração estiver combinada; restaurar o estado anterior.
4. Conferir, quando disponível, o comportamento após desconexão/reconexão USB, reinício e alterações de configuração, sem repetir ações anteriores. Identificar se houve mudança de índice ou formato e se a associação segue comprovável. Registrar falhas, indisponibilidade e diferenças por backend.
5. Para cada vínculo, registrar microfone/equipamento → porta física → canal/roteamento da mesa → via USB observada → entrada e canal do capturador → origem do evento. Só marcar utilizável para comandos depois de verificar a cadeia e o uso do equipamento no evento. Reter evidência, data e condições; falta de identidade estável ou alteração relevante invalida a confiança e exige nova verificação.

Critérios de aceite futuro: duas fontes identificadas permanecem separadas; formatos e numeração são registrados; perda e reconexão não atribuem nem executam comandos indevidos; um vínculo não verificável impede comandos; comportamento de mute e demais controles é documentado como observado. Um resultado em um firmware/driver não comprova outro. Testes automatizados futuros devem simular múltiplas vias, erros, cancelamento, perda de blocos, reconexão, mudança de índice e resultados tardios, sem mesa física.
