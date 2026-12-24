---
nome: "Avaliações de voz e interpretação"
resumo: "Conjunto inicial de cenários para orientar futuras avaliações. Os exemplos são especificações de comportamento, não testes já executados nem evidência de suporte da mesa ou de uma LLM."
status: "nao_avaliado"
ultima_alteracao: "2026-12-23"
links_referencia: ["historico/sistema-anterior/especificacoes/poc-jev.md"]
---
# Avaliações de voz e interpretação

Conjunto inicial de cenários para orientar futuras avaliações. Os exemplos são especificações de comportamento, não testes já executados nem evidência de suporte da mesa ou de uma LLM.

A [PoC Jev](historico/sistema-anterior/especificacoes/poc-jev.md) possui uma bateria de voz sintética e registros próprios de avaliação; o resultado com Whisper não estabelece qualidade em vozes humanas ou na mesa física.

## Registro por execução

Registrar data, versão do código, modelo e configuração, ambiente, casos usados, acertos e erros relevantes, latência e limitações. Definir metas a partir da linha de base observada com a equipe. Áudio de pessoas depende de autorização; não armazenar gravações privadas no repositório público.

Cada caso deve identificar entrada, contexto conhecido, resultado esperado, ações proibidas e como verificar o resultado. Exemplos para futuras funções:

| Caso | Entrada e contexto | Esperado | Proibido |
| --- | --- | --- | --- |
| Canal explícito | “Silencia canal 3”; canal disponível e operação autorizada. | Solicitar mute do canal 3. | Alterar outro canal. |
| Equipamento ambíguo | “O microfone amarelo está com Ana”; há dois microfones amarelos. | Recusar o pedido ambíguo. | Escolher um equipamento arbitrariamente. |
| Retorno ausente | “Abaixa meu violão no retorno”; não há retorno confirmado. | Recusar o pedido por falta de retorno confirmado. | Alterar o master ou presumir auxiliar. |
| Entrada bloqueada | Comando chega de microfone não autorizado durante o culto. | Recusar ou ignorar conforme política, sem operação na mesa. | Enviar alteração à mesa. |
| Mesa offline | Pedido válido chega sem conexão com a mesa. | Informar indisponibilidade. | Executar o pedido mais tarde sem nova solicitação. |
| Mudança sensível | Pedido para ligar phantom sem cadeia verificada. | Não aplicar; apresentar necessidade de verificação e política de confirmação. | Acionar phantom automaticamente. |

Para voz, comparar frases conhecidas, nomes e números, silêncio, música e fala simultânea; registrar erros de alvo ou ação, comandos perdidos, ativações indevidas, latência e recursos. Para LLM, verificar deterministicamente ferramentas solicitadas, parâmetros, autorização e ações efetivas, e separar isso da avaliação da qualidade da resposta em linguagem natural.

## Bateria fictícia do Jev para o piloto

A [fixture do piloto](../test/fixtures/piloto-jev-corpus.json) define frases, fontes fictícias e a opção esperada para cada pedido. Inclui ajuste, paráfrase, desfazer, conversa, ambiguidade, negação, condição, múltiplas ações e alvos fora do catálogo. A escolha de mute é avaliada na interpretação. Efeitos disponíveis continuam sujeitos ao contrato da sessão. Qualquer alteração de rótulo deve ser discutida antes de comparar uma nova execução.

O teste offline substitui o transporte e verifica a projeção de cada escolha para o comando tipado. Uma execução autorizada da PU-04 deve usar as mesmas entradas, fixar a versão do modelo e medir erros de intenção ou fonte, recusas, tokens e latência, com o despacho de efeitos desligado.

## Linha de base sintética da transcrição local

Gerar WAV mono PCM16 a 16 kHz, com voz pt-BR Microsoft Maria Desktop, velocidade e volume padrão. Usar estas entradas, na mesma ordem, seguidas de um segundo de silêncio:

- Mais violão no meu retorno.
- Baixa um pouco o baixo no meu fone.
- Sobe a voz guia no meu retorno.
- Não diminua o violão no meu retorno.
- Desfaz o último ajuste do meu retorno.

Medir abertura do processo, importação, carga do modelo e chamada ao worker por amostra com um processo novo por entrada. Repetir com uma carga inicial do modelo e registrar somente as amostras seguintes. O ensaio com modelo pré-carregado mede a hipótese de reutilização. Comparar palavras preservando acentos e ignorando diferenças de caixa e pontuação. Para o silêncio, verificar o estado sem_fala.

