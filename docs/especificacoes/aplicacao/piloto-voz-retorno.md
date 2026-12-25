---
nome: "Piloto de voz no retorno"
resumo: "Piloto incremental: leitura e controle de envio, captura, transcrição e ajuste de retorno por voz; acionamento e supressão de fala são avaliados durante o piloto."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../estado/README.md", "../../arquitetura.md", "../integracoes/adapters/soundcraft-ui.md", "../integracoes/adapters/parakeet.md", "../../referencias/soundcraft-ui-biblioteca-7.0.3.md", "../../referencias/Manual.pdf"]
---
## Situação atual

- Entregas: VOZ-LOOP-HARNESS, PILOTO-VOZ-CLI, PILOTO-CAPTURA-MULTICANAL-SIMULADA, PILOTO-DIAG-USB, PILOTO-DIAG-PEDAL, PILOTO-CONFIG, APP-COMPOSICAO, INTERFACE-CLI, MESA-CAPACIDADE, PILOTO-TRAVAS, TRANSCRICAO-PORTA, JEV-TRANSPORTE, LLM-PROVEDOR-REAL, PILOTO-INTERPRETADOR, PILOTO-CAPTURA-PEDAL, PILOTO-MUTE-FALA, PILOTO-REGISTRO, PILOTO-AVALIACAO-ENSAIO, PILOTO-PARAKEET-SIMULADO, PILOTO-ENSAIO-VISITA

# Piloto de voz no retorno

## Objetivo

Validar primeiro a leitura e o controle de um envio pela CLI, depois a captura e a transcrição, e por fim se **um músico consegue ajustar o próprio retorno por voz durante o ensaio**, com acerto e tempo de resposta aceitáveis e sem efeitos indevidos. É o marco M1 do [estado](../../estado/README.md). O resultado decide se M2 a M4 seguem como planejados.

## Escopo

- Até dois músicos configurados; cada um ajusta **somente o próprio AUX de retorno**.
- Captura pelo USB da Ui24R; pedal de push-to-talk é uma opção de acionamento a avaliar após a captura inicial.
- Transcrição local com motor a escolher e **interpretação de toda frase pelo Jev**, que escolhe uma opção do catálogo do piloto. A aplicação valida a escolha e aplica as travas antes de qualquer efeito.
- Execução pelos adapters existentes: fader e mute de envio, com escopo verificado e observação da mesa.
- Configuração em arquivo; sem banco.
- CLI para operar e diagnosticar sem voz.

Fora de escopo: interpretação local sem LLM, outros provedores, ACL por perfis, eventos e etapas, banco SQLite em arquivo, resposta falada, palavra de comando (vai para M4), outros controles além de nível e mute de envio, mais de uma mesa, instalador. Limitar e verificar o acesso aos alvos configurados continua obrigatório no piloto.

## Configuração

