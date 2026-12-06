---
nome: "Piloto de voz no retorno"
resumo: "Fatia vertical mínima: um músico ajusta o próprio retorno por voz com pedal de push-to-talk, interpretação determinística e travas; inclui a configuração, os comandos, a sequência de execução e o protocolo de testes na igreja."
status: "em_construcao"
ultima_alteracao: "2026-11-30"
links_referencia: ["../../estado/README.md", "../../arquitetura.md", "../integracoes/adapters/soundcraft-ui.md", "../../referencias/soundcraft-ui-biblioteca-7.0.3.md", "../../referencias/Manual.pdf"]
---
## Situação atual

- Entregas: PILOTO-DIAG-USB, PILOTO-DIAG-PEDAL, PILOTO-CONFIG, APP-COMPOSICAO, INTERFACE-CLI, PILOTO-TRAVAS, PILOTO-INTERPRETADOR, PILOTO-CAPTURA-PEDAL, PILOTO-MUTE-FALA, PILOTO-REGISTRO

# Piloto de voz no retorno

## Objetivo

Comprovar, antes de construir ACL completa, eventos e LLM, que **um músico consegue ajustar o próprio retorno por voz durante o ensaio**, com acerto e tempo de resposta aceitáveis e sem efeitos indevidos. É o marco M1 do [estado](../../estado/README.md). O resultado decide se M2 a M4 seguem como planejados.

## Escopo

- Até dois músicos configurados; cada um ajusta **somente o próprio AUX de retorno**.
- Captura pelo USB da Ui24R, acionada por **pedal de push-to-talk** ligado ao computador (Bluetooth HID, MIDI ou USB).
- Transcrição local (Whisper) e **interpretação determinística** de um conjunto fechado de frases em português.
- Execução pelos adapters existentes: fader e mute de envio, com escopo verificado e observação da mesa.
- Configuração em arquivo; sem banco.
- CLI para operar e diagnosticar sem voz.