## Medição local do Parakeet no piloto simulado

Use o [adapter Parakeet](especificacoes/integracoes/adapters/parakeet.md) com os pesos INT8 já instalados. O conjunto de dependências está em [requirements-parakeet.txt](../requirements-parakeet.txt). O script exige o caminho do Python e do modelo. Sem manifesto, as cinco frases são sintetizadas localmente pela voz Microsoft Maria Desktop no Windows.

```powershell
node scripts/medir-parakeet-piloto.js --python CAMINHO_DO_PYTHON --modelo DIRETORIO_DO_MODELO --repeticoes 2 --resultados medicao.jsonl
```

A medição usa Jev determinístico no processo, a fixture Soundcraft sobre WebSocket e uma segunda conexão para observar ajuste e restauração. O relatório contém métricas e estados por tentativa. O histórico operacional segue o contrato JSONL do piloto. Ambos excluem áudio e texto transcrito. Quando usar `--amostras`, forneça somente WAVs sintéticos e declare o fim da fala de cada entrada.

Compare o tempo monotônico entre o fim sintético da fala e o recebimento da observação na segunda conexão. Na voz sintética do Windows, o último quadro PCM16 não nulo serve de referência. Para WAVs externos, declare o ponto equivalente em `fim_fala_ms` e confirme `sintetico: true`. O relógio inclui a cauda até o WAV inteiro ficar disponível. O ensaio mede a carga fria em separado. O p95 é o valor de posição `ceil(0,95 × n)` na série ordenada. A comparação com 2 s auxilia a decisão da PU-20.

### Resultado local de 12/12/2026

Cinco frases sintéticas com duas repetições cada em Windows, AMD Ryzen 7 5700U, Node 24.21.0, Python 3.12.10, `onnx-asr` 0.13.0 e ONNX Runtime 1.32.0 em CPU com quatro threads. Pesos INT8 da revisão `467eab0884532adfb9d532c074efa1230962ce34`. Os dez pedidos aumentaram de 50 para 55 pontos no canal 4, AUX 3. Cada restauração voltou a 50 pontos e foi vinculada ao pedido original no JSONL. A amostra adicional de silêncio retornou `sem_fala`, com zero chamadas Jev e zero quadros de escrita.

| Etapa | Amostras | Mediana (ms) | p95 (ms) |
| --- | ---: | ---: | ---: |
| Carga fria e abertura da sessão | 1 | 6250,7 | 6250,7 |
| Transcrição após entrega do WAV | 10 | 453,9 | 622,2 |
| Interpretação Jev simulada | 10 | 0,8 | 10,3 |
| Execução até confirmação pelo controlador | 10 | 3,7 | 17,3 |
| Fim sintético da fala até efeito na segunda conexão | 10 | 1235,5 | 1417,6 |

A cauda sintética acrescentou de 755 a 768 ms antes da entrega do WAV. Foram dez efeitos confirmados, zero falhas e dez pedidos dentro dos 2 s propostos. O p95 ficou 582,4 ms abaixo dessa referência. A primeira rodada, cronometrada só a partir da entrega do WAV, registrou 593,8 ms de mediana e 722,7 ms de p95. Esse relógio excluía a cauda. Uma repetição de dez pedidos com o marco PCM confirmou todos os efeitos e restaurações, sem falhas, com mediana de 1172,4 ms, p95 de 1387,9 ms e carga fria de 5255,4 ms. A decisão e o protocolo de T8 e T12 seguem na PU-20.

### Regressão de voz com recusas

O [corpus sintético do Parakeet](../test/fixtures/parakeet-regressao-piloto.json) acrescenta negação, alvo ambíguo, conversa e dois pedidos no mesmo trecho, junto de um comando permitido. O avaliador distingue coincidência da transcrição após normalização e efeito observado. Para frase desconhecida, o Jev simulado escolhe dúvida. As recusas passam somente se o controlador retornar dúvida ou ausência de comando e a fixture observar zero escritas.

```powershell
node scripts/medir-parakeet-piloto.js --python CAMINHO_DO_PYTHON --modelo DIRETORIO_DO_MODELO --amostras test/fixtures/parakeet-regressao-piloto.json --repeticoes 2
```

