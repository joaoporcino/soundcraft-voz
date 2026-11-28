---
nome: "Adapter de transcrição Whisper local"
resumo: "Proposta de adapter independente de captura usando faster-whisper e evidências do worker atual."
status: "em_construcao"
ultima_alteracao: "2026-11-27"
links_referencia: ["../transcritor-audio.md", "../capturador-audio.md", "../../../../sistema-anterior/src/transcribe.py", "../../../plano-de-execucao.md"]
---
## Situação atual

- Estado: adapter para a porta comum proposto; o worker atual existe, mas combina captura e transcrição e não implementa a porta aqui descrita.
- Integração: o adapter futuro receberá áudio já capturado e retornará texto à aplicação; não chama LLM, controla mesa ou autoriza operações.
- Validação: inspeção de código e evidências históricas do plano; sem nova execução de áudio, modelo ou equipamento nesta rodada.

# Adapter Whisper local

## Contrato estruturado

```json
{
  "formato": "soundcraft.entidade.v1",
  "id": "integracao.adapter_whisper_local",
  "estado": "proposto",
  "fonte": "docs/especificacoes/integracoes/adapters/whisper.md",
  "campos": [
    {"nome": "modelo", "tipo": "identificador de modelo", "restricoes": "obrigatorio na configuracao; versao, origem e integridade devem ser verificadas; escolha padrao pendente"},
    {"nome": "dispositivoProcessamento", "tipo": "configuracao de processamento", "restricoes": "CPU ou acelerador quando suportado e disponivel; deteccao e fallback pendentes"},
    {"nome": "precisao", "tipo": "configuracao de calculo", "restricoes": "deve ser compativel com dispositivo e modelo; valores e validacao dependem da biblioteca"},
    {"nome": "idioma", "tipo": "texto ou ausente", "restricoes": "opcional; pt e configuracao atual do worker, nao regra universal"},
    {"nome": "parametrosReconhecimento", "tipo": "configuracao", "restricoes": "VAD, busca e contexto apenas quando suportados; limites, defaults e efeito pendentes"}
  ],
  "referencias_entidades": ["integracao.transcritor_audio"],
  "operacoes": [
    {"nome": "transcrever", "estado": "proposto_incompleto", "entrada": "pedido da porta e audio delimitado", "saida": "resultado da porta", "regras": "reutilizar modelo carregado quando seguro; validar formato; traduzir falhas sem inventar texto ou sucesso"},
    {"nome": "cancelar", "estado": "proposto_incompleto", "entrada": "identificador do pedido", "saida": "resultado de cancelamento", "regras": "descartar resposta tardia; interrupcao efetiva e ciclo do processo devem ser testados"}
  ],
  "limitacoes": "Porta e adapter futuros nao implementados; tipos executaveis, gestao do modelo, formatos, privacidade, erros, concorrencia e testes proprios pendentes."
}
```

## Implementação futura

O capturador entrega áudio ao transcritor por contrato neutro; a aplicação mantém a associação segura com origem e evento. O adapter converte somente formatos aceitos, carrega o modelo explicitamente configurado e devolve texto ou erro pela porta. Modelos e dependências devem estar disponíveis antes do uso; eventual download precisa ser explícito e autorizado. Processamento local não exige envio do áudio a um serviço, mas instalação e obtenção do modelo podem exigir rede. Não transmitir áudio, transcrição ou contexto a outro provider sem política e consentimento aplicáveis.

Configuração persistente, escolha de modelo, caminhos, versão, limites, tratamento de download e integridade devem ser definidos antes da implementação. Entrada incompatível, modelo ausente, inicialização, falta de recursos e falha no processamento devem produzir erros distintos conforme o contrato final; nenhuma falha deve virar transcrição vazia de sucesso. Cancelamento deve invalidar a resposta tardia mesmo que a biblioteca não interrompa a inferência. Não registrar áudio ou texto automaticamente; métricas de duração e recursos devem respeitar política de diagnóstico autorizada.

## Evidências e validação

O [worker atual](../../../../sistema-anterior/src/transcribe.py) usa `faster-whisper`, carrega modelo em CPU com `int8`, captura com `sounddevice` e transcreve em português com `beam_size=5` e `vad_filter=True`. Na captura fixa usa 16 kHz por cinco segundos e seleciona um canal; há opção experimental de fim por silêncio. O worker mantém o modelo carregado e usa NDJSON. Esses são detalhes atuais, não requisitos universais do adapter futuro. A dependência declarada é `faster-whisper>=1.2,<2`; versão efetiva depende do ambiente. O carregamento atual pode baixar modelo na primeira execução.

O plano registra ensaios reais e sintéticos limitados, incluindo reconhecimento incorreto e um resultado correto isolado; não demonstram qualidade geral nem mapeamento multicanal. Para o adapter futuro, testar com áudio e modelo simulados: sucesso, silêncio, entradas inválidas, erros de carga e inferência, cancelamento, resposta tardia e concorrência. Avaliar separadamente gravações autorizadas e rotuladas em português, incluindo música, negações, números, nomes e comandos múltiplos; medir latência, recursos e erros que alterem a intenção. Não atribuir autorização à transcrição e não executar mesa durante avaliação de reconhecimento. Testes reais e downloads exigem execução explícita.