Arquivo local fora do Git (`piloto.config.json`, caminho informado à CLI). Valores numéricos de nível usam a **escala normalizada provisória 0–100**, mapeada linearmente para a faixa 0..1 da biblioteca; a relação com dB não está estabelecida (PU-12) e os valores do piloto são combinados com o técnico.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "piloto.configuracao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/piloto-voz-retorno.md",
  "campos": [
    { "nome": "mesa", "tipo": "objeto", "restricoes": "obrigatório", "campos": [
      { "nome": "endereco", "tipo": "texto", "restricoes": "obrigatório; IP ou nome da Ui24R na rede local; não é segredo, mas não vai para o Git" },
      { "nome": "biblioteca", "tipo": "texto", "restricoes": "obrigatório; valores: fork-fixado, 7.0.3; padrão do piloto: fork-fixado" }
    ] },
    { "nome": "pessoas", "tipo": "lista", "restricoes": "obrigatório; 1 a 2 itens; id único", "campos": [
      { "nome": "id", "tipo": "identificador", "restricoes": "obrigatório; minúsculas e hífen; único" },
      { "nome": "nome", "tipo": "texto", "restricoes": "obrigatório" },
      { "nome": "canal_microfone", "tipo": "inteiro", "restricoes": "opcional para controle pela CLI; obrigatório antes da captura de voz; canal de entrada da mesa (1–24) do microfone da pessoa" },
      { "nome": "canal_usb", "tipo": "inteiro", "restricoes": "opcional para controle pela CLI; obrigatório antes da captura de voz; canal de captura USB correspondente, confirmado no teste T2" },
      { "nome": "aux_retorno", "tipo": "inteiro", "restricoes": "obrigatório; AUX (1–10) do retorno da pessoa; único entre pessoas" },
      { "nome": "pedal", "tipo": "objeto", "restricoes": "opcional; obrigatório se o acionamento por pedal for adotado", "campos": [
        { "nome": "tipo", "tipo": "texto", "restricoes": "obrigatório; valores: hid, midi" },
        { "nome": "identificador", "tipo": "texto", "restricoes": "obrigatório; identificação do aparelho (caminho HID, nome do dispositivo MIDI) e, se necessário, tecla, canal ou CC; único entre pessoas" }
      ] }
    ] },
    { "nome": "fontes", "tipo": "lista", "restricoes": "obrigatório; canais que podem ser ajustados no retorno", "campos": [
      { "nome": "canal", "tipo": "inteiro", "restricoes": "obrigatório; canal de entrada (1–24); único" },
      { "nome": "nomes", "tipo": "lista de texto", "restricoes": "obrigatório; nome e sinônimos falados (ex.: violão, viola); sem repetição entre fontes, após normalizar acentos e caixa" }
    ] },
    { "nome": "travas", "tipo": "objeto", "restricoes": "obrigatório", "campos": [
      { "nome": "passo", "tipo": "inteiro", "restricoes": "obrigatório; pontos por comando simples; provisório: 5" },
      { "nome": "passo_maximo", "tipo": "inteiro", "restricoes": "obrigatório; limite absoluto de variação por comando; provisório: 10" },
      { "nome": "teto", "tipo": "inteiro", "restricoes": "obrigatório; nível máximo de qualquer envio no retorno; combinado com o técnico" },
      { "nome": "comandos_por_minuto", "tipo": "inteiro", "restricoes": "obrigatório; por pessoa; provisório: 6" },
      { "nome": "duracao_maxima_fala_ms", "tipo": "inteiro", "restricoes": "obrigatório; limite de duração da captura; provisório: 8000" }
    ] },
    { "nome": "transcricao", "tipo": "objeto", "restricoes": "opcional para controle pela CLI; obrigatório antes de transcrever", "campos": [
      { "nome": "modelo", "tipo": "texto", "restricoes": "obrigatório; identificador do modelo local escolhido pela avaliação de transcritores antes do ensaio T8" }
    ] },
    { "nome": "registro", "tipo": "objeto", "restricoes": "obrigatório", "campos": [
      { "nome": "guardar_texto", "tipo": "booleano", "restricoes": "obrigatório; false no recorte do piloto" }
    ] }
  ],
  "limitacoes": ["Escala 0–100 linear e valores das travas são provisórios até PU-12 e o teste T10"]
}
```

## Comandos

Toda frase vai ao Jev pelo [transporte Jev](../integracoes/adapters/jev.md), sem interpretação local alternativa (decisão do usuário de 09/12/2026). O pedido leva a frase e o catálogo da pessoa associada à captura: uma opção por intenção e fonte configurada, mais `desfazer`, `sem_comando` e `duvida`. A fonte é identificada pelos `nomes` configurados; o retorno é sempre o `aux_retorno` da pessoa. O contexto enviado segue a PU-03. O acionamento permanece em decisão.

| Intenção | Exemplos | Efeito |
| --- | --- | --- |
| `AUMENTAR` | "mais violão", "aumenta o violão no meu retorno", "sobe a voz" | Nível do envio fonte → AUX da pessoa: + `passo` |
| `DIMINUIR` | "menos baixo", "abaixa o baixo", "diminui o teclado" | − `passo` |
| `MUTAR` / `DESMUTAR` | "tira o violão", "muta o violão" / "volta o violão", "desmuta o violão" | Mute do envio fonte → AUX da pessoa |
| `DESFAZER` | "desfaz", "volta como estava" | Restaura o valor observado antes do último comando da mesma pessoa |

Regras:

- Uma frase, uma opção. `sem_comando`, `duvida`, opção fora do catálogo da pessoa, resposta inválida, falha ou indisponibilidade do provedor e falta de autorização: **não executa** e registra o motivo. Uma tentativa por frase, sem reenvio nem troca de provedor.
- Uma escolha de comando ainda passa pela [guarda local da frase](#guarda-local-da-frase), que pode convertê-la em `duvida`.
- A escolha do Jev só seleciona intenção e fonte. Pessoa, canal, AUX, `passo` e teto vêm da configuração; a aplicação nunca usa alvo ou valor vindo da resposta.
- Antes de emitir: conexão aberta, observação atual do envio, escopo verificado (vínculo estéreo e modo AUX), limite de comandos por minuto, `teto` e `passo_maximo`. Valor resultante acima do teto: não executa.
- Sem confirmação adicional (decisão de arquitetura). Resultado reportado na CLI e no registro, distinguindo enviado, observado e desconhecido.

### Catálogo da pessoa e escolha pelo Jev

O caso de uso monta o catálogo determinístico a partir da configuração e mantém a associação entre cada opção e o comando tipado. A porta de escolha recebe a frase, instruções e critérios das opções, e devolve o ID escolhido. A composição liga essa porta ao [adapter Jev](../integracoes/adapters/jev.md#escolha-de-comando-no-piloto) e configura transporte e prazo. O caso de uso resolve o ID no próprio catálogo. A conversão do comando em ajuste e as travas pertencem à sessão de controle.

- **Pedido.** Uma pergunta Choice `comando`. `state` contém só `{ "pedido": <frase> }`. As opções são `<intenção>_<canal>` para `aumentar`, `diminuir`, `mutar` e `desmutar` em cada fonte configurada, mais `desfazer`, `sem_comando` e `duvida`. O critério de cada opção de fonte cita os `nomes` configurados. O nome da pessoa, o endereço da mesa e os canais de microfone e USB não são enviados.
- **Antes de chamar.** Frase vazia, pessoa fora da configuração, configuração inválida ou falta de autorização do envio ao provedor encerram sem chamada.
- **Transporte.** Uma tentativa com o prazo informado pelo chamador e cancelamento. O modelo é `jev-latest` e o endpoint é `https://api.typesafe.ai/v1/systemone` até a conclusão da PU-04. O limite de 16 KiB vale para o pedido e para a resposta.
- **Resposta.** Só a escolha de uma opção do catálogo enviado é aceita; a pessoa e o canal do comando vêm da configuração. Resposta recebida depois do cancelamento é descartada.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "piloto.escolha_comando_resultado",
  "estado": "proposto",
  "fonte": "docs/especificacoes/aplicacao/piloto-voz-retorno.md",
  "campos": [
    { "nome": "estado", "tipo": "texto", "restricoes": "obrigatório; valores: comando, sem_comando, duvida, frase_vazia, pessoa_desconhecida, configuracao_invalida, provedor_nao_autorizado, falha_provedor, cancelado" },
    { "nome": "motivo", "tipo": "texto", "restricoes": "presente somente quando estado = duvida vem da guarda local da frase; valores: negacao_na_frase, pedido_composto" },
    { "nome": "comando", "tipo": "objeto", "restricoes": "presente somente quando estado = comando", "campos": [
      { "nome": "intencao", "tipo": "texto", "restricoes": "obrigatório; valores: aumentar, diminuir, mutar, desmutar, desfazer" },
      { "nome": "pessoa", "tipo": "identificador", "restricoes": "obrigatório; id da pessoa na configuração" },
      { "nome": "fonte", "tipo": "inteiro", "restricoes": "obrigatório, exceto em desfazer; canal configurado (1–24)" }
    ] }
  ],
  "limitacoes": ["falha_provedor agrupa resposta inválida, opção fora do catálogo, prazo, HTTP e rede, como o transporte atual"]
}
```

### Guarda local da frase

No teste real autorizado de 23/12/2026 (`jev-1.14.0`, frases fictícias), "Não diminua o violão no meu retorno" virou `aumentar_4`, o efeito oposto, e "aumenta o violão e diminui o baixo" virou só `aumentar_4`, parte do pedido. Por isso o caso de uso aplica uma guarda determinística, sem adapter, sobre a frase transcrita quando o Jev devolve um comando. A frase é comparada sem distinguir caixa nem acentos.

| Motivo | A frase tem |
| --- | --- |
| `negacao_na_frase` | "não", "nem", "nunca" ou "jamais" em qualquer posição |
| `pedido_composto` | conjunção "e" ou "ou"; dois trechos com ação separados por pontuação, "depois", "também", "então" ou "mas" (um trecho só de intensificador ou cortesia, como "mais um pouco", "um pouquinho", "só um pouco" ou "por favor", não conta); artigo logo após um desses separadores; ou nomes de duas fontes configuradas |

Nos dois casos o desfecho é `duvida` com o `motivo`, sem efeito e sem conectar o controlador, e o motivo segue para o registro. "é" acentuado não conta como conjunção. A guarda erra para o lado da recusa: "Não, aumenta o violão" e "Não estou ouvindo o baixo" viram dúvida. Ela não lê negação sem essas palavras nem um segundo alvo não configurado citado sem artigo ou conjunção. Não há limiar de `confidence` ou de margem; os valores dependem de decisão do usuário. `sem_comando` e `duvida` do Jev não mudam.

A guarda é transitória e vale só para a escolha no catálogo do piloto. Ela sai quando a voz migrar para o [loop de interpretação com Jev](../harness-interpretacao.md#loop-de-interpretação-com-jev) (VOZ-LOOP-HARNESS), que deixa ao Jev a interpretação de negações, condições e cobertura do plano.

### Transição para o loop do harness

O [pedido de voz pelo laço](casos/voz/executar-pedido-pelo-laco.md) já existe em simulação, por seleção da composição.

**Decisão do usuário (23/12/2026), contrato proposto:** a voz usa o [mesmo loop do texto](../harness-interpretacao.md#voz-e-texto-no-mesmo-loop). O catálogo da pessoa descrito acima é o comportamento em uso e será aposentado.

| Hoje | No loop |
| --- | --- |
| Uma pergunta com uma opção por intenção e fonte. | Operação primeiro e argumentos depois, até `fim`. |
| `aumentar_<canal>` e `diminuir_<canal>`. | `ajustar_nivel` com `destino`, `canal` e `variacao` ou `valor`. |
| `mutar_<canal>` e `desmutar_<canal>`. | `definir_mute`, quando a sessão executar o mute de envio. |
| `desfazer`. | `desfazer_ajuste`. |
| `sem_comando` e `duvida`. | `fim` com plano vazio e `duvida`. |
| Só o próprio AUX, por configuração. | Destinos e canais concedidos pela ACL. No M1, a ACL do músico concede o próprio AUX. |
| Uma frase, uma ação, uma chamada. | Várias ações em ordem, 2N + 1 chamadas. |

### Origem da mesa e dos alvos na voz

Cada execução usa uma única fonte. `retorno testar-voz`, `retorno comissionar-voz` e a [simulação do residente](casos/voz/escutar-palavra-de-aviso.md#simulação-na-cli) com `--config` usam o arquivo do piloto, com as mesmas verificações de divergência. Sem `--config`, o residente usa os cadastros e dispensa a busca e a leitura do arquivo, inclusive para pedidos de cadastro.

A mesa é a ativa com conexão cadastrada em `conexaoMesa` pelo adapter `fork-fixado`. Sem conexão elegível, `mesa_sem_conexao`. Com mais de uma, `mesa_ambigua` até indicar `--mesa ID`. A simulação exige loopback antes da captura. A [entrada da pessoa](casos/voz/resolver-entrada-da-pessoa.md) identifica quem fala. O [laço](casos/voz/executar-pedido-pelo-laco.md) lê os canais e retornos a cada pedido junto com a ACL.

Sem o arquivo, o residente confere antes de interpretar cada pedido e antes de cada escrita do lote que a mesa continua ativa e que o adapter, o endereço e a revisão da conexão são os do início. Se a conferência falhar, recusa com `conexao_alterada` sem escrever em nenhum endereço. O novo endereço vale ao reiniciar.

### Impacto nas provas do M1 e ordem

1. A visita de campo (leitura, verificação de eco e T5) não usa o Jev e segue o [roteiro](../../avaliacoes.md#sessão-de-leitura-e-t2-na-ui24r) sem mudança.
2. A prova de voz da visita usa `comissionar-voz` com o catálogo atual, que continua o padrão. O loop entra ao lado, por seleção explícita, sem alterar argumentos nem resultado dos comandos do roteiro.
3. Depois da visita, o loop vira o padrão de `testar-voz` e `comissionar-voz`. A prova passa a aceitar somente um plano de uma ação `ajustar_nivel` no AUX e canal autorizados com `variacao` +1.
4. A bateria rotulada da PU-04 e o corpus passam a conferir operação e parâmetros. A bateria, o T8 e o T12 medem o loop, com latência e custo de todas as chamadas. Medições do catálogo atual não comprovam o loop.
5. Com a equivalência demonstrada, saem o caso de uso, a composição e o adapter de escolha.

As travas, o registro, o consentimento, a origem da captura e o descarte sem efeito continuam valendo. O registro do pedido passa a guardar o plano e cada resultado, sem transcrição.

### Integração simulada da frase à sessão

A composição simulada recebe uma frase fictícia e usa a validação do transporte Jev antes de executar o comando na sessão de retorno em memória. Aumentar e diminuir calculam o alvo dentro da própria fila, em pontos inteiros, a partir da observação atual e do passo configurado. Alvos fora de 0 a 100 são recusados. Teto, cota, autorização e revisão continuam valendo. Desfazer passa pelo autorizador da simulação e restaura a última alteração da pessoa. Mute e desmute retornam operação indisponível. A entrada pública de controle da CLI conserva seu formato.

A simulação também aceita áudio sintético pela porta de transcrição com motor injetado. A interpretação só recebe o resultado transcrito de um pedido autorizado. Silêncio, falha, recusa de consentimento e cancelamento encerram a tentativa e são registrados antes de qualquer solicitação ao Jev.

### Piloto de voz com Parakeet sobre WebSocket local

A composição pode selecionar o [adapter Parakeet](../integracoes/adapters/parakeet.md) com modelo e Python locais. A pré-carga e a primeira observação da mesa simulada antecedem os pedidos de áudio. Essa composição requer transporte Jev injetado com destino em loopback e sem credenciais, porta de histórico, autorizador e mesa Soundcraft simulada em loopback. A capacidade do par de canal e AUX é reavaliada pelo controle tipado. O ajuste e a restauração são confirmados pela observação do efeito e correlacionados no JSONL. Silêncio, negação, ambiguidade, resposta inválida e permissão ausente ou revogada não emitem quadros de escrita. O encerramento fecha a sessão de transcrição e a conexão de controle.

A avaliação local mede pré-carga em separado e mede, para cada WAV sintético, do fim sintético do trecho até a conclusão da transcrição, da interpretação e da observação do efeito. Registra número de tentativas, falhas, mediana e p95, com os pontos de início e fim explícitos. A comparação com 2 s é uma referência para o protocolo proposto de T8 (PU-20).

A [captura multicanal simulada](../integracoes/capturador-audio.md#captura-multicanal-simulada-no-m1) liga as vias fictícias a pessoas de um evento. A troca de geração cancela o pedido nas etapas assíncronas e é verificada até o despacho. A sessão conserva a ACL por alvo e a identificação do evento vem da fonte de captura.

### Teste supervisionado do microfone na CLI

`soundcraft retorno testar-voz` captura um trecho pela entrada USB da mesa e encaminha a transcrição local do Parakeet ao catálogo de escolhas Jev. A invocação seleciona uma pessoa da configuração do piloto. A entrada física do microfone, a via de captura USB e o AUX vêm dessa pessoa. As fontes ajustáveis e as travas vêm do mesmo arquivo. O operador confere os vínculos antes de autorizar a captura. A entrada selecionada por dispositivo e API deve corresponder ao mapeamento verificado no T2. O canal do microfone identifica a origem do pedido. O canal a ajustar é o da fonte escolhida no catálogo.

Com `--dispositivo` **e** `--api` omitidos, o dispositivo, a API, a via e o canal da mesa vêm do [vínculo salvo da pessoa com a entrada do computador](../dominio/voz/vinculo-entrada-computador.md#uso-pela-voz), que não precisa passar pela mesa. A origem do resultado passa a ser `{vinculo: "entrada_computador", dispositivo, api, via, canal_microfone?, aux_retorno}`. O AUX, as fontes e as travas continuam no arquivo do piloto.

A simulação usa um nível inicial explícito e uma sessão de retorno em memória. Usa o cadastro mínimo do piloto, sem carregar evento, participantes ou etapa. A janela dura de 250 ms até o menor valor entre 30000 ms e o limite da configuração. A CLI avisa em stderr quando a captura abre. Cada execução aceita um trecho. O encerramento fecha o processo de transcrição e descarta a sessão.

A invocação exige consentimento para captura local e envio de uma frase ao Jev. Perda, formato inválido, via divergente e silêncio impedem a chamada ao Jev. O cancelamento interrompe a tentativa antes da próxima etapa. Só uma escolha válida no catálogo pode chegar ao controle tipado do retorno. A sessão aplica as travas de passo e teto ao nível simulado. O resultado de um ajuste contém a origem configurada, o par de envio e os níveis antes e depois. Áudio e transcrição não são gravados nem publicados na saída.

Exemplo para ensaiar “mais meu microfone no meu retorno” com o canal 20. O AUX 10 é o destino da simulação. O endereço é o marcador exigido pelo formato e a simulação mantém o estado em memória. Se a fonte a ajustar for outra, use o canal e os nomes dela em `fontes`.

```json
{
  "mesa": { "endereco": "mesa.invalid", "biblioteca": "fork-fixado" },
  "pessoas": [{ "id": "operador", "nome": "Operador", "canal_microfone": 20, "canal_usb": 30, "aux_retorno": 10 }],
  "fontes": [{ "canal": 20, "nomes": ["meu microfone", "voz do operador"] }],
  "travas": { "passo": 5, "passo_maximo": 5, "teto": 70, "comandos_por_minuto": 6, "duracao_maxima_fala_ms": 8000 },
  "registro": { "guardar_texto": false }
}
```

#### Comissionamento de voz de um envio

O comando de bancada `retorno comissionar-voz` reaproveita a captura, a transcrição Parakeet e a escolha tipada do teste supervisionado. Exige as mesmas autorizações de captura e envio ao Jev, mais a autorização da prova de comissionamento, com o terminal local, mesa cadastrada, revisão, firmware, canal e AUX explícitos. Somente o dispositivo e a via podem vir do [vínculo salvo da pessoa](../dominio/voz/vinculo-entrada-computador.md#uso-pela-voz), quando `--dispositivo` e `--api` são omitidos.

A configuração vincula uma pessoa à entrada de microfone, via USB e AUX. Para esta prova, o canal do microfone é a única fonte configurada. Seu canal e AUX coincidem com o alvo autorizado. O passo, o passo máximo e o teto valem um ponto. Só a escolha tipada `aumentar` dessa pessoa para esse canal encaminha a prova de ajuste 0 → 1 → 0. Silêncio, dúvida, ausência de comando, outra intenção ou outro alvo encerram sem conectar o controlador da mesa. A autorização não permanece após a invocação.

A aplicação reusa o [comissionamento de envio](#comissionamento-de-nível-de-envio-no-t5) e exige observação independente do nível inicial, do efeito e da restauração. O resultado combina a origem da captura e a evidência da prova. Áudio e transcrição ficam em memória e ausentes da saída. O operador pode salvar o JSON da invocação como evidência de bancada. A invocação usa uma tentativa Jev e a autorização de custo acordada para aquela execução. Este recorte não concede capacidade ao controle regular.

#### Histórico da invocação de voz

Quando `SOUNDCRAFT_REGISTRO` está configurado, a CLI abre o histórico antes da captura usando o operador administrador e o evento atual da composição local. A abertura recusada ou indisponível encerra a invocação com código 1 antes de iniciar captura, transcrição ou interpretação.

Cada invocação com o histórico aberto tenta gravar uma linha no formato vigente, com origem `simulacao`, ID do pedido, desfecho e etapas efetivamente alcançadas. A pessoa vem do vínculo confirmado na configuração. O registro inclui intenção, alvo e níveis quando disponíveis. Áudio, transcrição, resposta bruta e credenciais ficam fora do JSONL. A saída inclui o mesmo `pedido_id` para consulta pelo operador autorizado. Falha na gravação preserva o resultado, acrescenta `registro: "falha_registro"` e retorna código 1 sem repetir a tentativa. Sem histórico configurado, a invocação conserva o formato de saída vigente.

## Push-to-talk e mute enquanto fala

O fluxo abaixo é uma **proposta a avaliar**, não uma decisão de adotar pedal, mute ou watchdog. A decisão depende da medição de vazamento e de definir a recuperação em falhas e concorrência. Enquanto não for adotado, não se deve implementar mute automático com base neste trecho.

1. Pedal pressionado: o sistema muta o canal da pessoa na master e nos envios **pré-fader** (a hipótese de que o mute de canal preserva o AUX pré-fader deve ser verificada em T3) e começa a capturar o `canal_usb`.
2. Pedal solto ou `duracao_maxima_fala_ms`: encerra a captura e restaura **exatamente** os mutes que ele próprio alterou.
3. Um **watchdog em processo separado** recebe pulsos do processo principal; sem pulso por mais de 1 s com mutes pendentes, restaura-os pela própria conexão.

A viabilidade depende do teste T1 (o USB continua com o canal mutado?). Se T1 falhar, este fluxo é substituído antes de implementar; registrar a decisão aqui.

## Registro local

O piloto prevê JSONL local. Cada comando registra o acionamento, o evento quando disponível, data e hora, pessoa e papéis vigentes, durações, intenção, fonte, valores antes e depois quando disponíveis, resultado e motivo de recusa ou falha. Incluir os [eventos de interpretação](../harness-interpretacao.md#eventos-de-interpretação) na ordem dos ciclos. O registro do piloto exclui texto digitado ou transcrito, áudio bruto, resposta bruta de provedor e credenciais. A proposta de armazenamento após o piloto consta na [arquitetura de persistência](../../arquitetura.md#persistência-e-estado-operacional-da-mesa).

O [domínio de registro operacional](../dominio/analise/registro-operacional.md) define os dados de histórico e análise. Ao inicializar o repositório, expurgar pedidos iniciados há **mais de 30 dias**, em UTC, e conservar os iniciados exatamente no limite. Cada linha JSONL representa um pedido concluído com os ciclos observados em ordem. O mesmo arquivo também recebe os [tipos de cadastro por voz e de troca de evento](../dominio/analise/registro-operacional.md#tipos-de-registro-e-compatibilidade). Na CLI, a gravação é habilitada pelo caminho local em `SOUNDCRAFT_REGISTRO` nas sessões `simular-sessao` e `controlar-retorno`. A configuração usa o terminal local e o evento atual; sem evento atual, a sessão recusa com `sem_evento_atual`. A ação do terminal não é atribuída a uma pessoa. Uma falha de inicialização impede abrir a sessão. Falha de gravação depois de executar informa `registro: falha_registro`, mantém o resultado e nunca repete o efeito.

`registro consultar` é do [terminal local](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador). A consulta confere a identidade antes de inicializar ou ler o arquivo. Uma linha completa inválida gera falha e preserva o arquivo. Um final sem quebra de linha representa escrita interrompida e é removido na inicialização. A limpeza usa troca de arquivo sob a mesma trava das gravações. Se uma interrupção deixar a trava `.lock` do JSONL, remover a trava somente depois de conferir que nenhuma instância está usando o arquivo.

No mesmo processo, instâncias do repositório enfileiram a inicialização, a gravação e a consulta por caminho resolvido do JSONL, sem distinção de caixa no Windows. Cada operação espera a anterior liberar a trava antes de tentar obtê-la. Uma falha chega ao chamador e libera a fila para a próxima operação. A trava de arquivo continua coordenando processos distintos.

Se uma escrita deixar um final incompleto depois da inicialização, a próxima gravação valida as linhas completas sob a trava e substitui atomicamente o arquivo pelos pedidos preservados e pelo novo pedido. Uma linha completa inválida impede a recuperação e preserva todos os bytes. Enquanto o final estiver incompleto, uma consulta já inicializada recusa a leitura.

### Registro por pedido simulado

A composição entrega à porta de registro um evento por frase na ordem de conclusão. Informa origem simulada, data e hora, duração, resultado e, quando disponíveis, motivo da falha, pessoa configurada, intenção, fonte local, AUX e níveis anterior e posterior. Frase, áudio, resposta bruta do provedor e credenciais ficam fora do evento. Se a porta falhar, a composição informa a falha junto ao resultado do comando sem repeti-lo.

## Sequência de execução

Executar as fatias na ordem; cada uma pode ser demonstrada separadamente e não libera automaticamente a seguinte. Componentes compartilhados podem ser ampliados progressivamente. As permissões e restrições de escopo devem ser verificadas antes de qualquer escrita.

Entregas ligadas a pedal, mute e watchdog permanecem registradas para avaliação; se a solução for rejeitada, registrar a decisão e destiná-las conforme o estado, sem tratá-las como implementadas. A escolha do acionamento e os detalhes de supressão precisam ser resolvidos antes da fatia dependente.

| Fase | Entregas | Critério de saída |
| --- | --- | --- |
| 1. Leitura pela CLI | MESA-UI-WS-SIMULADA, SOUNDCRAFT-FORK-EMPACOTAMENTO, SOUNDCRAFT-OBSERVACOES, SOUNDCRAFT-DIAGNOSTICO-LEITURA, APP-COMPOSICAO, INTERFACE-CLI | Verificar em CI a leitura pela composição e pela CLI com transporte simulado. Conectar e mostrar canal e envio identificados, distinguindo leitura atual de indisponível. A leitura física requer PU-01. |
| 2. Controle pela CLI | PILOTO-CONFIG, MESA-CAPACIDADE, SOUNDCRAFT-ESCOPO-ENVIO, SOUNDCRAFT-TOPOLOGIA, SOUNDCRAFT-FADER-ENVIO, PILOTO-TRAVAS | Verificar capacidade, escala, escopo e leitura atual do envio antes de aplicar o ajuste autorizado. Exercitar o comando tipado e as travas com mesa simulada e CI. T5, T6 e T10 exigem PU-19 e autorização específica. |
| 3. Captura e transcrição | PILOTO-DIAG-USB, TRANSCRICAO-PORTA, TRANSCRICAO-MOTOR-REAL | Validar a porta com motor simulado e ligar os adapters locais à mesma porta. Identificar o canal USB e transcrever sem emitir comandos. Testar T2 e medir a captura e a latência. T1 e T3 permanecem como investigações da supressão da fala, quando autorizadas. |
| 4. Voz para um envio | JEV-TRANSPORTE, PILOTO-INTERPRETADOR, PILOTO-REGISTRO, LLM-PROVEDOR-REAL e, se o pedal for adotado, PILOTO-DIAG-PEDAL e PILOTO-CAPTURA-PEDAL | Integrar a escolha do Jev ao comando tipado e às travas da fatia 2. Simular ambiguidades, respostas inválidas, falhas e ausência de comando antes do ensaio com o provedor. A captura inicial e a interpretação podem avançar antes da escolha do acionamento. Diagnóstico de pedal e T7 ficam condicionados à escolha do pedal. |
| 5. Ensaio e avaliação de supressão | PILOTO-AVALIACAO-ENSAIO e, se exigidas pela solução escolhida, SOUNDCRAFT-MUTE-ENVIO-ADAPTER, SOUNDCRAFT-MUTE-CANAL e PILOTO-MUTE-FALA | Medir vazamento de fala e avaliar a necessidade de supressão antes de decidir seu mecanismo. Se a solução com mute e watchdog for adotada, revisar seu contrato, T4 e T11 antes de implementá-la. Registrar T8 e T12 e decidir a evolução do piloto. |

### Composição inicial de leitura

Na fatia 1, a composição recebe conexão do fork por dependência e índice explícito de canal, inicia a ponte observacional e consulta somente mute e fader desse canal. A abertura e o encerramento são responsabilidade do chamador; não invocar `disconnect()` durante `OPENING`. Eventos recebidos pelo `inbound$` alimentam a projeção existente; cada `OPEN` usa identificador de geração nunca reutilizado e outros estados invalidam a geração. A consulta retorna cópias com situação `observado`, `desconhecido` ou `desatualizado`. Parar remove assinaturas e invalida a geração, sem emitir comandos de controle. O índice e o identificador local de mesa são explícitos e não identificam o equipamento fisicamente. Essa composição inicial não recebe a configuração de controle, não decide permissões e não oferece setters; leitura de envio e CLI são entregas subsequentes da mesma fatia.

A leitura de envio é identificada pelo trio explícito mesa, índice de canal e índice AUX. Traduzir somente mensagens recebidas `SETD` dos campos `i.<canal>.aux.<aux>.value` e `mute`, com índices de protocolo iniciados em zero, faixa linear 0..1 e mute numérico 0 ou 1. Canal e envio têm projeções distintas. A leitura do envio deve usar o mesmo ciclo de conexão e geração, marcar valores antigos como desatualizados em qualquer status fora de `OPEN` e ignorar callbacks antigos. Dados ausentes permanecem desconhecidos. Expor cópias sem usar o store do fork nem mensagens outbound como observação; erros, término e parada invalidam os valores ativos.

Uma mensagem recebida que identifique o campo de envio mas contenha valor inválido ou ausente torna a observação anterior desse campo desatualizada. Uma transição de status pendente de processamento também impede apresentar a geração anterior como atual.

Na sessão de leitura do fork, o gerador padrão emite identificadores opacos com prefixo da sessão e sequência estritamente crescente. Nesse caminho, a composição, a projeção do canal e a fonte do envio guardam apenas a sequência mais alta aceita e rejeitam repetições e retornos na ordem. O identificador publicado continua sendo texto opaco. Geradores injetados que entregam identificadores arbitrários preservam a verificação de todo o histórico da instância.

O caso de uso de consulta limitada recebe por injeção uma sessão de leitura da mesa e prazos explícitos. A composição cria a sessão pela porta abaixo, implementada pelo adapter da mesa.

| Operação da porta | Contrato |
| --- | --- |
| `campos` | Lista dos campos consultáveis: `mute`, `fader` e, com AUX configurado, `muteEnvio` e `nivelEnvio`. |
| `acompanharEstado({ aoEstado, aoFalhar, aoEncerrar })` | Entrega cada estado do transporte como texto (`OPENING`, `OPEN`, `CLOSING`, `CLOSE` ou outro valor do transporte; `STATUS_INVALIDO` quando ausente), a falha e o término do acompanhamento. Devolve a função que encerra o acompanhamento. Lança erro se não puder acompanhar. |
| `iniciarLeitura()` | Inicia a leitura dos campos; devolve `true` quando todas as fontes iniciaram. |
| `conectar()` e `desconectar()` | Pedem abertura e fechamento do transporte. A promessa resolvida não substitui o estado observado. |
| `consultar(campo)` | Devolve a observação atual do campo, com situação `observado`, `desconhecido` ou `desatualizado`. |
| `pararLeitura()` | Remove as assinaturas da leitura e invalida a geração, sem comandos de controle. |

Um campo fora de `campos` resulta em `desconhecido` com motivo `aux_nao_configurado`. A consulta inicia a leitura antes de chamar `conectar()` uma única vez, acompanha os estados e coleta os campos ao terminar o prazo de observação. `OPEN` não comprova que todos os campos chegaram; a saída conserva suas situações. Um prazo vencido durante `OPENING` retorna necessidade de encerramento do processo e não chama `desconectar()` nem inicia nova conexão. Se o último estado observado for `OPEN`, pode solicitar desconexão com prazo limitado; recusa, erro, estado alterado ou prazo vencido resulta em encerramento incerto. Uma promessa resolvida de `conectar()` não substitui `OPEN`. Parada invalida e remove as assinaturas locais; a composição não finaliza o processo nem executa comandos de controle. A futura CLI deve tratar encerramento incerto como falha e garantir encerramento do processo que possui a conexão.

Após solicitar a desconexão, `CLOSING` é estado intermediário: continuar aguardando `CLOSE` até o prazo. Qualquer outro estado de transporte não previsto ou o vencimento do prazo mantém o encerramento incerto.

Para integrar o fork, o adapter da sessão de leitura recebe endereço, mesa e índices explícitos, valida-os antes de criar a biblioteca, instancia somente o fork fixado e implementa a porta sobre sua conexão e a composição de leitura. A composição da aplicação valida os prazos, cria a sessão e a entrega à consulta limitada. O construtor da biblioteca e o transporte podem ser injetados em testes. Não configura credenciais, não executa setters nem identifica fisicamente a mesa. O tarball fixado e seu peer RxJS são dependências de execução para a composição, sem presumir publicação externa do pacote. O processo que chama a fábrica continua responsável por encerrar o transporte incerto.

### CLI de leitura supervisionada

A leitura por equipamento cadastrado usa a [configuração de conexão da mesa](../dominio/instalacao/conexao-mesa.md#administração-e-leitura-pela-cli) com a opção `--mesa ID`.

O comando inicial `node src/interfaces/cli-leitura.js observar --endereco ENDERECO --canal N --aux N --prazo-ms N` aceita apenas esses argumentos, sem configuração implícita: canal 1..24, AUX 1..10 e janela 250..60000 ms. Os números exibidos ao operador iniciam em 1; a fronteira converte para índices iniciados em 0. Argumentos inválidos são recusados antes de criar processo ou conexão. A saída padrão é um único JSON com observações, status e encerramento; valores ausentes ou desatualizados não se tornam valores conhecidos. Atualmente, código zero confirma término do filho e encerramento confirmado; o JSON informa a disponibilidade de cada observação, que pode estar desconhecida ou desatualizada. A decisão sobre semântica futura da saída e critérios de aceite da leitura é separada e permanece aberta; falhas de supervisão retornam código não zero.

A CLI usa somente um processo filho Node com arquivo de worker fixo e sem shell, que chama a fábrica de leitura. O pai aguarda uma única confirmação IPC de prontidão do worker antes de enviar os parâmetros validados. Cada etapa tem limite próprio: 6 s para prontidão (`prazo_inicializacao`), a janela de observação mais 3 s para a consulta e o desligamento do transporte (`prazo_supervisao`) e 1 s para a saída do processo após receber a resposta (`prazo_encerramento`). A janela `--prazo-ms` continua sendo aplicada à observação dentro do worker. Estouro de qualquer limite encerra o filho sem reenvio. A CLI não tenta cancelar `connect()` durante `OPENING`. Encerramento forçado ou não confirmado não é reportado como fechamento confirmado. O worker devolve somente resultado limitado por IPC, sem credenciais ou erros brutos. A CLI inicial não executa ajustes nem substitui a fronteira de acesso de uma interface administrativa. Testes devem usar workers e transporte simulados, incluindo filho que nunca termina, processo que sai sem resposta e ausência de comandos de escrita.

O prazo de desconexão do transporte no worker é 500 ms. O pai aceita uma única resposta IPC serializável de até 65536 bytes e só produz sucesso se o filho terminar com código zero e a resposta declarar encerramento confirmado. Excesso, resposta duplicada, saída sem resposta, erro do processo ou prazo esgotado geram falha; ao esgotar o prazo, solicitar término do filho e aguardar até 1000 ms pelo evento de encerramento. Se o sistema não confirmar o término, reportar encerramento incerto, sem afirmá-lo concluído. O processo não usa shell, caminho arbitrário de executável ou repetição automática. As garantias de sinais e término devem ser testadas em Windows e Linux.

O teste de integração da CLI deve exercitar o executável pai, worker real, fork fixado e peer WebSocket local simulado, sem injetar um resultado pronto no IPC. Verificar canal e envio, ausência de comando `SETD` de controle, saída identificada e término do processo. O teste local simulado não substitui a leitura física autorizada.

A conexão usa o fork fixado. A porta de leitura suporta cancelamento durante `OPENING` pelo [contrato do fork](../integracoes/adapters/soundcraft-ui.md#contrato-de-cancelamento-no-fork). A leitura limitada na CLI mantém a supervisão por prazo e reinício do processo.

### Sessão contínua de observação

`mesa acompanhar --mesa ID --json` abre a conexão cadastrada e publica JSONL até `{"acao":"encerrar"}`, fim da entrada ou interrupção. A janela limitada de `observar` tem contrato próprio. A identidade inicial do operador segue o canal administrativo local da CLI.

A sessão informa `conectada` com geração, `desatualizado` na perda da geração e registros `observado` para fader e mute dos 24 canais digitais de entrada e rotas reconhecidas. `{"acao":"consultar_estado"}` retorna um snapshot com os últimos valores e seu estado. Campos sem amostra na geração atual são desconhecidos ou desatualizados. O adapter aceita atualizações inbound de qualquer cliente observável pelo WebSocket e descarta callbacks de gerações anteriores. A nova conexão exige novas amostras.

Ao encerrar, o worker cancela a reconexão agendada, remove as assinaturas e pede ao fork que encerre o transporte, inclusive durante a abertura ou enquanto o fork aguarda nova tentativa. Quando existe um socket, o worker aguarda o fechamento antes de concluir com sucesso. A CLI mantém seu prazo para o término do worker.

A mesma sessão permite revisar e confirmar o [cadastro do patch observado](../dominio/mesa/roteamento-mesa.md#cadastro-do-patch-observado). Os valores operacionais de fader e mute são voláteis.

### Coleta da leitura para o aceite do M1

O roteiro `scripts/coletar-leitura-m1.js` chama `observar` uma vez por fase explícita: `inicial`, `indisponivel` e `restabelecida`. Cada fase inicia um novo processo e recebe mesa, firmware, endereço, canal e AUX do operador. O JSON registra versão Git, instante, código de saída, status da conexão, observações, motivo e encerramento informados. Use um arquivo por fase. A fase de indisponibilidade separa ausência de observação atual e encerramento confirmado ou incerto. Inicial e restabelecida exigem os quatro campos observados e encerramento confirmado. O roteiro não prova uma reconexão dentro do mesmo processo e não altera o aceite do marco.

#### Validação conjunta dos relatórios de leitura

`node scripts/validar-leitura-m1.js ARQUIVO_1 ARQUIVO_2 ARQUIVO_3` lê três JSONs locais `soundcraft.leitura_m1.v1`, em qualquer ordem. Exige um por fase e a mesma revisão Git completa (`versao`), firmware e alvo (modelo da mesa, endereço, canal e AUX). Confere canal e AUX nas observações das fases disponíveis e recalcula o resultado de cada fase pela regra do coletor.

Código 0 retorna `estado: "validada"` com o resultado das três fases. Código 1 retorna `estado: "recusada"` quando um relatório é incompatível ou o conjunto diverge. Código 2 retorna `estado: "erro"` para uso incorreto ou arquivo ilegível ou inválido como JSON. O diagnóstico indica o motivo e, quando aplicável, a fase, a posição do arquivo ou o campo, sem copiar o endereço ou os dados de leitura. O comando funciona offline, e o aceite de M1-LEITURA usa a revisão das evidências de campo.

### Validação local da configuração

`node src/interfaces/cli-leitura.js validar-config --config ARQUIVO` confere o arquivo para `controlar-retorno`. Usa o mesmo contrato de configuração e exige `fork-fixado`. A operação lê somente o arquivo local e funciona sem rede.

A saída padrão é legível. Com `--json`, o comando emite um objeto por invocação. Código 0 retorna `estado: configuracao_valida`, `pessoas` (lista de `{pessoa, pares}` com o ID da pessoa e os pares `{canal, aux}` em índices iniciados em 1) e `travas` (`teto`, `passo_maximo` e `comandos_por_minuto`). Os pares representam a permissão do arquivo, sujeita à verificação de escopo e de observação na sessão.

Código 1 retorna um resultado com `estado` igual a `arquivo_ilegivel`, `json_invalido`, `campo_invalido` ou `biblioteca_incompativel`. Os dois últimos incluem `campo`, com o caminho do primeiro campo recusado e índices de lista iniciados em 0. A raiz é indicada por `$`. O diagnóstico omite valores, o caminho do arquivo e erros brutos. Uma versão reconhecida pelo arquivo, mas incompatível com a sessão (`7.0.3`), é indicada em `mesa.biblioteca`. Erros de uso seguem as convenções da CLI.

### Primeiro ajuste simulado de envio

O comando abaixo carrega um arquivo JSON do piloto e altera um único nível absoluto no simulador em memória.

```text
node src/interfaces/cli-leitura.js simular-ajuste --config ARQUIVO --pessoa ID --fonte CANAL --nivel N --nivel-simulado N
```

O arquivo segue `piloto.configuracao`. A leitura valida as faixas, a unicidade dos IDs e retornos, os canais e os nomes normalizados das fontes, assim como a forma dos campos opcionais fornecidos. A configuração de controle admite microfone, canal USB, pedal e modelo de transcrição ausentes. As travas de nível usam números inteiros. Passo e passo máximo são positivos, com passo menor ou igual ao passo máximo e ambos limitados a 100. O teto vai de 0 a 100. Frequência e duração são inteiros positivos. O recorte atual aceita apenas `guardar_texto: false`.

O domínio valida o conteúdo da configuração. A composição fornece ao caso de uso de ajuste as portas de verificação de escopo e de mesa simulada. O caso de uso resolve o destino configurado, aplica as travas do ajuste e encaminha a intenção com a revisão da leitura.

`--pessoa` identifica uma pessoa do cenário e `--fonte` seleciona um canal configurado (1–24). O destino é o AUX da pessoa no arquivo. `--nivel` indica o alvo e `--nivel-simulado` inicializa o nível do cenário, ambos inteiros de 0 a 100. A composição da CLI usa um canal mono e AUX sem vínculo e em modo normal como dados da simulação. A verificação de escopo recebe a topologia do cenário. Somente o par configurado é aceito. Escopo incompleto, ambíguo ou com mais de um par impede o ajuste. A observação do nível deve estar disponível e a escrita usa a revisão observada. Uma diferença de revisão, o nível acima do teto ou uma variação acima de `passo_maximo` impede o efeito. A diferença de revisão retorna `conflito`, inclusive quando surge entre a primeira leitura e a escrita.

Cada invocação demonstra um ajuste em sessão isolada. O JSON de sucesso contém o estado `aplicado_simulado`, o destino e os níveis anterior e posterior. A saída usa código zero quando o ajuste simulado é aplicado, código 2 em erro de argumentos e código 1 em configuração inválida, recusa ou falha de execução. O comando usa apenas dados em memória para a mesa.

### Sessão de ajuste simulado

`node src/interfaces/cli-leitura.js simular-sessao --config ARQUIVO --nivel-simulado N` recebe um objeto JSON por linha na entrada padrão. Cada objeto segue um dos formatos abaixo. O nível inicial inteiro de 0 a 100 se aplica aos envios configurados. A sessão executa os comandos na ordem de chegada e termina no fim da entrada.

```jsonl
{"acao":"ajustar","pessoa":"ana","fonte":4,"nivel":55}
{"acao":"consultar","pessoa":"ana","fonte":4}
{"acao":"desfazer","pessoa":"ana"}
```

A sessão aplica as verificações do ajuste isolado. A frequência é contada por pessoa numa janela móvel de 60 segundos. Ajustes e restaurações aplicados contam na janela. Recusas deixam a cota e o último ajuste intactos. Desfazer restaura o nível anterior do último ajuste aplicado da pessoa, no mesmo envio e sobre a revisão produzida por aquele ajuste. Teto, passo e escopo também valem na restauração. Após uma restauração aplicada, um novo desfazer exige outro ajuste. Estado, cota e histórico duram apenas na sessão.

#### Restauração administrativa

A linha `{"acao":"restaurar","pessoa":"ana"}` solicita restaurar o nível anterior ao último ajuste observado daquela pessoa na sessão. A pessoa identifica o ajuste. O ator é o [terminal local](../dominio/acesso/gestao-acesso.md#terminal-local-é-administrador), sem concessão por perfil. A sessão precisa ter um evento atual; sem ele, o pedido recusa com `sem_evento_atual`.

A autorização do terminal é independente da concessão do músico. A sessão confere o evento antes da leitura e novamente antes de escrever; se o evento atual mudar, o pedido é negado. No caminho com autorização de ajuste por pessoa, `desfazer` reavalia a concessão dessa pessoa. `restaurar` usa as mesmas travas de geração, revisão, escopo, teto, passo e cota do envio, além da capacidade exigida pela porta. O nível vem do ajuste anterior. A entrada aceita somente `acao` e `pessoa`. Mudança concorrente, cancelamento ou perda de capacidade impedem a escrita. Resultado desconhecido invalida o ajuste anterior para restauração e exige nova observação.

Com histórico habilitado, o pedido recebe um identificador interno. O registro da restauração não atribui a ação do terminal a uma pessoa e, quando a tentativa autorizada chegou à aplicação, referencia o ajuste por `pedido_original_id`. Uma restauração aplicada consome o ajuste anterior. Eventual falha de registro conserva o resultado e não repete a operação.

A CLI escreve um resultado JSON por linha, na ordem dos pedidos, e continua após uma recusa. Linha inválida produz `comando_invalido`. Cota esgotada produz `frequencia_excedida`. Desfazer sem ajuste disponível produz `sem_ajuste_para_desfazer`. Código 0 indica término sem recusas, 1 indica configuração inválida, recusa, erro de entrada ou interrupção e 2 indica argumentos inválidos. A CLI encaminha os comandos tipados à sessão da aplicação, que concentra as regras de controle para uso pelas interfaces.

A sessão recebe a porta da mesa, com operações de geração, observação e aplicação. A composição fornece a implementação simulada ou Soundcraft conforme a entrada. A sessão controla fila, cotas e desfazer nos dois fluxos.

O caso de uso de ajuste supervisionado recebe uma sessão pronta. Ele aguarda a observação antes de cada ajuste, exige a mesma geração ao longo do lote e encerra a sessão ao sair. A composição cria a sessão com o transporte Soundcraft.

### Sessão de controle do retorno

`node src/interfaces/cli-leitura.js controlar-retorno --config ARQUIVO --prazo-ms N` abre uma sessão de controle supervisionada pelo operador do piloto. A configuração deve selecionar `fork-fixado`. O prazo de 250 a 60000 ms se aplica à espera da observação após cada tentativa. O endereço e os pares pessoa, fonte e AUX vêm do arquivo local. Vale o protocolo de testes autorizados abaixo.

A sessão recebe `ajustar`, `desfazer` e `restaurar` nos mesmos formatos da simulação. `{"acao":"consultar","pessoa":"ana","fonte":4}` informa o nível observado e a disponibilidade do escopo sem alterar a mesa. Pedidos feitos fora de uma geração aberta ou que aguardaram e perderam sua geração produzem `conexao_indisponivel`. A sessão recusa nível indisponível, vínculo ou modo não confirmado e mudanças de revisão. O vínculo e modo observados devem apontar para um único par autorizado e coincidir com os campos que a fachada do fork usa. O nível de entrada da CLI é inteiro de 0 a 100. A comparação usa a escala linear e a restauração conserva o valor linear anterior recebido, inclusive quando ele representa uma fração de ponto.

Na consulta, `escopo_negado` inclui o campo `motivo`. A sessão verifica, nesta ordem:

- `topologia_indisponivel` quando faltam observações válidas da geração atual para vínculo do canal, vínculo do AUX ou modo do AUX.
- `vinculo_estereo` quando o canal ou o AUX alvo está marcado como parte de um vínculo estéreo.
- `aux_em_modo_matriz` quando o AUX alvo está em modo matriz.
- `divergencia_estado_fork` quando o estado que a fachada usa difere da topologia observada.

A escrita continua exigindo a resolução de um único par. `topologia_indisponivel` também cobre falha dessa resolução. As recusas de `ajustar` e `desfazer` conservam sua saída publicada.

Cada tentativa habilita apenas uma escrita do setter de nível no socket ativo, com caminho e valor esperados. Pedidos nunca são reenviados pela sessão. Após a escrita, apenas uma leitura inbound do nível alvo, com nova revisão na mesma geração, permite retornar `observado`. A coincidência é observacional, sem atribuição causal. Perda de conexão, revisão concorrente incompatível, cancelamento ou falta de observação até o prazo produz `resultado_desconhecido`. A tentativa entra na cota e invalida o desfazer da pessoa. O envio fica indisponível até chegar uma nova leitura inbound. Pedido que já está no nível observado retorna `sem_alteracao`, sem escrita. Em queda, aguardar o fork reabrir e obter novas observações antes de solicitar outro ajuste. Se o fork encerrar a sessão sem tentar reabrir, iniciar outra invocação.

A saída é JSON por linha. `sessao_iniciada` indica início da tentativa de conexão. A consulta indica quando o par está disponível. Código 0 indica término sem recusas e com encerramento confirmado, 1 indica falha, recusa ou interrupção e 2 indica argumentos inválidos. Encerramento com transporte pendente é informado como incerto e o processo que possui o fork termina.

O ensaio automatizado `node --test test/interfaces/cli-controle-e2e.test.js` usa canal 4, AUX 3, teto 60 e endereço de loopback. Com nível inicial 50,25, ajusta para 55, recusa 70 e desfaz para 50,25. Em T6, a conexão cai antes da resposta em dois cenários: a mesa aplica 55 ou conserva 50,25. Ambos retornam `resultado_desconhecido` sem reenvio e exigem nova observação na reconexão. O operador verifica o nível por segunda conexão, restaura exatamente 50,25 se houve mudança e confirma o nível inicial nos dois cenários.

### Verificação de capacidade com mesa simulada

A composição `criarSessaoRetornoSoundcraftSimulada` aceita um endereço IPv4 de loopback `127.0.0.1:PORTA`. Usa o mesmo adapter Soundcraft e a mesma sessão de controle. Recebe por injeção uma fonte síncrona de declarações e um verificador de evidências. A rota com declarações fictícias é usada pelos testes por injeção, sem argumentos nem variáveis de ambiente para habilitá-la no executável. No executável, `controlar-retorno` continua oferecendo consulta e recusa a escrita enquanto não houver fonte de capacidade para a mesa identificada na PU-01.

A [resolução de capacidade](../integracoes/capacidade-mesa.md#consulta-estrutural-experimental) procura uma declaração única por endereço do simulador no escopo `simulacao`, recurso `envio:CANAL:AUX` (índices iniciados em 1), operação `nivel_envio` de escrita e contexto `{adapter: "soundcraft-ui-fork", geracao}`. Na consulta da simulação, a referência da mesa usa `tipo: "modelo.equipamento_mesa"` e o endereço como ID. A geração é a da conexão ativa. A fonte é consultada de novo nas verificações antes do setter e imediatamente antes do envio do frame.

Na sessão de controle, as fontes de topologia e envio usam a mesma sequência crescente de gerações e guardam somente a maior aceita. Ids antigos não voltam a ser atuais após uma reconexão. Fontes com geradores arbitrários preservam a detecção por histórico.

A escrita simulada exige avaliação `candidata` e restrições fechadas `{unidade: "linear", minimo, maximo}`, com limites inclusivos finitos dentro de 0 a 1 e o valor desejado dentro da faixa. Quando a verificação de capacidade impede a emissão, o ajuste ou a restauração retorna `estado: "recusado_antes_emissao"` e `motivo: "capacidade_nao_confirmada"`. A regra também vale no executável supervisionado com capacidade ausente. A leitura continua sujeita à geração, à topologia e ao nível observado. As travas e o acompanhamento do efeito continuam aplicáveis ao ajuste e ao desfazer.

### Comissionamento de nível de envio no T5

`soundcraft retorno comissionar-envio --mesa ID --revisao-conexao N --canal N --aux N --firmware VERSAO --autorizar-teste true [--prazo-ms N] [--json]` executa uma prova pontual para a Ui24R. A declaração operacional de capacidade continua separada. O comando só aceita a conexão cadastrada na revisão informada, com `fork-fixado`. Exige o terminal local e a confirmação explícita por invocação. A confirmação declara autorização para uma tentativa de 0 a 1 ponto e uma restauração a 0 no par escolhido, em canal e AUX livres. O firmware esperado vem da tela de identificação conferida pelo operador.

A prova usa duas conexões distintas. A sessão de controle e a sessão de observação devem validar o escopo e ler nível linear 0 antes do ajuste. A prova admite somente 0 e 0,01 em escala linear no par selecionado. Modelo e firmware recebidos na geração de cada conexão devem corresponder à Ui24R e à versão informada. O relatório registra separadamente a identidade declarada e os campos recebidos. Modelo `ui24` ou `ui24r` identifica a Ui24R. Para comparar a versão, o sufixo `-ui24` da tela pode estar ausente na mensagem da mesa. Modelo ou firmware ausente, inválido ou divergente impede a escrita. A informação do operador define o contexto esperado e não substitui a identificação recebida em cada conexão.

A emissão verifica novamente a conexão cadastrada, as duas gerações e a identidade disponível. Cada escrita segue a proteção do setter e do quadro esperado. Com ajuste observado pelo controlador, a outra conexão verifica 0,01 em revisão posterior à inicial. A restauração é tentada uma vez se o controlador ainda confirmar a mesma revisão do ajuste e nível 0,01, inclusive quando a outra conexão não confirmou o efeito ou o operador interrompeu a espera. Uma escrita com resultado desconhecido exige conferência manual e restauração se aplicável, sem nova emissão automática.

A CLI retorna `comprovado` e código 0 somente se o ajuste e a restauração forem observados pelo controlador e pela outra conexão, nas gerações iniciais, e ambos os encerramentos forem confirmados. Resultado interrompido ou incerto retorna código 1, registra até onde as duas conexões observaram e indica quando conferir e restaurar manualmente. A evidência resultante pode ser revisada para compor uma declaração de capacidade. O teste não altera o cadastro nem habilita a escrita em `controlar-retorno`. O caminho normal mantém a recusa até integrar uma fonte de capacidade aprovada.

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.evidencia_comissionamento_envio",
  "estado": "proposto",
  "fonte": "src/aplicacao/casos-de-uso/mesa/comissionar-envio.js",
  "campos": [
    {
      "nome": "estado",
      "tipo": "enum",
      "restricoes": "Obrigatório. comprovado, recusado ou inconclusivo."
    },
    {
      "nome": "motivo",
      "tipo": "texto",
      "restricoes": "Presente em recusa ou resultado inconclusivo. Identifica a condição que impediu a prova."
    },
    {
      "nome": "alvo",
      "tipo": "objeto",
      "restricoes": "Presente quando a sessão foi criada. Contém mesa do cadastro, revisao da conexão e índices inteiros canal e aux iniciados em 1."
    },
    {
      "nome": "adapter",
      "tipo": "texto",
      "restricoes": "Presente quando a sessão foi criada. fork-fixado."
    },
    {
      "nome": "firmware_declarado",
      "tipo": "texto",
      "restricoes": "Presente quando a sessão foi criada. Versão conferida pelo operador na tela da Ui24R."
    },
    {
      "nome": "identidade_observada",
      "tipo": "objeto",
      "restricoes": "Presente após a espera inicial. Campos controle e observador registram modelo e firmware recebidos na geração ou ausência do dado."
    },
    {
      "nome": "inicial",
      "tipo": "objeto",
      "restricoes": "Presente após a espera inicial. controle e observador contêm valor linear, geracao e revisao de cada observação ou nulo."
    },
    {
      "nome": "ajuste",
      "tipo": "objeto",
      "restricoes": "Presente quando o controlador responde ao ajuste. controle contém estado e revisão ou motivo conforme a resposta. observador contém a observação independente ou nulo quando a consulta foi tentada."
    },
    {
      "nome": "restauracao",
      "tipo": "objeto",
      "restricoes": "Presente quando o controlador responde à restauração. Estrutura de ajuste."
    },
    {
      "nome": "recuperacao",
      "tipo": "enum",
      "restricoes": "Presente se for preciso verificar o estado e restaurar manualmente conforme o resultado. verificar_e_restaurar_manualmente."
    },
    {
      "nome": "encerramento",
      "tipo": "objeto",
      "restricoes": "Presente quando a sessão foi criada. controle e observador informam confirmado ou incerto."
    }
  ]
}
```