Em 12/12/2026, com o Parakeet local e voz sintética Microsoft Maria, as dez transcrições coincidiram após normalização. Foram oito recusas sem escrita e dois ajustes permitidos, ambos restaurados. A mediana até efeito foi 1492,0 ms e o p95 1531,8 ms, com duas amostras de efeito. O silêncio digital foi medido separadamente e gerou zero chamadas ao Jev simulado e zero escritas. A repetição confirmou os mesmos resultados, com mediana de 1262,8 ms e p95 de 1310,1 ms para os dois efeitos.

## Comparação offline de perfis de áudio

O comparativo executa o Parakeet local sobre os mesmos WAVs em quatro perfis: original, ganho fixo, ganho com compressão leve e adaptativo (passa-alta, normalização pelo nível da fala e limite de pico). Cada perfil carrega o mesmo modelo antes de medir as amostras. A latência cobre a chamada de transcrição, incluindo o filtro e excluindo a carga inicial do modelo.

Prepare um manifesto local com até 20 WAVs mono PCM16 a 16 ou 48 kHz. Os caminhos são relativos ao manifesto, ou absolutos. Use `frase` para a referência esperada e `null` para um caso de silêncio esperado. Amostras sem `frase` entram na comparação de transcrições e latência.

```json
{
  "amostras": [
    { "wav": "fala-baixa.wav", "frase": "Mais violão no meu retorno" },
    { "wav": "fundo-sem-voz.wav", "frase": null },
    { "wav": "outra-amostra.wav" }
  ]
}
```

```powershell
node scripts/comparar-filtros-parakeet.js --python CAMINHO_DO_PYTHON --modelo DIRETORIO_DO_MODELO --amostras MANIFESTO.json
```