Fora de escopo: LLM, ACL por perfis, eventos e etapas, banco SQLite em arquivo, resposta falada, palavra de comando (vai para M4), outros controles além de nível e mute de envio, mais de uma mesa, instalador.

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
      { "nome": "canal_microfone", "tipo": "inteiro", "restricoes": "obrigatório; canal de entrada da mesa (1–24) do microfone da pessoa" },
      { "nome": "canal_usb", "tipo": "inteiro", "restricoes": "obrigatório; canal de captura USB correspondente, confirmado no teste T2" },
      { "nome": "aux_retorno", "tipo": "inteiro", "restricoes": "obrigatório; AUX (1–10) do retorno da pessoa; único entre pessoas" },
      { "nome": "pedal", "tipo": "objeto", "restricoes": "obrigatório", "campos": [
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
      { "nome": "duracao_maxima_fala_ms", "tipo": "inteiro", "restricoes": "obrigatório; captura encerra mesmo com pedal pressionado; provisório: 8000" }
    ] },
    { "nome": "transcricao", "tipo": "objeto", "restricoes": "obrigatório", "campos": [
      { "nome": "modelo", "tipo": "texto", "restricoes": "obrigatório; modelo Whisper local; escolhido pela latência medida em T8" }
    ] },
    { "nome": "registro", "tipo": "objeto", "restricoes": "obrigatório", "campos": [
      { "nome": "guardar_texto", "tipo": "booleano", "restricoes": "obrigatório; padrão false; true só após decisão do usuário (PU-07)" }
    ] }
  ],
  "limitacoes": ["Escala 0–100 linear e valores das travas são provisórios até PU-12 e o teste T10"]
}
```

## Comandos

Frases normalizadas (minúsculas, sem acentos, sem pontuação). A fonte é resolvida pelos `nomes` configurados; o retorno é sempre o `aux_retorno` de quem acionou o pedal.

| Intenção | Exemplos | Efeito |
| --- | --- | --- |
| `AUMENTAR` | "mais violão", "aumenta o violão no meu retorno", "sobe a voz" | Nível do envio fonte → AUX da pessoa: + `passo` |
| `DIMINUIR` | "menos baixo", "abaixa o baixo", "diminui o teclado" | − `passo` |
| `MUTAR` / `DESMUTAR` | "tira o violão", "muta o violão" / "volta o violão", "desmuta o violão" | Mute do envio fonte → AUX da pessoa |
| `DESFAZER` | "desfaz", "volta como estava" | Restaura o valor observado antes do último comando da mesma pessoa |

Regras:

- Uma frase, uma intenção. Frase sem intenção reconhecida, com fonte ausente, desconhecida ou ambígua: **não executa** e registra o motivo.
- Antes de emitir: conexão aberta, observação atual do envio, escopo verificado (vínculo estéreo e modo AUX), limite de comandos por minuto, `teto` e `passo_maximo`. Valor resultante acima do teto: não executa.
- Sem confirmação adicional (decisão de arquitetura). Resultado reportado na CLI e no registro, distinguindo enviado, observado e desconhecido.

## Push-to-talk e mute enquanto fala

1. Pedal pressionado: o sistema muta o canal da pessoa na master e nos envios **pré-fader** (o mute de canal não silencia AUX pré-fader, conforme o manual) e começa a capturar o `canal_usb`.
2. Pedal solto ou `duracao_maxima_fala_ms`: encerra a captura e restaura **exatamente** os mutes que ele próprio alterou.
3. Um **watchdog em processo separado** recebe pulsos do processo principal; sem pulso por mais de 1 s com mutes pendentes, restaura-os pela própria conexão.

A viabilidade depende do teste T1 (o USB continua com o canal mutado?). Se T1 falhar, este fluxo é substituído antes de implementar; registrar a decisão aqui.

## Registro local

Arquivo JSONL local, um item por acionamento: data/hora, pessoa, durações (fala, transcrição, interpretação, emissão), intenção, fonte, valores antes/depois, resultado e motivo de recusa. Texto transcrito só com `guardar_texto: true`. Sem áudio gravado.

## Sequência de execução

Executar na ordem; cada fase termina com seus critérios verificados e o estado atualizado.

| Fase | Entregas | Critério de saída |
| --- | --- | --- |
| 1. Viabilidade | PILOTO-DIAG-USB, PILOTO-DIAG-PEDAL | Scripts só de leitura mostram nível por canal USB e qual pedal foi acionado; testes T1, T2, T3 e T7 feitos (PU-17) |
| 2. Controle pela CLI | PILOTO-CONFIG, APP-COMPOSICAO, INTERFACE-CLI, PILOTO-TRAVAS | `piloto ajustar --pessoa X --fonte Y --delta N` executa pelo adapter com escopo verificado e travas; testes automatizados com transporte simulado e CI verde; T5, T6 e T10 feitos (PU-19) |
| 3. Voz | PILOTO-INTERPRETADOR, PILOTO-CAPTURA-PEDAL, PILOTO-MUTE-FALA, PILOTO-REGISTRO | Pedal → captura → transcrição → interpretação → comando, com watchdog; interpretador testado com frases reais; T4, T8, T11 e T12 feitos (PU-20) |

A conexão usa o fork fixado. O cancelamento durante a abertura segue bloqueado (SOUNDCRAFT-CONEXAO): o piloto não cancela conexões em `OPENING`; usa prazo e reinício do processo.

## Testes na igreja

Regras para todos: canal e retorno livres, valores combinados com o técnico, leitura do estado inicial, restauração observada por outra conexão, firmware anotado, nada durante culto. Resultados viram evidências `fisico` nas entregas.

| # | Teste | Pergunta | Critério | Visita |
| --- | --- | --- | --- | --- |
| T1 | Canal com microfone, mutado na master e fader no mínimo; observar nível na via USB correspondente com o diagnóstico USB ou uma DAW | O USB continua com o canal mutado? | Sim ou não; define o fluxo de push-to-talk | 1 |
| T2 | Falar em cada entrada usada e identificar o canal USB | Mapeamento entrada → canal USB | Tabela preenchida | 1 |
| T3 | Mutar o canal e ouvir o retorno pré-fader; depois mutar o envio AUX | O mute de canal silencia o retorno pré-fader? | Confirmar que não; envio mutado silencia | 1 |
| T7 | Dois pedais no palco: alcance, distinção, retorno após hibernar | O pedal é confiável e identificável? | 100% dos acionamentos atribuídos ao pedal certo | 1 |
| T5 | Ajuste de envio pela CLI e pelo adapter, observado por outra conexão | O adapter funciona na mesa? | Valor aplicado e restaurado | 2 |
| T6 | Cortar a rede durante a sessão e religar | Falha segura? | Nada emitido com estado desatualizado; ressincroniza | 2 |
| T10 | Pedido acima do teto; depois "desfaz" | As travas funcionam? | Recusa e restauração corretas | 2 |
| T4 | Pedal → mute efetivo, medido em gravação | Quanto da fala vaza? | Menor que 150 ms | 3 |
| T11 | Encerrar o processo principal com o pedal pressionado | O watchdog restaura? | Mutes restaurados em até 1 s | 3 |
| T8 | 5 frases × 10 repetições por músico, em silêncio e com a banda | Reconhecimento e latência | Acerto ≥ 90%; fala → efeito ≤ 2 s | 3 |
| T12 | Ensaio completo com um músico | A ideia funciona? | Nenhum comando indevido; músico prefere ao celular | 3 |

A visita 1 não depende de código novo. O teste T9 (palavra de comando) pertence a M4.

## Questões abertas

- Captura multicanal no Windows: driver ASIO ou WDM e biblioteca de captura; resolvido em PILOTO-DIAG-USB.
- Modelo de pedal (PU-18) e músicos, retornos e fontes do piloto (PU-21).
- Guardar texto transcrito (PU-07) e escala do fader (PU-12).
