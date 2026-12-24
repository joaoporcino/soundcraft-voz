---
nome: "Porta de análise espectral"
resumo: "Contrato da porta analisadorEspectral e do adapter local que mede um arquivo WAV para a sugestão de EQ e o aviso de microfonia."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../dominio/analise/sugestao-equalizacao.md", "../dominio/analise/aviso-microfonia.md", "../../referencias/pesquisa-eq-assistida.md"]
---
## Situação atual

- Entregas: EQ-SUGESTAO-CURVA-ALVO, EQ-AVISO-MICROFONIA

# Porta de análise espectral

A porta `analisadorEspectral` mede um **arquivo WAV local já gravado** e entrega as medições que a [sugestão de EQ](../dominio/analise/sugestao-equalizacao.md#entrada) e o [aviso de microfonia](../dominio/analise/aviso-microfonia.md#entrada) recebem. Ela não captura áudio, não escolhe canal da mesa, não aplica alvo nem limiar de decisão e não escreve na mesa. Ainda não há caso de uso, comando de CLI nem consumidor.

A implementação é o [adapter](../../../src/integracoes/adapters/analisador-espectral-local.js) `criarAnalisadorEspectral({ python, prazoMs })`, que executa o [worker Python](../../../src/integracoes/adapters/analisador-espectral-worker.py).

## Entrada

`medirEspectro(pedido)` e `medirQuadros(pedido)`, com `pedido = { arquivo, taxaHz, canal, duracaoS, signal }`.

| Campo | Regra |
| --- | --- |
| `arquivo` | caminho absoluto de um arquivo no computador; caminho de rede (`\\servidor` ou `//servidor`) e URL são recusados |
| `taxaHz` | 44100 ou 48000, igual à do arquivo. Com 16 kHz a faixa da sugestão não cabe abaixo da frequência de Nyquist |
| `canal` | posição no WAV, de 1 a 32 |
| `duracaoS` | segundos analisados a partir do início, até 120; no mínimo 1 no espectro médio e 1,5 nos quadros |
| `signal` | `AbortSignal` opcional |

O WAV aceito é PCM de 16 bits. Pedido fora dessas regras devolve `{ estado: "entrada_invalida" }` sem iniciar processo.

## Espectro médio

`{ estado: "medido", medicao: { resolucaoPorOitava, duracaoAtivaS, bandas } }`, no formato que `sugerirEqualizacao` recebe.

- Resolução de 6 bandas por oitava, com centros em `1000 × 2^(i/6)` Hz, de cerca de 39 Hz a 16 kHz.
- Segmentos de 16384 amostras com janela de Hann e avanço de meio segmento.
- O sinal é dividido em blocos de 8192 amostras. Um bloco está ativo quando seu valor RMS chega a -60 dBFS. Só entram na média os segmentos cujos dois blocos estão ativos. `duracaoAtivaS` soma os blocos ativos.
- `nivelDb` é a potência RMS **somada na banda**, em dB em relação à escala cheia (um seno de pico total mede cerca de -3 dBFS). Assim, o ruído rosa é plano. A banda sem energia acima de -120 dBFS vem como `null`.

Se há sinal ativo mas menos de 6 s, o resultado é `medido` e o domínio recusa com `duracao_insuficiente`.

## Quadros

`{ estado: "medido", resolucaoPorOitava, frequenciasHz, quadros }`, no formato que `avisarMicrofonia` recebe.

- Resolução de 12 posições por oitava, com centros em `1000 × 2^(i/12)` Hz, de 62,5 Hz a 16 kHz.
- Janela de Hann de 16384 amostras, avançando um décimo de segundo.
- `instanteS` é o **fim** da janela, contado do início do arquivo. O primeiro quadro sai em cerca de 0,34 s (48 kHz).
- `niveisDb` usa a mesma medida do espectro médio, com piso de -120 dBFS.

A janela de 0,34 s espalha o início e o fim de um som por alguns quadros.

## Resultados sem medição

Nenhum deles traz bandas ou quadros.

| Resultado | Condição |
| --- | --- |
| `{ estado: "curto" }` | o arquivo tem menos que `duracaoS` |
| `{ estado: "silencioso" }` | nenhum segmento (espectro) ou janela (quadros) chega a -60 dBFS |
| `{ estado: "cancelado" }` | `signal` abortado antes ou durante a medição |
| `{ estado: "falha", motivo: "wav_invalido" }` | não é WAV PCM de 16 bits, está truncado, a taxa difere de `taxaHz` ou o canal não existe |
| `{ estado: "falha", motivo: "arquivo_inacessivel" }` | o arquivo não existe, não é arquivo comum ou não pode ser lido |
| `{ estado: "falha", motivo: "motor_indisponivel" }` | Python ou numpy ausentes |
| `{ estado: "falha", motivo: "prazo_excedido" }` | o processo passou de `prazoMs` (padrão 30 s) |
| `{ estado: "falha", motivo: "falha_execucao" }` | processo encerrado com erro ou saída fora do contrato |

As falhas não trazem caminho, mensagem do sistema nem rastreamento de pilha.

## Processo

Cada medição usa um processo próprio. O adapter envia o pedido como um JSON na entrada padrão, fecha a entrada e lê um único JSON da saída. O caminho do arquivo não vai na linha de comando. O worker só lê o arquivo pedido e não acessa a rede; o processo recebe um ambiente reduzido, sem as variáveis do usuário que guardam credenciais. Cancelamento e prazo encerram o processo, e a chamada só termina depois que ele fecha. A saída é limitada a 8 MiB.

O worker depende de `numpy`, declarado em `requirements-dev.txt` e instalado também pelos motores de transcrição. Não há arquivo de requisitos próprio para a análise.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "integracao.analisador_espectral",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/analisador-espectral.md",
  "campos": [
    { "nome": "arquivo", "tipo": "texto", "restricoes": "obrigatório; caminho absoluto local de WAV PCM de 16 bits" },
    { "nome": "taxaHz", "tipo": "numero", "restricoes": "obrigatório; 44100 ou 48000" },
    { "nome": "canal", "tipo": "numero", "restricoes": "obrigatório; 1 a 32" },
    { "nome": "duracaoS", "tipo": "numero", "restricoes": "obrigatório; até 120 s" },
    { "nome": "signal", "tipo": "AbortSignal ou ausente", "restricoes": "opcional; encerra o processo" }
  ],
  "limitacoes": [
    "Medido só com WAVs sintéticos; sem validação com áudio real, gravação da mesa ou RTA de referência."
  ]
}
```

## Limites

A precisão foi conferida só com sinais sintéticos. O corte de -60 dBFS para sinal ativo não distingue voz de ruído de palco acima desse nível. A medição é do arquivo inteiro pedido: não há leitura contínua para avisar durante o culto.