### Ensaio offline da visita de leitura e comissionamento

`node scripts/ensaiar-visita-m1.js --saida PASTA [--sem-eco] [--canal 20] [--aux 10] [--prazo-ms 1000]` repete em loopback a sequência prevista para a visita de leitura e T5, antes da sessão autorizada. O roteiro sobe o simulador em `127.0.0.1` numa porta livre, com modelo `ui24`, firmware `3.4.8318` e nível linear 0 no envio escolhido. Não há opção de endereço, e o ensaio nunca se conecta a outro destino. Usa um JSON de instalação temporário e um operador fictício. Chama os mesmos executáveis da visita, cada um em processo próprio, nesta ordem:

1. `soundcraft instalacao conexao salvar` cria a conexão da mesa na revisão 1.
2. `coletar-leitura-m1.js` coleta a fase `inicial`.
3. O simulador é fechado, e a coleta da fase `indisponivel` ocorre sem servidor.
4. O simulador reabre na mesma porta com o estado anterior, e a coleta registra a fase `restabelecida`.
5. `validar-leitura-m1.js` valida os três relatórios.
6. O roteiro confere que nenhuma escrita chegou ao simulador durante a leitura.
7. `capturar-mesa-ui.js --escrever SETD^CAMPO^0.01 --autorizado` mede eco ao emissor e repasse ao observador e restaura o valor inicial.
8. `soundcraft retorno comissionar-envio` executa o T5 na conexão cadastrada, com firmware declarado `3.4.8318-ui24`.
9. O roteiro confere as escritas recebidas no campo do envio e o nível final.

