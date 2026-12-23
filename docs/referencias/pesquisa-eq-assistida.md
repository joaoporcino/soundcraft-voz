---
nome: "Pesquisa: EQ assistida ao vivo"
resumo: "Levantamento de 23/12/2026 sobre redes neurais e algoritmos para EQ, conferência de fonte e microfonia na Ui24R, com fontes e recomendação em etapas."
status: "nao_avaliado"
ultima_alteracao: "2026-12-23"
links_referencia: ["README.md", "../especificacoes/integracoes/capturador-audio.md", "../especificacoes/integracoes/adapters/soundcraft-ui.md"]
---
# Redes neurais na equalização ao vivo (igreja, Soundcraft Ui24R)

> Pesquisa de 23/12/2026, registrada como referência do marco M6 na mesma data. A ordem de execução, o estado e as pendências ficam em [`estado.json`](../estado/estado.json). A etapa 0 e as investigações do RTA e do AFS2 do marco ampliam a recomendação abaixo.

Na pesquisa, nenhum repositório foi alterado. Nenhum modelo foi executado: tudo sobre licença, tamanho e desempenho vem das páginas citadas, lidas por uma ferramenta de resumo. Confira os textos de licença antes de incorporar qualquer item.

Marcação: **[F]** está na fonte citada. **[I]** é inferência ou recomendação minha.

## Conclusão

- **[I]** Não há, no que foi pesquisado, modelo pronto, de licença livre e validado ao vivo, que receba canais de igreja e devolva EQ para a Ui24R.
- **[I]** Rede neural vale hoje para **conferir o tipo da fonte**. O EQ deve começar **por algoritmo**, em modo sugestão. A microfonia deve usar o AFS2 da própria mesa, mais um detector clássico que apenas avisa.
- **[I]** Uma rede que ajuste o EQ só deve entrar depois de superar o algoritmo nas gravações da própria igreja.

## Referências

