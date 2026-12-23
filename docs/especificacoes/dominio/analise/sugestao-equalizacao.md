---
nome: "Sugestão de EQ por curva-alvo"
resumo: "Domínio da sugestão de HPF e até quatro bandas paramétricas a partir de um espectro medido e de um alvo, sem escrita na mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../referencias/pesquisa-eq-assistida.md", "../mesa/processamentos/equalizador.md", "../../integracoes/adapters/soundcraft-ui.md#equalizador-paramétrico-e-filtros"]
---
## Situação atual

- Entregas: EQ-SUGESTAO-CURVA-ALVO

# Sugestão de EQ por curva-alvo

A regra pura está em [sugestao-equalizacao.js](../../../../src/dominio/analise/sugestao-equalizacao.js). Ela recebe o espectro já calculado e devolve dados. Não lê áudio, não escolhe canal e não escreve na mesa. A [porta de análise](../../integracoes/analisador-espectral.md) mede um WAV local e entrega a medição neste formato. Ainda não há caso de uso nem consumidor.

## Entrada

`sugerirEqualizacao({ medicao, alvo })`.

| Campo | Regra |
| --- | --- |
| `medicao.resolucaoPorOitava` | inteiro de 3 (terço de oitava) a 24 |
| `medicao.duracaoAtivaS` | segundos de sinal ativo que formaram o espectro médio |
| `medicao.bandas` | `{ frequenciaHz, nivelDb }` em ordem crescente, com o passo da resolução (tolerância de 10%). `nivelDb` em dBFS, ou `null` quando a banda não foi medida |
| `alvo` | `{ frequenciaHz, nivelDb }` em ordem crescente, sem `null`. Descreve só a forma; o nível absoluto é ignorado. É interpolado em frequência logarítmica |

O sinal medido é o sinal cru do canal, depois do ganho e antes do processamento. Por isso a proposta é a **EQ completa desejada**, e não um acréscimo sobre a EQ atual.

Dados malformados lançam `TypeError` com `medicao_invalida` ou `alvo_invalido`.

## Medição insuficiente

A recusa devolve `{ situacao: "recusada", motivo }`, sem diferença e sem proposta.

| Motivo | Condição |
| --- | --- |
| `duracao_insuficiente` | menos de 6 s de sinal ativo |
| `faixa_insuficiente` | a medição não cobre de 100 Hz a 8 kHz |
| `bandas_ausentes` | mais de 10% das bandas entre 40 Hz e 16 kHz são `null` |
| `sinal_insuficiente` | nenhuma banda chega a -60 dBFS |
| `alvo_nao_cobre_medicao` | o alvo não cobre as bandas medidas entre 40 Hz e 16 kHz |

## Diferença contra o alvo

Considera as bandas medidas entre 40 Hz e 16 kHz. A diferença é `alvo - medido`, sem o deslocamento de nível (mediana da diferença entre 100 Hz e 8 kHz). É suavizada com peso triangular de meia largura de 0,5 oitava e limitada a ±12 dB. `saturada` indica que algum ponto atingiu o limite.

## Ajuste

Mínimos quadrados sobre os pontos da diferença, com peso igual por banda, por busca em grade e refinamento local, sem aleatoriedade.

1. HPF Butterworth, só quando reduz o erro RMS em pelo menos 0,5 dB.
2. Até 4 bandas de pico, uma a uma, cada qual aceita só quando reduz o erro em pelo menos 0,25 dB e tem ao menos 1 dB de ganho. As bandas aceitas são refinadas em conjunto.

| Parâmetro | Limite da sugestão | Limite do canal na Ui24R ([fork](../../integracoes/adapters/soundcraft-ui.md#equalizador-paramétrico-e-filtros)) |
| --- | --- | --- |
| Frequência da banda | 40 Hz a 16 kHz | 20 a 22050 Hz |
| Ganho da banda | -12 a +6 dB | -20 a +20 dB |
| Q | 0,3 a 8 | 0,05 a 15 |
| Frequência do HPF | 40 a 400 Hz, ou sem HPF | 20 a 1000 Hz; 20 desliga |
| Inclinação do HPF | 12, 24 ou 36 dB/oitava | 12, 24 ou 36 dB/oitava |

O realce é limitado a 6 dB para preservar o ganho antes da microfonia. Os limites de **aplicação** na mesa são outra decisão, aberta na PU-48. O ajuste do PA e dos retornos antes da EQ de canal está aberto na PU-46.

A saída é `{ situacao: "sugerida", deslocamentoDb, diferenca, saturada, hpf, bandas, erroRmsAntesDb, erroRmsDepoisDb }`, com `diferenca` em `{ frequenciaHz, db }`, `hpf` nulo ou `{ frequenciaHz, inclinacaoDbPorOitava }` e `bandas` em `{ frequenciaHz, ganhoDb, q }`, por frequência crescente.

## Exemplos

- Espectro com a forma do alvo: sem HPF e sem bandas.
- Realce de 8 dB em 1 kHz: corte perto de 1 kHz.
- Espectro com 5,9 s de sinal: `duracao_insuficiente`.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.sugestao_equalizacao",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/analise/sugestao-equalizacao.md",
  "campos": [
    { "nome": "diferenca", "tipo": "lista", "restricoes": "obrigatório; alvo menos medido, suavizado e limitado a 12 dB" },
    { "nome": "hpf", "tipo": "objeto", "restricoes": "opcional; frequência e inclinação do passa-altas proposto" },
    { "nome": "bandas", "tipo": "lista", "restricoes": "obrigatório; zero a quatro bandas com frequência, ganho e Q" }
  ],
  "limitacoes": [
    "Tipos de filtro das bandas 1 e 4 e resposta real dos filtros não medidos; o ajuste trata todas como pico."
  ]
}
```

## Limites

A tolerância foi conferida só com espectros sintéticos. A resposta real dos filtros da Ui24R não foi medida e os tipos das bandas 1 e 4 não estão confirmados (EQ-COLETA-MEDICAO). Erro contra a curva aprovada, variação entre trechos e aceitação do operador dependem das gravações.