`--sem-eco` desliga no simulador o repasse da escrita ao próprio emissor. As demais etapas têm o mesmo resultado esperado nos dois modos.

| Etapa | Com eco | Sem eco |
| --- | --- | --- |
| Verificação de eco | Eco e repasse observados, restauração observada | Apenas repasse observado, restauração observada |
| Comissionamento | `comprovado`, código 0 | `inconclusivo` com `verificar_e_restaurar_manualmente`, código 1 |
| Escritas do T5 no envio | 0,01 e 0 | Apenas 0,01, sem reenvio |
| Nível final do envio | 0 | 0,01 |

A pasta de saída não pode existir. Ela recebe os três relatórios de leitura, a captura da verificação de eco, a evidência do comissionamento e `relatorio.json` no formato `soundcraft.ensaio_visita_m1.v1`. O relatório contém versão Git, modo de eco, alvo, identidade simulada, etapas com comando, código, resultado, esperado e conferência, escritas recebidas, nível final, achados e conclusão. `roteiro_conferido` com código 0 indica que todas as etapas coincidiram com o esperado para o modo. `divergencia` com código 1 indica o contrário. Erro de uso retorna código 2, e a falha de execução retorna código 1. Os achados registram `restauracao_manual_necessaria` quando o nível final difere de 0 e `controlador_sem_eco_nao_confirma_ajuste` quando a verificação não observou eco ao emissor.

