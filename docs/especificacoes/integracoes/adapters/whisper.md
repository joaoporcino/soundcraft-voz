---
nome: "Adapter de transcrição Whisper local"
resumo: "Contrato do adapter local faster-whisper para transcrever trechos WAV pelo processo Python da aplicação."
status: "implementado"
ultima_alteracao: "2026-12-10"
links_referencia: ["../transcritor-audio.md", "../capturador-audio.md", "https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/transcribe.py", "../../../plano-de-execucao.md"]
---
## Situação atual

- Entregas: TRANSCRICAO-PORTA, TRANSCRICAO-MOTOR-REAL

# Adapter Whisper local

## Recorte de execução

O adapter implementa o motor da [porta de transcrição](../transcritor-audio.md). Em cada pedido, inicia o worker Python fixo da aplicação, envia áudio binário pela entrada padrão e recebe um objeto JSON pela saída padrão. O processo termina depois do resultado. O prazo inclui carregamento do modelo e inferência. Cancelamento ou prazo excedido termina o processo pertencente ao pedido.

O áudio é um WAV PCM de 16 bits, mono, a 16 ou 48 kHz, de até 30 segundos e 3 MiB. O worker valida o formato e a extensão efetiva dos dados. O recorte usa português, CPU, `int8`, detecção de fala e busca com um candidato. O modelo vem de diretório local com pesos, configuração, vocabulário e tokenizer. O processo de transcrição funciona offline. A instalação usa Python 3.12 e `faster-whisper==1.2.1`.

O primeiro modelo instalado é `Systran/faster-whisper-base` na revisão `ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66`. O SHA-256 de `model.bin` é `d01c3014881c9c6f3133c182f3d2887eb6ca1c789a7538c5c007196857a0a6a9`. Dependências e modelo ficam em `.venv`. A instalação e o download são etapas explícitas, fora da transcrição.

### Instalação local no Windows

```cmd
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements-whisper.txt
.venv\Scripts\hf.exe download Systran/faster-whisper-base config.json model.bin tokenizer.json vocabulary.txt --revision ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66 --local-dir .venv/whisper-models/base
certutil -hashfile .venv\whisper-models\base\model.bin SHA256
```

O arquivo de dependências fixa PyAV 16.1.0 para compatibilidade com o decoder desta versão do faster-whisper. Compare o hash dos pesos com o valor acima antes de usar.

### Comando operacional

`soundcraft audio transcrever --arquivo TRECHO.wav --autorizar-local true [--modelo CAMINHO] [--prazo-ms N] [--json]`

O caso de uso lê um arquivo local com consentimento explícito para esta transcrição e chama a porta. Por padrão, usa o Python de `.venv` e o modelo em `.venv/whisper-models/base`, relativos à raiz da aplicação. O prazo padrão é 60000 ms, com faixa de 250 a 120000 ms. O comando devolve a transcrição em `stdout` ou `sem_fala`. O sucesso usa código 0. Recusa, prazo e demais falhas usam código 1. Erro de uso segue o catálogo. Áudio e transcrição permanecem em memória durante a execução, além do texto solicitado em `stdout`.

O caso de uso verifica consentimento e cancelamento antes de chamar a leitura de arquivo injetada. A composição fornece o leitor com limite de bytes, a geração do ID da solicitação e a porta ligada ao motor Whisper. A leitura válida segue para a porta de transcrição com o mesmo sinal de cancelamento.

O motor pode informar falha com motivos `audio_invalido`, `motor_indisponivel`, `modelo_ausente`, `modelo_invalido`, `prazo_excedido` e `falha_execucao`. Mensagens brutas do processo não compõem o resultado. O caso de uso retorna `falha` com motivo `arquivo_ilegivel` quando não consegue abrir ou ler o arquivo. O comando termina na transcrição.

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "integracao.adapter_whisper_local",
  "estado": "implementado",
  "fonte": "docs/especificacoes/integracoes/adapters/whisper.md",
  "campos": [
    {"nome": "modelo", "tipo": "caminho local", "restricoes": "obrigatório no worker; padrão base resolvido pelo caso de uso; conferir revisão e hash ao instalar"},
    {"nome": "dispositivoProcessamento", "tipo": "texto", "restricoes": "fixo em cpu para o recorte"},
    {"nome": "precisao", "tipo": "texto", "restricoes": "fixo em int8 para o recorte"},
    {"nome": "idioma", "tipo": "texto", "restricoes": "fixo em pt para o recorte"},
    {"nome": "parametrosReconhecimento", "tipo": "configuração interna", "restricoes": "detecção de fala ativa, busca com um candidato e sem contexto entre segmentos"}
  ],
  "referencias_entidades": ["integracao.transcritor_audio"],
  "operacoes": [
    {"nome": "transcrever", "estado": "implementado", "entrada": "pedido da porta com áudio WAV e sinal opcional", "saida": "resultado da porta", "regras": "carregar modelo local por chamada, validar formato e traduzir falhas"},
    {"nome": "cancelar", "estado": "implementado", "entrada": "sinal opcional do pedido", "saida": "resultado cancelado pela porta", "regras": "encerrar o subprocesso do pedido e descartar resposta tardia"}
  ],
  "limitacoes": "O recorte executável usa apenas o formato e a configuração da seção de execução. O modelo é recarregado em cada chamada. Captura, aquecimento de processo e avaliação da qualidade em ensaio são etapas posteriores."
}
```

## Evolução

O capturador entrega áudio ao transcritor por contrato neutro; a aplicação mantém a associação segura com origem e evento. O adapter converte somente formatos aceitos, carrega o modelo explicitamente configurado e devolve texto ou erro pela porta. Modelos e dependências devem estar disponíveis antes do uso; eventual download precisa ser explícito e autorizado. Processamento local não exige envio do áudio a um serviço, mas instalação e obtenção do modelo podem exigir rede. Não transmitir áudio, transcrição ou contexto a outro provider sem política e consentimento aplicáveis.

O uso com captura deve fixar o contrato do trecho e a origem. Medir a latência e o custo de recarregar o modelo antes de introduzir reuso de processo. Métricas de duração e recursos devem respeitar política de diagnóstico autorizada.

## Evidências e validação

O [worker do sistema anterior](https://github.com/joaoporcino/soundcraft-voz/blob/sistema-anterior-final/sistema-anterior/src/transcribe.py) usa `faster-whisper`, carrega modelo em CPU com `int8`, captura com `sounddevice` e transcreve em português com `beam_size=5` e `vad_filter=True`. Na captura fixa usa 16 kHz por cinco segundos e seleciona um canal; há opção experimental de fim por silêncio. O worker mantém o modelo carregado e usa NDJSON. Esses são detalhes históricos, não requisitos universais do adapter futuro. A dependência declarada é `faster-whisper>=1.2,<2`; versão efetiva depende do ambiente. O carregamento desse worker podia baixar modelo na primeira execução.

O plano registra ensaios reais e sintéticos limitados, incluindo reconhecimento incorreto e um resultado correto isolado; não demonstram qualidade geral nem mapeamento multicanal. Para o adapter futuro, testar com áudio e modelo simulados: sucesso, silêncio, entradas inválidas, erros de carga e inferência, cancelamento, resposta tardia e concorrência. Avaliar separadamente gravações autorizadas e rotuladas em português, incluindo música, negações, números, nomes e comandos múltiplos; medir latência, recursos e erros que alterem a intenção. Não atribuir autorização à transcrição e não executar mesa durante avaliação de reconhecimento. Testes reais e downloads exigem execução explícita.