| # | Referência | O que faz | Licença | CPU | Útil para nós |
|---|---|---|---|---|---|
| 1 | [PANNs](https://github.com/qiuqiangkong/audioset_tagging_cnn), [pesos](https://zenodo.org/records/3987831) | Marcação de áudio AudioSet, com classes de voz masculina e feminina ([lista](https://raw.githubusercontent.com/qiuqiangkong/audioset_tagging_cnn/master/metadata/class_labels_indices.csv)) | Código MIT, pesos CC BY 4.0. MobileNet 21 a 24 MB, CNN14 327 MB | Sim em [Raspberry Pi 4](https://arxiv.org/html/2509.14049v2): CNN6/9/13 perto de 1 s, CNN14 cerca de 3,5 s com interface gráfica | **Alta**: conferir o cadastro |
| 2 | [EfficientAT](https://github.com/fschmid56/EfficientAT) | CNNs leves para AudioSet. mn10: 4,88 M parâmetros, 0,54 GMACs, mAP 47,1 | [MIT](https://github.com/fschmid56/EfficientAT/blob/main/LICENSE) | GPU opcional nos exemplos. Latência em PC não informada | **Alta**: alternativa ao PANNs |
| 3 | [YAMNet](https://github.com/tensorflow/models/tree/master/research/audioset/yamnet) | 521 classes, janela de 0,96 s, 3,7 M pesos | [Apache 2.0](https://raw.githubusercontent.com/tensorflow/models/master/LICENSE) (do repositório; dos pesos não conferida à parte) | Feito para ser leve; a página não mede | **Média**: tem violão, bateria e teclado, mas [sem classes por gênero de voz](https://raw.githubusercontent.com/tensorflow/models/master/research/audioset/yamnet/yamnet_class_map.csv) |
| 4 | [LAION-CLAP](https://github.com/LAION-AI/CLAP) | Classificação por texto livre ("voz feminina cantando") | CC0 [no repositório e nos pesos](https://huggingface.co/lukewys/laion_clap/tree/main). 1,86 a 2,35 GB | Não informado | **Baixa**: pesado. Serve como segunda opinião offline |
| 5 | [Mockenhaupt et al., EQ automático por CNN](https://arxiv.org/html/2407.16691v1) | Classifica o instrumento (35 classes, 79%), compara com curva-alvo e uma CNN prevê um EQ paramétrico de 4 bandas | Artigo. Código e pesos não citados | Não informado | **Alta como desenho**, não como componente |
| 6 | [DeepAFx-ST](https://github.com/adobe-research/DeepAFx-ST) | Copia EQ e compressão de uma referência; tem pesos | [Adobe Research: só pesquisa não comercial](https://raw.githubusercontent.com/adobe-research/DeepAFx-ST/main/LICENSE) | Sim, mais rápido que o tempo real num Xeon | **Não usar** no produto |
| 7 | [dasp-pytorch](https://github.com/csteinmetz1/dasp-pytorch) | EQ e compressor diferenciáveis para treinar modelos | Apache 2.0 | Biblioteca de treino | **Média**, só se um dia treinarmos |
| 8 | [ST-ITO](https://github.com/csteinmetz1/st-ito) | Estilo por otimização em tempo de inferência | Apache 2.0 (licença dos pesos não informada) | Exemplo usa GPU | **Baixa** |
| 9 | [Diff-MST](https://github.com/sai-soum/Diff-MST) | Mixagem multipista (ganho, EQ, compressor, pan) guiada por música de referência ([artigo](https://arxiv.org/html/2407.08889v1)) | CC BY-NC-SA 4.0. A página não oferece pesos | Não informado | **Não** |
| 10 | [FxNorm-automix](https://github.com/sony/FxNorm-automix) | Mixagem automática de estúdio, com modelos treinados | MIT | Não informado | **Não**: entrega áudio mixado, não parâmetros da mesa (**[I]**) |
| 11 | [AiLive Mixer (2026)](https://arxiv.org/html/2603.15995) | Mixagem neural para apresentações ao vivo, **só ganhos** | Sem código nem pesos citados; cita patente provisória | Não informado | **Só como evidência** |
| 12 | [van Waterschoot e Moonen, detecção de uivo](https://ftp.esat.kuleuven.be/pub/SISTA/vanwaterschoot/abstracts/09-207.html) | Compara critérios clássicos de detecção para filtros notch | Artigo | Métodos de processamento de sinal | **Alta**: base do detector |

Produtos comerciais, só como referência de produto:

- **[smart:EQ](https://www.sonible.com/smarteqlive/)** **[F]**: aprende com no mínimo 6 s de áudio ativo, usa perfis por instrumento ou voz, ou uma faixa de referência. **[I]** Copiar o fluxo "escutar, propor, operador aceita".
- **[Neutron](https://izotope.com/en/products/neutron/features/track-assistant.html)** **[F]**: detecta a fonte e propõe EQ contra uma curva-alvo. Uma [análise](https://musicradar.com/reviews/izotope-neutron-4) e outros relatos apontam erros de identificação na versão 4. **[I]** A fonte detectada precisa ser editável.
- **[De-Feedback](https://www.alphalabsaudio.com/defeedback/)** **[F]**: rede neural ao vivo contra microfonia e reverberação, US$ 499. O fabricante diz que a maioria dos computadores não aguenta a carga, que ela serve melhor a uma voz só e pode danificar o som de instrumentos. Um [teste independente](https://drewbrashler.com/2026/alpha-labs-defeedback-demo-latency-testing/) com fala mediu cerca de 10 dB a mais antes da microfonia. É inserção no caminho do áudio, outra arquitetura.

## O que a evidência diz

### EQ e mixagem automática

- **[F]** No trabalho 5, o alvo é o espectro médio por classe de instrumento. A diferença é suavizada e limitada a ±12 dB. A CNN erra 1,02 dB (MAE) ao ajustar o EQ a essa curva, contra 1,35 dB da abordagem anterior por MLP. Num teste cego A/B com 26 pessoas, o processado foi preferido por quase 2 a 1. ([fonte](https://arxiv.org/html/2407.16691v1))
- **[I]** A inteligência está principalmente na curva-alvo. Ajustar 4 bandas a uma curva é um problema pequeno, que mínimos quadrados com numpy/scipy resolve. O artigo compara redes entre si, não contra essa alternativa.
- **[F]** Há trabalho anterior por algoritmo: [EQ cross-adaptativo entre canais](https://secure.aes.org/forum/pubs/conventions/?elib=15026) (Perez-Gonzalez e Reiss, 2009; li só o resumo).
- **[F]** A [ideia de console diferenciável](https://arxiv.org/pdf/2010.10291) permite treinar um controlador que prevê parâmetros de mixagem.

### Classificação da fonte

- **[I]** O cadastro continua sendo a verdade. O modelo só avisa: "o canal diz violão, mas ouço voz". Nunca troca a curva sozinho.
- **[I]** Voz masculina ou feminina em canto é duvidoso com rótulos do AudioSet. A frequência fundamental (F0), calculada por algoritmo, pode ajudar. Precisa ser medido nas vozes da igreja.
- **[I]** O vazamento de outras fontes no microfone vai confundir o classificador. Classificar só trechos com sinal forte no próprio canal.
- **[I]** OpenL3 ([código MIT, pesos CC BY 4.0](https://github.com/marl/openl3)) e [BEATs](https://github.com/microsoft/unilm/tree/master/beats) ([MIT na raiz](https://raw.githubusercontent.com/microsoft/unilm/master/LICENSE)) não trazem vantagem aqui: OpenL3 devolve representações que exigem treinar um classificador, e o BEATs é um transformer mais pesado.

### Microfonia

- **[F]** A mesa já traz [dbx AFS2](https://harman.helpjuice.com/en_US/how-to-set-up-dbx-automatic-feedback-suppression-on-ui-series-mixers). No contrato do projeto, os campos `afs.*` existem em AUX e master, com sensibilidade e codificação **não confirmadas**.
- **[F]** No método clássico há detecção seguida de filtro notch, com [critérios comparados na literatura](https://ftp.esat.kuleuven.be/pub/SISTA/vanwaterschoot/abstracts/09-207.html). Não li os números do artigo completo.
- **[F]** Um [detector em duas etapas sem rede neural](https://www.mdpi.com/2624-599X/4/4/60) ainda teve 0,87 falso uivo por segundo em sinal limpo (a etapa simples teve 2,1; o detector de referência, nenhum). Trocar velocidade por falso alarme é o ponto delicado.
- **[F]** [Deep AHS](https://arxiv.org/abs/2302.09252) e [Hybrid AHS](https://arxiv.org/pdf/2305.02583) usam redes que processam o próprio sinal do microfone para suprimir o uivo. A página do Deep AHS não aponta código.
- **[I]** Supressão neural exige inserir o PC no caminho do áudio, com latência baixa e risco de queda no culto. Não cabe neste projeto.
- **[I]** Não encontrei comparação direta, em música, entre detector por ML e critérios clássicos.

### Uso ao vivo

- **[F]** O grupo da Queen Mary [relata testes em som ao vivo](http://eecs.qmul.ac.uk/research/eecs-research-impact/automatic-mixing-for-audio-and-music-production/). Li apenas o resumo institucional.
- **[F]** O AiLive Mixer usa gravações ao vivo, mas avaliou por escuta posterior com 15 pessoas, 8 trechos, só ganhos, sem tratar microfonia e treinado com vazamento simulado. ([fonte](https://arxiv.org/html/2603.15995))
- **[F]** A [revisão de 50 anos de controle de realimentação](https://repository.tudelft.nl/record/uuid:18337992-d8f5-491b-9fd2-870055251f94) registra que muitos técnicos preferem controle manual porque as soluções automáticas não são confiáveis o bastante.
- **[I]** Não achei estudo de campo de EQ neural em igreja ou malha fechada prolongada. Trate a generalização como não demonstrada.

## Particularidade da nossa captura

- **[F]** (informado pelo usuário, registrado em [especificação de captura](../especificacoes/integracoes/capturador-audio.md#referências-para-ui24r)) O USB leva cada entrada depois do ganho e antes do processamento. Pela mesma especificação, as vias 1 e 2 são o master, 3 a 10 os AUX e as entradas começam na via 11.
- **[I]** Consequência boa: o EQ que aplicarmos não altera o sinal analisado, então não há realimentação digital da análise (resta o caminho acústico, por vazamento e PA).
- **[I]** Consequência ruim: não dá para ouvir o resultado do EQ pelo canal. Portanto:
  - a sugestão é o **EQ completo desejado**, não um "mais 2 dB" em cima do atual;
  - a referência aprovada é "sinal cru + curva do EQ que o operador aprovou", calculada em software;
  - a resposta real dos filtros da Ui24R precisa ser medida. O contrato diz que **nenhuma escala foi verificada na mesa física**.

## Recomendação em etapas

| Etapa | Entrega | Algoritmo | Rede neural | Passa adiante quando |
|---|---|---|---|---|
| 0 | Coleta e medição | Gravação, níveis, espectro médio em trechos ativos, F0 | nenhuma | há gravações de vários cultos e curvas aprovadas |
| 1 | Conferência da fonte | cadastro manda | PANNs MobileNet ou EfficientAT mn10, em ONNX | acerto medido por classe e poucos falsos avisos |
| 2 | Sugestão de EQ (só texto ou gráfico) | diferença contra o alvo, suavizada e limitada; ajuste de HPF e 4 bandas por mínimos quadrados | nenhuma | o operador aceita a maioria e a sugestão se repete entre trechos |
| 3 | Aplicação assistida na passagem de som | aprovação, limites, valor anterior guardado, desfazer, confirmação por leitura | nenhuma | restauração observada na mesa, com autorização |
| 4 | Aviso de microfonia | pico persistente e crescente (critérios clássicos); sugere corte, o AFS2 continua ativo | nenhuma no início | falsos alarmes por hora aceitáveis em gravações reais |
| 5 | Experimento | o da etapa 2 como baseline | CNN de ajuste (tipo trabalho 5), treinada com dasp-pytorch ou dados próprios | supera o baseline em teste cego; senão é descartada |

Cuidados com a etapa 3 (**[I]**): começar por HPF e cortes moderados (por exemplo até 6 dB), um canal por vez, fora do culto. As 4 bandas são limitadas e o artigo 5 usa prateleiras nas pontas; confirmar na mesa quais tipos de filtro as bandas 1 e 4 oferecem.

## Encaixe na arquitetura

Proposta (**[I]**), seguindo o padrão do `parakeet-worker.py`:

```
captura (porta existente)
  -> caso de uso "sugerir equalização" (aplicação)
       -> porta classificadorDeFonte  -> adapter JS -> worker Python (onnxruntime)
       -> porta analisadorEspectral   -> adapter JS -> worker Python (numpy)
       -> regra de sugestão e limites (aplicação, determinística)
  -> sugestão apresentada em TUI, CLI ou voz
  -> aprovação -> operação do catálogo (ACL, revalidação) -> adapter de processamento da mesa
```

- A porta devolve **dados** (rótulos com confiança, espectro, picos). Nunca escreve na mesa.
- Alvos, limites e decisão ficam na aplicação. O modelo não escolhe canal: o canal vem do cadastro e do patch.
- Um worker de análise separado do de transcrição, com prioridade menor e limite de threads, para não atrasar a voz.
- Pesos instalados explicitamente, com versão e hash, fora da suíte padrão. Testes usam adapter falso e WAVs sintéticos.
- Antes do código: contrato novo (formato da análise e da sugestão) e critério em `rastreabilidade`.

## Dados a coletar na visita

- WAV multicanal em 48 kHz (float32), pelo USB: todas as entradas e o master, na passagem de som e no culto inteiro. O capturador já aceita até 192 kHz e int16/float32. O recorte de 30 s usado na transcrição não basta.
- Por canal: pessoa, equipamento, microfone ou DI, posição, ganho e estado de EQ, HPF e AFS2 lidos da mesa.
- EQ que o operador aprovou ao fim da passagem, por canal.
- Anotação com horário de cada microfonia e da ação tomada.
- Uma captura com cada canal soando sozinho, para medir vazamento.
- Medição dos filtros da mesa (sinal de teste com EQ conhecido, lido no master ou AUX), somente com autorização, fora do culto e com restauração. Confirmar antes em que ponto o master sai no USB.
- **[I]** As gravações são vozes de pessoas: pedir consentimento, guardar localmente, fora do repositório, e definir prazo de descarte.

## Como avaliar antes de usar ao vivo

1. **Offline, classificação:** matriz de confusão por canal e taxa de falso "cadastro errado".
2. **Offline, EQ:** erro em dB contra a curva aprovada; variação da sugestão entre trechos e entre cultos.
3. **Escuta cega:** sem EQ, operador, algoritmo e (depois) rede, com volume igualado, filtrando os WAVs em software. Vale como aproximação até os filtros da mesa serem medidos, e não substitui ouvir no salão.
4. **Offline, microfonia:** detecções corretas, falsos alarmes por hora de culto (atenção a notas longas de voz, teclado e sopro) e tempo até o aviso. O uivo artificial não basta.
5. **Sombra:** rodar durante cultos sem escrever na mesa e comparar com o que o operador fez.
6. **Passagem de som assistida**, com o operador aprovando e desfazendo.

Meça também CPU, memória e tempo por análise no PC que ficará na igreja. A transcrição não pode piorar.

## Riscos

- **PA e sala:** o EQ do canal muda o som do público. Curva de estúdio pode soar fina ou estridente no salão; retorno e PA interagem.
- **Ganho antes da microfonia:** realce de EQ pode provocar uivo. Priorizar cortes.
- **Vazamento:** espectro e classe do canal ficam contaminados.
- **Alvo errado:** média genérica apaga o caráter da voz. Preferir alvo por pessoa e equipamento, feito na própria igreja.
- **Instabilidade:** sugestões que mudam a cada trecho minam a confiança. Exigir trecho mínimo e histerese.
- **Estado desatualizado:** o operador mexe na mesa entre a sugestão e a aplicação. Reler antes de escrever.
- **PC comum:** carga de inferência competindo com a voz.
- **Licença:** pesos e dados de treino podem ter termos diferentes do código.

## O que não recomendar

- EQ automático contínuo durante o culto, sem aprovação.
- LLM (Jev) analisando espectro ou escolhendo valores de EQ.
- DeepAFx-ST ou Diff-MST no produto (licenças não comerciais).
- Mixagem neural completa (AiLive, FxNorm, Diff-MST) como próximo passo.
- Supressão neural de microfonia feita por nós no caminho do áudio.
- CLAP ou CNN14 rodando continuamente no PC do culto.
- Treinar modelo próprio antes de ter gravações, curvas aprovadas e um baseline determinístico.
- Desligar o AFS2 para confiar num detector nosso.

## Lacunas desta pesquisa

- Nada foi executado nem cronometrado.
- Latência em CPU de PC com Windows não foi achada para nenhum classificador.
- Os artigos de 2009 e os de controle de realimentação foram lidos só por resumo.
- A licença exata dos pesos do YAMNet e do BEATs deve ser conferida na origem.