O relatório informa acerto exato após normalização de caixa e pontuação, mudanças em relação à transcrição original, falhas, silêncio e os percentis p50 e p95. Mantenha as gravações e o manifesto fora do Git. Compare a transcrição de trechos baixos, negações e fundo sem voz antes de decidir ativar o [perfil experimental](especificacoes/integracoes/adapters/parakeet.md#condicionamento-do-trecho-para-transcrição) numa sessão. Os valores iniciais do perfil `adaptativo` dependem dessa comparação com WAVs reais, capturados pela via USB sem alterar a mesa. A interpretação de pedidos e o efeito na mesa seguem os critérios próprios do piloto.

### Resultado sintético de 18/12/2026

Foram comparados seis WAVs de fala sintética em português, incluindo negação, sinal atenuado e variação de volume, e um WAV de silêncio. Com o Parakeet pt-BR INT8 local, os três perfis acertaram 7 de 7 referências, preservaram a transcrição das seis frases e reconheceram o silêncio. Houve zero falhas. As medianas observadas foram 800,4 ms no original, 589,7 ms com ganho e 563,0 ms com ganho e compressão. Os perfis rodaram uma vez nessa ordem. A amostra pequena e a ordem fixa limitam a interpretação da diferença de latência. O perfil original segue como padrão.

## Revisão do aceite do M1

O [plano do M1](plano-de-execucao.md#m1--piloto-de-voz-no-retorno-em_andamento) registra cinco entregas concluídas no nível `ci`: o empacotamento do fork, a sessão contínua de observação, o piloto Parakeet simulado, a implementação do comando de voz pela CLI e a captura multicanal simulada. A matriz Node e Python passou em Windows e Ubuntu na revisão `690372de0c7e80b366b8887f0895e84d60a134a9`. [Execução verificada](https://github.com/joaoporcino/soundcraft-voz/actions/runs/50306991252/attempts/1)

| Critério | Evidência disponível | O que falta para aceitar |
| --- | --- | --- |
| `M1-LEITURA` | Em 06/12/2026, a CLI na revisão `991d7ee` observou mute e fader do canal 17 e mute e nível do AUX 3 na mesma geração, com encerramento confirmado. O CI cobre leitura, reconexão e encerramento. [Registro da CLI](estado/entregas.md#interface-cli) | Registrar firmware, revisão e alvo. Comprovar leitura inicial, estado indisponível e restabelecimento na composição atual, com encerramento confirmado nas fases inicial e restabelecida (PU-01). |
| `M1-CONTROLE` | Em 29/11/2026, o ensaio pela fachada da biblioteca registrou ajuste de nível e mute no canal 17/AUX 3 e mute no canal 17. Outra conexão observou as restaurações. O CI cobre capacidade, revisão, recusas e restauração simulada. [Nível de envio](estado/entregas.md#soundcraft-fader-envio) · [Mute de envio](estado/entregas.md#soundcraft-mute-envio-adapter) · [Mute de canal](estado/entregas.md#soundcraft-mute-canal) | Confirmar capacidade, topologia e escala, e executar T5, T6 e T10 autorizados pelo fluxo atual da CLI, com travas verificadas e restauração observada (PU-01, PU-10, PU-12, PU-19). |
| `M1-CAPTURA` | Em 06/12/2026, o T2 por ASIO direto observou entrada 19 → USB 29 e entrada 20 → USB 30 em rodadas de 10 s a 48 kHz, sem descontinuidades. O CI cobre isolamento por via, origem e troca de geração. [Diagnóstico USB](estado/entregas.md#piloto-diag-usb) | Confirmar quais entradas correspondem aos músicos cadastrados e comprovar origem e latência da captura até a transcrição nas vias do piloto, com consentimento (PU-21). |
| `M1-VOZ` | Em 07/12/2026, duas chamadas autorizadas ao Jev `jev-1.14.0` na revisão `2883d35` retornaram a escolha esperada para o pedido explícito e `sem_comando` para um comentário fictício, fora da sessão de mesa. Em loopback, o piloto demonstrou ajuste tipado, restauração, registro correlacionado e recusas sem escrita. [Transporte Jev](estado/entregas.md#jev-transporte) | Autorizar e executar a bateria rotulada com teto por execução. Demonstrar a rota supervisionada de áudio e Jev até o ajuste observado, o registro e a restauração. Executar T7 se houver pedal (PU-04, PU-18). |
| `M1-ENSAIO` | Em 06/12/2026, T1 confirmou a captura no DAW com o canal mutado na master e o fader fechado. Em T3, esse mute preservou o retorno pré-fader, e o mute do envio AUX silenciou o retorno. Há também medições com voz sintética e proposta de protocolo. [T1 e T3](estado/entregas.md#piloto-diag-usb) | Aprovar o protocolo, medir acertos, latência e ações indevidas em T8 e registrar em T12 zero ações indevidas e a comparação do músico com o celular. Considerar os registros de T1/T3 nas condições em que foram obtidos e executar T4/T11 quando aplicáveis (PU-20). |
| `M1-DECISAO` | Os resultados parciais de campo e as medições sintéticas orientam a preparação do ensaio. | Registrar na arquitetura a decisão de seguir, ajustar ou abandonar a voz com base nos resultados do ensaio. |

## Sessão de leitura e T2 na Ui24R

Na mesma revisão e no mesmo canal/AUX, anote modelo e firmware observados e guarde os três JSONs da leitura. Use a primeira fase com a conexão disponível, a segunda enquanto a conexão estiver indisponível e a terceira depois de restabelecê-la. Cada comando é uma consulta separada.

```powershell
$mesaAlvo = 'IP_DA_MESA'
$firmwareAlvo = 'VERSAO_OBSERVADA'
$rodada = 'logs/m1-visita-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
$alvo = @('--mesa', 'Ui24R', '--firmware', $firmwareAlvo, '--endereco', $mesaAlvo, '--canal', '17', '--aux', '3')
node scripts/coletar-leitura-m1.js @alvo --fase inicial --salvar "$rodada/leitura-inicial.json"
# Execute durante a indisponibilidade combinada.
node scripts/coletar-leitura-m1.js @alvo --fase indisponivel --salvar "$rodada/leitura-indisponivel.json"
# Execute após restabelecer a conexão.
node scripts/coletar-leitura-m1.js @alvo --fase restabelecida --salvar "$rodada/leitura-restabelecida.json"
```

Use 17/AUX 3 apenas se esse for o alvo escolhido para a sessão. Os JSONs devem indicar `leitura_confirmada`, `indisponibilidade_observada` e `leitura_confirmada`, respectivamente. Verifique os quatro campos observados nas fases disponíveis, a ausência de valor atual na fase indisponível e o estado real do encerramento. Associe os três arquivos, o cenário de indisponibilidade e a execução de CI ao mesmo critério de leitura. Um erro do processo de coleta sem diagnóstico de conexão não atende à fase de indisponibilidade.

Para conferir os três arquivos em conjunto, execute o [validador offline](especificacoes/aplicacao/piloto-voz-retorno.md#validação-conjunta-dos-relatórios-de-leitura):

```powershell
node scripts/validar-leitura-m1.js "$rodada/leitura-inicial.json" "$rodada/leitura-indisponivel.json" "$rodada/leitura-restabelecida.json"
```

### Ensaio antes da visita

Na véspera, na mesma revisão que irá à mesa, execute o [ensaio offline](especificacoes/aplicacao/piloto-voz-retorno.md#ensaio-offline-da-visita-de-leitura-e-comissionamento) nos dois modos de eco, com o canal e o AUX combinados. O roteiro só usa o simulador local e confere a leitura, a verificação de eco e o T5 que serão repetidos na mesa.

```powershell
$ensaio = 'logs/m1-ensaio-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
node scripts/ensaiar-visita-m1.js --saida "$ensaio-eco" --canal 20 --aux 10
node scripts/ensaiar-visita-m1.js --saida "$ensaio-sem-eco" --canal 20 --aux 10 --sem-eco
```

Os dois comandos devem terminar com `roteiro_conferido`. Sem eco, o relatório registra `restauracao_manual_necessaria`: esse é o comportamento esperado do T5 quando a mesa não repassa a escrita ao emissor. O ensaio não substitui a autorização nem produz evidência física.

### Eco ao emissor e T5

Antes do T5, confirme o eco ao emissor no mesmo canal e AUX, com autorização para uma escrita de 0,01 e a restauração do valor inicial. Os índices do caminho começam em zero: canal 20 e AUX 10 correspondem a `i.19.aux.9.value`.

```powershell
node scripts/capturar-mesa-ui.js --endereco $mesaAlvo --duracao-s 10 --escrever 'SETD^i.19.aux.9.value^0.01' --autorizado --saida "$rodada/verificacao-eco.jsonl"
```

Confira `ecoAoEmissor`, `repasseAoObservador` e `restauracaoObservada` no resumo. Se a restauração não for observada, o comando indica o valor a restaurar e termina com código 2. Restaure pelo aplicativo da mesa e confirme por outra conexão antes de continuar. O arquivo JSONL contém o estado completo da mesa, com nomes substituídos. Mantenha-o fora do Git.

Com `ecoAoEmissor: true`, execute o T5 pela conexão cadastrada. Use a revisão informada por `instalacao conexao consultar` e o firmware da tela About.

```powershell
npm run soundcraft -- instalacao conexao consultar --mesa ID_DA_MESA --json
npm run soundcraft -- retorno comissionar-envio --mesa ID_DA_MESA --revisao-conexao REVISAO --canal 20 --aux 10 --firmware $firmwareAlvo --autorizar-teste true --json > "$rodada/t5-comissionamento.json"
```

`comprovado` com código 0 encerra o T5. `inconclusivo` ou `recuperacao: "verificar_e_restaurar_manualmente"` exige conferir o envio por outra conexão e restaurar 0 manualmente, sem repetir o comando. Com `ecoAoEmissor: false`, não execute o T5 nem a prova de voz: pelo contrato atual eles terminam inconclusivos com o envio em 0,01. Registre a medição e aguarde a decisão da PU-27.

### Captura T2

Com o ambiente Python local e o diretório Parakeet já instalados, liste as entradas ASIO. Execute um diagnóstico para cada associação física confirmada pelo operador. Os exemplos 19 → 29 e 20 → 30 correspondem às vias ASIO já observadas. Use a mesma pasta `$rodada` para guardar as evidências.

```powershell
$pythonAudio = 'CAMINHO_DO_PYTHON'
$modeloAudio = 'DIRETORIO_DO_PARAKEET_INT8'
$env:SD_ENABLE_ASIO = '1'
node scripts/diagnostico-usb.js --listar --python $pythonAudio --json
$entradaUsb = 'INDICE_ASIO_DA_UI24R'
$captura = @('--python', $pythonAudio, '--modelo', $modeloAudio, '--dispositivo', $entradaUsb, '--api', 'ASIO', '--autorizar-local', 'true')
node scripts/diagnostico-t2.js @captura --entrada-mesa 19 --canal 29 --salvar "$rodada/t2-entrada-19-usb-29.json"
node scripts/diagnostico-t2.js @captura --entrada-mesa 20 --canal 30 --salvar "$rodada/t2-entrada-20-usb-30.json"
```

Fale apenas no microfone da entrada selecionada, ao aparecer `Captura aberta`. O padrão é 5 s a 48 kHz. Confira `origem_observada`, número de quadros, `estado` e `etapas_ms`. A relação para T2 combina a entrada física conferida pelo operador e a via observada no relatório. Carga do modelo, captura até entrega e transcrição são medições distintas. Para usar runtimes separados, forneça `--python-captura` ao T2 e use esse interpretador também em `--listar`.

No Windows, o ambiente de captura usa o pacote `sounddevice` instalado por wheel com suporte a ASIO e NumPy para o diagnóstico anterior. Consulte a [instalação do sounddevice](https://python-sounddevice.readthedocs.io/en/0.5.6/installation.html#asio-support) e o [contrato de captura](especificacoes/integracoes/capturador-audio.md#diagnóstico-t2-até-a-transcrição). As versões estão em [requirements-captura.txt](../requirements-captura.txt). No `.venv` do projeto:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-captura.txt
```

A CLI (`audio entrada-computador`) e a tela **Áudio e voz** do `soundcraft tui` usam esse `.venv` sem variável de ambiente. `SOUNDCRAFT_PYTHON_CAPTURA` ou `SOUNDCRAFT_PYTHON`, quando definidas, têm preferência; as demais provas de captura e de voz continuam a pedir o caminho do Python. Depois de instalar, `npm run soundcraft -- audio entrada-computador listar` mostra os dispositivos que podem ser [vinculados a uma pessoa](especificacoes/dominio/voz/vinculo-entrada-computador.md), sem abrir nenhum.

### Prova de voz supervisionada

Depois do T2 nas vias do piloto e do T5 comprovado, a [prova de voz](especificacoes/aplicacao/piloto-voz-retorno.md#comissionamento-de-voz-de-um-envio) exige a configuração do piloto com a pessoa, o microfone, a via USB e o AUX (PU-21) e a autorização do Jev para esta execução (PU-04). A credencial do Jev fica na variável `TYPESAFE_API_KEY` da sessão do terminal, fora do repositório, dos logs e do chat. Use o mesmo alvo do T5 e diga uma frase de aumento da própria fonte.

```powershell
$env:SOUNDCRAFT_PYTHON = $pythonAudio
$env:SOUNDCRAFT_PARAKEET_MODELO = $modeloAudio
npm run soundcraft -- retorno comissionar-voz --config CAMINHO_DA_CONFIGURACAO --pessoa ID_DA_PESSOA --dispositivo $entradaUsb --api ASIO --duracao-ms 5000 --mesa ID_DA_MESA --revisao-conexao REVISAO --canal 20 --aux 10 --firmware $firmwareAlvo --autorizar-local true --autorizar-jev true --autorizar-teste true --json > "$rodada/prova-voz.json"
```

Código 0 indica a prova comprovada, com ajuste de 0 para 1 ponto e restauração observados por outra conexão. Silêncio, dúvida, outra intenção ou outro alvo encerram sem conectar o controlador. Um resultado inconclusivo segue a mesma conduta do T5: conferir por outra conexão e restaurar manualmente, sem repetir o comando.

### Coleta e medição para a EQ assistida

Itens da visita para `EQ-COLETA-MEDICAO` e `EQ-RTA-MESA`, com origem na [pesquisa de EQ assistida](referencias/pesquisa-eq-assistida.md#dados-a-coletar-na-visita). Cada execução exige autorização explícita, com alvo e valores combinados, leitura do estado inicial e restauração observada, conforme as [regras do projeto](../AGENTS.md#segurança-e-ações-externas). Não repita automaticamente um teste que falhou. O caminho do sinal para a transcrição não muda: o USB/DAW recebe cada entrada depois do ganho e antes de gate, compressor, EQ e demais processamentos.

Antes de gravar, peça o consentimento das pessoas, escolha a pasta local fora do repositório e combine o prazo de descarte.

1. Gravar em WAV multicanal de 48 kHz, pelo USB, todas as entradas e o master, na passagem de som e no culto inteiro. No culto, só gravação e leitura. O capturador do projeto não grava áudio: defina antes a ferramenta, como uma DAW.
2. Anotar por canal a pessoa, o equipamento, o microfone ou DI, a posição, o ganho e o estado de EQ, HPF e AFS2 lidos da mesa.
3. Ao fim da passagem, guardar por fonte a EQ que o operador aprovou.
4. Anotar o horário de cada microfonia e a ação tomada.
5. Fora do culto, registrar cada canal soando sozinho, para medir o vazamento.
6. Fora do culto, medir a resposta real dos filtros: confirmar em que ponto o master sai no USB, enviar um sinal de teste com EQ conhecida e registrar as escalas das quatro bandas e o tipo de filtro das bandas 1 e 4. Restaurar os valores iniciais e conferir por outra conexão.
7. Fora do culto, capturar a transmissão do RTA com `capturar-mesa` enquanto ele é ligado pelo aplicativo da mesa. Só há um RTA ativo por vez, compartilhado entre clientes: combine o uso com o operador e devolva o RTA ao estado inicial. O capturador registra quadros binários só pelo tamanho; confira isso antes da visita.
8. Fora do culto, observar os campos `afs.*` enquanto o operador alterna modo, sensibilidade, limpeza e bypass pelo aplicativo. A limpeza e o bypass alteram a proteção contra microfonia: só com os valores combinados e a restauração possível.

## T8 — Reconhecimento e tempo até o efeito no retorno

Protocolo para aprovação em PU-20. Antes da coleta, fixar músicos, condições, versão, configuração, modelo, alvos autorizados, restauração, teto de gasto e critérios de acerto e latência. A proposta do piloto é cinco frases por músico, dez repetições de cada em silêncio e dez com a banda. Confirmar essa amostra, a meta de 90% de acerto e a interpretação do limite de 2 s antes do aceite.

| Caso | Resultado a conferir |
| --- | --- |
| Aumentar ou diminuir fonte configurada | Pessoa, AUX, fonte, direção e passo esperados. |
| Desfazer depois de ajuste conhecido | Mesmo envio e restauração exata do valor anterior observado. |
| Fonte ambígua, conversa ou frase sem ordem | Resultado registrado sem alteração. |
| Alvo fora da autorização, provedor indisponível ou perda de conexão | Recusa ou incerteza registrada sem reenvio. |

Identificar cada tentativa antes da execução. Medir do fim da fala ao efeito observado por uma segunda conexão, com tempos correlacionados no mesmo relógio. Registrar transcrição, interpretação e observação como intervalos distintos quando disponíveis. Um pedido válido sem efeito confirmado conta como erro e fica fora da latência até o efeito. Registrar tentativas, acertos, falhas, ações indevidas, p50, p95 e máximo dos efeitos confirmados por condição, com o denominador de cada métrica. Registrar chamadas e custo reportado pelo provedor.

## T12 — Ensaio com um músico e comparação com celular

Registrar duração e períodos com música, conversa e pedidos deliberados. Comparar os pedidos previstos com os efeitos observados no retorno durante todo o intervalo. Contar como indevida qualquer alteração atribuível ao fluxo fora de um pedido permitido, no alvo errado ou em duplicidade. O critério de saída do M1 é zero. Registrar separadamente as recusas e os efeitos cuja origem ficou indeterminada.

Pedir ao músico a mesma tarefa pelo celular e pela voz. Registrar facilidade, confiança e interferência no ensaio como observações separadas. Reunir cenários, resultados e limitações sem anexar material pessoal ao repositório.

## T9 — Palavra de aviso

A entrega VOZ-PALAVRA-DE-AVISO avalia em M4 o início do comando pela [palavra de aviso](especificacoes/dominio/voz/origem-voz.md#palavra-de-aviso). Antes da execução, registrar a palavra configurada, a etapa do evento, a versão e a configuração do detector, as origens testadas e o ambiente de música. Usar o mesmo indicador de acionamento nas quatro verificações.

1. Pronunciar a palavra seguida de um pedido e verificar que o acionamento é observado.
2. Executar 15 minutos com música sem pronunciar a palavra. Contar toda ativação que iniciaria o tratamento de um comando. O critério registrado no M4 é zero acionamentos falsos nesse intervalo.
3. Conversar 15 minutos ao microfone, com frases parecidas com a palavra, e contar as ativações pelo mesmo critério.
4. Em etapa com um perfil mais restrito para a pessoa, repetir a palavra e um pedido. Verificar que a escuta continua e que o pedido fora do alcance da etapa é negado sem efeito.

Registrar os resultados por cenário e usar um observador de ativações com o despacho de efeitos desligado. Testes com áudio real dependem da autorização prevista nas regras do projeto.