O T5 só comprova o ajuste quando o controlador observa o próprio efeito. Por isso, o roteiro mede o eco ao emissor antes do T5. Sem eco, o comissionamento termina inconclusivo, deixa o envio em 0,01 e exige restauração manual para 0. A verificação de eco na mesa física é uma escrita e exige a mesma autorização da visita. O ensaio não produz evidência física, não substitui essa autorização e não grava cadastros fora da pasta temporária. A queda é emulada com o fechamento do servidor, sem perda de rede com a conexão aberta. T6 e T10 ficam fora do ensaio porque `controlar-retorno` recusa a escrita até existir fonte de capacidade aprovada.

## Testes na igreja

Regras para todos: canal e retorno livres, valores combinados com o técnico, leitura do estado inicial, restauração observada por outra conexão, firmware anotado, nada durante culto. Resultados viram evidências `fisico` nas entregas.

| # | Teste | Pergunta | Critério | Visita |
| --- | --- | --- | --- | --- |
| T1 | Canal com microfone, mutado na master e fader no mínimo; observar nível na via USB com o [diagnóstico USB](../integracoes/capturador-audio.md#referências-para-ui24r) ou uma DAW | O USB continua com o canal mutado? | Sim ou não; subsidia a avaliação da supressão | 1 |
| T2 | Falar em cada entrada usada e identificar o canal USB | Mapeamento entrada → canal USB | Tabela preenchida | 1 |
| T3 | Mutar o canal e ouvir o retorno pré-fader; depois mutar o envio AUX | O mute de canal silencia o retorno pré-fader? | Registrar o efeito do mute de canal e do mute de envio sobre o retorno pré-fader | 1 |
| T7 | Se pedal for escolhido, testar alcance, distinção entre dois aparelhos e retorno após hibernação | O pedal é confiável e identificável? | Proposta: 100% dos acionamentos atribuídos ao pedal certo | 1 |
| T5 | Ajuste de envio pela CLI e pelo adapter, observado por outra conexão | O adapter funciona na mesa? | Valor aplicado e restaurado | 2 |
| T6 | Cortar a rede durante a sessão e religar | Falha segura? | Nada emitido com estado desatualizado; ressincroniza | 2 |
| T10 | Pedido acima do teto; depois "desfaz" | As travas funcionam? | Recusa e restauração corretas | 2 |
| T4 | Se mute por pedal for adotado: pedal → mute efetivo, medido em gravação | Quanto da fala vaza? | Proposta: menor que 150 ms | 3 |
| T11 | Se watchdog for adotado: encerrar o processo principal com o pedal pressionado | O watchdog restaura? | Proposta: mutes restaurados em até 1 s | 3 |
| T8 | Proposta: 5 frases × 10 repetições por músico, em silêncio e com a banda | Reconhecimento e latência | Proposta: acerto ≥ 90%; fala → efeito ≤ 2 s | 3 |
| T12 | Ensaio completo com um músico | Há acionamentos indevidos? Como o músico avalia o uso em comparação com o celular? | Registrar separadamente acionamentos indevidos e comparação relatada pelo músico | 3 |

Os testes podem ser agrupados em visitas conforme os equipamentos disponíveis; não é necessário adquirir dois pedais para iniciar as fatias de leitura, controle ou captura. O desenho e os critérios propostos de T8 aguardam evidência de aprovação e protocolo de medição. O teste T9 (palavra de comando) pertence a M4. T4 e T11 são aplicáveis à solução com mute e watchdog. Antes de usar seus limites, confirmar a origem dos critérios e fechar o protocolo de medição.

## Questões abertas

- Avaliar driver e biblioteca de captura multicanal no Windows em PILOTO-DIAG-USB.
- Escolher o acionamento. Se envolver pedal, identificar o modelo e avaliar o dispositivo (PU-18). Identificar músicos, retornos e fontes do piloto (PU-21).
- Confirmar a escala do fader e sua relação com dB (PU-12).
- Aprovação e protocolo de T8, incluindo latência e custo por comando do Jev; semântica futura da saída da CLI e critérios de aceite da leitura.
- Decidir se a aplicação confere na frase a presença da fonte escolhida, como verificação adicional à escolha do Jev.
- Se mute com watchdog for adotado, reconciliar o prazo superior a 1 s sem pulso com o critério de restauração em até 1 s de T11; definir também concorrência e perda de conexão antes de implementar.
