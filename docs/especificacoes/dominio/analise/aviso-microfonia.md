---
nome: "Aviso de microfonia"
resumo: "Domínio do aviso de microfonia por pico persistente e crescente, sem escrita na mesa."
status: "em_construcao"
ultima_alteracao: "2026-12-23"
links_referencia: ["../../../referencias/pesquisa-eq-assistida.md"]
---
## Situação atual

- Entregas: EQ-AVISO-MICROFONIA

# Aviso de microfonia

A regra pura está em [aviso-microfonia.js](../../../../src/dominio/analise/aviso-microfonia.js). **O aviso nunca escreve na mesa**, não entra no caminho do áudio e não desliga o AFS2, que continua ativo. A [porta de análise](../../integracoes/analisador-espectral.md) mede um WAV local e entrega os quadros neste formato. Ainda não há caso de uso nem consumidor.

## Entrada

`avisarMicrofonia({ resolucaoPorOitava, frequenciasHz, quadros })`.

- `resolucaoPorOitava`: inteiro a partir de 12.
- `frequenciasHz`: grade crescente com o passo da resolução (tolerância de 10%), com ao menos uma oitava.
- `quadros`: iterável de `{ instanteS, niveisDb }` em ordem de tempo, com um nível finito em dBFS por frequência.

Um intervalo acima de 0,25 s entre quadros reinicia a persistência. Dados malformados lançam `TypeError` com `quadros_invalidos`. Sem um trecho contínuo de 1,5 s, a saída é `{ situacao: "recusada", motivo: "medicao_insuficiente", avisos: [] }`.

## Critério

Um pico é um máximo local que cumpre todos os itens:

1. nível de pelo menos -50 dBFS;
2. 15 dB acima da mediana da vizinhança de meia oitava para cada lado;
3. 20 dB acima do segundo e do terceiro harmônico, quando estão na grade;
4. sem componente em f/2 a f/5 a menos de 10 dB do seu nível, o que o marcaria como harmônico de uma nota.

O pico é seguido entre quadros com deslocamento de até uma posição da grade e um quadro perdido. O aviso exige, na janela dos últimos 1,5 s, crescimento de pelo menos 5 dB/s pela reta de mínimos quadrados, com desvio RMS de até 1,5 dB. Há um aviso por episódio: a mesma trilha não avisa de novo enquanto não desaparecer.

## Saída

`{ situacao: "analisada", avisos }`. Cada aviso contém `instanteS`, `frequenciaHz` (centro da posição da grade), `nivelDb`, `tendencia` (`crescente`), `crescimentoDbPorS` e `persistenciaS`. Não traz comando nem alvo de escrita. Sugerir corte fica para uma evolução.

## Falsos alarmes

Limite aceitável proposto: **até 1 falso alarme por hora** de áudio. Um teste confere o limite em uma hora sintética com semente fixa, com ruído, notas com harmônicos e tons puros que oscilam em nível. O limite só é confirmado por gravações anotadas de cultos.

A janela e o crescimento mínimo foram escolhidos com esses sinais sintéticos: com 1 s e 3 dB/s, a oscilação lenta de tons puros passava por crescimento.

## Exemplos

- Tom sem harmônicos em 2 kHz subindo 8 dB/s: um aviso depois de 1,5 s.
- Tom estável, nota com harmônicos em crescendo ou pico que some antes de 1,5 s: nenhum aviso.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "modelo.aviso_microfonia",
  "estado": "proposto",
  "fonte": "docs/especificacoes/dominio/analise/aviso-microfonia.md",
  "campos": [
    { "nome": "frequenciaHz", "tipo": "numero", "restricoes": "obrigatório; centro da posição da grade" },
    { "nome": "tendencia", "tipo": "texto", "restricoes": "obrigatório; crescente" },
    { "nome": "crescimentoDbPorS", "tipo": "numero", "restricoes": "obrigatório; ao menos 5" }
  ],
  "limitacoes": [
    "Somente aviso; sem escrita na mesa. Não validado com áudio real."
  ]
}
```

## Limites

Não detecta uivo que já chega estável, que cresce abaixo de 5 dB/s ou que satura com harmônicos fortes. Tom puro em crescendo regular, como flauta, assobio ou teclado, pode gerar falso alarme. Nota grave com muitos harmônicos em crescendo também pode gerar falso alarme num harmônico de ordem alta, sem componente em 2× e 3× (observado com WAV sintético de 110 Hz e 10 harmônicos subindo 6 dB/s). O tempo até o aviso é de pelo menos 1,5 s.
