---
nome: "Adapter Parakeet local"
resumo: "Sessão local de transcrição Parakeet pt-BR ONNX INT8 para o piloto simulado."
status: "em_construcao"
ultima_alteracao: "2026-12-25"
links_referencia: ["../transcritor-audio.md", "../../aplicacao/piloto-voz-retorno.md", "https://huggingface.co/alefiury/parakeet-tdt-v3-ptBR-30s-onnx/tree/467eab0884532adfb9d532c074efa1230962ce34", "https://github.com/istupakov/onnx-asr"]
---
## Situação atual

- Entregas: TRANSCRICAO-MOTOR-REAL, PILOTO-PARAKEET-SIMULADO, INSTALADOR

# Adapter Parakeet local

## Sessão e formato

A composição escolhe o adapter Parakeet explicitamente com caminho local do modelo e executável Python. O worker fixo da aplicação roda sem shell. Carrega o modelo uma vez na inicialização e o mantém até o encerramento. A escolha vale somente para a sessão criada e a CLI de transcrição mantém sua configuração Whisper.

O áudio é um trecho WAV mono PCM16 a 16, 44,1 ou 48 kHz de até 30 s e 3 MiB. O `onnx-asr` reamostra 44,1 e 48 kHz para os 16 kHz do modelo. O worker valida formato e dados efetivos antes da inferência. Silêncio digital e texto vazio retornam `sem_fala`. Reconhecimento usa a variante `int8` de `nemo-conformer-tdt`, com ONNX Runtime em CPU, quatro threads de inferência e uma entre operadores. A instalação do motor e dos pesos é explícita, fora da sessão e da suíte padrão. São esperados `encoder-model.int8.onnx`, `decoder_joint-model.int8.onnx`, `nemo128.onnx`, `vocab.txt` e `config.json` em um diretório já instalado. Use `onnx-asr==0.13.0` com Python 3.12. Os pesos do [modelo pt-BR](https://huggingface.co/alefiury/parakeet-tdt-v3-ptBR-30s-onnx/tree/467eab0884532adfb9d532c074efa1230962ce34) são CC BY 4.0.

### Condicionamento do trecho para transcrição

**Decisões de 23/12/2026 (usuário):**

- A mesa não é alterada para a transcrição. Gate, compressor, EQ e ganho do pré são afinados para o PA, e mudá-los para ajudar o reconhecimento mudaria o sinal do público. O tratamento do áudio para o Parakeet é feito só por software, depois da captura.
- A [via USB DAW](../capturador-audio.md#referências-para-ui24r) chega pós-ganho do pré e antes do processamento, sinal praticamente cru do microfone.
- O condicionamento do trecho para transcrição é responsabilidade da camada de adapters, do lado da transcrição. Enquanto o Parakeet for o único motor com esse tratamento, ele fica no worker. Com um segundo motor, vira um estágio próprio entre a porta de captura e a porta de transcrição.

A ordem é: a captura entrega o sinal cru; a detecção de fala decide o trecho sobre o sinal sem tratamento; o condicionamento trata somente o trecho; o Parakeet transcreve. O perfil é escolhido pela configuração de inicialização, na composição. Aplicação e domínio não conhecem o tratamento. As composições atuais não informam `perfilAudio` e usam `original`; levar a escolha à configuração delas está pendente.

Ao criar uma sessão, `perfilAudio` aceita `original` (padrão), `ganho`, `ganho-compressao` ou `adaptativo`. Os perfis `ganho` e `ganho-compressao` aplicam ganho nominal de +6 dB ao PCM validado. `ganho-compressao` também aplica compressão 2:1 acima de −18 dBFS, com ataque de 10 ms e soltura de 100 ms. Se o pico ultrapassar −1 dBFS, o worker reduz o ganho do trecho inteiro até esse limite. O filtro preserva a taxa, o número de quadros e a via. O silêncio digital continua retornando `sem_fala` antes da inferência. Uma opção desconhecida é recusada na criação da sessão.

#### Perfil adaptativo

O perfil `adaptativo` é experimental e trata o trecho inteiro, nesta ordem:

1. Passa-alta Butterworth de 2ª ordem (biquad) em 80 Hz, contra ronco de palco e vibração de pedestal, com atenuação nominal de 12,3 dB em 40 Hz.
2. Normalização do trecho por um ganho único. O RMS é medido após o passa-alta, somente nos quadros de 20 ms acima do piso de ruído de −50 dBFS, para que as pausas não reduzam a média. O alvo é −20 dBFS e o ganho fica entre −6 dB e +24 dB. Sem quadro acima do piso, não há ganho.
3. Limite de pico em −1 dBFS, reduzindo o trecho inteiro. Um pico isolado pode deixar o RMS abaixo do alvo e a redução total abaixo de −6 dB.

Os valores de 80 Hz, −50 dBFS, −20 dBFS, −6 dB, +24 dB e 20 ms são iniciais e precisam ser confirmados pelo comparativo com WAVs reais. O perfil preserva a taxa, o número de quadros e a via. O silêncio digital retorna `sem_fala` antes do condicionamento.

O [comparativo local](../../../avaliacoes.md#comparação-offline-de-perfis-de-áudio) usa os mesmos WAVs nos quatro perfis e mantém o modelo pré-carregado em cada execução. Os resultados indicam desfechos, mudanças de transcrição em relação ao áudio original, acertos exatos para referências informadas e latência da chamada ao motor. A comparação exclui áudio, frases e transcrições da saída. Os perfis experimentais permanecem optativos.

## Operações e falhas

`iniciar()` confirma `pronto` após a carga. Chamadas simultâneas de inicialização compartilham a mesma carga. `motor({ solicitacao, audio, signal })` segue a porta de transcrição, inclusive os motivos fechados de falha. A composição inicia a sessão antes de aceitar pedidos. Aceita uma inferência ativa por vez e recusa sobreposição com `motor_indisponivel`. O processo é supervisionado por prazos independentes de carga (padrão 60 s) e de pedido (padrão 5 s). A comunicação usa pedidos e respostas limitados em memória. Erros brutos do processo, texto e áudio não são registrados como diagnóstico.

Prazo excedido ou cancelamento da inferência ativa invalida a sessão e encerra o worker. Assim, uma resposta tardia não pode pertencer a outro pedido. A porta publica `cancelado` quando o chamador aborta. Inicialização malsucedida e falha de transporte também invalidam a sessão. Áudio inválido e silêncio são desfechos do pedido. `encerrar()` é idempotente, impede novos pedidos e aguarda o evento `close` do worker, que confirma o fechamento dos canais mesmo quando a saída do processo já foi sinalizada. Uma nova sessão exige outra composição explícita.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "integracao.adapter_parakeet_local",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/adapters/parakeet.md",
  "campos": [
    {"nome": "python", "tipo": "caminho local", "restricoes": "executável configurado, obrigatório"},
    {"nome": "modelo", "tipo": "caminho local", "restricoes": "diretório dos arquivos ONNX INT8, obrigatório"},
    {"nome": "prazoCargaMs", "tipo": "inteiro positivo em ms", "restricoes": "padrão 60000"},
    {"nome": "prazoMs", "tipo": "inteiro positivo em ms", "restricoes": "padrão 5000"}
  ],
  "referencias_entidades": ["integracao.transcritor_audio"],
  "operacoes": [
    {"nome": "iniciar", "estado": "proposto", "entrada": "configuração da sessão", "saida": "pronto ou falha da porta", "regras": "uma carga por sessão"},
    {"nome": "transcrever", "estado": "proposto", "entrada": "áudio WAV e sinal opcional", "saida": "resultado da porta", "regras": "uma inferência por vez; descarte após aborto ou prazo"},
    {"nome": "encerrar", "estado": "proposto", "entrada": "sessão", "saida": "conclusão assíncrona", "regras": "inutiliza a sessão e aguarda o processo"}
  ],
  "limitacoes": "Trechos completos, sem captura, streaming ou VAD de ruído de ensaio."
}
```
